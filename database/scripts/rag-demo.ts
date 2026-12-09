/**
 * Phase 9 RAG demo — full trace for "What is the annual leave entitlement?"
 *
 * AUTH_DEMO_HR_KEY=... EMBEDDING_PROVIDER=deterministic LLM_PROVIDER=extractive npm run rag:demo
 */
import { loadRepoRootEnv } from "@ska/config";
import {
  closePool,
  generateAnswerFromEvidence,
  resolveTeamFromApiKey,
  retrieveRerankedEvidence,
} from "@ska/knowledge-core";
import {
  createEmbeddingProvider,
  createLlmProvider,
  createRerankingProvider,
} from "@ska/llm-adapters";

loadRepoRootEnv();

const question = "What is the annual leave entitlement?";

async function main(): Promise<void> {
  const rawKey = process.env.AUTH_DEMO_HR_KEY;
  if (!rawKey) {
    console.log(
      JSON.stringify({
        msg: "rag_demo_skipped",
        reason: "Set AUTH_DEMO_HR_KEY after npm run auth:seed-keys",
      }),
    );
    process.exitCode = 1;
    return;
  }

  const auth = await resolveTeamFromApiKey(rawKey);
  if (!auth) {
    console.log(JSON.stringify({ msg: "rag_demo_failed", reason: "invalid_api_key" }));
    process.exitCode = 1;
    return;
  }

  const embedder = createEmbeddingProvider();
  const reranker = createRerankingProvider();
  const llm = createLlmProvider();

  const retrieval = await retrieveRerankedEvidence(question, auth, {
    embedQuery: (q) => embedder.embedQuery(q),
    rerankSections: async (q, candidates) => {
      const scored = await reranker.rerank(
        q,
        candidates.map((c) => ({
          id: c.sectionId,
          text: c.content,
          metadata: { priorScore: String(c.combinedScore) },
        })),
      );
      return new Map(scored.map((s) => [s.id, s.relevanceScore]));
    },
  });

  const rewritten = await llm.rewriteQuery(question);

  const generated = await generateAnswerFromEvidence(
    question,
    retrieval.evidence,
    (params) => llm.generateAnswer(params),
  );

  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "rag_demo_trace",
        employeeQuestion: question,
        rewrittenQuery: rewritten,
        viewerTeam: auth.teamName,
        retrievedEvidence: generated.evidence.map((e) => ({
          sectionId: e.sectionId,
          documentTitle: e.documentTitle,
          sectionPath: e.sectionPath,
          ownerTeam: e.ownerTeam,
          preview: e.content.slice(0, 200),
        })),
        promptToLlm: {
          system: generated.prompts.systemPrompt,
          user: generated.prompts.userPrompt,
        },
        llmRawResult: generated.modelResult,
        finalAnswer: generated.answer,
        finalCitations: generated.citations,
        pass:
          generated.answer.length > 0 &&
          !generated.abstained &&
          generated.citations.length > 0,
      },
      null,
      2,
    ),
  );

  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      msg: "rag_demo_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});