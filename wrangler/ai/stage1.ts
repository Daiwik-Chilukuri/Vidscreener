// Stage 1: Document Extraction & Video Pre-Screening + Transcription
// Extracts key information from supporting documents, transcribes video, and performs first-pass video screening

import type { Env } from "../index";
import type { Stage1Input, Stage1Output, ExtractedDocument, VideoPreScreening, VideoIssue } from "./types";
import { chatCompletion, chatCompletionWithVideo, buildSystemMessage, buildUserMessage, getModelName, type ThinkingLevel } from "./client";
import { STAGE1_SYSTEM_PROMPT, buildStage1UserPrompt } from "./prompts";

const THINKING_LEVEL: ThinkingLevel = "high";

export async function runStage1(input: Stage1Input, env: Env): Promise<Stage1Output> {
  const startTime = Date.now();
  const modelName = getModelName(env);

  // Extract text content from document attachments (PDFs, images via R2)
  const nonVideoAttachments = input.attachments.filter((a) => a.attachmentType !== "video");
  const videoAttachment = input.attachments.find((a) => a.attachmentType === "video");

  const attachmentsWithContent = await Promise.all(
    nonVideoAttachments.map(async (attachment) => {
      try {
        const object = await env.BUCKET.get(attachment.r2Key);
        if (!object) {
          return { ...attachment, textContent: undefined, attachmentType: attachment.attachmentType };
        }

        const fileSizeMB = attachment.fileSize / (1024 * 1024);
        return {
          ...attachment,
          textContent: `[File: ${attachment.fileName} (${attachment.mimeType}, ${fileSizeMB.toFixed(2)} MB)]`,
          attachmentType: attachment.attachmentType,
        };
      } catch (error) {
        return {
          ...attachment,
          textContent: `[File: ${attachment.fileName} - unable to read content]`,
          attachmentType: attachment.attachmentType,
        };
      }
    })
  );

  // Step 1: Transcribe video using Gemini with video input
  let videoTranscript = "";
  if (videoAttachment) {
    try {
      const videoObject = await env.BUCKET.get(videoAttachment.r2Key);
      if (videoObject) {
        const videoBuffer = await videoObject.arrayBuffer();
        const videoBase64 = await arrayBufferToBase64(videoBuffer);

        // Gemini can process video directly - use ThinkingLevel.HIGH for thorough analysis
        const transcriptionPrompt = `Please transcribe this video. For each segment, provide:
1. The timestamp range
2. A brief summary of what is said/shown
3. Any notable events (demo, presentation, etc.)

Format your response as a transcript with timestamps. Be thorough and include all spoken content.`;

        videoTranscript = await chatCompletionWithVideo(
          env,
          {
            inlineData: {
              data: videoBase64,
              mimeType: videoAttachment.mimeType || "video/mp4",
            },
          },
          transcriptionPrompt,
          { thinkingLevel: THINKING_LEVEL },
        );
      }
    } catch (videoError) {
      console.error("Video transcription failed:", videoError);
      videoTranscript = "[Video transcription unavailable - please review video directly]";
    }
  }

  // Step 2: Document extraction and video pre-screening
  const systemMsg = buildSystemMessage(STAGE1_SYSTEM_PROMPT);
  const userMsg = buildUserMessage(
    buildStage1UserPrompt({
      attachments: attachmentsWithContent,
      formFields: input.formFields,
      submittedFields: input.submittedFields,
      videoMetadata: videoAttachment
        ? {
            fileSize: videoAttachment.fileSize,
            mimeType: videoAttachment.mimeType,
          }
        : undefined,
    })
  );

  // Call Gemini for Stage 1 analysis (document extraction + pre-screening)
  // Use ThinkingLevel.HIGH for thorough analysis
  const response = await chatCompletion(
    env,
    [systemMsg, userMsg],
    {
      temperature: 0.3,
      maxTokens: 8192,
      thinkingLevel: THINKING_LEVEL,
    }
  );

  // Parse the JSON response
  let parsedResponse: {
    videoTranscript?: string;
    extractedDocuments?: ExtractedDocument[];
    videoPreScreening?: VideoPreScreening;
  };

  try {
    // Try to extract JSON from response (handle potential markdown code blocks)
    const jsonMatch = response.match(/```json\n?([\s\S]*?)\n?```|(\{[\s\S]*\})/);
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[2];
      parsedResponse = JSON.parse(jsonStr);
    } else {
      parsedResponse = JSON.parse(response);
    }
  } catch (parseError) {
    // If parsing fails, create a minimal response
    parsedResponse = {
      videoTranscript: videoTranscript || "[Transcript extraction failed]",
      extractedDocuments: attachmentsWithContent.map((att) => ({
        documentId: `doc-${att.id}`,
        attachmentId: att.id,
        fileName: att.fileName,
        mimeType: att.mimeType,
        extractedContent: {
          textContent: att.textContent,
          summary: "Unable to extract summary",
          keyInformation: [],
          complianceFlags: [],
        },
      })),
      videoPreScreening: {
        issues: [],
        summaryFlags: ["parsing_error"],
        recommendation: "flag_for_review",
      },
    };
  }

  // Ensure we have valid structures
  const extractedDocuments: ExtractedDocument[] = parsedResponse.extractedDocuments || [];
  const videoPreScreening: VideoPreScreening = parsedResponse.videoPreScreening || {
    issues: [],
    summaryFlags: [],
    recommendation: "process",
  };

  // Use the transcribed video transcript from Stage 1
  const finalVideoTranscript = parsedResponse.videoTranscript || videoTranscript || "[No transcript available]";

  return {
    videoTranscript: finalVideoTranscript,
    extractedDocuments,
    videoPreScreening,
    documentProcessingMetadata: {
      documentsProcessed: attachmentsWithContent.length,
      processingTimeMs: Date.now() - startTime,
      modelVersion: modelName,
    },
  };
}

export function validateStage1Input(input: unknown): input is Stage1Input {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return (
    typeof obj.projectId === "number" &&
    typeof obj.submissionId === "number" &&
    typeof obj.attachmentId === "number" &&
    Array.isArray(obj.attachments) &&
    Array.isArray(obj.formFields)
  );
}

async function arrayBufferToBase64(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}
