/** One embedding = a fixed-length list of numbers (vector). */
export type EmbeddingVector = number[];

export interface EmbeddingProvider {
  readonly providerName: string;
  readonly model: string;
  readonly dimensions: number;

  /** Indexing / storage: one document section or passage. */
  embedDocument(text: string): Promise<EmbeddingVector>;

  /** Batch index of multiple sections (same space as embedDocument). */
  embedDocuments(texts: string[]): Promise<EmbeddingVector[]>;

  /** Search-time encoding of the user question (may use same model). */
  embedQuery(text: string): Promise<EmbeddingVector>;
}