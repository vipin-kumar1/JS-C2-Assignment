import type { RetrievalConfig } from "@ska/config";
import { describe, expect, it } from "vitest";
import { mergeHybridRetrievalResults } from "./hybridMerge.js";
import type { SectionRetrievalHit } from "./types.js";

const config: RetrievalConfig = {
  vectorSearchLimit: 20,
  keywordSearchLimit: 20,
  initialRetrievalCount: 2,
  finalRerankedCount: 2,
  relevanceThreshold: 0.2,
  hybridVectorWeight: 0.6,
  hybridKeywordWeight: 0.4,
  finalResultLimit: 2,
};

function baseHit(
  id: string,
  overrides: Partial<SectionRetrievalHit> = {},
): SectionRetrievalHit {
  return {
    sectionId: id,
    documentId: "doc-uuid",
    logicalDocumentId: "doc-logical",
    content: `content-${id}`,
    sectionPath: "/p",
    sectionTitle: "T",
    documentTitle: "Doc",
    ownerTeamName: "all",
    chunkIndex: 0,
    vectorScore: null,
    keywordScore: null,
    combinedScore: 0,
    sources: ["keyword"],
    ...overrides,
  };
}

describe("mergeHybridRetrievalResults", () => {
  it("deduplicates by section id and keeps best scores", () => {
    const vector = [
      baseHit("a", {
        vectorScore: 0.9,
        sources: ["vector"],
        combinedScore: 0.9,
      }),
    ];
    const keyword = [
      baseHit("a", {
        keywordScore: 1,
        sources: ["keyword"],
        combinedScore: 1,
      }),
    ];
    const merged = mergeHybridRetrievalResults(vector, keyword, config);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.sources.sort()).toEqual(["keyword", "vector"]);
    expect(merged[0]?.vectorScore).toBe(0.9);
    expect(merged[0]?.keywordScore).toBe(1);
  });

  it("returns top-K by combined score", () => {
    const vector = [
      baseHit("low", { vectorScore: 0.2, sources: ["vector"], combinedScore: 0.2 }),
      baseHit("high", { vectorScore: 0.95, sources: ["vector"], combinedScore: 0.95 }),
    ];
    const merged = mergeHybridRetrievalResults(vector, [], config);
    expect(merged).toHaveLength(2);
    expect(merged[0]?.sectionId).toBe("high");
  });
});