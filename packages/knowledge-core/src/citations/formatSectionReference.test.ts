import { describe, expect, it } from "vitest";
import { formatSectionReference } from "./formatSectionReference.js";

describe("formatSectionReference", () => {
  it("preserves handbook numbered subsection heading", () => {
    expect(
      formatSectionReference(
        "all-employee-handbook",
        "1-welcome/11-message",
        "1.1 A Message to New Colleagues",
      ),
    ).toBe("1.1 A Message to New Colleagues");
  });
});