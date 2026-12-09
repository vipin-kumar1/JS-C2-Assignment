import type { AskCitation } from "@ska/shared-types";
import { createAskWorkflow } from "./createAskWorkflow.js";
import type { AskWorkflowDeps } from "./askWorkflowDeps.js";
import type { AskWorkflowOutcome } from "./askState.js";

export type AskWorkflowResult = {
  outcome: AskWorkflowOutcome;
  answer: string;
  citations: AskCitation[];
  abstainReason: string | null;
  /** Final question text used for retrieval (may differ after one rewrite). */
  activeQuestion: string;
  rewriteUsed: boolean;
  bestRelevanceScore: number | null;
};

export async function runAskWorkflow(
  question: string,
  deps: AskWorkflowDeps,
): Promise<AskWorkflowResult> {
  const app = createAskWorkflow(deps);
  const finalState = await app.invoke({
    question,
    activeQuestion: question,
    rewriteUsed: false,
    candidates: [],
    evidence: [],
    sufficientEvidence: false,
    bestRelevanceScore: null,
    generated: null,
    citationsValid: false,
    outcome: "pending",
    answer: "",
    citations: [],
    abstainReason: null,
  });

  return {
    outcome: finalState.outcome,
    answer: finalState.answer,
    citations: finalState.citations,
    abstainReason: finalState.abstainReason,
    activeQuestion: finalState.activeQuestion,
    rewriteUsed: finalState.rewriteUsed,
    bestRelevanceScore: finalState.bestRelevanceScore,
  };
}