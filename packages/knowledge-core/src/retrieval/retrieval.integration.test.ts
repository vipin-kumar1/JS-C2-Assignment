import { afterAll, describe, expect, it } from "vitest";
import { getPool, closePool } from "../db/pool.js";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";
import { retrieveAuthorizedSections } from "./retrieveAuthorizedSections.js";
import { createEmbeddingProvider } from "@ska/llm-adapters";
import { retrieveWithQueryEmbedding } from "./retrieveAuthorizedSections.js";
import { loadRepoRootEnv } from "@ska/config";

const runDb = process.env.RUN_DB_TESTS === "1";

async function teamContext(name: string): Promise<AuthenticatedTeamContext> {
  const result = await getPool().query<{ id: string }>(
    `SELECT id FROM teams WHERE LOWER(name) = LOWER($1) LIMIT 1`,
    [name],
  );
  const teamId = result.rows[0]?.id;
  if (!teamId) {
    throw new Error(`Team not found: ${name}`);
  }
  return {
    teamName: name,
    teamId,
    apiKeyId: "integration-test",
  };
}

describe.runIf(runDb)("authorized retrieval (integration)", () => {
  it("never returns HR-owned sections to finance on salary bands", async () => {
    loadRepoRootEnv();
    const finance = await teamContext("finance");
    const result = await retrieveAuthorizedSections("salary bands", finance);
    expect(
      result.hits.every((h) => h.ownerTeamName.toLowerCase() !== "hr"),
    ).toBe(true);
    expect(
      result.hits.every((h) =>
        ["finance", "all"].includes(h.ownerTeamName.toLowerCase()),
      ),
    ).toBe(true);
  });

  it("returns HR leave hits for HR viewer", async () => {
    const hr = await teamContext("hr");
    const provider = createEmbeddingProvider();
    const result = await retrieveWithQueryEmbedding("annual leave", hr, (q) =>
      provider.embedQuery(q),
    );
    expect(result.hits.length).toBeGreaterThan(0);
    expect(
      result.hits.every((h) => ["hr", "all"].includes(h.ownerTeamName.toLowerCase())),
    ).toBe(true);
  });

  it("includes similarity scores on hits", async () => {
    const finance = await teamContext("finance");
    const provider = createEmbeddingProvider();
    const result = await retrieveWithQueryEmbedding("meal allowance", finance, (q) =>
      provider.embedQuery(q),
    );
    expect(result.hits.length).toBeGreaterThan(0);
    const first = result.hits[0];
    expect(first).toBeDefined();
    expect(
      first?.vectorScore !== null || first?.keywordScore !== null,
    ).toBe(true);
  });

});

afterAll(async () => {
  await closePool();
});