// Gemini AI Client for VidScreener Pipeline
// Uses AI Studio Gemini 3.1 via REST API with thinkingLevel support

import type { Env } from "../index";

// Default model name - can be overridden via AI_MODEL_NAME env var
export const DEFAULT_MODEL = "gemini-3.1-flash-lite-preview";

export type ThinkingLevel = "minimal" | "low" | "medium" | "high";

export interface ChatMessage {
  role: "user" | "model" | "system";
  content: string;
}

export interface ChatCompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  thinkingLevel?: ThinkingLevel;
}

export function getModelName(env: Env): string {
  return env.AI_MODEL_NAME || DEFAULT_MODEL;
}

export async function chatCompletion(
  env: Env,
  messages: ChatMessage[],
  options?: ChatCompletionOptions
): Promise<string> {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const modelName = options?.model || getModelName(env);
  const temperature = options?.temperature ?? 0.7;
  const maxTokens = options?.maxTokens ?? 8192;
  const thinkingLevel = options?.thinkingLevel ?? "high";

  // Convert messages to Gemini format
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "model" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents,
        generation_config: {
          temperature,
          max_output_tokens: maxTokens,
        },
        thinking_config: {
          thinking_level: thinkingLevel,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json() as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
    text?: string;
  };

  // Extract text from Gemini response
  if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
    return data.candidates[0].content.parts[0].text;
  }
  if (data.text) {
    return data.text;
  }

  throw new Error("Unexpected Gemini response format");
}

export interface VideoPart {
  inlineData?: {
    data: string;
    mimeType: string;
  };
  fileData?: {
    fileUri: string;
    mimeType: string;
  };
}

export async function chatCompletionWithVideo(
  env: Env,
  videoPart: VideoPart,
  textPrompt: string,
  options?: Omit<ChatCompletionOptions, "model">
): Promise<string> {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const modelName = getModelName(env);
  const temperature = options?.temperature ?? 0.3;
  const maxTokens = options?.maxTokens ?? 8192;
  const thinkingLevel = options?.thinkingLevel ?? "high";

  const contents = [
    {
      role: "user",
      parts: [videoPart, { text: textPrompt }],
    },
  ];

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents,
        generation_config: {
          temperature,
          max_output_tokens: maxTokens,
        },
        thinking_config: {
          thinking_level: thinkingLevel,
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error: ${response.status} ${response.statusText} - ${errorText}`);
  }

  const data = await response.json() as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>;
      };
    }>;
    text?: string;
  };

  if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
    return data.candidates[0].content.parts[0].text;
  }
  if (data.text) {
    return data.text;
  }

  throw new Error("Unexpected Gemini response format");
}

export function buildUserMessage(content: string): ChatMessage {
  return { role: "user", content };
}

export function buildModelMessage(content: string): ChatMessage {
  return { role: "model", content };
}

export function buildSystemMessage(content: string): ChatMessage {
  return { role: "system", content };
}

export function videoPartFromBase64(base64Data: string, mimeType: string): VideoPart {
  return {
    inlineData: {
      data: base64Data,
      mimeType,
    },
  };
}

export function videoPartFromUri(uri: string, mimeType: string): VideoPart {
  return {
    fileData: {
      fileUri: uri,
      mimeType,
    },
  };
}
