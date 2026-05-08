"""Langfuse observability setup with nested traces, spans, and generations."""

import os
from typing import Any, Dict, Optional
from contextlib import contextmanager

# Import langfuse - lazily to avoid crashes when not configured
try:
    from langfuse import Langfuse
    _langfuse = Langfuse(
        public_key=os.environ.get("LANGFUSE_PUBLIC_KEY", ""),
        secret_key=os.environ.get("LANGFUSE_SECRET_KEY", ""),
        host=os.environ.get("LANGFUSE_HOST", "https://cloud.langfuse.com"),
    )
    _langfuse_available = True
except Exception:
    _langfuse = None
    _langfuse_available = False


class LangfuseSpanWrapper:
    """Wraps a Langfuse StatefulSpanClient to support context manager protocol."""

    def __init__(self, span):
        self._span = span

    def __enter__(self):
        return self

    def __exit__(self, *args):
        self._span.end()

    def update(self, **kwargs):
        self._span.update(**kwargs)

    def event(self, name: str, metadata: Optional[Dict[str, Any]] = None):
        """Log an event within this span."""
        self._span.event(name=name, metadata=metadata or {})


@contextmanager
def create_span(name: str, attributes: Optional[Dict[str, Any]] = None):
    """Create a Langfuse span context manager (no-op if Langfuse not configured)."""
    if not _langfuse_available:
        yield None
        return
    span = _langfuse.span(name=name, attributes=attributes or {})
    try:
        yield LangfuseSpanWrapper(span)
    finally:
        span.end()


def create_generation(
    name: str,
    input_data: Any,
    output_data: Any,
    model: Optional[str] = None,
    usage: Optional[Dict[str, int]] = None,
    latency_ms: Optional[float] = None,
    metadata: Optional[Dict[str, Any]] = None,
):
    """Log a generation (LLM call) to Langfuse (no-op if not configured)."""
    if not _langfuse_available:
        return
    generation_kwargs: Dict[str, Any] = {
        "name": name,
        "input": str(input_data)[:2000],
        "output": str(output_data)[:2000],
        "metadata": metadata or {},
    }
    if model:
        generation_kwargs["model"] = model
    if usage:
        generation_kwargs["usage"] = usage
    if latency_ms is not None:
        generation_kwargs["latency_ms"] = latency_ms
    _langfuse.generation(**generation_kwargs)


def log_trace_event(event: str, attributes: Optional[Dict[str, Any]] = None):
    """Log a named event to the current span."""
    if not _langfuse_available:
        return
    # Span is not directly accessible in this utility, skip for now
    pass


class PipelineTracer:
    """High-level tracer for the evaluation pipeline with nested span structure."""

    def __init__(self, submission_id: int):
        self.submission_id = submission_id
        self.trace = None
        self.ended = False

    def __enter__(self):
        if _langfuse_available:
            self.trace = _langfuse.trace(
                name=f"evaluate_submission_{self.submission_id}",
                input={"submission_id": self.submission_id},
                metadata={"pipeline": "gcp-vertex-ai", "version": "1.0"},
            )
        else:
            self.trace = None
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.ended or self.trace is None:
            return
        if exc_type:
            self.trace.event(
                name="error",
                level="ERROR",
                status_message=str(exc_val),
                metadata={"error_type": exc_type.__name__},
            )
        self.ended = True

    def start_span(self, name: str, attributes: Optional[Dict[str, Any]] = None):
        """Start a named span within this trace (returns no-op if no trace)."""
        if self.trace is None:
            return NoOpSpan()
        raw_span = self.trace.span(name=name, attributes=attributes or {})
        return LangfuseSpanWrapper(raw_span)

    def end_span(self, span, output: Any = None):
        """End a span with optional output data."""
        if span is None or isinstance(span, NoOpSpan):
            return
        if output is not None:
            span.update(output=output)
        span.end()


class NoOpSpan:
    """A no-op span returned when Langfuse is not available."""

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def update(self, **kwargs):
        pass

    def event(self, *args, **kwargs):
        pass

    def end(self, *args, **kwargs):
        pass