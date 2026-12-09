import { describe, expect, it } from "vitest";
import { HeuristicRerankingProvider } from "./heuristicRerankingProvider.js";

describe("HeuristicRerankingProvider", () => {
  const provider = new HeuristicRerankingProvider({ priorWeight: 0.1 });

  it("ranks stronger lexical overlap higher", async () => {
    const scored = await provider.rerank("annual leave entitlement", [
      { id: "a", text: "Parking policy for visitors", metadata: { priorScore: "0.9" } },
      {
        id: "b",
        text: "Annual leave entitlement is 20 days per year for full time staff.",
        metadata: { priorScore: "0.3" },
      },
    ]);
    expect(scored[0]?.id).toBe("b");
    expect((scored[0]?.relevanceScore ?? 0) > (scored[1]?.relevanceScore ?? 1)).toBe(
      true,
    );
  });
});