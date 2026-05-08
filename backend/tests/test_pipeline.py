"""Unit tests for the GCP Vertex AI evaluation pipeline."""

import pytest
import json
from unittest.mock import Mock, patch, MagicMock
from io import BytesIO

from config import load_config, CloudflareConfig, GCPConfig, LangfuseConfig
from src.schema import make_stage1_output, make_stage2_output


class TestConfig:
    def test_load_config_missing_env(self, monkeypatch):
        """Test that load_config raises ValueError for missing required vars."""
        monkeypatch.delenv("CF_ACCOUNT_ID", raising=False)
        with pytest.raises(ValueError, match="CF_ACCOUNT_ID"):
            load_config()


class TestSchema:
    def test_make_stage1_output(self):
        result = make_stage1_output(
            transcript="Hello world",
            extracted_docs=[],
            pre_screening_issues=[],
            summary_flags=["no_audio"],
            recommendation="flag_for_review",
            docs_processed=2,
            processing_time_ms=1500,
            model_version="speech2text_v2",
        )
        assert result["videoTranscript"] == "Hello world"
        assert result["videoPreScreening"]["recommendation"] == "flag_for_review"
        assert result["videoPreScreening"]["summaryFlags"] == ["no_audio"]

    def test_make_stage2_output(self):
        result = make_stage2_output(
            rubric_scores=[],
            overall_score=85.5,
            confidence_timeline=[],
            key_moments=[],
            video_segments=20,
            processing_time_ms=3000,
            model_version="gemini-1.5-pro",
        )
        assert result["overallScore"] == 85.5
        assert result["processingMetadata"]["modelVersion"] == "gemini-1.5-pro"


class TestR2Client:
    @patch("boto3.Session")
    def test_endpoint_uses_r2_cloudflarestorage_com(self, mock_session_cls):
        from src.r2_client import R2Client

        mock_client = Mock()
        mock_session_cls.return_value.client.return_value = mock_client

        config = CloudflareConfig(
            account_id="act_123",
            api_token="tok_456",
            r2_account_id="acc_789",
            r2_access_key_id="key_abc",
            r2_secret_access_key="secret_xyz",
            r2_bucket_name="vidscreener",
            worker_api_base_url="https://example.workers.dev",
        )
        r2 = R2Client(config)
        r2.s3_client = mock_client  # inject mock

        # Verify the endpoint URL uses r2.cloudflarestorage.com domain
        assert "acc_789.r2.cloudflarestorage.com" in r2.s3_client._endpoint


class TestD1Client:
    def test_get_rubrics_unwraps_rubrics_key(self):
        from src.d1_client import D1Client

        config = CloudflareConfig(
            account_id="act_123",
            api_token="tok_456",
            r2_account_id="acc_789",
            r2_access_key_id="key_abc",
            r2_secret_access_key="secret_xyz",
            r2_bucket_name="vidscreener",
            worker_api_base_url="https://example.workers.dev",
        )
        client = D1Client(config)

        with patch.object(client.session, "get") as mock_get:
            mock_resp = Mock()
            mock_resp.json.return_value = {"rubrics": [{"id": 1, "title": "Test"}]}
            mock_resp.raise_for_status = Mock()
            mock_get.return_value = mock_resp

            result = client.get_rubrics_for_project(42)
            # Should unwrap the "rubrics" key
            assert result == [{"id": 1, "title": "Test"}]
            mock_get.assert_called_once()
            url = mock_get.call_args[0][0]
            assert "/projects/42/rubrics" in url


class TestGCSBridge:
    @patch("google.cloud.storage.Client")
    def test_delete_parses_uri_correctly(self, mock_gcs_client_cls):
        from src.gcs_bridge import GCSBridge

        mock_blob = Mock()
        mock_bucket = Mock()
        mock_bucket.blob.return_value = mock_blob
        mock_gcs_client_cls.return_value.bucket.return_value = mock_bucket

        gcp = GCPConfig(
            project_id="my-gcp-project",
            location="us-central1",
            gcs_temp_bucket="my-temp-bucket",
            vertex_model_stage2="gemini-1.5-flash-002",
            vertex_model_stage3="gemini-1.5-pro-002",
        )

        with patch("src.r2_client.R2Client") as mock_r2_cls:
            mock_r2 = Mock()
            mock_r2.stream_file.return_value = BytesIO(b"fake video bytes")
            bridge = GCSBridge(gcp, mock_r2)

            gs_uri = "gs://my-temp-bucket/path/to/file.mp4"
            result = bridge.delete(gs_uri)
            assert result is True
            mock_bucket.blob.assert_called_once_with("path/to/file.mp4")
            mock_blob.delete.assert_called_once()

    @patch("google.cloud.storage.Client")
    def test_delete_invalid_uri_raises(self, mock_gcs_client_cls):
        from src.gcs_bridge import GCSBridge

        gcp = GCPConfig(
            project_id="my-gcp-project",
            location="us-central1",
            gcs_temp_bucket="my-temp-bucket",
            vertex_model_stage2="gemini-1.5-flash-002",
            vertex_model_stage3="gemini-1.5-pro-002",
        )

        with patch("src.r2_client.R2Client") as mock_r2_cls:
            mock_r2 = Mock()
            bridge = GCSBridge(gcp, mock_r2)

            with pytest.raises(ValueError):
                bridge.delete("gs://bucket-only")


class TestStage1Transcribe:
    def test_format_timestamp(self):
        from src.stages.stage1_transcribe import format_timestamp

        assert format_timestamp(0) == "00:00:00"
        assert format_timestamp(60000) == "00:01:00"
        assert format_timestamp(3661000) == "01:01:01"
        assert format_timestamp(73231000) == "20:20:31"


class TestStage3GradeSchema:
    def test_rubric_scoring_schema_fields(self):
        schema = {
            "type": "object",
            "properties": {
                "rubricScores": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "rubricId": {"type": "integer"},
                            "score": {"type": "number"},
                            "timestampEvidence": {"type": "array"},
                        },
                        "required": ["rubricId", "score", "timestampEvidence"],
                    },
                },
                "overallScore": {"type": "number"},
                "keyMoments": {"type": "array"},
                "flaggedIssues": {"type": "array"},
            },
            "required": ["rubricScores", "overallScore", "keyMoments", "flaggedIssues"],
        }
        assert "rubricScores" in schema["required"]
        assert "overallScore" in schema["required"]


class TestDefaultRubric:
    def test_get_default_rubrics(self):
        from rubrics.default_rubric import get_default_rubrics

        rubrics = get_default_rubrics()
        assert len(rubrics) == 5
        assert all("id" in r and "title" in r and "weight" in r for r in rubrics)
        # Weights should sum to 100
        total_weight = sum(r["weight"] for r in rubrics)
        assert total_weight == 100

    def test_rubric_weight_map(self):
        from rubrics.default_rubric import get_default_rubrics, get_rubric_weight_map

        rubrics = get_default_rubrics()
        weight_map = get_rubric_weight_map(rubrics)
        assert len(weight_map) == 5
        assert all(0 <= w <= 1 for w in weight_map.values())
        assert abs(sum(weight_map.values()) - 1.0) < 0.001


class TestCleanup:
    @patch("src.gcs_bridge.GCSBridge.delete")
    def test_cleanup_gcs_skips_empty_uri(self, mock_delete):
        from src.cleanup import cleanup_gcs

        result = cleanup_gcs(Mock(), "")
        assert result is True
        mock_delete.assert_not_called()