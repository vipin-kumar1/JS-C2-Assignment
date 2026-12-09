import { describe, expect, it } from "vitest";
import { toPgVectorLiteral } from "./pgVector.js";

describe("toPgVectorLiteral", () => {
  it("formats vectors for pgvector", () => {
    expect(toPgVectorLiteral([1, 0.5, -2])).toBe("[1,0.5,-2]");
  });
});