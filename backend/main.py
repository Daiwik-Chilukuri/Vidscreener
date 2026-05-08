#!/usr/bin/env python3
"""
GCP Vertex AI Multimodal Evaluation Pipeline — CLI Entry Point

Usage:
    python main.py --submission-id <id>

Environment variables (set in .env):
    CF_ACCOUNT_ID, CF_API_TOKEN, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, WORKER_API_BASE_URL,
    GCP_PROJECT_ID, GCP_LOCATION, GCS_TEMP_BUCKET,
    VERTEX_AI_MODEL_STAGE2, VERTEX_AI_MODEL_STAGE3,
    LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_HOST
"""

import sys
import json
import argparse
from datetime import datetime, timezone
from typing import Any, Dict, List

from config import load_config, Config
from src.observability import PipelineTracer, create_span, create_generation
from src.d1_client import D1Client
from src.r2_client import R2Client
from src.gcs_bridge import GCSBridge
from src.cleanup import cleanup_gcs
from src.stages.stage1_transcribe import transcribe_video, format_timestamp
from src.stages.stage2_parse_docs import parse_document
from src.stages.stage3_grade import grade_video
from src.schema import make_stage1_output, make_stage2_output
from rubrics.default_rubric import get_default_rubrics


def run_pipeline(submission_id: int, config: Config) -> Dict[str, Any]:
    """
    Execute the full multimodal evaluation pipeline for a submission.

    Steps:
      1. Fetch submission metadata + attachments from Worker D1 API
      2. Upload video from R2 → GCS (GCS Bridge)
      3. Stage 1: Transcribe video (Cloud Speech-to-Text V2)
      4. Stage 2: Parse PDF/doc attachments (Vertex AI Gemini)
      5. Stage 3: Grade video (Vertex AI Gemini 1.5 Pro + Structured Output)
      6. Write evaluation to D1 + cleanup GCS

    Returns the final AIReviewJson dict.
    """
    tracer = PipelineTracer(submission_id)

    # Initialize clients
    d1 = D1Client(config.cf)
    r2 = R2Client(config.cf)
    gcs = GCSBridge(config.gcp, r2)

    gs_uri = ""  # set after GCS bridge
    stage1_result: Dict[str, Any] = {}
    stage2_result: Dict[str, Any] = {}

    try:
        with tracer:
            # ─── STEP 1: Fetch submission and attachments ───────────────────────────
            with tracer.start_span("fetch_d1_metadata", {"submission_id": submission_id}) as span:
                data = d1.get_submission_and_attachments(submission_id)
                submission = data.get("submission", {})
                attachments = data.get("attachments", [])

                fields_json = submission.get("fields_json", {})
                if isinstance(fields_json, str):
                    submitted_fields = json.loads(fields_json)
                else:
                    submitted_fields = fields_json or {}

                project_id = submission.get("project_id")

                # Separate video and document attachments
                video_attachment = None
                doc_attachments = []

                for att in attachments:
                    att_type = att.get("attachment_type", "")
                    if att_type == "video":
                        video_attachment = att
                    elif att_type in ("pdf", "document", "image"):
                        doc_attachments.append(att)

                if not video_attachment:
                    raise ValueError(f"No video attachment found for submission {submission_id}")

                span.update(output={
                    "project_id": project_id,
                    "num_attachments": len(attachments),
                    "num_docs": len(doc_attachments),
                    "has_video": video_attachment is not None,
                })

            create_generation(
                name="d1_fetch_submission",
                input_data={"submission_id": submission_id},
                output_data={
                    "project_id": project_id,
                    "num_attachments": len(attachments),
                    "num_docs": len(doc_attachments),
                },
                metadata={"source": "d1_api"},
            )

            # ─── STEP 2: GCS Bridge — upload video to GCS ────────────────────────
            with tracer.start_span("gcs_bridge_upload", {"r2_key": video_attachment["r2_key"]}) as span:
                gs_uri = gcs.upload_video_from_r2(video_attachment["r2_key"])
                video_file_name = video_attachment.get("file_name", "unknown.mp4")

                create_generation(
                    name="gcs_upload",
                    input_data={"r2_key": video_attachment["r2_key"]},
                    output_data={"gs_uri": gs_uri},
                    metadata={"file_name": video_file_name, "source": "gcs_bridge"},
                )

                span.update(output={"gs_uri": gs_uri, "file_name": video_file_name})

            # ─── STEP 3: Stage 1 — Transcription ────────────────────────────────
            stage1_started_at = datetime.now(timezone.utc).isoformat()

            with tracer.start_span("stage1_transcription", {"gs_uri": gs_uri}) as span:
                stage1_data = transcribe_video(
                    config.gcp,
                    gs_uri,
                    video_file_name,
                    r2_client=r2,
                    r2_key=video_attachment["r2_key"],
                )

                transcript = stage1_data.get("transcript", "")
                words = stage1_data.get("words", [])
                audio_detected = stage1_data.get("audio_detected", False)
                stage1_processing_time_ms = stage1_data.get("processing_time_ms", 0)

                # Build Stage 1 output (without extracted docs — those come from Stage 2)
                stage1_output = make_stage1_output(
                    transcript=transcript,
                    extracted_docs=[],  # will be updated after Stage 2
                    pre_screening_issues=[],
                    summary_flags=["no_audio"] if not audio_detected else [],
                    recommendation="flag_for_review" if not audio_detected else "process",
                    docs_processed=0,
                    processing_time_ms=stage1_processing_time_ms,
                    model_version="speech2text_v2",
                )

                span.update(output={
                    "audio_detected": audio_detected,
                    "transcript_length": len(transcript),
                })

            # ─── STEP 4: Stage 2 — Document Parsing ─────────────────────────────
            with tracer.start_span("stage2_document_parsing", {"num_docs": len(doc_attachments)}) as span:
                doc_r2_keys = [att["r2_key"] for att in doc_attachments]
                extracted_docs = []

                if doc_r2_keys:
                    extracted_docs = parse_document(r2_client=r2, gcp_config=config.gcp, pdf_r2_keys=doc_r2_keys, text_answers=submitted_fields)
                else:
                    # No documents — still create an empty ExtractedDocument entry
                    extracted_docs = []

                # Update Stage 1 output with extracted docs
                stage1_output["extractedDocuments"] = extracted_docs

                # Build video pre-screening flags — preserve stage1's pre-screening result
                # and augment with stage2's document-level flags.
                # Note: Stage 1 already set "no_audio" if applicable — don't duplicate.
                all_flags: List[str] = list(stage1_output["videoPreScreening"]["summaryFlags"])
                for doc in extracted_docs:
                    for flag in doc.get("extractedContent", {}).get("complianceFlags", []):
                        flag_type = flag.get("type", "")
                        if flag_type == "audio_issue":
                            if "audio_issue_in_doc" not in all_flags:
                                all_flags.append("audio_issue_in_doc")
                        elif flag_type == "language_unsupported":
                            if "unsupported_language_in_doc" not in all_flags:
                                all_flags.append("unsupported_language_in_doc")

                stage1_output["videoPreScreening"]["summaryFlags"] = all_flags

                create_generation(
                    name="stage2_doc_parsing",
                    input_data={"num_docs": len(doc_attachments)},
                    output_data={"num_extracted": len(extracted_docs)},
                    metadata={"source": "vertex_gemini_doc"},
                )

                span.update(output={"num_extracted": len(extracted_docs)})

            stage1_completed_at = datetime.now(timezone.utc).isoformat()
            stage1_output["completedAt"] = stage1_completed_at

            # ─── STEP 5: Stage 3 — Video Grading ────────────────────────────────
            stage2_started_at = datetime.now(timezone.utc).isoformat()

            with tracer.start_span("stage3_video_grading", {"num_rubrics": 5}) as span:
                # Get rubrics from D1 or use defaults
                try:
                    rubrics = d1.get_rubrics_for_project(project_id)
                    if not rubrics:
                        rubrics = get_default_rubrics()
                except Exception:
                    rubrics = get_default_rubrics()

                grading_result = grade_video(
                    config.gcp,
                    gs_uri,
                    transcript,
                    words,
                    extracted_docs,
                    rubrics,
                    video_duration_seconds=600,  # TODO: get actual duration from video metadata
                )

                overall_score = grading_result.get("overallScore", 0.0)
                rubric_scores = grading_result.get("rubricScores", [])
                confidence_timeline = grading_result.get("confidenceTimeline", [])
                key_moments = grading_result.get("keyMoments", [])
                flagged_issues = grading_result.get("flaggedIssues", [])

                # Build Stage 2 output
                stage2_output = make_stage2_output(
                    rubric_scores=rubric_scores,
                    overall_score=overall_score,
                    confidence_timeline=confidence_timeline,
                    key_moments=key_moments,
                    video_segments=20,  # estimated from 10-min video
                    processing_time_ms=0,
                    model_version=config.gcp.vertex_model_stage3,
                )

                span.update(output={
                    "overall_score": overall_score,
                    "num_rubrics": len(rubric_scores),
                })

            stage2_completed_at = datetime.now(timezone.utc).isoformat()
            stage2_output["completedAt"] = stage2_completed_at

            # ─── STEP 6: Write to D1 + GCS Cleanup ────────────────────────────────
            with tracer.start_span("write_and_cleanup", {"submission_id": submission_id}) as cleanup_span:
                # Build the final AIReviewJson
                air_review_json = {
                    "stage1": stage1_output,
                    "stage2": stage2_output,
                    "pipelineVersion": "1.0",
                    "modelUsed": config.gcp.vertex_model_stage3,
                    "processingTimestamps": {
                        "stage1StartedAt": stage1_started_at,
                        "stage1CompletedAt": stage1_completed_at,
                        "stage2StartedAt": stage2_started_at,
                        "stage2CompletedAt": stage2_completed_at,
                    },
                }

                # Write evaluation to Worker D1
                video_attachment_id = video_attachment.get("id", 0)

                write_result = d1.write_evaluation(
                    submission_id=submission_id,
                    video_attachment_id=video_attachment_id,
                    project_id=project_id,
                    stage1_output=stage1_output,
                    stage2_output=stage2_output,
                    model_used=config.gcp.vertex_model_stage3,
                    processing_timestamps=air_review_json["processingTimestamps"],
                )

                create_generation(
                    name="d1_write_evaluation",
                    input_data={"submission_id": submission_id, "video_attachment_id": video_attachment_id},
                    output_data={"write_status": write_result.get("status", "unknown")},
                    metadata={"source": "d1_write"},
                )

                cleanup_span.update(output={"write_status": "success"})

            return air_review_json

    finally:
        # Always cleanup GCS regardless of success/failure
        if gs_uri:
            cleanup_result = cleanup_gcs(gcs, gs_uri)
            if not cleanup_result:
                tracer.trace.log("gcs_cleanup_failed", {"gs_uri": gs_uri})


def main():
    parser = argparse.ArgumentParser(description="GCP Vertex AI Multimodal Evaluation Pipeline")
    parser.add_argument("--submission-id", type=int, required=True, help="Cloudflare D1 submission ID")
    args = parser.parse_args()

    print(f"Starting evaluation pipeline for submission {args.submission_id}")

    config = load_config()

    try:
        result = run_pipeline(args.submission_id, config)
        print(f"Pipeline completed successfully.")
        print(f"Overall score: {result['stage2']['overallScore']}")
        print(f"Stage 1 transcript length: {len(result['stage1']['videoTranscript'])} chars")
        print(f"Stage 2 rubric scores: {len(result['stage2']['rubricScores'])} criteria")
        sys.exit(0)
    except Exception as e:
        print(f"Pipeline failed: {e}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()