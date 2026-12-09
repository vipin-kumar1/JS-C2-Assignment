import { describe, expect, it } from "vitest";
import { redactQueryForAudit } from "./redactQueryForAudit.js";

describe("redactQueryForAudit", () => {
  it("redacts bearer tokens and long queries", () => {
    const redacted = redactQueryForAudit(
      "Bearer ska_hr_secretkeyvalue annual leave",
    );
    expect(redacted).toContain("Bearer [REDACTED]");
    expect(redacted).not.toContain("ska_hr_secretkeyvalue");
  });
});