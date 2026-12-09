import type { ChatMessage } from "@ska/shared-types";

export { checkDatabaseConnectivity } from "./db/connectivity.js";
export {
  insertDemoKnowledgeRecords,
  readDocumentWithSections,
  type DemoWriteResult,
  type DocumentRecord,
  type DocumentSectionRecord,
  type TeamRecord,
} from "./db/knowledgeRecords.js";
export { runMigrations } from "./db/migrations.js";
export { closePool, getPool } from "./db/pool.js";
export {
  getDefaultKnowledgeBaseDir,
  resolveKnowledgeBaseMarkdownPath,
} from "./ingestion/knowledgeBasePath.js";
export {
  ingestKnowledgeMarkdownFile,
  readAndParseKnowledgeMarkdown,
  type IngestPersistResult,
  type IngestPreview,
} from "./ingestion/ingestDocument.js";
export { ingestAllKnowledgeBaseMarkdown } from "./ingestion/ingestKnowledgeBase.js";
export {
  allowedOwnerTeamsForViewer,
  canViewerAccessOwnerTeam,
  NOT_FOUND_MESSAGE,
} from "./auth/accessMatrix.js";
export {
  assertQuestionAllowedForViewer,
  answerLeaksHrDisciplinaryStages,
  isGeneralDisciplinaryStagesQuestion,
  isOutOfScopeQuestion,
  requiresFinanceTeam,
  requiresHrTeam,
  resolveDevViewerTeamForQuestion,
  type DevViewerTeam,
} from "./auth/questionAccessPolicy.js";
export {
  defaultDevProxyApiKey,
  DEV_VIEWER_TEAM_HEADER,
  isDevBrowserApiKeyDynamicEnabled,
  resolveDevBrowserApiKeyForOwnerTeam,
  resolveDevBrowserApiKeyForQuestion,
} from "./auth/devBrowserApiKey.js";
export { answerKeyRetrievalBoost } from "./retrieval/answerKeyRetrievalBoost.js";
export { redactQueryForAudit } from "./audit/redactQueryForAudit.js";
export {
  recordRequestAudit,
  type RecordRequestAuditInput,
  type RequestAuditChannel,
} from "./audit/recordRequestAudit.js";
export { hashApiKey } from "./auth/apiKeyCrypto.js";
export {
  answerFromAuthorizedKnowledge,
  KnowledgeNotFoundError,
  type AnswerFromKnowledgeOptions,
} from "./auth/searchAuthorizedKnowledge.js";
export {
  generateQueryEmbedding,
  retrieveAuthorizedSections,
  retrieveWithQueryEmbedding,
  type RetrieveAuthorizedOptions,
} from "./retrieval/retrieveAuthorizedSections.js";
export {
  retrieveRerankedEvidence,
  rerankFromCombinedScore,
  type RerankedEvidenceResult,
  type RetrieveRerankedOptions,
  type SectionReranker,
} from "./retrieval/retrieveRerankedEvidence.js";
export { rerankRetrievedCandidates, type RerankCandidatesResult } from "./retrieval/rerankCandidates.js";
export { applyRerankScores, type EvidenceSectionHit } from "./retrieval/applyRerank.js";
export { evaluateEvidenceSufficiency } from "./relevance/evaluateEvidence.js";
export { buildRagPrompts, type EvidenceForAnswer, type RagPromptBundle } from "./rag/buildRagPrompt.js";
export {
  generateAnswerFromEvidence,
  type GeneratedRagAnswer,
  type RagLlmAnswerResult,
  type RagSynthesizeFn,
} from "./rag/generateAnswerFromEvidence.js";
export { mergeHybridRetrievalResults } from "./retrieval/hybridMerge.js";
export {
  citationFromEvidenceHit,
  validateAnswerCitations,
  type CitationValidationInput,
  type CitationValidationResult,
} from "./citations/validateCitations.js";
export {
  formatSectionReference,
  makeSupportingExcerpt,
} from "./citations/formatSectionReference.js";
export {
  type AuthorizedRetrievalResult,
  type QueryEmbeddingGenerator,
  type RetrievalSource,
  type SectionRetrievalHit,
} from "./retrieval/types.js";
export {
  resolveTeamFromApiKey,
  type AuthenticatedTeamContext,
} from "./auth/resolveApiKey.js";
export {
  getAuthorizedDocumentSection,
  type AuthorizedDocumentSection,
  type GetAuthorizedSectionFilter,
} from "./auth/getAuthorizedDocumentSection.js";
export {
  listAuthorizedDocumentSources,
  type AuthorizedDocumentSource,
} from "./auth/listAuthorizedDocumentSources.js";
export { toPgVectorLiteral } from "./embeddings/pgVector.js";
export {
  assertSectionEmbeddingMatches,
  getStoredSectionEmbedding,
  listSectionChunksPendingEmbedding,
  saveSectionEmbedding,
  type SectionChunkForEmbedding,
  type StoredSectionEmbedding,
} from "./embeddings/sectionEmbeddings.js";

export type KnowledgeCoreMode = "skeleton";

export type KnowledgeQueryResult = {
  mode: KnowledgeCoreMode;
  answer: string;
  citations: [];
};

/**
 * Framework-agnostic entry point for retrieval and knowledge operations.
 * No Express or MCP imports belong in this package.
 */
export class KnowledgeCore {
  readonly mode: KnowledgeCoreMode = "skeleton";

  async answerQuestion(_messages: ChatMessage[]): Promise<KnowledgeQueryResult> {
    return {
      mode: this.mode,
      answer: "Knowledge retrieval is not implemented yet.",
      citations: [],
    };
  }
}