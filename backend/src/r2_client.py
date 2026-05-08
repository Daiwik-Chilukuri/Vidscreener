"""boto3-based client for Cloudflare R2 (S3-compatible object storage)."""

import io
import boto3
from botocore.config import Config as BotoConfig
from typing import Optional, Generator

from config import CloudflareConfig


class R2Client:
    """S3-compatible client for Cloudflare R2 using boto3."""

    def __init__(self, config: CloudflareConfig):
        self.config = config

        # boto3 S3-compatible configuration for Cloudflare R2
        self.s3_client = boto3.Session(
            aws_access_key_id=config.r2_access_key_id,
            aws_secret_access_key=config.r2_secret_access_key,
            region_name="auto",
        ).client(
            "s3",
            endpoint_url=f"https://{config.r2_account_id}.r2.cloudflarestorage.com",
            config=BotoConfig(
                s3={"addressing_style": "path"},
                retries={"max_attempts": 3, "mode": "standard"},
            ),
        )
        self.bucket_name = config.r2_bucket_name

    def stream_file(self, r2_key: str) -> io.BytesIO:
        """
        Stream a file from R2 into memory.
        Returns a BytesIO buffer — caller reads .read() or .seek(0).
        """
        buffer = io.BytesIO()
        self.s3_client.download_fileobj(self.bucket_name, r2_key, buffer)
        buffer.seek(0)
        return buffer

    def stream_file_in_chunks(self, r2_key: str, chunk_size: int = 8 * 1024 * 1024) -> Generator[bytes, None, None]:
        """
        Stream a file from R2 in chunks (generator).
        Yields raw bytes chunks — useful for large files.
        """
        response = self.s3_client.get_object(Bucket=self.bucket_name, Key=r2_key, ResponseContentDecoderMode="-identity")
        for chunk in response["Body"].iter_chunks(chunk_size=chunk_size):
            yield chunk

    def file_exists(self, r2_key: str) -> bool:
        """Check if an object exists in R2."""
        try:
            self.s3_client.head_object(Bucket=self.bucket_name, Key=r2_key)
            return True
        except self.s3_client.exceptions.ClientError:
            return False

    def get_file_size(self, r2_key: str) -> Optional[int]:
        """Get the file size in bytes."""
        try:
            response = self.s3_client.head_object(Bucket=self.bucket_name, Key=r2_key)
            return response["ContentLength"]
        except self.s3_client.exceptions.ClientError:
            return None