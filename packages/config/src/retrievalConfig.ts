export type RetrievalConfig = {
  vectorSearchLimit: number;
  keywordSearchLimit: number;
  /** Candidate count after hybrid merge (before reranking). */
  initialRetrievalCount: number;
  /** Evidence sections kept after reranking. */
  finalRerankedCount: number;
  /** Minimum best relevance score to answer (0–1). */
  relevanceThreshold: number;
  hybridVectorWeight: number;
  hybridKeywordWeight: number;
  /** @deprecated Use initialRetrievalCount — kept for older env names. */
  finalResultLimit: number;
};

function parsePositiveInt(
  value: string | undefined,
  fallback: number,
  name: string,
): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 500) {
    throw new Error(`Invalid ${name}: ${value}`);
  }
  return parsed;
}

function parseThreshold(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 1) {
    throw new Error(`Invalid RELEVANCE_THRESHOLD: ${value}`);
  }
  return parsed;
}

function parseWeight(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseFloat(value);
  if (Number.isNaN(parsed) || parsed < 0 || parsed > 1) {
    throw new Error(`Invalid retrieval weight: ${value}`);
  }
  return parsed;
}

export function getRetrievalConfig(): RetrievalConfig {
  const initialRetrievalCount = parsePositiveInt(
    process.env.RETRIEVAL_INITIAL_LIMIT,
    parsePositiveInt(process.env.RETRIEVAL_FINAL_LIMIT, 25, "RETRIEVAL_FINAL_LIMIT"),
    "RETRIEVAL_INITIAL_LIMIT",
  );
  const finalRerankedCount = parsePositiveInt(
    process.env.RETRIEVAL_RERANK_FINAL_LIMIT,
    3,
    "RETRIEVAL_RERANK_FINAL_LIMIT",
  );
  return {
    vectorSearchLimit: parsePositiveInt(
      process.env.RETRIEVAL_VECTOR_LIMIT,
      20,
      "RETRIEVAL_VECTOR_LIMIT",
    ),
    keywordSearchLimit: parsePositiveInt(
      process.env.RETRIEVAL_KEYWORD_LIMIT,
      20,
      "RETRIEVAL_KEYWORD_LIMIT",
    ),
    initialRetrievalCount,
    finalRerankedCount,
    relevanceThreshold: parseThreshold(process.env.RELEVANCE_THRESHOLD, 0.2),
    hybridVectorWeight: parseWeight(process.env.RETRIEVAL_VECTOR_WEIGHT, 0.6),
    hybridKeywordWeight: parseWeight(process.env.RETRIEVAL_KEYWORD_WEIGHT, 0.4),
    finalResultLimit: initialRetrievalCount,
  };
}