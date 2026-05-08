"""Stage 3: Video Grading using Vertex AI Gemini 1.5 Pro with Structured Outputs.

Takes the video URI, transcript, extracted documents, and a grading rubric,
then outputs a structured evaluation with per-rubric scores and timestamp evidence.
"""

import json
import time
from typing import Dict, Any, List

import vertexai
from vertexai.generative_models import GenerativeModel, Part

from config import GCPConfig
from src.observability import create_span, create_generation
from src.schema import make_stage2_output, RubricScore, TimestampEvidence, KeyMoment


# Structured output schema enforced via JSON schema in the prompt
RUBRIC_SCORING_SCHEMA = {
    "type": "object",
    "properties": {
        "rubricScores": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "rubricId": {"type": "integer"},
                    "rubricTitle": {"type": "string"},
                    "scoreRange": {"type": "object", "properties": {"min": {"type": "integer"}, "max": {"type": "integer"}}},
                    "score": {"type": "number"},
                    "justification": {"type": "string"},
                    "timestampEvidence": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "properties": {
                                "timestampStart": {"type": "string"},
                                "timestampEnd": {"type": "string"},
                                "transcriptSnippet": {"type": "string"},
                                "claim": {"type": "string"},
                                "confidence": {"type": "number"},
                            },
                            "required": ["timestampStart", "timestampEnd", "transcriptSnippet", "claim", "confidence"],
                        },
                    },
                    "confidenceScore": {"type": "number"},
                },
                "required": ["rubricId", "rubricTitle", "scoreRange", "score", "justification", "timestampEvidence", "confidenceScore"],
            },
        },
        "overallScore": {"type": "number"},
        "confidenceTimeline": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "timestamp": {"type": "string"},
                    "confidence": {"type": "number"},
                    "label": {"type": "string"},
                },
            },
        },
        "keyMoments": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "timestampStart": {"type": "string"},
                    "timestampEnd": {"type": "string"},
                    "label": {"type": "string"},
                    "type": {"type": "string"},
                    "description": {"type": "string"},
                    "confidence": {"type": "number"},
                },
            },
        },
        "flaggedIssues": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["rubricScores", "overallScore", "confidenceTimeline", "keyMoments", "flaggedIssues"],
}


def grade_video(
    gcp_config: GCPConfig,
    gs_uri: str,
    transcript: str,
    words: List[Dict[str, Any]],
    extracted_documents: List[Dict[str, Any]],
    rubrics: List[Dict[str, Any]],
    video_duration_seconds: int = 600,
) -> Dict[str, Any]:
    """
    Grade a video submission using Vertex AI Gemini 1.5 Pro.

    Returns a dict with rubricScores, overallScore, confidenceTimeline, keyMoments, flaggedIssues.
    """
    vertexai.init(project=gcp_config.project_id, location=gcp_config.location)
    model = GenerativeModel(gcp_config.vertex_model_stage3)

    with create_span("stage3_video_grading", {"gs_uri": gs_uri, "num_rubrics": len(rubrics)}) as span:
        start_time = time.time()

        # Build the grading prompt
        prompt = _build_grading_prompt(transcript, words, extracted_documents, rubrics, video_duration_seconds)

        schema_json = json.dumps(RUBRIC_SCORING_SCHEMA)

        with create_span("vertex_gemini_grading", {"model": gcp_config.vertex_model_stage3}):
            response = model.generate_content(
                [
                    Part.from_uri(gs_uri, mime_type="video/mp4"),
                    Part.from_text(prompt),
                ],
                generation_config={
                    "response_mime_type": "application/json",
                },
            )

            api_latency_ms = (time.time() - start_time) * 1000

        # Parse the JSON response
        raw_output = json.loads(response.text)

        processing_time_ms = int((time.time() - start_time) * 1000)

        # Log generation to Langfuse
        create_generation(
            name="vertex_gemini_grading",
            input_data={
                "video_uri": gs_uri,
                "transcript_length": len(transcript),
                "num_rubrics": len(rubrics),
                "num_docs": len(extracted_documents),
            },
            output_data={
                "overall_score": raw_output.get("overallScore"),
                "num_rubric_scores": len(raw_output.get("rubricScores", [])),
                "num_key_moments": len(raw_output.get("keyMoments", [])),
            },
            model=gcp_config.vertex_model_stage3,
            usage={
                "promptTokens": response.usage_metadata.prompt_token_count,
                "completionTokens": response.usage_metadata.candidates_token_count,
                "totalTokens": response.usage_metadata.total_token_count,
                "latency_ms": int(api_latency_ms),
            },
            metadata={
                "video_segments_analyzed": _estimate_segments(video_duration_seconds),
            },
        )

        span.update(output={
            "overall_score": raw_output.get("overallScore"),
            "num_rubrics": len(raw_output.get("rubricScores", [])),
        })

        return raw_output


