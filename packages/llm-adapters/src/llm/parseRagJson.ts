import type { LlmGenerateAnswerResult } from "./types.js";

export function parseRagJsonResponse(text: string): LlmGenerateAnswerResult {
  const trimmed = text.trim();
  const jsonStart = trimmed.indexOf("{");
  const jsonEnd = trimmed.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd === -1) {
    return { answer: trimmed, citedSectionIds: [], abstain: false };
  }

  try {
    const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as {
      answer?: string;
      citedSectionIds?: string[];
      abstain?: boolean;
    };
    return {
      answer: typeof parsed.answer === "string" ? parsed.answer : "",
      citedSectionIds: Array.isArray(parsed.citedSectionIds)
        ? parsed.citedSectionIds.filter((id) => typeof id === "string")
        : [],
      abstain: parsed.abstain === true,
    };
  } catch {
    return { answer: trimmed, citedSectionIds: [], abstain: false };
  }
}