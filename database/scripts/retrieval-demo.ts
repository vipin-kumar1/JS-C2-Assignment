/**
 * Phase 7 retrieval demo (DB + ingested KB + embeddings + dev API keys).
 *
 * EMBEDDING_PROVIDER=deterministic AUTH_DEMO_HR_KEY=... npm run retrieval:demo
 */
import { loadRepoRootEnv } from "@ska/config";
import { closePool, resolveTeamFromApiKey, retrieveWithQueryEmbedding } from "@ska/knowledge-core";
import { createEmbeddingProvider } from "@ska/llm-adapters";

loadRepoRootEnv();

type DemoCase = {
  name: string;
  apiKeyEnv: string;
  question: string;
  expectHits: boolean;
  forbidOwnerTeams?: string[];
};

const cases: DemoCase[] = [
  {
    name: "hr_annual_leave",
    apiKeyEnv: "AUTH_DEMO_HR_KEY",
    question: "annual leave",
    expectHits: true,
  },
  {
    name: "finance_meal_allowance",
    apiKeyEnv: "AUTH_DEMO_FINANCE_KEY",
    question: "meal allowance",
    expectHits: true,
  },
  {
    name: "general_office_hours",
    apiKeyEnv: "AUTH_DEMO_GENERAL_KEY",
    question: "office hours",
    expectHits: true,
  },
  {
    name: "finance_salary_bands_no_hr_leak",
    apiKeyEnv: "AUTH_DEMO_FINANCE_KEY",
    question: "salary bands",
    expectHits: true,
    forbidOwnerTeams: ["hr"],
  },
];

async function runCase(testCase: DemoCase): Promise<void> {
  const rawKey = process.env[testCase.apiKeyEnv];
  if (!rawKey) {
    console.log(
      JSON.stringify({
        case: testCase.name,
        skipped: true,
        reason: `Set ${testCase.apiKeyEnv} after npm run auth:seed-keys`,
      }),
    );
    return;
  }

  const auth = await resolveTeamFromApiKey(rawKey);
  if (!auth) {
    console.log(
      JSON.stringify({
        case: testCase.name,
        error: "invalid_api_key",
      }),
    );
    return;
  }

  const provider = createEmbeddingProvider();
  const result = await retrieveWithQueryEmbedding(
    testCase.question,
    auth,
    (q) => provider.embedQuery(q),
  );

  const hits = result.hits.map((hit) => ({
    sectionPath: hit.sectionPath,
    documentTitle: hit.documentTitle,
    ownerTeam: hit.ownerTeamName,
    vectorScore: hit.vectorScore,
    keywordScore: hit.keywordScore,
    combinedScore: Number(hit.combinedScore.toFixed(4)),
    sources: hit.sources,
    contentPreview: hit.content.slice(0, 120),
  }));

  const forbidden = new Set(
    (testCase.forbidOwnerTeams ?? []).map((t) => t.toLowerCase()),
  );
  const noForbidden = hits.every(
    (h) => !forbidden.has(h.ownerTeam.toLowerCase()),
  );
  const hitOk = testCase.expectHits ? hits.length > 0 : hits.length === 0;

  console.log(
    JSON.stringify(
      {
        case: testCase.name,
        viewerTeam: auth.teamName,
        question: testCase.question,
        hitCount: hits.length,
        expectHits: testCase.expectHits,
        pass: hitOk && noForbidden,
        hits,
      },
      null,
      2,
    ),
  );
}

async function main(): Promise<void> {
  for (const testCase of cases) {
    await runCase(testCase);
  }
  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "retrieval_demo_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});