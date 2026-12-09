import { END, START, StateGraph } from "@langchain/langgraph";
import { getRetrievalConfig } from "@ska/config";
import {
  generateAnswerFromEvidence,
  generateQueryEmbedding,
  rerankRetrievedCandidates,
  retrieveAuthorizedSections,
} from "@ska/knowledge-core";
import { AskStateAnnotation, type AskGraphState } from "./askState.js";
import type { AskWorkflowDeps } from "./askWorkflowDeps.js";
import { validateAnswerCitations } from "@ska/knowledge-core";

function routeAfterRelevance(state: AskGraphState): "generate_answer" | "rewrite_query" | "abstain" {
  if (state.sufficientEvidence && state.evidence.length > 0) {
    return "generate_answer";
  }
  if (!state.rewriteUsed) {
    return "rewrite_query";
  }
  return "abstain";
}

function routeAfterValidate(state: AskGraphState): "finish_answered" | "abstain" {
  return state.citationsValid ? "finish_answered" : "abstain";
}

export function createAskWorkflow(deps: AskWorkflowDeps) {
  const graph = new StateGraph(AskStateAnnotation)
    .addNode("question_router", (state) => {
      const trimmed = state.question.trim();
      return {
        activeQuestion: trimmed.length > 0 ? trimmed : state.question,
        outcome: "pending" as const,
        abstainReason: null,
      };
    })
    .addNode("retrieve_documents", async (state) => {
      const config = getRetrievalConfig();
      let queryEmbedding = null;
      try {
        queryEmbedding = await generateQueryEmbedding(state.activeQuestion, deps.embedQuery);
      } catch {
        queryEmbedding = null;
      }
      const retrieval = await retrieveAuthorizedSections(state.activeQuestion, deps.auth, {
        queryEmbedding,
        config,
      });
      return { candidates: retrieval.hits };
    })
    .addNode("rerank_documents", async (state) => {
      const config = getRetrievalConfig();
      const reranked = await rerankRetrievedCandidates(
        state.activeQuestion,
        state.candidates,
        deps.rerankSections,
        config,
      );
      return {
        evidence: reranked.evidence,
        sufficientEvidence: reranked.sufficientEvidence,
        bestRelevanceScore: reranked.bestRelevanceScore,
      };
    })
    .addNode("evaluate_relevance", (state) => ({
      sufficientEvidence: state.sufficientEvidence,
    }))
    .addNode("rewrite_query", async (state) => {
      const rewritten = await deps.rewriteQuery(state.activeQuestion);
      const next = rewritten.trim().length > 0 ? rewritten.trim() : state.activeQuestion;
      return {
        activeQuestion: next,
        rewriteUsed: true,
        candidates: [],
        evidence: [],
        sufficientEvidence: false,
        bestRelevanceScore: null,
      };
    })
    .addNode("generate_answer", async (state) => {
      const generated = await generateAnswerFromEvidence(
        state.activeQuestion,
        state.evidence,
        deps.synthesizeAnswer,
      );
      return { generated };
    })
    .addNode("validate_citations", (state) => {
      const generated = state.generated;
      if (!generated) {
        return {
          citationsValid: false,
          abstainReason: "missing_generation",
        };
      }
      const check = validateAnswerCitations({
        evidence: state.evidence,
        modelResult: generated.modelResult,
        answer: generated.answer,
      });
      if (!check.valid) {
        return {
          citationsValid: false,
          abstainReason: check.reason,
        };
      }
      return {
        citationsValid: true,
        answer: generated.answer,
        citations: check.citations,
        outcome: "answered" as const,
      };
    })
    .addNode("finish_answered", () => ({}))
    .addNode("abstain", (state) => {
      const reason =
        state.abstainReason ??
        (state.rewriteUsed && !state.sufficientEvidence
          ? "insufficient_evidence_after_rewrite"
          : "insufficient_evidence");
      return {
        outcome: "abstained" as const,
        abstainReason: reason,
        answer: "",
        citations: [],
      };
    })
    .addEdge(START, "question_router")
    .addEdge("question_router", "retrieve_documents")
    .addEdge("retrieve_documents", "rerank_documents")
    .addEdge("rerank_documents", "evaluate_relevance")
    .addConditionalEdges("evaluate_relevance", routeAfterRelevance, {
      generate_answer: "generate_answer",
      rewrite_query: "rewrite_query",
      abstain: "abstain",
    })
    .addEdge("rewrite_query", "retrieve_documents")
    .addEdge("generate_answer", "validate_citations")
    .addConditionalEdges("validate_citations", routeAfterValidate, {
      finish_answered: "finish_answered",
      abstain: "abstain",
    })
    .addEdge("finish_answered", END)
    .addEdge("abstain", END);

  return graph.compile();
}