import type { ChatMessage } from "@ska/shared-types";

export type LlmAdapterId = "stub";

export interface ChatCompletionAdapter {
  readonly id: LlmAdapterId;
  complete(messages: ChatMessage[]): Promise<string>;
}

/** Placeholder until real provider SDKs are added behind this interface. */
export class StubChatCompletionAdapter implements ChatCompletionAdapter {
  readonly id = "stub";

  async complete(_messages: ChatMessage[]): Promise<string> {
    return "LLM adapter not configured.";
  }
}

export type { EmbeddingProvider, EmbeddingVector } from "./embeddings/types.js";
export { createEmbeddingProvider } from "./embeddings/createEmbeddingProvider.js";
export { DeterministicEmbeddingProvider } from "./embeddings/deterministicEmbeddingProvider.js";
export { OpenAiEmbeddingProvider } from "./embeddings/openaiEmbeddingProvider.js";
export type {
  RerankCandidateInput,
  RerankScoredItem,
  RerankingProvider,
} from "./reranking/types.js";
export { createRerankingProvider } from "./reranking/createRerankingProvider.js";
export { HeuristicRerankingProvider } from "./reranking/heuristicRerankingProvider.js";
export type { LlmGenerateAnswerResult, LlmProvider } from "./llm/types.js";
export { createLlmProvider } from "./llm/createLlmProvider.js";
export { ExtractiveLlmProvider } from "./llm/extractiveLlmProvider.js";
export { OpenAiLlmProvider } from "./llm/openAiLlmProvider.js";