import type { AskCitation } from "@ska/shared-types";
import type { EvidenceSectionHit } from "../retrieval/applyRerank.js";
import type { RagLlmAnswerResult } from "../rag/generateAnswerFromEvidence.js";
import { formatSectionReference, makeSupportingExcerpt } from "./formatSectionReference.js";

export type CitationValidationInput = {
  evidence: readonly EvidenceSectionHit[];
  modelResult: RagLlmAnswerResult;
  answer: string;
};

export type CitationValidationResult =
  | { valid: true; citations: AskCitation[] }
  | { valid: false; reason: string };

function evidenceBySectionId(
  evidence: readonly EvidenceSectionHit[],
): Map<string, EvidenceSectionHit> {
  return new Map(evidence.map((row) => [row.sectionId, row]));
}

export function citationFromEvidenceHit(hit: EvidenceSectionHit): AskCitation {
  return {
    documentTitle: hit.documentTitle,
    logicalDocumentId: hit.logicalDocumentId,
    documentId: hit.documentId,
    sectionId: hit.sectionId,
    sectionHeading: hit.sectionTitle,
    sectionPath: hit.sectionPath,
    sectionReference: formatSectionReference(
      hit.logicalDocumentId,
      hit.sectionPath,
      hit.sectionTitle,
    ),
    ownerTeam: hit.ownerTeamName,
    supportingExcerpt: makeSupportingExcerpt(hit.content),
  };
}

/**
 * Builds citations only from authorized retrieved sections.
 * Rejects invented section IDs (and unknown document ids if ever supplied by the model).
 */
export function validateAnswerCitations(
  input: CitationValidationInput,
): CitationValidationResult {
  const { evidence, modelResult, answer } = input;

  if (modelResult.abstain) {
    return { valid: false, reason: "model_abstain" };
  }
  if (answer.trim().length === 0) {
    return { valid: false, reason: "empty_answer" };
  }
  if (modelResult.citedSectionIds.length === 0) {
    return { valid: false, reason: "no_cited_sections" };
  }

  const allowed = evidenceBySectionId(evidence);
  const citations: AskCitation[] = [];

  for (const sectionId of modelResult.citedSectionIds) {
    const row = allowed.get(sectionId);
    if (!row) {
      return { valid: false, reason: "citation_not_in_evidence" };
    }

    citations.push(citationFromEvidenceHit(row));
  }

  if (citations.length === 0) {
    return { valid: false, reason: "no_valid_citations" };
  }

  return { valid: true, citations };
}