// Pipeline Orchestrator - Handles Stage 1 + Stage 2 chaining and status tracking

import * as schema from "../../db/schema";
import { eq } from "drizzle-orm";
import type { Env } from "../index";
import type {
  Stage1Input,
  Stage2Input,
  Stage1Output,
  Stage2Output,
  PipelineMessage,
  PipelineStatus,
  AIReviewJson,
} from "../ai/types";
import { runStage1 } from "../ai/stage1";
import { runStage2 } from "../ai/stage2";

// Queue consumer - handles messages from the pipeline queue
export async function handlePipelineQueueMessage(
  message: PipelineMessage,
  env: Env,
  db: any
): Promise<void> {
  console.log(`[queue] handling message type=${message.type}`);
  try {
    switch (message.type) {
      case "process_submission":
        await processSubmissionPipeline(message.submissionId!, message.attachmentId!, env, db);
        break;
      case "retry_stage1":
        await retryStage1(message.videoAttachmentId!, env, db);
        break;
      case "retry_stage2":
        await retryStage2(message.videoAttachmentId!, env, db);
        break;
    }
    console.log(`[queue] message type=${message.type} handled successfully`);
  } catch (err) {
    console.error(`[queue] message type=${message.type} failed:`, err);
    throw err;
  }
}

export async function processSubmissionPipeline(
  submissionId: number,
  attachmentId: number,
  env: Env,
  db: any
): Promise<void> {
  // Get submission and attachment info
  const submissionRows = await db
    .select()
    .from(schema.projectFormSubmissions)
    .where(eq(schema.projectFormSubmissions.id, submissionId));
  if (submissionRows.length === 0) {
    throw new Error(`Submission not found: ${submissionId}`);
  }
  const submission = submissionRows[0];

  // Get all attachments for this submission
  const attachments = await db
    .select()
    .from(schema.projectFormSubmissionAttachments)
    .where(eq(schema.projectFormSubmissionAttachments.submissionId, submissionId));

  // Find the video attachment
  const videoAttachment = attachments.find((a: any) => a.attachmentType === "video");
  if (!videoAttachment) {
    throw new Error("No video attachment found in submission");
  }

  // Get project rubrics
  const rubrics = await db
    .select()
    .from(schema.projectRubrics)
    .where(eq(schema.projectRubrics.projectId, submission.projectId));

  // Get form config for field info
  const formRows = await db
    .select()
    .from(schema.projectForms)
    .where(eq(schema.projectForms.projectId, submission.projectId));
  const formFields = formRows[0]?.fieldsJson ? JSON.parse(formRows[0].fieldsJson) : [];
  const submittedFields = submission.fieldsJson ? JSON.parse(submission.fieldsJson) : {};

  // Create pipeline stages record (idempotent — reuse existing record for this attachment)
  const existingStages = await db
    .select()
    .from(schema.projectVideoReviewStages)
    .where(eq(schema.projectVideoReviewStages.videoAttachmentId, videoAttachment.id));
  let stageRecord: any;
  if (existingStages.length > 0) {
    stageRecord = existingStages[0];
    console.log(`[pipeline] existing stage record found: id=${stageRecord.id}, stage1Status=${stageRecord.stage1Status}, stage2Status=${stageRecord.stage2Status}`);
    if (stageRecord.stage1Status === "completed" && stageRecord.stage2Status === "completed") {
      console.log(`[pipeline] pipeline already fully completed, skipping`);
      return;
    }
    // Force restart: update to running, clear errors
    await db
      .update(schema.projectVideoReviewStages)
      .set({ stage1Status: "running", stage1Error: null, stage2Status: "pending", stage2Error: null })
      .where(eq(schema.projectVideoReviewStages.id, stageRecord.id));
    console.log(`[pipeline] restarted stage record id=${stageRecord.id}`);
  } else {
    console.log(`[pipeline] creating new stage record for attachment=${videoAttachment.id}`);
    [stageRecord] = await db
      .insert(schema.projectVideoReviewStages)
      .values({
        videoAttachmentId: videoAttachment.id,
        stage1Status: "running",
        stage2Status: "pending",
      })
      .returning();
    console.log(`[pipeline] stage record created: id=${stageRecord.id}`);
  }

  // Update attachment pipeline status
  await db
    .update(schema.projectFormSubmissionAttachments)
    .set({ pipelineStatus: "stage1" })
    .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachment.id));

  // Prepare Stage 1 input
  const stage1Input: Stage1Input = {
    projectId: submission.projectId,
    submissionId,
    attachmentId,
    videoAttachmentId: videoAttachment.id,
    attachments: attachments.map((a: any) => ({
      id: a.id,
      r2Key: a.r2Key,
      fileName: a.fileName,
      mimeType: a.mimeType,
      attachmentType: a.attachmentType,
      fileSize: a.fileSize,
    })),
    formFields,
    submittedFields,
    rubrics: rubrics.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      weight: r.weight,
    })),
  };

  // Run Stage 1
  let stage1Output: Stage1Output;
  try {
    console.log(`[pipeline] running stage 1 for attachment=${videoAttachment.id}`);
    stage1Output = await runStage1(stage1Input, env);
    console.log(`[pipeline] stage 1 completed for attachment=${videoAttachment.id}`);

    // Update stage 1 status
    await db
      .update(schema.projectVideoReviewStages)
      .set({
        stage1Status: "completed",
        stage1Output: JSON.stringify(stage1Output),
        stage1CompletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.projectVideoReviewStages.id, stageRecord.id));
  } catch (error) {
    console.error(`[pipeline] stage 1 failed for attachment=${videoAttachment.id}:`, error);
    await db
      .update(schema.projectVideoReviewStages)
      .set({
        stage1Status: "failed",
        stage1Error: error instanceof Error ? error.message : String(error),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.projectVideoReviewStages.id, stageRecord.id));

    await db
      .update(schema.projectFormSubmissionAttachments)
      .set({ pipelineStatus: "failed" })
      .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachment.id));
    return;
  }

  // Update attachment status for stage 2
  await db
    .update(schema.projectFormSubmissionAttachments)
    .set({ pipelineStatus: "stage2" })
    .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachment.id));

  // Prepare Stage 2 input
  const stage2Input: Stage2Input = {
    projectId: submission.projectId,
    attachmentId: videoAttachment.id,
    videoR2Key: videoAttachment.r2Key,
    stage1Context: stage1Output,
    rubrics: rubrics.map((r: any) => ({
      id: r.id,
      title: r.title,
      description: r.description,
      weight: r.weight,
    })),
  };

  // Run Stage 2
  let stage2Output: Stage2Output;
  try {
    stage2Output = await runStage2(stage2Input, env);

    // Update stage 2 status
    await db
      .update(schema.projectVideoReviewStages)
      .set({
        stage2Status: "completed",
        stage2Output: JSON.stringify(stage2Output),
        stage2CompletedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.projectVideoReviewStages.id, stageRecord.id));
  } catch (error) {
    await db
      .update(schema.projectVideoReviewStages)
      .set({
        stage2Status: "failed",
        stage2Error: error instanceof Error ? error.message : String(error),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachment.id));
    return;
  }

  // Build and store final AI review JSON
  const aiReviewJson: AIReviewJson = {
    stage1: {
      videoTranscript: stage1Output.videoTranscript,
      extractedDocuments: stage1Output.extractedDocuments,
      videoPreScreening: stage1Output.videoPreScreening,
      completedAt: new Date().toISOString(),
    },
    stage2: {
      rubricScores: stage2Output.rubricScores,
      overallScore: stage2Output.overallScore,
      confidenceTimeline: stage2Output.confidenceTimeline,
      keyMoments: stage2Output.keyMoments,
      completedAt: new Date().toISOString(),
    },
    pipelineVersion: "1.0",
    modelUsed: stage1Output.documentProcessingMetadata.modelVersion,
    processingTimestamps: {
      stage1StartedAt: stage1Output.documentProcessingMetadata
        ? new Date(Date.now() - stage1Output.documentProcessingMetadata.processingTimeMs).toISOString()
        : new Date().toISOString(),
      stage1CompletedAt: new Date().toISOString(),
      stage2StartedAt: new Date().toISOString(),
      stage2CompletedAt: new Date().toISOString(),
    },
  };

  // Find or create video review record with AI data
  let reviewRows = await db
    .select()
    .from(schema.projectVideoReviews)
    .where(eq(schema.projectVideoReviews.videoAttachmentId, videoAttachment.id));

  if (reviewRows.length === 0) {
    // Create new review record with AI data
    await db.insert(schema.projectVideoReviews).values({
      videoAttachmentId: videoAttachment.id,
      projectId: submission.projectId,
      evaluatorId: 1, // System evaluator
      rubricBreakdownJson: JSON.stringify([]),
      aiReviewJson: JSON.stringify(aiReviewJson),
    });
  } else {
    // Update existing review with AI data
    await db
      .update(schema.projectVideoReviews)
      .set({
        aiReviewJson: JSON.stringify(aiReviewJson),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.projectVideoReviews.videoAttachmentId, videoAttachment.id));
  }

  // Update attachment status
  await db
    .update(schema.projectFormSubmissionAttachments)
    .set({ pipelineStatus: "completed" })
    .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachment.id));
}

