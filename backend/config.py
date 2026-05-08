"""Environment configuration and validation for the GCP Vertex AI pipeline."""

from dataclasses import dataclass
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

import os


@dataclass
class CloudflareConfig:
    account_id: str
    api_token: str
    r2_account_id: str
    r2_access_key_id: str
    r2_secret_access_key: str
    r2_bucket_name: str
    worker_api_base_url: str


@dataclass
class GCPConfig:
    project_id: str
    location: str
    gcs_temp_bucket: str
    vertex_model_stage2: str
    vertex_model_stage3: str


@dataclass
class LangfuseConfig:
    public_key: str
    secret_key: str
    host: str


@dataclass
class Config:
    cf: CloudflareConfig
    gcp: GCPConfig
    langfuse: LangfuseConfig


def _get_env(key: str, default: Optional[str] = None) -> str:
    value = os.environ.get(key, default)
    if value is None:
        raise ValueError(f"Missing required environment variable: {key}")
    return value


def load_config() -> Config:
    cf = CloudflareConfig(
        account_id=_get_env("CF_ACCOUNT_ID"),
        api_token=_get_env("CF_API_TOKEN"),
        r2_account_id=_get_env("R2_ACCOUNT_ID"),
        r2_access_key_id=_get_env("R2_ACCESS_KEY_ID"),
        r2_secret_access_key=_get_env("R2_SECRET_ACCESS_KEY"),
        r2_bucket_name=_get_env("R2_BUCKET_NAME", "vidscreener"),
        worker_api_base_url=_get_env("WORKER_API_BASE_URL"),
    )

    gcp = GCPConfig(
        project_id=_get_env("GCP_PROJECT_ID"),
        location=_get_env("GCP_LOCATION", "us-central1"),
        gcs_temp_bucket=_get_env("GCS_TEMP_BUCKET"),
        vertex_model_stage2=_get_env("VERTEX_AI_MODEL_STAGE2", "gemini-1.5-flash-002"),
        vertex_model_stage3=_get_env("VERTEX_AI_MODEL_STAGE3", "gemini-1.5-pro-002"),
    )

    langfuse = LangfuseConfig(
        public_key=_get_env("LANGFUSE_PUBLIC_KEY"),
        secret_key=_get_env("LANGFUSE_SECRET_KEY"),
        host=_get_env("LANGFUSE_HOST", "https://cloud.langfuse.com"),
    )

    return Config(cf=cf, gcp=gcp, langfuse=langfuse)