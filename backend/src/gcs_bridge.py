"""GCS Bridge: stream video from R2 and upload to Google Cloud Storage."""

import io
import uuid
from typing import Optional

from google.cloud import storage

from config import GCPConfig, CloudflareConfig
from src.r2_client import R2Client


class GCSBridge:
    """Uploads files from Cloudflare R2 to a temporary GCS bucket."""

    def __init__(self, gcp_config: GCPConfig, r2_client: R2Client):
        self.gcp = gcp_config
        self.r2 = r2_client
        self.gcs_client = storage.Client(project=gcp_config.project_id)
        self.bucket = self.gcs_client.bucket(gcp_config.gcs_temp_bucket)

    def upload_video_from_r2(self, r2_key: str) -> str:
        """
        Stream a video file from Cloudflare R2 and upload to GCS.
        Returns the gs:// URI of the uploaded file.
        """
        # Generate a unique object name to avoid collisions
        object_name = f"temp-uploads/{uuid.uuid4()}/{r2_key.split('/')[-1]}"

        # Stream from R2
        buffer = self.r2.stream_file(r2_key)
        file_size = buffer.getbuffer().nbytes

        # Upload to GCS
        blob = self.bucket.blob(object_name)
        blob.upload_from_file(buffer, size=file_size, content_type="video/mp4")

        return f"gs://{self.gcp.gcs_temp_bucket}/{object_name}"

    def upload_bytes(self, data: bytes, object_name: str, content_type: str = "application/octet-stream") -> str:
        """Upload raw bytes directly to GCS."""
        blob = self.bucket.blob(object_name)
        blob.upload_from_string(data, content_type=content_type)
        return f"gs://{self.gcp.gcs_temp_bucket}/{object_name}"

    def delete(self, gs_uri: str) -> bool:
        """
        Delete an object from GCS given a gs:// URI.
        Returns True if deleted, False if not found.
        """
        # Parse gs://bucket/path
        parts = gs_uri.replace("gs://", "").split("/", 1)
        if len(parts) != 2:
            raise ValueError(f"Invalid GCS URI: {gs_uri}")

        bucket_name, object_name = parts[0], parts[1]
        bucket = self.gcs_client.bucket(bucket_name)
        blob = bucket.blob(object_name)

        try:
            blob.delete()
            return True
        except Exception:
            return False

    def object_exists(self, gs_uri: str) -> bool:
        """Check if an object exists in GCS."""
        parts = gs_uri.replace("gs://", "").split("/", 1)
        if len(parts) != 2:
            return False
        bucket_name, object_name = parts[0], parts[1]
        blob = self.gcs_client.bucket(bucket_name).blob(object_name)
        return blob.exists()