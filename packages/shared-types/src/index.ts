/** Standard API health payload used by web, API, and MCP. */
export type HealthResponse = {
  status: "ok";
  service: "api" | "mcp-server";
};

export type DatabaseHealthResponse = {
  status: "ok" | "error";
  database: {
    connected: boolean;
    pgvectorInstalled?: boolean;
  };
  error?: string;
};

/** JSON body returned by centralized Express error middleware. */
export type ApiErrorBody = {
  error: {
    message: string;
    statusCode: number;
    /** Echoes `X-Request-Id` for support and log correlation. */
    requestId?: string;
  };
};

/** Chat contracts (RAG pipeline hooks in later steps). */
export type ChatRole = "user" | "assistant" | "system";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type ChatRequest = {
  messages: ChatMessage[];
};

export type ChatResponse = {
  message: ChatMessage;
};

/** POST /ask — user question (Phase 2). */
export type AskRequest = {
  question: string;
};

/** Traceable source for an answerable RAG response (Phase 11). */
export type AskCitation = {
  documentTitle: string;
  /** Logical id from document front matter (e.g. all-employee-handbook). */
  logicalDocumentId: string;
  /** Database UUID for the ingested document version row. */
  documentId: string;
  sectionId: string;
  sectionHeading: string;
  sectionPath: string;
  /** Human-facing chapter / subsection label (handbook numbering preserved). */
  sectionReference: string;
  ownerTeam: string;
  supportingExcerpt: string;
};

/** POST /ask — answer from authorized knowledge search. */
export type AskResponse = {
  answer: string;
  citations: AskCitation[];
  abstained: boolean;
};

/** Catalog entry for list_sources / authorized document listing. */
export type DocumentSourceSummary = {
  documentId: string;
  logicalDocumentId: string;
  documentTitle: string;
  ownerTeam: string;
  sectionCount: number;
};

/** GET /sections/:sectionId — full section text the viewer may read. */
export type DocumentSectionResponse = {
  sectionId: string;
  documentId: string;
  logicalDocumentId: string;
  documentTitle: string;
  sectionHeading: string;
  sectionPath: string;
  sectionReference: string;
  ownerTeam: string;
  content: string;
  chunkIndex: number;
};