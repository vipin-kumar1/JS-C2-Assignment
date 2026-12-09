import type { RetrievalConfig } from "@ska/config";
import type { SectionRetrievalHit } from "./types.js";

function mergeHit(
  existing: SectionRetrievalHit | undefined,
  incoming: SectionRetrievalHit,
): SectionRetrievalHit {
  if (!existing) {
    return { ...incoming, sources: [...incoming.sources] };
  }

  const vectorScore =
    existing.vectorScore !== null && incoming.vectorScore !== null
      ? Math.max(existing.vectorScore, incoming.vectorScore)
      : existing.vectorScore ?? incoming.vectorScore;

  const keywordScore =
    existing.keywordScore !== null && incoming.keywordScore !== null
      ? Math.max(existing.keywordScore, incoming.keywordScore)
      : existing.keywordScore ?? incoming.keywordScore;

  const sources = [...new Set([...existing.sources, ...incoming.sources])];

  return {
    sectionId: existing.sectionId,
    documentId: existing.documentId,
    logicalDocumentId: existing.logicalDocumentId,
    content: existing.content,
    sectionPath: existing.sectionPath,
    sectionTitle: existing.sectionTitle,
    documentTitle: existing.documentTitle,
    ownerTeamName: existing.ownerTeamName,
    chunkIndex: existing.chunkIndex,
    vectorScore,
    keywordScore,
    combinedScore: existing.combinedScore,
    sources,
  };
}

function computeCombinedScore(
  hit: SectionRetrievalHit,
  config: RetrievalConfig,
): number {
  const vectorPart = (hit.vectorScore ?? 0) * config.hybridVectorWeight;
  const keywordPart = (hit.keywordScore ?? 0) * config.hybridKeywordWeight;
  return vectorPart + keywordPart;
}

/**
 * Deduplicate by section id, merge scores from vector + keyword channels, top-K.
 */
export function mergeHybridRetrievalResults(
  vectorHits: SectionRetrievalHit[],
  keywordHits: SectionRetrievalHit[],
  config: RetrievalConfig,
): SectionRetrievalHit[] {
  const bySection = new Map<string, SectionRetrievalHit>();

  for (const hit of vectorHits) {
    const merged = mergeHit(bySection.get(hit.sectionId), hit);
    bySection.set(hit.sectionId, merged);
  }

  for (const hit of keywordHits) {
    const merged = mergeHit(bySection.get(hit.sectionId), hit);
    bySection.set(hit.sectionId, merged);
  }

  const ranked = [...bySection.values()]
    .map((hit) => ({
      ...hit,
      combinedScore: computeCombinedScore(hit, config),
    }))
    .sort((a, b) => {
      if (b.combinedScore !== a.combinedScore) {
        return b.combinedScore - a.combinedScore;
      }
      return a.chunkIndex - b.chunkIndex;
    });

  return ranked.slice(0, config.initialRetrievalCount);
}