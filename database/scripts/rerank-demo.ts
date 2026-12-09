/**
 * Phase 8: show retrieval order vs reranked order + relevance gate.
 *
 * AUTH_DEMO_HR_KEY=... EMBEDDING_PROVIDER=deterministic npm run rerank:demo
 */
import { loadRepoRootEnv } from "@ska/config";
import { closePool, resolveTeamFromApiKey, retrieveRerankedEvidence } from "@ska/knowledge-core";
import { createEmbeddingProvider, createRerankingProvider } from "@ska/llm-adapters";

loadRepoRootEnv();

const cases = [
  {
    name: "relevant_annual_leave",
    envKey: "AUTH_DEMO_HR_KEY",
    question: "annual leave entitlement",
    expectSufficient: true,
  },
  {
    name: "irrelevant_quantum",
    envKey: "AUTH_DEMO_HR_KEY",
    question: "quantum blockchain mars colony subsidy",
    expectSufficient: false,
  },
];

async function main(): Promise<void> {
  const embedder = createEmbeddingProvider();
  const reranker = createRerankingProvider();

  for (const testCase of cases) {
    const rawKey = process.env[testCase.envKey];
    if (!rawKey) {
      console.log(
        JSON.stringify({ case: testCase.name, skipped: true, reason: `Set ${testCase.envKey}` }),
      );
      continue;
    }

    const auth = await resolveTeamFromApiKey(rawKey);
    if (!auth) {
      console.log(JSON.stringify({ case: testCase.name, error: "invalid_api_key" }));
      continue;
    }

    const result = await retrieveRerankedEvidence(testCase.question, auth, {
      embedQuery: (q) => embedder.embedQuery(q),
      rerankSections: async (question, candidates) => {
        const scored = await reranker.rerank(
          question,
          candidates.map((c) => ({
            id: c.sectionId,
            text: c.content,
            metadata: { priorScore: String(c.combinedScore) },
          })),
        );
        return new Map(scored.map((s) => [s.id, s.relevanceScore]));
      },
    });

    console.log(
      JSON.stringify(
        {
          case: testCase.name,
          question: testCase.question,
          viewerTeam: auth.teamName,
          sufficientEvidence: result.sufficientEvidence,
          bestRelevanceScore: result.bestRelevanceScore,
          expectSufficient: testCase.expectSufficient,
          pass: result.sufficientEvidence === testCase.expectSufficient,
          preRerank: result.preRerankPreview.map((row, index) => ({
            rank: index + 1,
            sectionPath: row.sectionPath,
            combinedScore: Number(row.combinedScore.toFixed(4)),
          })),
          postRerank: result.evidence.map((e) => ({
            sectionPath: e.sectionPath,
            retrievalRank: e.retrievalRank,
            rerankRank: e.rerankRank,
            relevanceScore: Number(e.relevanceScore.toFixed(4)),
            combinedScore: Number(e.combinedScore.toFixed(4)),
          })),
          orderChanged:
            result.evidence.length > 1 &&
            result.evidence[0]?.sectionId !== result.preRerankOrder[0],
        },
        null,
        2,
      ),
    );
  }

  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      msg: "rerank_demo_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});