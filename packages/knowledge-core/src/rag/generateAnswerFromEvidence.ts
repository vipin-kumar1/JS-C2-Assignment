import type { AskCitation } from "@ska/shared-types";
import type { EvidenceSectionHit } from "../retrieval/applyRerank.js";
import { validateAnswerCitations } from "../citations/validateCitations.js";
import { buildRagPrompts, type EvidenceForAnswer } from "./buildRagPrompt.js";

export type RagLlmAnswerResult = {
  answer: string;
  citedSectionIds: string[];
  abstain: boolean;
};

export type RagSynthesizeFn = (params: {
  question: string;
  systemPrompt: string;
  userPrompt: string;
}) => Promise<RagLlmAnswerResult>;

export type GeneratedRagAnswer = {
  answer: string;
  citations: AskCitation[];
  abstained: boolean;
  prompts: ReturnType<typeof buildRagPrompts>;
  evidence: EvidenceForAnswer[];
  modelResult: RagLlmAnswerResult;
  citationValidationReason: string | null;
};

function toEvidenceBlocks(hits: readonly EvidenceSectionHit[]): EvidenceForAnswer[] {
  return hits.map((hit) => ({
    sectionId: hit.sectionId,
    documentId: hit.documentId,
    logicalDocumentId: hit.logicalDocumentId,
    documentTitle: hit.documentTitle,
    sectionHeading: hit.sectionTitle,
    sectionPath: hit.sectionPath,
    ownerTeam: hit.ownerTeamName,
    content: hit.content,
  }));
}

/**
 * Answer generation: evidence in → prompts → LLM (injected).
 * Citations are validated in the LangGraph validate_citations node (or here when no graph).
 */
export async function generateAnswerFromEvidence(
  question: string,
  evidenceHits: readonly EvidenceSectionHit[],
  synthesize: RagSynthesizeFn,
): Promise<GeneratedRagAnswer> {
  const evidence = toEvidenceBlocks(evidenceHits);
  const prompts = buildRagPrompts(question, evidence);

  const modelResult = await synthesize({
    question,
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
  });

  const validation = validateAnswerCitations({
    evidence: evidenceHits,
    modelResult,
    answer: modelResult.abstain ? "" : modelResult.answer,
  });

  return {
    answer: modelResult.abstain ? "" : modelResult.answer,
    citations: validation.valid ? validation.citations : [],
    abstained: modelResult.abstain || !validation.valid,
    prompts,
    evidence,
    modelResult,
    citationValidationReason: validation.valid ? null : validation.reason,
  };
}