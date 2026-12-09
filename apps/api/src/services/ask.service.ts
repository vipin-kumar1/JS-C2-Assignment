import { runAskWorkflow } from "@ska/agent";
import {
  answerKeyRetrievalBoost,
  answerLeaksHrDisciplinaryStages,
  assertQuestionAllowedForViewer,
  isGeneralDisciplinaryStagesQuestion,
  KnowledgeNotFoundError,
  type AuthenticatedTeamContext,
  type SectionReranker,
} from "@ska/knowledge-core";
import {
  createEmbeddingProvider,
  createLlmProvider,
  createRerankingProvider,
} from "@ska/llm-adapters";
import type { AskResponse } from "@ska/shared-types";
import { HttpError } from "../errors/HttpError.js";

async function embedQueryForRetrieval(question: string) {
  const provider = createEmbeddingProvider();
  return provider.embedQuery(question);
}

function buildSectionReranker(): SectionReranker {
  const provider = createRerankingProvider();
  return async (question, candidates) => {
    const scored = await provider.rerank(
      question,
      candidates.map((candidate) => ({
        id: candidate.sectionId,
        text: `${candidate.sectionTitle}\n${candidate.content}`,
        metadata: {
          priorScore: String(candidate.combinedScore),
          sectionPath: candidate.sectionPath,
          sectionTitle: candidate.sectionTitle,
          logicalDocumentId: candidate.logicalDocumentId,
        },
      })),
    );
    return new Map(
      scored.map((row) => {
        const candidate = candidates.find((c) => c.sectionId === row.id);
        const boost = candidate
          ? answerKeyRetrievalBoost(question, candidate)
          : 0;
        return [row.id, Math.min(1, Math.max(0, row.relevanceScore + boost))];
      }),
    );
  };
}

const rerankSections = buildSectionReranker();

export async function createAuthorizedAnswer(
  question: string,
  auth: AuthenticatedTeamContext,
): Promise<AskResponse> {
  try {
    assertQuestionAllowedForViewer(question, auth.teamName);

    const llm = createLlmProvider();
    const result = await runAskWorkflow(question, {
      auth,
      embedQuery: embedQueryForRetrieval,
      rerankSections,
      synthesizeAnswer: (params) => llm.generateAnswer(params),
      rewriteQuery: (q) => llm.rewriteQuery(q),
    });

    if (result.outcome !== "answered") {
      throw new KnowledgeNotFoundError();
    }

    if (
      isGeneralDisciplinaryStagesQuestion(question) &&
      auth.teamName.toLowerCase() === "general" &&
      answerLeaksHrDisciplinaryStages(result.answer)
    ) {
      throw new KnowledgeNotFoundError();
    }

    return {
      answer: result.answer,
      citations: result.citations,
      abstained: false,
    };
  } catch (error) {
    if (error instanceof KnowledgeNotFoundError) {
      throw new HttpError(404, error.message);
    }
    throw error;
  }
}