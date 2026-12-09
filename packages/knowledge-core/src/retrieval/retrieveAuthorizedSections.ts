import { getRetrievalConfig, type RetrievalConfig } from "@ska/config";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";
import { mergeHybridRetrievalResults } from "./hybridMerge.js";
import { searchAuthorizedKeyword } from "./keywordSearch.js";
import { searchAuthorizedVector } from "./vectorSearch.js";
import type {
  AuthorizedRetrievalResult,
  QueryEmbeddingGenerator,
  SectionRetrievalHit,
} from "./types.js";

export async function generateQueryEmbedding(
  question: string,
  embedQuery: QueryEmbeddingGenerator,
): Promise<readonly number[] | null> {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return embedQuery(trimmed);
}

export type RetrieveAuthorizedOptions = {
  queryEmbedding?: readonly number[] | null;
  config?: RetrievalConfig;
};

/**
 * Hybrid retrieval: parallel vector + keyword SQL (auth inside DB), merge, dedupe, top-K.
 */
export async function retrieveAuthorizedSections(
  question: string,
  auth: AuthenticatedTeamContext,
  options?: RetrieveAuthorizedOptions,
): Promise<AuthorizedRetrievalResult> {
  const config = options?.config ?? getRetrievalConfig();
  const trimmed = question.trim();

  const [vectorHits, keywordHits] = await Promise.all([
    options?.queryEmbedding && options.queryEmbedding.length > 0
      ? searchAuthorizedVector(options.queryEmbedding, auth, config)
      : Promise.resolve([] as SectionRetrievalHit[]),
    trimmed.length > 0
      ? searchAuthorizedKeyword(trimmed, auth, config)
      : Promise.resolve([] as SectionRetrievalHit[]),
  ]);

  const hits = mergeHybridRetrievalResults(vectorHits, keywordHits, config);

  return {
    question: trimmed,
    viewerTeam: auth.teamName,
    hits,
  };
}

export async function retrieveWithQueryEmbedding(
  question: string,
  auth: AuthenticatedTeamContext,
  embedQuery: QueryEmbeddingGenerator,
  options?: { config?: RetrievalConfig },
): Promise<AuthorizedRetrievalResult> {
  let queryEmbedding: readonly number[] | null = null;
  try {
    queryEmbedding = await generateQueryEmbedding(question, embedQuery);
  } catch {
    queryEmbedding = null;
  }

  return retrieveAuthorizedSections(question, auth, {
    queryEmbedding,
    config: options?.config,
  });
}