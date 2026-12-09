import { getLlmConfig } from "@ska/config";
import { ExtractiveLlmProvider } from "./extractiveLlmProvider.js";
import { GoogleGeminiLlmProvider } from "./googleGeminiLlmProvider.js";
import { OpenAiLlmProvider } from "./openAiLlmProvider.js";
import type { LlmProvider } from "./types.js";

export function createLlmProvider(config = getLlmConfig()): LlmProvider {
  if (config.provider === "openai") {
    return new OpenAiLlmProvider(config);
  }
  if (config.provider === "google") {
    return new GoogleGeminiLlmProvider(config);
  }
  return new ExtractiveLlmProvider({ model: config.model });
}