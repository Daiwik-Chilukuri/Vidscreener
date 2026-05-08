"""Stage 1: Video Transcription using GCP Cloud Speech-to-Text V2."""

import io
import json
import subprocess
import tempfile
import time
import uuid
from typing import Dict, Any, List

from google.cloud import speech_v2, storage
from google.cloud.speech_v2.types import cloud_speech
from google.api_core import operation

from config import GCPConfig
from src.observability import create_span, create_generation
from src.r2_client import R2Client


def _extract_audio_to_gcs(r2_client: R2Client, r2_key: str, gcp_config: GCPConfig) -> tuple[str, str]:
    """
    Extract audio from a video in R2 to a GCS WAV file.
    Returns (gs_uri, file_size).
    """
    buffer = r2_client.stream_file(r2_key)

    with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as video_file:
        video_file.write(buffer.getvalue())
        video_path = video_file.name

    wav_path = video_path + ".wav"
    result = subprocess.run(
        [
            "ffmpeg", "-y", "-i", video_path,
            "-vn", "-acodec", "pcm_s16le",
            "-sample_rate", "16000",
            "-ac", "1",
            wav_path,
        ],
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {result.stderr}")

    gcs_client = storage.Client(project=gcp_config.project_id)
    bucket = gcs_client.bucket(gcp_config.gcs_temp_bucket)
    audio_object = f"temp-uploads/{uuid.uuid4()}/audio.wav"
    blob = bucket.blob(audio_object)
    blob.upload_from_filename(wav_path, content_type="audio/wav")

    import os
    file_size = os.path.getsize(wav_path)
    os.unlink(video_path)
    os.unlink(wav_path)

    return f"gs://{gcp_config.gcs_temp_bucket}/{audio_object}", file_size


def _download_transcript_from_gcs(gs_uri: str, gcp_config: GCPConfig) -> list:
    """Download and parse transcript JSON from GCS."""
    client = storage.Client(project=gcp_config.project_id)
    bucket_name = gs_uri.replace("gs://", "").split("/")[0]
    object_name = "/".join(gs_uri.replace("gs://", "").split("/")[1:])
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(object_name)
    contents = blob.download_as_text()
    return json.loads(contents)


def transcribe_video(
    gcp_config: GCPConfig,
    gs_uri: str,
    original_file_name: str,
    r2_client: R2Client = None,
    r2_key: str = None,
) -> Dict[str, Any]:
    """
    Transcribe a video stored in GCS using Cloud Speech-to-Text V2.

    For files >10MB, uses batch_recognize() with GCS output.
    For smaller files, uses recognize().

    Returns a dict with:
        - transcript: str (full transcript text)
        - words: list of {word, start_offset, end_offset} dicts
        - audio_detected: bool
    """
    with create_span("stage1_transcription", {"gs_uri": gs_uri, "file": original_file_name}) as span:
        start_time = time.time()
        speech_client = speech_v2.SpeechClient()

        features = cloud_speech.RecognitionFeatures(
            enable_word_time_offsets=True,
            enable_automatic_punctuation=True,
        )

        config = cloud_speech.RecognitionConfig(
            explicit_decoding_config=cloud_speech.ExplicitDecodingConfig(
                encoding=cloud_speech.ExplicitDecodingConfig.AudioEncoding.LINEAR16,
                sample_rate_hertz=16000,
                audio_channel_count=1,
            ),
            model="latest_long",
            language_codes=["en-US"],
            features=features,
        )

        # Use batch_recognize for large file support
        audio_gs_uri = gs_uri
        if r2_client is not None and r2_key is not None:
            audio_gs_uri, audio_size = _extract_audio_to_gcs(r2_client, r2_key, gcp_config)
            gcs_client = storage.Client(project=gcp_config.project_id)
            bucket_name = audio_gs_uri.replace("gs://", "").split("/")[0]
            output_object = f"temp-uploads/{uuid.uuid4()}/transcript.json"

        request = cloud_speech.BatchRecognizeRequest(
            recognizer=f"projects/{gcp_config.project_id}/locations/global/recognizers/_",
            config=config,
            files=[cloud_speech.BatchRecognizeFileMetadata(uri=audio_gs_uri)],
            recognition_output_config=cloud_speech.RecognitionOutputConfig(
                gcs_output_config=cloud_speech.GcsOutputConfig(
                    uri=f"gs://{gcp_config.gcs_temp_bucket}/temp-uploads/{uuid.uuid4()}/",
                ),
            ),
        )

        with create_span("speech_api_call", {}):
            operation = speech_client.batch_recognize(request=request)
            api_latency_ms = (time.time() - start_time) * 1000
            result = operation.result(timeout=600)

        # Get transcript from GCS output
        file_result = list(result.results.values())[0]

        if file_result.error.code != 0:
            raise RuntimeError(f"Speech API error: {file_result.error.message}")

        output_uri = file_result.uri
        transcript_data = _download_transcript_from_gcs(output_uri, gcp_config)

        # GCS output format: {"results": [...]} where each item is a dict or a string
        if isinstance(transcript_data, dict) and "results" in transcript_data:
            transcript_items = transcript_data["results"]
        else:
            transcript_items = transcript_data

        # Parse transcript data
        transcript_parts: List[str] = []
        word_timestamps: List[Dict[str, Any]] = []

        for item in transcript_items:
            if not isinstance(item, dict) or not item.get("alternatives"):
                continue
            alt = item["alternatives"][0]
            transcript_parts.append(alt["transcript"])
            for word_info in alt.get("words", []):
                word_timestamps.append({
                    "word": word_info["word"],
                    "start_offset": word_info["startOffset"],
                    "end_offset": word_info["endOffset"],
                })

        full_transcript = " ".join(transcript_parts)
        audio_detected = len(full_transcript.strip()) > 0

        if not audio_detected:
            transcript_parts = ["[NO AUDIO DETECTED]"]
            word_timestamps = []

        latency_ms = (time.time() - start_time) * 1000

        create_generation(
            name="speech_to_text_v2",
            input_data={"gs_uri": gs_uri, "language": "en-US"},
            output_data={
                "transcript_length": len(full_transcript),
                "word_count": len(word_timestamps),
                "audio_detected": audio_detected,
            },
            model="speech2text_v2",
            latency_ms=int(latency_ms),
            metadata={
                "file_name": original_file_name,
                "api_latency_ms": int(api_latency_ms),
                "num_results": len(transcript_items),
            },
        )

        return {
            "transcript": full_transcript,
            "words": word_timestamps,
            "audio_detected": audio_detected,
            "processing_time_ms": int(latency_ms),
        }


def format_timestamp(offset_ms: int) -> str:
    """Convert milliseconds offset to HH:MM:SS format."""
    total_seconds = offset_ms / 1000
    hours = int(total_seconds // 3600)
    minutes = int((total_seconds % 3600) // 60)
    seconds = int(total_seconds % 60)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d}"