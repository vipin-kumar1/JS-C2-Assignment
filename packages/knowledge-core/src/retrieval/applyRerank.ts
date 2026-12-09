import type { RetrievalConfig } from "@ska/config";
import type { SectionRetrievalHit } from "./types.js";

export type EvidenceSectionHit = SectionRetrievalHit & {
  relevanceScore: number;
  retrievalRank: number;
  rerankRank: number;
};

/**
 * Applies reranker scores, re-orders candidates, trims to final reranked count.
 */
export function applyRerankScores(
  candidates: SectionRetrievalHit[],
  scoresBySectionId: ReadonlyMap<string, number>,
  config: RetrievalConfig,
): EvidenceSectionHit[] {
  const withRetrievalRank = candidates.map((hit, index) => ({
    hit,
    retrievalRank: index + 1,
  }));

  const scored = withRetrievalRank
    .map(({ hit, retrievalRank }) => {
      const relevanceScore = scoresBySectionId.get(hit.sectionId) ?? 0;
      return {
        ...hit,
        relevanceScore,
        retrievalRank,
        rerankRank: 0,
      };
    })
    .sort((a, b) => {
      if (b.relevanceScore !== a.relevanceScore) {
        return b.relevanceScore - a.relevanceScore;
      }
      return a.retrievalRank - b.retrievalRank;
    });

  return scored.slice(0, config.finalRerankedCount).map((item, index) => ({
    ...item,
    rerankRank: index + 1,
  }));
}