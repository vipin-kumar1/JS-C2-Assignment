import { getRetrievalConfig, type RetrievalConfig } from "@ska/config";
import { evaluateEvidenceSufficiency } from "../relevance/evaluateEvidence.js";
import { applyRerankScores, type EvidenceSectionHit } from "./applyRerank.js";
import type { SectionReranker } from "./retrieveRerankedEvidence.js";
import type { SectionRetrievalHit } from "./types.js";

export type RerankCandidatesResult = {
  evidence: EvidenceSectionHit[];
  sufficientEvidence: boolean;
  bestRelevanceScore: number | null;
};

/**
 * Rerank hybrid retrieval candidates (authorization already applied at retrieve time).
 */
export async function rerankRetrievedCandidates(
  question: string,
  candidates: readonly SectionRetrievalHit[],
  rerankSections: SectionReranker,
  config: RetrievalConfig = getRetrievalConfig(),
): Promise<RerankCandidatesResult> {
  if (candidates.length === 0) {
    const empty = evaluateEvidenceSufficiency([], config.relevanceThreshold);
    return {
      evidence: [],
      sufficientEvidence: empty.sufficient,
      bestRelevanceScore: empty.bestRelevanceScore,
    };
  }

  const scoreMap = await rerankSections(question, [...candidates]);
  const evidence = applyRerankScores([...candidates], scoreMap, config);
  const sufficiency = evaluateEvidenceSufficiency(evidence, config.relevanceThreshold);

  return {
    evidence,
    sufficientEvidence: sufficiency.sufficient,
    bestRelevanceScore: sufficiency.bestRelevanceScore,
  };
}