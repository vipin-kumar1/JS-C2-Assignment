import { loadRepoRootEnv } from "@ska/config";
import { createEmbeddingProvider } from "@ska/llm-adapters";
import {
  generateQueryEmbedding,
  rerankRetrievedCandidates,
  retrieveAuthorizedSections,
  resolveTeamFromApiKey,
} from "@ska/knowledge-core";
import { getRetrievalConfig } from "@ska/config";
import { createRerankingProvider } from "@ska/llm-adapters";

async function main(): Promise<void> {
  loadRepoRootEnv();
  const question =
    process.argv[2] ?? "How soon must a conflict of interest be declared?";
  const rawKey = process.env.AUTH_DEMO_GENERAL_KEY ?? process.env.EVAL_GENERAL_KEY;
  if (!rawKey) {
    throw new Error("Set AUTH_DEMO_GENERAL_KEY");
  }
  const auth = await resolveTeamFromApiKey(rawKey);
  if (!auth) throw new Error("invalid key");

  const config = getRetrievalConfig();
  const embed = createEmbeddingProvider();
  let queryEmbedding: readonly number[] | null = null;
  try {
    queryEmbedding = await generateQueryEmbedding(question, (q) =>
      embed.embedQuery(q),
    );
  } catch {
    queryEmbedding = null;
  }
  const retrieval = await retrieveAuthorizedSections(question, auth, {
    queryEmbedding,
    config,
  });

  const rerank = createRerankingProvider();
  const reranked = await rerankRetrievedCandidates(
    question,
    retrieval.hits,
    async (q, candidates) => {
      const scored = await rerank.rerank(
        q,
        candidates.map((c) => ({
          id: c.sectionId,
          text: c.content,
          metadata: { priorScore: String(c.combinedScore), sectionPath: c.sectionPath },
        })),
      );
      return new Map(scored.map((s) => [s.id, s.relevanceScore]));
    },
    config,
  );

  console.log(
    JSON.stringify(
      {
        question,
        candidateCount: retrieval.hits.length,
        sufficient: reranked.sufficientEvidence,
        bestScore: reranked.bestRelevanceScore,
        threshold: config.relevanceThreshold,
        topCandidates: retrieval.hits.slice(0, 8).map((h) => ({
          doc: h.logicalDocumentId,
          path: h.sectionPath,
          combined: h.combinedScore,
          sources: h.sources,
          preview: h.content.slice(0, 100),
        })),
        topEvidence: reranked.evidence.map((e) => ({
          doc: e.logicalDocumentId,
          path: e.sectionPath,
          relevance: e.relevanceScore,
        })),
      },
      null,
      2,
    ),
  );
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});