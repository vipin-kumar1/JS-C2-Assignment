import { getRetrievalConfig, type RetrievalConfig } from "@ska/config";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";
import { evaluateEvidenceSufficiency } from "../relevance/evaluateEvidence.js";
import { applyRerankScores, type EvidenceSectionHit } from "./applyRerank.js";
import {
  generateQueryEmbedding,
  retrieveAuthorizedSections,
  type RetrieveAuthorizedOptions,
} from "./retrieveAuthorizedSections.js";
import type { QueryEmbeddingGenerator, SectionRetrievalHit } from "./types.js";

/** Injected reranker from API (`@ska/llm-adapters`). */
export type SectionReranker = (
  question: string,
  candidates: SectionRetrievalHit[],
) => Promise<ReadonlyMap<string, number>>;

export type PreRerankPreview = {
  sectionId: string;
  sectionPath: string;
  combinedScore: number;
};

export type RerankedEvidenceResult = {
  question: string;
  viewerTeam: string;
  preRerankOrder: string[];
  preRerankPreview: PreRerankPreview[];
  evidence: EvidenceSectionHit[];
  sufficientEvidence: boolean;
  bestRelevanceScore: number | null;
};

export type RetrieveRerankedOptions = {
  embedQuery?: QueryEmbeddingGenerator;
  rerankSections: SectionReranker;
  config?: RetrievalConfig;
};

export async function retrieveRerankedEvidence(
  question: string,
  auth: AuthenticatedTeamContext,
  options: RetrieveRerankedOptions,
): Promise<RerankedEvidenceResult> {
  const config = options.config ?? getRetrievalConfig();

  let queryEmbedding: readonly number[] | null = null;
  if (options.embedQuery) {
    try {
      queryEmbedding = await generateQueryEmbedding(question, options.embedQuery);
    } catch {
      queryEmbedding = null;
    }
  }

  const retrieveOpts: RetrieveAuthorizedOptions = { queryEmbedding, config };
  const retrieval = await retrieveAuthorizedSections(question, auth, retrieveOpts);

  const preRerankOrder = retrieval.hits.map((h) => h.sectionId);

  const preRerankPreview = retrieval.hits.map((h) => ({
    sectionId: h.sectionId,
    sectionPath: h.sectionPath,
    combinedScore: h.combinedScore,
  }));

  if (retrieval.hits.length === 0) {
    const empty = evaluateEvidenceSufficiency([], config.relevanceThreshold);
    return {
      question: retrieval.question,
      viewerTeam: retrieval.viewerTeam,
      preRerankOrder,
      preRerankPreview,
      evidence: [],
      sufficientEvidence: empty.sufficient,
      bestRelevanceScore: empty.bestRelevanceScore,
    };
  }

  const scoreMap = await options.rerankSections(question, retrieval.hits);
  const evidence = applyRerankScores(retrieval.hits, scoreMap, config);
  const sufficiency = evaluateEvidenceSufficiency(
    evidence,
    config.relevanceThreshold,
  );

  return {
    question: retrieval.question,
    viewerTeam: retrieval.viewerTeam,
    preRerankOrder,
    preRerankPreview,
    evidence,
    sufficientEvidence: sufficiency.sufficient,
    bestRelevanceScore: sufficiency.bestRelevanceScore,
  };
}

/** Fallback when no external reranker is wired (uses hybrid combined score). */
export async function rerankFromCombinedScore(
  _question: string,
  candidates: SectionRetrievalHit[],
): Promise<ReadonlyMap<string, number>> {
  return new Map(
    candidates.map((c) => [c.sectionId, Math.min(1, Math.max(0, c.combinedScore))]),
  );
}