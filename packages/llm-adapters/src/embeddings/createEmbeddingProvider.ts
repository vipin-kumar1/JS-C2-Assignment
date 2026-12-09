import { getEmbeddingConfig } from "@ska/config";
import { DeterministicEmbeddingProvider } from "./deterministicEmbeddingProvider.js";
import { OpenAiEmbeddingProvider } from "./openaiEmbeddingProvider.js";
import type { EmbeddingProvider } from "./types.js";

export function createEmbeddingProvider(
  config = getEmbeddingConfig(),
): EmbeddingProvider {
  if (config.provider === "deterministic") {
    return new DeterministicEmbeddingProvider({
      model: config.model,
      dimensions: config.dimensions,
    });
  }
  return new OpenAiEmbeddingProvider(config);
}