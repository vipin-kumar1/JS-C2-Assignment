import type { LlmConfig } from "@ska/config";
import { parseRagJsonResponse } from "./parseRagJson.js";
import type { LlmGenerateAnswerResult, LlmProvider } from "./types.js";

type ChatCompletionResponse = {
  choices: Array<{ message?: { content?: string } }>;
};

export class OpenAiLlmProvider implements LlmProvider {
  readonly providerName = "openai";
  readonly model: string;
  private readonly apiKey: string;
  private readonly maxOutputTokens: number;

  constructor(config: LlmConfig) {
    if (!config.openAiApiKey) {
      throw new Error("OpenAiLlmProvider requires OPENAI_API_KEY");
    }
    this.model = config.model;
    this.apiKey = config.openAiApiKey;
    this.maxOutputTokens = config.maxOutputTokens;
  }

  async generateAnswer(params: {
    question: string;
    systemPrompt: string;
    userPrompt: string;
  }): Promise<LlmGenerateAnswerResult> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.2,
        max_tokens: this.maxOutputTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: params.systemPrompt },
          { role: "user", content: params.userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenAI chat failed (${response.status}): ${detail.slice(0, 300)}`);
    }

    const payload = (await response.json()) as ChatCompletionResponse;
    const content = payload.choices[0]?.message?.content ?? "";
    return parseRagJsonResponse(content);
  }

  async rewriteQuery(question: string): Promise<string> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        max_tokens: 120,
        messages: [
          {
            role: "system",
            content:
              "Rewrite the employee question for internal policy search. Output only the rewritten question, no preamble.",
          },
          { role: "user", content: question },
        ],
      }),
    });

    if (!response.ok) {
      return question.trim();
    }

    const payload = (await response.json()) as ChatCompletionResponse;
    const content = payload.choices[0]?.message?.content?.trim();
    return content && content.length > 0 ? content : question.trim();
  }

  async evaluateRelevance(question: string, passage: string): Promise<number> {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        max_tokens: 32,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'Score relevance 0.0-1.0. JSON only: {"score":0.0}',
          },
          {
            role: "user",
            content: `Question:\n${question}\n\nPassage:\n${passage}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      return 0;
    }

    const payload = (await response.json()) as ChatCompletionResponse;
    const content = payload.choices[0]?.message?.content ?? "{}";
    try {
      const parsed = JSON.parse(content) as { score?: number };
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