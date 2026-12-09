import {
  NOT_FOUND_MESSAGE,
  citationFromEvidenceHit,
  getAuthorizedDocumentSection,
  listAuthorizedDocumentSources,
  makeSupportingExcerpt,
  retrieveRerankedEvidence,
  type AuthenticatedTeamContext,
  type GetAuthorizedSectionFilter,
} from "@ska/knowledge-core";
import type { AskCitation } from "@ska/shared-types";
import { embedQueryForRetrieval, rerankSections } from "./retrievalWiring.js";

export type SearchKnowledgeResult = {
  viewerTeam: string;
  question: string;
  resultCount: number;
  sufficientEvidence: boolean;
  results: Array<{
    sectionId: string;
    documentId: string;
    logicalDocumentId: string;
    documentTitle: string;
    sectionReference: string;
    ownerTeam: string;
    relevanceScore: number;
    excerpt: string;
  }>;
  citations: AskCitation[];
};

export async function searchKnowledge(
  question: string,
  auth: AuthenticatedTeamContext,
): Promise<SearchKnowledgeResult> {
  const trimmed = question.trim();
  if (trimmed.length === 0) {
    throw new Error('"question" must not be empty');
  }

  const retrieval = await retrieveRerankedEvidence(trimmed, auth, {
    embedQuery: embedQueryForRetrieval,
    rerankSections,
  });

  const evidence = retrieval.evidence;
  const citations = evidence.map((hit) => citationFromEvidenceHit(hit));

  return {
    viewerTeam: retrieval.viewerTeam,
    question: retrieval.question,
    resultCount: evidence.length,
    sufficientEvidence: retrieval.sufficientEvidence,
    results: evidence.map((hit) => ({
      sectionId: hit.sectionId,
      documentId: hit.documentId,
      logicalDocumentId: hit.logicalDocumentId,
      documentTitle: hit.documentTitle,
      sectionReference: citationFromEvidenceHit(hit).sectionReference,
      ownerTeam: hit.ownerTeamName,
      relevanceScore: hit.relevanceScore,
      excerpt: makeSupportingExcerpt(hit.content),
    })),
    citations,
  };
}

export async function getDocumentSection(
  auth: AuthenticatedTeamContext,
  input: {
    sectionId: string;
    documentId?: string;
    logicalDocumentId?: string;
  },
) {
  const filter: GetAuthorizedSectionFilter = {};
  if (input.documentId) {
    filter.documentId = input.documentId;
  }
  if (input.logicalDocumentId) {
    filter.logicalDocumentId = input.logicalDocumentId;
  }

  const section = await getAuthorizedDocumentSection(
    input.sectionId,
    auth,
    Object.keys(filter).length > 0 ? filter : undefined,
  );

  if (!section) {
    throw new Error(NOT_FOUND_MESSAGE);
  }

  return section;
}

export async function listSources(auth: AuthenticatedTeamContext) {
  const documents = await listAuthorizedDocumentSources(auth);
  return {
    viewerTeam: auth.teamName,
    documentCount: documents.length,
    documents,
  };
}