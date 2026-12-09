import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EvidenceSectionHit } from "@ska/knowledge-core";
import { runAskWorkflow } from "./runAskWorkflow.js";
import type { AskWorkflowDeps } from "./askWorkflowDeps.js";

const hrAuth = {
  teamName: "hr",
  teamId: "00000000-0000-4000-8000-000000000001",
  apiKeyId: "test",
};

const mockHit = (id: string, content: string): EvidenceSectionHit => ({
  sectionId: id,
  documentId: "00000000-0000-4000-8000-000000000010",
  logicalDocumentId: "hr-leave-policy",
  content,
  sectionPath: "entitlement",
  sectionTitle: "Entitlement",
  documentTitle: "Leave Policy",
  ownerTeamName: "hr",
  chunkIndex: 0,
  vectorScore: 0.9,
  keywordScore: 1,
  combinedScore: 0.85,
  sources: ["keyword"],
  relevanceScore: 0.8,
  retrievalRank: 1,
  rerankRank: 1,
});

vi.mock("@ska/knowledge-core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@ska/knowledge-core")>();
  return {
    ...actual,
    retrieveAuthorizedSections: vi.fn(),
    rerankRetrievedCandidates: vi.fn(),
    generateQueryEmbedding: vi.fn().mockResolvedValue([0.1, 0.2]),
    generateAnswerFromEvidence: vi.fn(),
  };
});

import {
  generateAnswerFromEvidence,
  rerankRetrievedCandidates,
  retrieveAuthorizedSections,
} from "@ska/knowledge-core";

describe("runAskWorkflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const baseDeps: AskWorkflowDeps = {
    auth: hrAuth,
    embedQuery: async () => [0.1],
    rerankSections: async () => new Map(),
    synthesizeAnswer: async () => ({
      answer: "stub",
      citedSectionIds: ["a1"],
      abstain: false,
    }),
    rewriteQuery: async (q) => `rewritten: ${q}`,
  };

  it("answers a relevant question", async () => {
    vi.mocked(retrieveAuthorizedSections).mockResolvedValue({
      question: "annual leave",
      viewerTeam: "hr",
      hits: [
        {
          sectionId: "a1",
          documentId: "00000000-0000-4000-8000-000000000010",
          logicalDocumentId: "hr-leave-policy",
          content: "Annual leave entitlement is 20 days.",
          sectionPath: "entitlement",
          sectionTitle: "Entitlement",
          documentTitle: "Leave",
          ownerTeamName: "hr",
          chunkIndex: 0,
          vectorScore: 0.9,
          keywordScore: 1,
          combinedScore: 0.9,
          sources: ["keyword"],
        },
      ],
    });
    vi.mocked(rerankRetrievedCandidates).mockResolvedValue({
      evidence: [mockHit("a1", "Annual leave entitlement is 20 days.")],
      sufficientEvidence: true,
      bestRelevanceScore: 0.8,
    });
    vi.mocked(generateAnswerFromEvidence).mockResolvedValue({
      answer: "You receive 20 days annual leave.",
      citations: [],
      abstained: false,
      evidence: [],
      prompts: { systemPrompt: "s", userPrompt: "u" },
      modelResult: {
        answer: "You receive 20 days annual leave.",
        citedSectionIds: ["a1"],
        abstain: false,
      },
      citationValidationReason: null,
    });

    const result = await runAskWorkflow("annual leave entitlement", baseDeps);
    expect(result.outcome).toBe("answered");
    expect(result.answer).toContain("20 days");
    expect(result.rewriteUsed).toBe(false);
  });

  it("abstains on unsupported question after one rewrite", async () => {
    vi.mocked(retrieveAuthorizedSections).mockResolvedValue({
      question: "mars",
      viewerTeam: "hr",
      hits: [],
    });
    vi.mocked(rerankRetrievedCandidates).mockResolvedValue({
      evidence: [],
      sufficientEvidence: false,
      bestRelevanceScore: 0,
    });

    const result = await runAskWorkflow("quantum subsidy on mars", baseDeps);
    expect(result.outcome).toBe("abstained");
    expect(result.rewriteUsed).toBe(true);
    expect(result.activeQuestion).toContain("rewritten:");
    expect(retrieveAuthorizedSections).toHaveBeenCalledTimes(2);
  });
});