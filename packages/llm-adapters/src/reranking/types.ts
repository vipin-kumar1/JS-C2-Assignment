export type RerankCandidateInput = {
  id: string;
  text: string;
  /** Non-secret hints from retrieval (e.g. prior combined score as string). */
  metadata?: Record<string, string>;
};

export type RerankScoredItem = {
  id: string;
  relevanceScore: number;
};

export interface RerankingProvider {
  readonly providerName: string;
  readonly model: string;
  rerank(
    query: string,
    candidates: RerankCandidateInput[],
  ): Promise<RerankScoredItem[]>;
}