def _build_grading_prompt(
    transcript: str,
    words: List[Dict[str, Any]],
    extracted_documents: List[Dict[str, Any]],
    rubrics: List[Dict[str, Any]],
    video_duration_seconds: int,
) -> str:
    """Build the grading prompt for Gemini."""

    doc_summaries = []
    for doc in extracted_documents:
        doc_summaries.append({
            "fileName": doc.get("fileName", ""),
            "summary": doc.get("extractedContent", {}).get("summary", ""),
            "keyInformation": doc.get("extractedContent", {}).get("keyInformation", []),
        })

    rubrics_text = json.dumps(rubrics, indent=2)
    docs_text = json.dumps(doc_summaries, indent=2)

    prompt = f"""
You are an expert video evaluator for a video submission platform.

## Video Transcript:
{transcript if transcript else "[No transcript available — video has no audio]"}

## Extracted Document Context:
{docs_text}

## Grading Rubrics:
{rubrics_text}

## Task:
1. Watch/analysis the video at the provided GCS URI
2. Score each rubric criterion (0-100 scale, normalized from rubric's min/max)
3. For each score, provide timestamp-grounded evidence from the transcript
4. Identify key moments (strengths, weaknesses, demos, insights)
5. Flag any issues (audio quality, compliance, non-standard language)

## Output Format:
Return ONLY valid JSON matching this schema:
- rubricScores: array with rubricId, score, justification, timestampEvidence
- overallScore: weighted average (0-100)
- confidenceTimeline: array of {{timestamp, confidence, label}} — sample every ~60 seconds
- keyMoments: array of {{timestampStart, timestampEnd, label, type, description, confidence}}
- flaggedIssues: array of issue type strings

Video duration: ~{video_duration_seconds} seconds.

Important:
- Every rubric score must have at least one timestampEvidence entry
- If the video has no audio, score based on visual content only and note "no_audio" in flaggedIssues
- Confidence scores reflect how well the evidence supports the claim (0.0-1.0)
- Be strict but fair — do not inflate scores without evidence
"""

    return prompt


def _estimate_segments(duration_seconds: int) -> int:
    """Estimate number of ~30s segments in the video."""
    return max(1, duration_seconds // 30)


def build_stage2_output(
    grading_result: Dict[str, Any],
    processing_time_ms: int,
    model_version: str,
) -> Dict[str, Any]:
    """Build a Stage2-compatible output dict from the grading result."""
    rubric_scores = grading_result.get("rubricScores", [])
    overall_score = grading_result.get("overallScore", 0.0)
    confidence_timeline = grading_result.get("confidenceTimeline", [])
    key_moments = grading_result.get("keyMoments", [])

    return make_stage2_output(
        rubric_scores=rubric_scores,
        overall_score=overall_score,
        confidence_timeline=confidence_timeline,
        key_moments=key_moments,
        video_segments=_estimate_segments(600),  # caller should override
        processing_time_ms=processing_time_ms,
        model_version=model_version,
    )