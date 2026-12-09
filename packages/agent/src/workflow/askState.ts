import { Annotation } from "@langchain/langgraph";
import type {
  EvidenceSectionHit,
  GeneratedRagAnswer,
  SectionRetrievalHit,
} from "@ska/knowledge-core";
import type { AskCitation } from "@ska/shared-types";

export type AskWorkflowOutcome = "pending" | "answered" | "abstained";

export const AskStateAnnotation = Annotation.Root({
  question: Annotation<string>,
  activeQuestion: Annotation<string>,
  rewriteUsed: Annotation<boolean>,
  candidates: Annotation<SectionRetrievalHit[]>,
  evidence: Annotation<EvidenceSectionHit[]>,
  sufficientEvidence: Annotation<boolean>,
  bestRelevanceScore: Annotation<number | null>,
  generated: Annotation<GeneratedRagAnswer | null>,
  citationsValid: Annotation<boolean>,
  outcome: Annotation<AskWorkflowOutcome>,
  answer: Annotation<string>,
  citations: Annotation<AskCitation[]>,
  abstainReason: Annotation<string | null>,
});

export type AskGraphState = typeof AskStateAnnotation.State;