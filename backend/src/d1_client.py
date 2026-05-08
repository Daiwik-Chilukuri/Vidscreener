"""Worker REST API client for Cloudflare D1 reads/writes."""

import requests
import time
from typing import Any, Dict, List, Optional

from config import CloudflareConfig


class D1Client:
    """Calls the Cloudflare Worker REST API to read/write submission data."""

    def __init__(self, config: CloudflareConfig):
        self.config = config
        self.base_url = config.worker_api_base_url.rstrip("/")
        self.session = requests.Session()
        # No auth headers needed for public Worker endpoints

    def get_submission_and_attachments(self, submission_id: int) -> Dict[str, Any]:
        """
        Fetch submission metadata + attachments by submission_id.
        Returns: {
            "submission": { id, project_id, fields_json, submitted_at, ... },
            "attachments": [
                { id, r2_key, file_name, mime_type, attachment_type, file_size }
            ]
        }
        """
        url = f"{self.base_url}/api/submissions/{submission_id}"
        resp = self.session.get(url, timeout=30)
        resp.raise_for_status()
        return resp.json()

    def get_rubrics_for_project(self, project_id: int) -> List[Dict[str, Any]]:
        """Fetch rubrics for a project."""
        url = f"{self.base_url}/api/projects/{project_id}/rubrics"
        resp = self.session.get(url, timeout=30)
        resp.raise_for_status()
        data = resp.json()
        # The Worker returns { "rubrics": [...] }
        if isinstance(data, dict) and "rubrics" in data:
            return data["rubrics"]
        # Fallback: return as-is (list)
        return data

    def write_evaluation(
        self,
        submission_id: int,
        video_attachment_id: int,
        project_id: int,
        stage1_output: Dict[str, Any],
        stage2_output: Dict[str, Any],
        model_used: str,
        processing_timestamps: Dict[str, str],
    ) -> Dict[str, Any]:
        """
        Write the complete AI evaluation back to the Worker.
        PATCH /api/submissions/{submission_id}/evaluation

        The Worker will:
        1. Upsert project_video_review_stages (stage1 + stage2 outputs)
        2. Upsert project_video_reviews (ai_review_json)
        3. Update project_form_submission_attachments.pipeline_status = 'completed'
        """
        payload = {
            "videoAttachmentId": video_attachment_id,
            "projectId": project_id,
            "stage1": stage1_output,
            "stage2": stage2_output,
            "modelUsed": model_used,
            "processingTimestamps": processing_timestamps,
        }

        url = f"{self.base_url}/api/submissions/{submission_id}/evaluation"
        resp = self.session.patch(url, json=payload, timeout=30)
        resp.raise_for_status()
        return resp.json()

    def get_video_attachment(self, attachment_id: int) -> Dict[str, Any]:
        """Fetch a specific attachment by its ID."""
        url = f"{self.base_url}/api/attachments/{attachment_id}"
        resp = self.session.get(url, timeout=30)
        resp.raise_for_status()
        return resp.json()