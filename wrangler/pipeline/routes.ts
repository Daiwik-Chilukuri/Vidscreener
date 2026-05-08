// Pipeline Route Handlers - HTTP endpoints for pipeline operations

import { getCorsHeaders } from "../utils/cors";
import * as schema from "../../db/schema";
import { eq } from "drizzle-orm";
import type { Env } from "../index";
import { getPipelineStatus, triggerPipeline, processSubmissionPipeline } from "./handler";
import { getUserWithRole } from "../utils/user";

function json(data: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handlePipelineProcess(
  req: Request,
  env: Env,
  db: any,
  submissionId: number
) {
  const corsHeaders = getCorsHeaders(req, env);

  try {
    // Get submission to find video attachment
    const submissionRows = await db
      .select()
      .from(schema.projectFormSubmissions)
      .where(eq(schema.projectFormSubmissions.id, submissionId));

    if (submissionRows.length === 0) {
      return json({ error: "Submission not found" }, 404, corsHeaders);
    }

    const attachments = await db
      .select()
      .from(schema.projectFormSubmissionAttachments)
      .where(eq(schema.projectFormSubmissionAttachments.submissionId, submissionId));

    const videoAttachment = attachments.find((a: any) => a.attachmentType === "video");
    if (!videoAttachment) {
      return json({ error: "No video attachment found" }, 400, corsHeaders);
    }

    // Check authorization - admin or system
    const user = (req as any).user;
    if (!user || (user.role !== "admin" && user.role !== "system")) {
      return json({ error: "Unauthorized" }, 403, corsHeaders);
    }

    // Send to queue for async processing
    await triggerPipeline(submissionId, videoAttachment.id, env);

    return json(
      {
        success: true,
        message: "Pipeline triggered successfully",
        submissionId,
        videoAttachmentId: videoAttachment.id,
      },
      202,
      corsHeaders
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return json({ error: message }, 500, corsHeaders);
  }
}

export async function handlePipelineStatus(
  req: Request,
  env: Env,
  db: any,
  videoAttachmentId: number
) {
  const corsHeaders = getCorsHeaders(req, env);

  try {
    const status = await getPipelineStatus(videoAttachmentId, db);
    return json(status, 200, corsHeaders);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return json({ error: message }, 500, corsHeaders);
  }
}

export async function handlePipelineTrigger(
  req: Request,
  env: Env,
  db: any,
  videoAttachmentId: number
) {
  const corsHeaders = getCorsHeaders(req, env);

  try {
    const user = await getUserWithRole(req, env, db);
    if (!user || (user.role !== "admin" && user.role !== "system" && user.role !== "evaluator" && user.role !== "reviewer")) {
      return json({ error: "Unauthorized" }, 403, corsHeaders);
    }

    const attachmentRows = await db
      .select()
      .from(schema.projectFormSubmissionAttachments)
      .where(eq(schema.projectFormSubmissionAttachments.id, videoAttachmentId));

    if (attachmentRows.length === 0) {
      return json({ error: "Video not found" }, 404, corsHeaders);
    }

    const attachment = attachmentRows[0];
    if (attachment.attachmentType !== "video") {
      return json({ error: "Not a video attachment" }, 400, corsHeaders);
    }

    const message: any = {
      type: "process_submission",
      submissionId: attachment.submissionId,
      attachmentId: videoAttachmentId,
    };
    await env.PIPELINE_QUEUE.send(message);

    return json(
      { success: true, message: "Added to AI pipeline queue", videoAttachmentId },
      202,
      corsHeaders
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return json({ error: message }, 500, corsHeaders);
  }
}

export async function handlePipelineRetry(
  req: Request,
  env: Env,
  db: any,
  videoAttachmentId: number
) {
  const corsHeaders = getCorsHeaders(req, env);

  try {
    // Check authorization
    const user = (req as any).user;
    if (!user || (user.role !== "admin" && user.role !== "system")) {
      return json({ error: "Unauthorized" }, 403, corsHeaders);
    }

    // Get current status to determine which stage to retry
    const status = await getPipelineStatus(videoAttachmentId, db);

    if (status.stage2Status === "failed" && status.stage1Status === "completed") {
      // Retry stage 2 only
      const message = {
        type: "retry_stage2",
        videoAttachmentId,
      };
      await env.PIPELINE_QUEUE.send(message);
    } else if (status.stage1Status === "failed") {
      // Retry stage 1
      const message = {
        type: "retry_stage1",
        videoAttachmentId,
      };
      await env.PIPELINE_QUEUE.send(message);
    } else {
      return json(
        { error: "No failed stage to retry or pipeline not in retryable state" },
        400,
        corsHeaders
      );
    }

    return json(
      {
        success: true,
        message: "Retry triggered successfully",
        videoAttachmentId,
      },
      202,
      corsHeaders
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return json({ error: message }, 500, corsHeaders);
  }
}

export async function handlePipelineTimeline(
  req: Request,
  env: Env,
  db: any,
  videoAttachmentId: number
) {
  const corsHeaders = getCorsHeaders(req, env);

  try {
    // Get the AI review data
    const reviewRows = await db
      .select()
      .from(schema.projectVideoReviews)
      .where(eq(schema.projectVideoReviews.videoAttachmentId, videoAttachmentId));

    if (reviewRows.length === 0 || !reviewRows[0].aiReviewJson) {
      return json({ error: "AI review not found" }, 404, corsHeaders);
    }

    const aiReview = JSON.parse(reviewRows[0].aiReviewJson);

    return json(
      {
        confidenceTimeline: aiReview.stage2?.confidenceTimeline || [],
        keyMoments: aiReview.stage2?.keyMoments || [],
      },
      200,
      corsHeaders
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Internal server error";
    return json({ error: message }, 500, corsHeaders);
  }
}