export async function retryStage1(
  videoAttachmentId: number,
  env: Env,
  db: any
): Promise<void> {
  // Get existing stage record
  const stageRows = await db
    .select()
    .from(schema.projectVideoReviewStages)
    .where(eq(schema.projectVideoReviewStages.videoAttachmentId, videoAttachmentId));

  if (stageRows.length === 0) {
    throw new Error(`Pipeline stages record not found for attachment: ${videoAttachmentId}`);
  }

  // Reset stage 1 status and retry
  await db
    .update(schema.projectVideoReviewStages)
    .set({
      stage1Status: "running",
      stage1Error: null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.projectVideoReviewStages.id, stageRows[0].id));
}

export async function retryStage2(
  videoAttachmentId: number,
  env: Env,
  db: any
): Promise<void> {
  // Get existing stage record
  const stageRows = await db
    .select()
    .from(schema.projectVideoReviewStages)
    .where(eq(schema.projectVideoReviewStages.videoAttachmentId, videoAttachmentId));

  if (stageRows.length === 0) {
    throw new Error(`Pipeline stages record not found for attachment: ${videoAttachmentId}`);
  }

  // Reset stage 2 status for retry
  await db
    .update(schema.projectVideoReviewStages)
    .set({
      stage2Status: "running",
      stage2Error: null,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(schema.projectVideoReviewStages.id, stageRows[0].id));
}

export async function getPipelineStatus(
  videoAttachmentId: number,
  db: any
): Promise<PipelineStatus> {
  // Get attachment pipeline status
  const attachmentRows = await db
    .select()
    .from(schema.projectFormSubmissionAttachments)
    .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachmentId));

  if (attachmentRows.length === 0) {
    throw new Error(`Attachment not found: ${videoAttachmentId}`);
  }

  const attachment = attachmentRows[0];

  // Get stage record if exists
  const stageRows = await db
    .select()
    .from(schema.projectVideoReviewStages)
    .where(eq(schema.projectVideoReviewStages.videoAttachmentId, videoAttachmentId));

  if (stageRows.length === 0) {
    return {
      pipelineStatus: attachment.pipelineStatus as PipelineStatus["pipelineStatus"] || "pending",
    };
  }

  const stage = stageRows[0];
  return {
    pipelineStatus: attachment.pipelineStatus as PipelineStatus["pipelineStatus"] || "pending",
    stage1Status: stage.stage1Status as PipelineStatus["stage1Status"],
    stage2Status: stage.stage2Status as PipelineStatus["stage2Status"],
    stage1Error: stage.stage1Error || undefined,
    stage2Error: stage.stage2Error || undefined,
    completedAt: stage.stage2CompletedAt || undefined,
  };
}

export async function triggerPipeline(
  submissionId: number,
  attachmentId: number,
  env: Env
): Promise<void> {
  const message: PipelineMessage = {
    type: "process_submission",
    submissionId,
    attachmentId,
  };

  await env.PIPELINE_QUEUE.send(message);
}
