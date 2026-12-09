import { describe, expect, it } from "vitest";
import { ExtractiveLlmProvider } from "./extractiveLlmProvider.js";

describe("ExtractiveLlmProvider", () => {
  const llm = new ExtractiveLlmProvider();

  it("generateAnswer cites matching evidence", async () => {
    const userPrompt = [
      "Employee question:",
      "annual leave entitlement",
      "",
      '<evidence section_id="a1" document="Leave" path="entitlement" team="hr">',
      "Annual leave entitlement is 20 days for full-time employees.",
      "</evidence>",
    ].join("\n");

    const result = await llm.generateAnswer({
      question: "annual leave entitlement",
      systemPrompt: "test",
      userPrompt,
    });
    expect(result.abstain).toBe(false);
    expect(result.citedSectionIds).toContain("a1");
    expect(result.answer.toLowerCase()).toContain("annual leave");
  });
});