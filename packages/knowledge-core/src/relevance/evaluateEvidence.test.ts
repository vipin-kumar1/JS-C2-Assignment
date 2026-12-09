import { describe, expect, it } from "vitest";
import { evaluateEvidenceSufficiency } from "./evaluateEvidence.js";

describe("evaluateEvidenceSufficiency", () => {
  it("fails when empty", () => {
    const result = evaluateEvidenceSufficiency([], 0.2);
    expect(result.sufficient).toBe(false);
    expect(result.bestRelevanceScore).toBeNull();
  });

  it("passes when best score meets threshold", () => {
    const result = evaluateEvidenceSufficiency(
      [{ relevanceScore: 0.5 }, { relevanceScore: 0.25 }],
      0.3,
    );
    expect(result.sufficient).toBe(true);
    expect(result.bestRelevanceScore).toBe(0.5);
  });

  it("fails when best score is below threshold", () => {
    const result = evaluateEvidenceSufficiency([{ relevanceScore: 0.1 }], 0.2);
    expect(result.sufficient).toBe(false);
  });
});