"""Stage 2: Document Parsing using Vertex AI Gemini (gemini-1.5-flash).

Extracts key claims, product context, and compliance flags from PDF/image
attachments stored in R2, combined with the submitter's text answers.
"""

import time
import json
from typing import Dict, Any, List

import vertexai
from vertexai.generative_models import GenerativeModel, Part

from config import GCPConfig
from src.r2_client import R2Client
from src.observability import create_span, create_generation


def parse_document(
    r2_client: R2Client,
    gcp_config: GCPConfig,
    pdf_r2_keys: List[str],
    text_answers: Dict[str, Any],
) -> List[Dict[str, Any]]:
    """
    Parse PDF/image attachments from R2 and extract structured information.

    Returns a list of extracted documents (one per attachment).
    """
    vertexai.init(project=gcp_config.project_id, location=gcp_config.location)
    model = GenerativeModel(gcp_config.vertex_model_stage2)

    results: List[Dict[str, Any]] = []

    for r2_key in pdf_r2_keys:
        with create_span("stage2_parse_document", {"r2_key": r2_key}) as span:
            start_time = time.time()

            try:
                # Stream the file from R2
                buffer = r2_client.stream_file(r2_key)
                file_bytes = buffer.getvalue()
                file_name = r2_key.split("/")[-1]

                # Determine mime type from file extension
                if r2_key.lower().endswith(".pdf"):
                    mime_type = "application/pdf"
                elif r2_key.lower().endswith((".png", ".jpg", ".jpeg")):
                    mime_type = "image/jpeg"
                else:
                    mime_type = "application/octet-stream"

                # Build the prompt for document extraction
                prompt = _build_document_extraction_prompt(text_answers)

                # Call Gemini with the document
                with create_span("vertex_gemini_doc", {"mime_type": mime_type}):
                    response = model.generate_content(
                        [
                            Part.from_data(data=file_bytes, mime_type=mime_type),
                            Part.from_text(prompt),
                        ],
                        generation_config={
                            "response_mime_type": "application/json",
                        },
                    )

                    api_latency_ms = (time.time() - start_time) * 1000

                # Parse the JSON response
                extracted = json.loads(response.text)

                # Build ExtractedDocument-compatible dict
                doc_result = {
                    "documentId": f"doc_{r2_key.split('/')[-1]}",
                    "attachmentId": 0,  # filled by caller
                    "fileName": file_name,
                    "mimeType": mime_type,
                    "extractedContent": {
                        "textContent": extracted.get("text_content", ""),
                        "summary": extracted.get("summary", ""),
                        "keyInformation": extracted.get("key_information", []),
                        "language": extracted.get("language", "en"),
                        "complianceFlags": extracted.get("compliance_flags", []),
                    },
                }

                results.append(doc_result)

                processing_time_ms = int((time.time() - start_time) * 1000)

                # Log to Langfuse
                create_generation(
                    name="vertex_gemini_doc",
                    input_data={
                        "r2_key": r2_key,
                        "text_answers_keys": list(text_answers.keys()),
                    },
                    output_data={
                        "file_name": file_name,
                        "key_info_count": len(extracted.get("key_information", [])),
                    },
                    model=gcp_config.vertex_model_stage2,
                    usage={
                        "promptTokens": response.usageMetadata.prompt_token_count,
                        "completionTokens": response.usageMetadata.candidates_token_count,
                        "totalTokens": response.usageMetadata.total_token_count,
                        "latency_ms": int(api_latency_ms),
                    },
                    metadata={
                        "mime_type": mime_type,
                        "file_size_bytes": len(file_bytes),
                    },
                )

                span.update(output={"file_name": file_name, "key_info_count": len(extracted.get("key_information", []))})

            except Exception as e:
                span.event("parse_error", {"r2_key": r2_key, "error": str(e)})
                # Add a placeholder for failed documents
                results.append({
                    "documentId": f"doc_{r2_key.split('/')[-1]}",
                    "attachmentId": 0,
                    "fileName": r2_key.split("/")[-1],
                    "mimeType": "application/octet-stream",
                    "extractedContent": {
                        "textContent": "",
                        "summary": "",
                        "keyInformation": [],
                        "language": "unknown",
                        "complianceFlags": [
                            {
                                "type": "other",
                                "severity": "warning",
                                "description": f"Document parsing failed: {str(e)}",
                            }
                        ],
                    },
                })

    return results


def _build_document_extraction_prompt(text_answers: Dict[str, Any]) -> str:
    """Build a prompt for Gemini to extract structured info from documents."""
    text_context = json.dumps(text_answers, indent=2) if text_answers else "{}"

    return f"""
You are a document analysis system for a video submission platform.

Given a document (PDF or image) and the submitter's text answers, extract the following:

1. **text_content**: The full text extracted from the document (if OCR/scanning, transcribe everything).
2. **summary**: A 2-3 sentence summary of the document's purpose and key points.
3. **key_information**: List of important claims, facts, or data points. Each item should have:
   - text: the claim/fact
   - fieldKey: which text answer field this relates to (or "document" if from the PDF)
   - relevanceScore: 0.0-1.0 importance
4. **language**: Detected language code (e.g., "en", "hi", "mixed")
5. **compliance_flags**: Any issues found:
   - type: "audio_issue" | "missing_demo" | "compliance_violation" | "language_unsupported" | "other"
   - severity: "warning" | "error"
   - description: what was found

Submitter's text answers (for context):
{text_context}

Output ONLY valid JSON (no markdown, no explanation).
"""