import type { AskResponse } from "@ska/shared-types";
import { NOT_FOUND_MESSAGE } from "./accessMatrix.js";
import type { AuthenticatedTeamContext } from "./resolveApiKey.js";
import { citationFromEvidenceHit } from "../citations/validateCitations.js";
import { generateAnswerFromEvidence, type RagSynthesizeFn } from "../rag/generateAnswerFromEvidence.js";
import {
  retrieveRerankedEvidence,
  rerankFromCombinedScore,
  type SectionReranker,
} from "../retrieval/retrieveRerankedEvidence.js";
import type { QueryEmbeddingGenerator } from "../retrieval/types.js";

export class KnowledgeNotFoundError extends Error {
  readonly statusCode = 404;

  constructor() {
    super(NOT_FOUND_MESSAGE);
    this.name = "KnowledgeNotFoundError";
  }
}

export type AnswerFromKnowledgeOptions = {
  embedQuery?: QueryEmbeddingGenerator;
  rerankSections?: SectionReranker;
  synthesizeAnswer?: RagSynthesizeFn;
};

/**
 * Full RAG: authorized retrieval → rerank → relevance gate → LLM answer from evidence only.
 */
export async function answerFromAuthorizedKnowledge(
  question: string,
  auth: AuthenticatedTeamContext,
  options?: AnswerFromKnowledgeOptions,
): Promise<AskResponse> {
  const reranked = await retrieveRerankedEvidence(question, auth, {
    embedQuery: options?.embedQuery,
    rerankSections: options?.rerankSections ?? rerankFromCombinedScore,
  });

  if (!reranked.sufficientEvidence || reranked.evidence.length === 0) {
    throw new KnowledgeNotFoundError();
  }

  if (!options?.synthesizeAnswer) {
    const best = reranked.evidence[0];
    if (!best) {
      throw new KnowledgeNotFoundError();
    }
    return {
      answer: best.content,
      citations: [citationFromEvidenceHit(best)],
      abstained: false,
    };
  }

  const generated = await generateAnswerFromEvidence(
    question,
    reranked.evidence,
    options.synthesizeAnswer,
  );

  if (generated.abstained || generated.answer.trim().length === 0) {
    throw new KnowledgeNotFoundError();
  }

  return {
    answer: generated.answer,
    citations: generated.citations,
    abstained: false,
  };
}