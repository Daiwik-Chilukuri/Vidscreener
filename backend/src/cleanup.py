"""GCS cleanup utilities."""

from src.gcs_bridge import GCSBridge
from src.observability import create_span, create_generation


def cleanup_gcs(gcs_bridge: GCSBridge, gs_uri: str) -> bool:
    """
    Delete the temporary video file from GCS.
    This runs in the `finally` block regardless of pipeline success/failure.

    Returns True if cleanup succeeded, False otherwise.
    """
    if not gs_uri:
        return True

    with create_span("gcs_cleanup", {"uri": gs_uri}) as span:
        try:
            deleted = gcs_bridge.delete(gs_uri)
            create_generation(
                name="gcs_delete",
                input_data={"gs_uri": gs_uri},
                output_data={"deleted": deleted},
                metadata={"source": "cleanup"},
            )
            return deleted
        except Exception as e:
            span.event("cleanup_failed", {"error": str(e), "uri": gs_uri})
            return False