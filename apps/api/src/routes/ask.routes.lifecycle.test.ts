import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AskCitation } from "@ska/shared-types";
import { createApp } from "../app/createApp.js";

const hrAuth = {
  teamName: "hr",
  teamId: "00000000-0000-4000-8000-0000000000aa",
  apiKeyId: "test-key",
};

vi.mock("../middleware/authenticateApiKey.js", () => ({
  authenticateApiKey: (
    _req: unknown,
    res: { locals: Record<string, unknown> },
    next: () => void,
  ) => {
    res.locals.authContext = hrAuth;
    next();
  },
}));

const sampleCitation: AskCitation = {
  documentTitle: "Leave Policy",
  logicalDocumentId: "hr-leave-policy",
  documentId: "00000000-0000-4000-8000-000000000099",
  sectionId: "00000000-0000-4000-8000-000000000088",
  sectionHeading: "Annual Leave",
  sectionPath: "annual-leave",
  sectionReference: "Annual Leave",
  ownerTeam: "hr",
  supportingExcerpt: "Employees are entitled to 24 days of annual leave per year.",
};

vi.mock("@ska/agent", () => ({
  runAskWorkflow: vi.fn(),
}));

vi.mock("../audit/logApiRequest.js", () => ({
  logApiRequest: vi.fn().mockResolvedValue(undefined),
}));

import { runAskWorkflow } from "@ska/agent";

describe("POST /ask lifecycle (HTTP client)", () => {
  const app = createApp();

  beforeEach(() => {
    vi.mocked(runAskWorkflow).mockReset();
  });

  it("returns 200 with AskResponse shape and X-Request-Id", async () => {
    vi.mocked(runAskWorkflow).mockResolvedValue({
      outcome: "answered",
      answer: "Employees are entitled to 24 days of annual leave.",
      citations: [sampleCitation],
      abstainReason: null,
      activeQuestion: "How many annual leave days are available?",
      rewriteUsed: false,
      bestRelevanceScore: 0.82,
    });

    const response = await request(app)
      .post("/ask")
      .set("Authorization", "Bearer test-token-not-used-mock-auth")
      .set("X-Request-Id", "client-req-phase12")
      .send({ question: "How many annual leave days are available?" });

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBe("client-req-phase12");
    expect(response.body).toEqual({
      answer: "Employees are entitled to 24 days of annual leave.",
      citations: [sampleCitation],
      abstained: false,
    });
    expect(runAskWorkflow).toHaveBeenCalledOnce();
  });

  it("returns 400 when team is sent in the body", async () => {
    const response = await request(app)
      .post("/ask")
      .set("Authorization", "Bearer test")
      .send({ question: "annual leave", team: "hr" });

    expect(response.status).toBe(400);
    expect(response.body.error?.message).toMatch(/team/i);
    expect(response.body.error?.requestId).toBeDefined();
    expect(runAskWorkflow).not.toHaveBeenCalled();
  });

  it("returns 404 when workflow abstains", async () => {
    vi.mocked(runAskWorkflow).mockResolvedValue({
      outcome: "abstained",
      answer: "",
      citations: [],
      abstainReason: "insufficient_evidence_after_rewrite",
      activeQuestion: "quantum mars",
      rewriteUsed: true,
      bestRelevanceScore: 0.05,
    });

    const response = await request(app)
      .post("/ask")
      .set("Authorization", "Bearer test")
      .send({ question: "quantum mars subsidy" });

    expect(response.status).toBe(404);
    expect(response.body.error?.requestId).toBeDefined();
  });
});