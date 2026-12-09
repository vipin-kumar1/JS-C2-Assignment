import { describe, expect, it } from "vitest";
import { buildSectionChunks } from "./chunkSections.js";
import { parseMarkdownDocument } from "./parseMarkdown.js";

const SAMPLE = `---
title: Annual Leave Policy
doc_id: 7c9e6679-7425-40de-944b-e07fc1f90ae7
team: hr
date: 2025-06-01
version: 2.0
status: current
---

# Annual Leave Policy

## Entitlement

### Full-time employees

Employees receive 22 days of leave.

## Booking

Submit leave 14 days in advance.
`;

describe("parseMarkdownDocument", () => {
  it("parses front matter and heading sections", () => {
    const parsed = parseMarkdownDocument(SAMPLE);

    expect(parsed.frontMatter.title).toBe("Annual Leave Policy");
    expect(parsed.frontMatter.version).toBe(2);
    expect(parsed.frontMatter.current).toBe(true);
    expect(parsed.sections).toHaveLength(3);
    expect(parsed.sections[0]?.sectionPath).toBe("entitlement");
    expect(parsed.sections[1]?.sectionPath).toBe("entitlement/full-time-employees");
    expect(parsed.sections[2]?.sectionPath).toBe("booking");
  });
});

describe("buildSectionChunks", () => {
  it("assigns increasing chunk indexes", () => {
    const parsed = parseMarkdownDocument(SAMPLE);
    const chunks = buildSectionChunks(parsed.sections);

    expect(chunks).toHaveLength(3);
    expect(chunks[0]?.chunkIndex).toBe(0);
    expect(chunks[2]?.chunkIndex).toBe(2);
  });
});