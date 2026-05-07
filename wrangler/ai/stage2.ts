// Stage 2: Video Processing with Rubric Scoring
// Processes video with Stage 1 context and admin rubric, generates timestamp-grounded evidence

import type { Env } from "../index";
import type { Stage2Input, Stage2Output, Stage1Output, RubricScore, ConfidenceDataPoint, KeyMoment } from "./types";
import { chatCompletion, buildSystemMessage, buildUserMessage, getModelName, type ThinkingLevel } from "./client";
import { STAGE2_SYSTEM_PROMPT, buildStage2UserPrompt } from "./prompts";

const THINKING_LEVEL: ThinkingLevel = "high";

export async function runStage2(input: Stage2Input, env: Env): Promise<Stage2Output> {
  const startTime = Date.now();
  const modelName = getModelName(env);

  // Build Stage 1 context string for the prompt
  const stage1Context = buildStage1ContextString(input.stage1Context);

  // Build rubric list for the prompt with score ranges
  const rubricList = input.rubrics
    .map((r) => {
      const range = r.scoreRange ? `${r.scoreRange.min}-${r.scoreRange.max}` : "1-10";
      return `Name: ${r.title} | Description: ${r.description} | Score range: ${range}`;
    })
    .join("\n");

  // Create system prompt with rubric specifics
  const systemPrompt = STAGE2_SYSTEM_PROMPT.replace("{rubrics}", rubricList);

  // Get video transcript from Stage 1 output
  const videoTranscript = input.stage1Context.videoTranscript;

  // Prepare the user prompt with video transcript, stage 1 context, and rubrics
  const userMsg = buildUserMessage(
    buildStage2UserPrompt({
      videoTranscript,
      stage1Context,
      rubrics: input.rubrics,
    })
  );

  // Call Gemini for Stage 2 analysis
  // Use ThinkingLevel.HIGH for thorough rubric analysis with timestamp grounding
  const response = await chatCompletion(
    env,
    [buildSystemMessage(systemPrompt), userMsg],
    {
      temperature: 0.4,
      maxTokens: 8192,
      thinkingLevel: THINKING_LEVEL,
    }
  );

  // Parse the JSON response
  let parsedResponse: {
    rubricScores?: RubricScore[];
    overallScore?: number;
    confidenceTimeline?: ConfidenceDataPoint[];
    keyMoments?: KeyMoment[];
  };

  try {
    const jsonMatch = response.match(/```json\n?([\s\S]*?)\n?```|(\{[\s\S]*\})/);
    if (jsonMatch) {
      const jsonStr = jsonMatch[1] || jsonMatch[2];
      parsedResponse = JSON.parse(jsonStr);
    } else {
      parsedResponse = JSON.parse(response);
    }
  } catch (parseError) {
    // If parsing fails, generate a minimal valid response
    parsedResponse = {
      rubricScores: input.rubrics.map((r) => ({
        rubricId: r.id,
        rubricTitle: r.title,
        weight: r.weight,
        scoreRange: r.scoreRange || { min: 1, max: 10 },
        score: 5,
        justification: "Unable to analyze video content",
        timestampEvidence: [],
        confidenceScore: 0.3,
      })),
      overallScore: 50,
      confidenceTimeline: [],
      keyMoments: [],
    };
  }

  // Validate and normalize the response - ensure scoreRange is present
  const rubricScores: RubricScore[] = (parsedResponse.rubricScores || []).map((rs, index) => {
    const originalRubric = input.rubrics[index] || input.rubrics[0];
    const scoreRange = rs.scoreRange || originalRubric.scoreRange || { min: 1, max: 10 };

    // Normalize score to 0-100 scale
    const range = scoreRange.max - scoreRange.min;
    const normalizedScore = range > 0 ? ((rs.score - scoreRange.min) / range) * 100 : 50;

    return {
      rubricId: rs.rubricId || originalRubric.id,
      rubricTitle: rs.rubricTitle || originalRubric.title,
      weight: rs.weight || originalRubric.weight,
      scoreRange,
      score: Math.round(normalizedScore), // Normalized to 0-100
      justification: rs.justification || "",
      timestampEvidence: rs.timestampEvidence || [],
      confidenceScore: Math.min(1, Math.max(0, rs.confidenceScore || 0.5)),
    };
  });

  // Calculate overall score as weighted average (already normalized to 0-100)
  let overallScore = 50;
  if (rubricScores.length > 0) {
    const totalWeight = rubricScores.reduce((sum, rs) => sum + rs.weight, 0);
    if (totalWeight > 0) {
      overallScore = rubricScores.reduce((sum, rs) => sum + (rs.score * rs.weight) / totalWeight, 0);
    }
  }

  return {
    rubricScores,
    overallScore: Math.round(overallScore * 10) / 10,
    confidenceTimeline: parsedResponse.confidenceTimeline || [],
    keyMoments: parsedResponse.keyMoments || [],
    processingMetadata: {
      videoSegmentsAnalyzed: 1,
      processingTimeMs: Date.now() - startTime,
      modelVersion: modelName,
    },
  };
}

function buildStage1ContextString(stage1: Stage1Output): string {
  const docSummaries = stage1.extractedDocuments
    .map(
      (doc) =>
        `- ${doc.fileName}: ${doc.extractedContent.summary || "No summary available"}`
    )
    .join("\n");

  const videoFlags = stage1.videoPreScreening.issues
    .map((issue) => `[${issue.severity}] ${issue.description}`)
    .join("\n");

  return `
DOCUMENT EXTRACTION RESULTS:
${docSummaries || "No documents"}

VIDEO PRE-SCREENING FLAGS:
${videoFlags || "No issues detected"}

RECOMMENDATION: ${stage1.videoPreScreening.recommendation}
  `.trim();
}

export function validateStage2Input(input: unknown): input is Stage2Input {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return (
    typeof obj.projectId === "number" &&
    typeof obj.attachmentId === "number" &&
    typeof obj.videoR2Key === "string" &&
    obj.stage1Context !== undefined &&
    Array.isArray(obj.rubrics)
  );
}
