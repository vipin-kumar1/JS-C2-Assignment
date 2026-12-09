import { describe, expect, it } from "vitest";
import type { EvidenceSectionHit } from "../retrieval/applyRerank.js";
import { validateAnswerCitations } from "./validateCitations.js";

function hit(overrides: Partial<EvidenceSectionHit> = {}): EvidenceSectionHit {
  return {
    sectionId: "sec-real",
    documentId: "doc-uuid-1",
    logicalDocumentId: "all-employee-handbook",
    content: "Annual leave entitlement is 20 days for full-time employees.",
    sectionPath: "1-welcome/11-message",
    sectionTitle: "1.1 A Message to New Colleagues",
    documentTitle: "Employee Handbook 2026",
    ownerTeamName: "all",
    chunkIndex: 0,
    vectorScore: 0.5,
    keywordScore: 1,
    combinedScore: 0.7,
    sources: ["keyword"],
    relevanceScore: 0.7,
    retrievalRank: 1,
    rerankRank: 1,
    ...overrides,
  };
}

describe("validateAnswerCitations", () => {
  it("builds traceable citations from authorized evidence", () => {
    const result = validateAnswerCitations({
      evidence: [hit()],
      modelResult: {
        answer: "You get 20 days leave.",
        citedSectionIds: ["sec-real"],
        abstain: false,
      },
      answer: "You get 20 days leave.",
    });
    expect(result.valid).toBe(true);
    if (!result.valid) {
      return;
    }
    expect(result.citations[0]?.sectionId).toBe("sec-real");
    expect(result.citations[0]?.logicalDocumentId).toBe("all-employee-handbook");
    expect(result.citations[0]?.sectionReference).toBe("1.1 A Message to New Colleagues");
    expect(result.citations[0]?.supportingExcerpt).toContain("20 days");
  });

  it("rejects invented section ids from the model", () => {
    const result = validateAnswerCitations({
      evidence: [hit()],
      modelResult: {
        answer: "Fake precision answer.",
        citedSectionIds: ["sec-invented-by-llm"],
        abstain: false,
      },
      answer: "Fake precision answer.",
    });
    expect(result.valid).toBe(false);
    if (result.valid) {
      return;
    }
    expect(result.reason).toBe("citation_not_in_evidence");
  });
});