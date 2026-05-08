"""Output JSON schema definitions matching the TypeScript AIReviewJson interface."""

from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any


@dataclass
class DocumentKeyPoint:
    text: str
    fieldKey: str
    relevanceScore: float


@dataclass
class ComplianceFlag:
    type: str  # "audio_issue" | "missing_demo" | "compliance_violation" | "language_unsupported" | "other"
    severity: str  # "warning" | "error"
    description: str
    timestamp: Optional[str] = None


@dataclass
class ExtractedDocument:
    documentId: str
    attachmentId: int
    fileName: str
    mimeType: str
    extractedContent: Dict[str, Any]


@dataclass
class VideoIssue:
    type: str  # "audio_quality" | "missing_demo" | "compliance_flag" | "submission_problem" | "other"
    severity: str  # "low" | "medium" | "high"
    description: str
    timestampStart: Optional[str] = None
    timestampEnd: Optional[str] = None
    confidence: float = 0.0


@dataclass
class VideoPreScreening:
    issues: List[VideoIssue]
    summaryFlags: List[str]
    recommendation: str  # "process" | "flag_for_review" | "reject"


@dataclass
class DocumentProcessingMetadata:
    documentsProcessed: int
    processingTimeMs: int
    modelVersion: str


@dataclass
class Stage1Output:
    videoTranscript: str
    extractedDocuments: List[ExtractedDocument]
    videoPreScreening: VideoPreScreening
    documentProcessingMetadata: DocumentProcessingMetadata


@dataclass
class TimestampEvidence:
    timestampStart: str
    timestampEnd: str
    transcriptSnippet: str
    claim: str
    confidence: float


@dataclass
class RubricScore:
    rubricId: int
    rubricTitle: str
    weight: int
    scoreRange: Dict[str, int]  # {"min": 1, "max": 10}
    score: float
    rawScore: Optional[float] = None
    justification: str = ""
    timestampEvidence: List[TimestampEvidence] = field(default_factory=list)
    confidenceScore: float = 0.0


@dataclass
class ConfidenceDataPoint:
    timestamp: str
    confidence: float
    label: Optional[str] = None
    type: str = "normal"  # "high_confidence" | "normal" | "low_confidence"


@dataclass
class KeyMoment:
    timestampStart: str
    timestampEnd: str
    label: str
    type: str  # "strength" | "weakness" | "key_insight" | "demo" | "compliance_concern"
    description: str
    confidence: float


@dataclass
class ProcessingMetadata:
    videoSegmentsAnalyzed: int
    processingTimeMs: int
    modelVersion: str


@dataclass
class Stage2Output:
    rubricScores: List[RubricScore]
    overallScore: float
    confidenceTimeline: List[ConfidenceDataPoint]
    keyMoments: List[KeyMoment]
    processingMetadata: ProcessingMetadata


@dataclass
class ProcessingTimestamps:
    stage1StartedAt: str
    stage1CompletedAt: str
    stage2StartedAt: str
    stage2CompletedAt: str


@dataclass
class AIReviewJson:
    """Final output schema matching the TypeScript AIReviewJson interface."""

    stage1: Dict[str, Any]  # Stage1Output serialized
    stage2: Dict[str, Any]  # Stage2Output serialized
    pipelineVersion: str = "1.0"
    modelUsed: str = ""
    processingTimestamps: Dict[str, str] = field(default_factory=dict)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "stage1": self.stage1,
            "stage2": self.stage2,
            "pipelineVersion": self.pipelineVersion,
            "modelUsed": self.modelUsed,
            "processingTimestamps": self.processingTimestamps,
        }


def make_stage1_output(
    transcript: str,
    extracted_docs: List[Dict[str, Any]],
    pre_screening_issues: List[Dict[str, Any]],
    summary_flags: List[str],
    recommendation: str,
    docs_processed: int,
    processing_time_ms: int,
    model_version: str,
) -> Dict[str, Any]:
    """Build a Stage1 output dict matching the TypeScript schema."""
    return {
        "videoTranscript": transcript,
        "extractedDocuments": extracted_docs,
        "videoPreScreening": {
            "issues": pre_screening_issues,
            "summaryFlags": summary_flags,
            "recommendation": recommendation,
        },
        "documentProcessingMetadata": {
            "documentsProcessed": docs_processed,
            "processingTimeMs": processing_time_ms,
            "modelVersion": model_version,
        },
    }


def make_stage2_output(
    rubric_scores: List[Dict[str, Any]],
    overall_score: float,
    confidence_timeline: List[Dict[str, Any]],
    key_moments: List[Dict[str, Any]],
    video_segments: int,
    processing_time_ms: int,
    model_version: str,
) -> Dict[str, Any]:
    """Build a Stage2 output dict matching the TypeScript schema."""
    return {
        "rubricScores": rubric_scores,
        "overallScore": overall_score,
        "confidenceTimeline": confidence_timeline,
        "keyMoments": key_moments,
        "processingMetadata": {
            "videoSegmentsAnalyzed": video_segments,
            "processingTimeMs": processing_time_ms,
            "modelVersion": model_version,
        },
    }