import { describe, expect, it } from "vitest";
import { extractKeywordTerms } from "./keywordSearch.js";

describe("extractKeywordTerms", () => {
  it("drops stop words and keeps policy terms", () => {
    const terms = extractKeywordTerms(
      "How soon must a conflict of interest be declared?",
    );
    expect(terms).toContain("conflict");
    expect(terms).toContain("interest");
    expect(terms).toContain("declared");
    expect(terms).not.toContain("how");
    expect(terms).not.toContain("must");
  });
});