import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

vi.mock("../services/sections.service.js", () => ({
  loadAuthorizedSection: vi.fn(),
}));

vi.mock("../audit/logApiRequest.js", () => ({
  logApiRequest: vi.fn().mockResolvedValue(undefined),
}));

import { loadAuthorizedSection } from "../services/sections.service.js";

describe("GET /sections/:sectionId", () => {
  const app = createApp();
  const sectionId = "00000000-0000-4000-8000-000000000088";

  beforeEach(() => {
    vi.mocked(loadAuthorizedSection).mockReset();
  });

  it("returns section JSON when authorized", async () => {
    vi.mocked(loadAuthorizedSection).mockResolvedValueOnce({
      sectionId,
      documentId: "00000000-0000-4000-8000-000000000099",
      logicalDocumentId: "hr-leave-policy",
      documentTitle: "Leave Policy",
      sectionHeading: "Annual Leave",
      sectionPath: "annual-leave",
      sectionReference: "Annual Leave",
      ownerTeam: "hr",
      content: "Employees are entitled to 24 days of annual leave.",
      chunkIndex: 0,
    });

    const response = await request(app)
      .get(`/sections/${sectionId}`)
      .set("Authorization", "Bearer unused-mock");

    expect(response.status).toBe(200);
    expect(response.body.documentTitle).toBe("Leave Policy");
    expect(response.body.content).toContain("24 days");
    expect(loadAuthorizedSection).toHaveBeenCalledWith(sectionId, hrAuth);
  });
});