// AI Pipeline Types for VidScreener

export interface DocumentKeyPoint {
  text: string;
  fieldKey: string;
  relevanceScore: number;
}

export interface ComplianceFlag {
  type: "audio_issue" | "missing_demo" | "compliance_violation" | "language_unsupported" | "other";
  severity: "warning" | "error";
  description: string;
  timestamp?: string;
}

export interface ExtractedDocument {
  documentId: string;
  attachmentId: number;
  fileName: string;
  mimeType: string;
  extractedContent: {
    textContent?: string;
    summary?: string;
    keyInformation: DocumentKeyPoint[];
    language?: string;
    complianceFlags: ComplianceFlag[];
  };
}

export interface VideoIssue {
  type: "audio_quality" | "missing_demo" | "compliance_flag" | "submission_problem" | "other";
  severity: "low" | "medium" | "high";
  description: string;
  timestampStart?: string;
  timestampEnd?: string;
  confidence: number;
}

export interface VideoPreScreening {
  issues: VideoIssue[];
  summaryFlags: string[];
  recommendation: "process" | "flag_for_review" | "reject";
}

export interface Stage1Output {
  videoTranscript: string;
  extractedDocuments: ExtractedDocument[];
  videoPreScreening: VideoPreScreening;
  documentProcessingMetadata: {
    documentsProcessed: number;
    processingTimeMs: number;
    modelVersion: string;
  };
}

export interface TimestampEvidence {
  timestampStart: string;
  timestampEnd: string;
  transcriptSnippet: string;
  claim: string;
  confidence: number;
}

export interface RubricScore {
  rubricId: number;
  rubricTitle: string;
  weight: number;
  scoreRange: { min: number; max: number };
  score: number;
  rawScore?: number;
  justification: string;
  timestampEvidence: TimestampEvidence[];
  confidenceScore: number;
}

export interface ConfidenceDataPoint {
  timestamp: string;
  confidence: number;
  label?: string;
  type: "high_confidence" | "normal" | "low_confidence";
}

export interface KeyMoment {
  timestampStart: string;
  timestampEnd: string;
  label: string;
  type: "strength" | "weakness" | "key_insight" | "demo" | "compliance_concern";
  description: string;
  confidence: number;
}

export interface Stage2Output {
  rubricScores: RubricScore[];
  overallScore: number;
  confidenceTimeline: ConfidenceDataPoint[];
  keyMoments: KeyMoment[];
  processingMetadata: {
    videoSegmentsAnalyzed: number;
    processingTimeMs: number;
    modelVersion: string;
  };
}

export interface AIReviewJson {
  stage1: {
    videoTranscript: string;
    extractedDocuments: ExtractedDocument[];
    videoPreScreening: VideoPreScreening;
    completedAt: string;
  };
  stage2: {
    rubricScores: RubricScore[];
    overallScore: number;
    confidenceTimeline: ConfidenceDataPoint[];
    keyMoments: KeyMoment[];
    completedAt: string;
  };
  pipelineVersion: "1.0";
  modelUsed: string;
  processingTimestamps: {
    stage1StartedAt: string;
    stage1CompletedAt: string;
    stage2StartedAt: string;
    stage2CompletedAt: string;
  };
}

export interface Stage1Input {
  projectId: number;
  submissionId: number;
  attachmentId: number;
  videoAttachmentId: number;
  attachments: {
    id: number;
    r2Key: string;
    fileName: string;
    mimeType: string;
    attachmentType: string;
    fileSize: number;
  }[];
  formFields: {
    key: string;
    label: string;
    type: string;
    required?: boolean;
  }[];
  submittedFields: Record<string, unknown>;
  rubrics: {
    id: number;
    title: string;
    description: string;
    weight: number;
  }[];
}

export interface Stage2Input {
  projectId: number;
  attachmentId: number;
  videoR2Key: string;
  videoDuration?: number;
  stage1Context: Stage1Output;
  rubrics: {
    id: number;
    title: string;
    description: string;
    weight: number;
    scoreRange?: { min: number; max: number };
  }[];
}

export interface PipelineMessage {
  type: "process_submission" | "retry_stage1" | "retry_stage2";
  submissionId?: number;
  attachmentId?: number;
  videoAttachmentId?: number;
  projectId?: number;
  retryCount?: number;
}

export interface PipelineStatus {
  pipelineStatus: "pending" | "stage1" | "stage2" | "completed" | "failed";
  stage1Status?: "pending" | "running" | "completed" | "failed";
  stage2Status?: "pending" | "running" | "completed" | "failed";
  error?: string;
  stage1Error?: string;
  stage2Error?: string;
  completedAt?: string;
}
