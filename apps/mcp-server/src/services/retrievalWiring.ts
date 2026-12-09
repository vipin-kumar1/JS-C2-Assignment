import type { SectionReranker } from "@ska/knowledge-core";
import {
  createEmbeddingProvider,
  createRerankingProvider,
} from "@ska/llm-adapters";

/**
 * Same adapter wiring as `apps/api/src/services/ask.service.ts` — retrieval logic stays in knowledge-core.
 */
export async function embedQueryForRetrieval(question: string) {
  const provider = createEmbeddingProvider();
  return provider.embedQuery(question);
}

export function buildSectionReranker(): SectionReranker {
  const provider = createRerankingProvider();
  return async (question, candidates) => {
    const scored = await provider.rerank(
      question,
      candidates.map((candidate) => ({
        id: candidate.sectionId,
        text: candidate.content,
        metadata: {
          priorScore: String(candidate.combinedScore),
          sectionPath: candidate.sectionPath,
        },
      })),
    );
    return new Map(scored.map((row) => [row.id, row.relevanceScore]));
  };
}

export const rerankSections = buildSectionReranker();