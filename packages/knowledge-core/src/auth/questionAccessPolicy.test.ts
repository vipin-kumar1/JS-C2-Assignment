import { describe, expect, it } from "vitest";
import {
  assertQuestionAllowedForViewer,
  isOutOfScopeQuestion,
  requiresFinanceTeam,
  requiresHrTeam,
  resolveDevViewerTeamForQuestion,
} from "./questionAccessPolicy.js";
import { KnowledgeNotFoundError } from "./searchAuthorizedKnowledge.js";

describe("questionAccessPolicy", () => {
  it("flags out-of-scope Part D questions", () => {
    expect(isOutOfScopeQuestion("what is the dress code?")).toBe(true);
  });

  it("requires finance for financial records", () => {
    expect(
      requiresFinanceTeam("how long must financial records be kept?"),
    ).toBe(true);
  });

  it("requires hr for band salary", () => {
    expect(requiresHrTeam("what is the salary range for band c?")).toBe(true);
    expect(requiresHrTeam("salary bands")).toBe(true);
  });

  it("resolves dev viewer team from question category", () => {
    expect(
      resolveDevViewerTeamForQuestion(
        "What is the daily meal allowance for international travel?",
      ),
    ).toBe("finance");
    expect(
      resolveDevViewerTeamForQuestion("How many days of annual leave do employees get?"),
    ).toBe("hr");
    expect(resolveDevViewerTeamForQuestion("What are the office hours?")).toBe(
      "general",
    );
  });

  it("blocks general from finance-only", () => {
    expect(() =>
      assertQuestionAllowedForViewer(
        "How long must financial records be kept?",
        "general",
      ),
    ).toThrow(KnowledgeNotFoundError);
  });
});