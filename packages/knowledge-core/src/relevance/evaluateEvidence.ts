export type ScoredEvidence = {
  relevanceScore: number;
};

export type EvidenceSufficiency = {
  sufficient: boolean;
  bestRelevanceScore: number | null;
};

/**
 * Decides whether retrieved + reranked evidence is strong enough to answer.
 */
export function evaluateEvidenceSufficiency(
  items: readonly ScoredEvidence[],
  relevanceThreshold: number,
): EvidenceSufficiency {
  if (items.length === 0) {
    return { sufficient: false, bestRelevanceScore: null };
  }

  const best = items.reduce(
    (max, item) => (item.relevanceScore > max ? item.relevanceScore : max),
    -1,
  );

  return {
    sufficient: best >= relevanceThreshold,
    bestRelevanceScore: best,
  };
}