import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveKnowledgeBaseMarkdownPath } from "./knowledgeBasePath.js";

describe("resolveKnowledgeBaseMarkdownPath", () => {
  const base = path.resolve("/project/knowledge-base");

  it("allows a markdown file in the knowledge-base folder", () => {
    const resolved = resolveKnowledgeBaseMarkdownPath(base, "leave-policy-v2.md");
    expect(resolved).toBe(path.join(base, "leave-policy-v2.md"));
  });

  it("rejects path traversal", () => {
    expect(() =>
      resolveKnowledgeBaseMarkdownPath(base, "../evaluation/datasets/key.md"),
    ).toThrow();
  });
});