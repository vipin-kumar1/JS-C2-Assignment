import { describe, expect, it } from "vitest";
import { DeterministicEmbeddingProvider } from "./deterministicEmbeddingProvider.js";

describe("DeterministicEmbeddingProvider", () => {
  const provider = new DeterministicEmbeddingProvider({
    model: "deterministic-v1",
    dimensions: 1536,
  });

  it("returns fixed dimension for embedDocument and embedQuery", async () => {
    const doc = await provider.embedDocument("Annual leave entitlement");
    const query = await provider.embedQuery("How many vacation days?");
    expect(doc).toHaveLength(1536);
    expect(query).toHaveLength(1536);
    expect(doc).not.toEqual(query);
  });

  it("batch embedDocuments matches individual", async () => {
    const texts = ["a", "b"];
    const batch = await provider.embedDocuments(texts);
    expect(batch).toHaveLength(2);
    expect(batch[0]).toEqual(await provider.embedDocument("a"));
  });
});