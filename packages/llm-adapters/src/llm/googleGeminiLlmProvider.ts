import type { LlmConfig } from "@ska/config";
import { parseRagJsonResponse } from "./parseRagJson.js";
import type { LlmGenerateAnswerResult, LlmProvider } from "./types.js";

type GeminiGenerateResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
};

export class GoogleGeminiLlmProvider implements LlmProvider {
  readonly providerName = "google";
  readonly model: string;
  private readonly apiKey: string;
  private readonly maxOutputTokens: number;

  constructor(config: LlmConfig) {
    if (!config.googleApiKey) {
      throw new Error(
        "GoogleGeminiLlmProvider requires GOOGLE_API_KEY or GEMINI_API_KEY",
      );
    }
    this.model = config.model;
    this.apiKey = config.googleApiKey;
    this.maxOutputTokens = config.maxOutputTokens;
  }

  private async generateContent(params: {
    systemInstruction: string;
    userText: string;
    temperature: number;
    maxOutputTokens: number;
    jsonMode?: boolean;
  }): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": this.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [{ role: "user", parts: [{ text: params.userText }] }],
        generationConfig: {
          temperature: params.temperature,
          maxOutputTokens: params.maxOutputTokens,
          ...(params.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(
        `Gemini generateContent failed (${response.status}): ${detail.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as GeminiGenerateResponse;
    return payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  async generateAnswer(params: {
    question: string;
    systemPrompt: string;
    userPrompt: string;
  }): Promise<LlmGenerateAnswerResult> {
    const content = await this.generateContent({
      systemInstruction: params.systemPrompt,
      userText: params.userPrompt,
      temperature: 0.2,
      maxOutputTokens: this.maxOutputTokens,
      jsonMode: true,
    });
    return parseRagJsonResponse(content);
  }

  async rewriteQuery(question: string): Promise<string> {
    try {
      const content = await this.generateContent({
        systemInstruction:
          "Rewrite the employee question for internal policy search. Output only the rewritten question, no preamble.",
        userText: question,
        temperature: 0,
        maxOutputTokens: 120,
      });
      const trimmed = content.trim();
      return trimmed.length > 0 ? trimmed : question.trim();
    } catch {
      return question.trim();
    }
  }

  async evaluateRelevance(question: string, passage: string): Promise<number> {
    try {
      const content = await this.generateContent({
        systemInstruction:
          'Score relevance 0.0-1.0. JSON only: {"score":0.0}',
        userText: `Question:\n${question}\n\nPassage:\n${passage}`,
        temperature: 0,
        maxOutputTokens: 32,
        jsonMode: true,
      });
      const parsed = JSON.parse(content || "{}") as { score?: number };
      const score = parsed.score;
      if (typeof score === "number" && Number.isFinite(score)) {
        return Math.min(1, Math.max(0, score));
      }
    } catch {
      return 0;
    }
    return 0;
  }
}