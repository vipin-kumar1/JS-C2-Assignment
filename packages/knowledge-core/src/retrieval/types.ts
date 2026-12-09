export type RetrievalSource = "vector" | "keyword";

export type SectionRetrievalHit = {
  sectionId: string;
  documentId: string;
  logicalDocumentId: string;
  content: string;
  sectionPath: string;
  sectionTitle: string;
  documentTitle: string;
  ownerTeamName: string;
  chunkIndex: number;
  vectorScore: number | null;
  keywordScore: number | null;
  combinedScore: number;
  sources: RetrievalSource[];
};

export type AuthorizedRetrievalResult = {
  question: string;
  viewerTeam: string;
  hits: SectionRetrievalHit[];
};

/** Injected by the API layer (`@ska/llm-adapters`); not imported inside knowledge-core. */
export type QueryEmbeddingGenerator = (
  question: string,
) => Promise<readonly number[] | null>;