import type {
  RerankCandidateInput,
  RerankScoredItem,
  RerankingProvider,
} from "./types.js";

const WORD_RE = /[a-z0-9]+/gi;

function tokenize(text: string): Set<string> {
  const tokens = text.toLowerCase().match(WORD_RE) ?? [];
  return new Set(tokens);
}

function overlapScore(query: string, passage: string): number {
  const q = tokenize(query);
  if (q.size === 0) {
    return 0;
  }
  const p = tokenize(passage);
  let matches = 0;
  for (const term of q) {
    if (p.has(term)) {
      matches += 1;
    }
  }
  return matches / q.size;
}

/**
 * Local reranker: blends lexical overlap with retrieval prior (metadata.priorScore).
 * Replaceable with a cross-encoder / hosted rerank API via the same interface.
 */
export class HeuristicRerankingProvider implements RerankingProvider {
  readonly providerName = "heuristic";
  readonly model: string;
  private readonly priorWeight: number;

  constructor(options?: { model?: string; priorWeight?: number }) {
    this.model = options?.model ?? "heuristic-lexical-v1";
    this.priorWeight = options?.priorWeight ?? 0.35;
  }

  async rerank(
    query: string,
    candidates: RerankCandidateInput[],
  ): Promise<RerankScoredItem[]> {
    const lexicalWeight = 1 - this.priorWeight;

    return candidates
      .map((candidate) => {
        const sectionTitle = candidate.metadata?.sectionTitle ?? "";
        const lexicalBody = overlapScore(query, candidate.text);
        const lexicalTitle = sectionTitle
          ? overlapScore(query, sectionTitle)
          : 0;
        const lexical = Math.max(lexicalBody, lexicalTitle * 1.25);
        const priorRaw = candidate.metadata?.priorScore;
        const prior =
          priorRaw !== undefined ? Math.min(1, Math.max(0, Number(priorRaw))) : 0;
        const safePrior = Number.isFinite(prior) ? prior : 0;
        const relevanceScore = lexicalWeight * lexical + this.priorWeight * safePrior;
        return {
          id: candidate.id,
          relevanceScore: Math.min(1, Math.max(0, relevanceScore)),
        };
      })
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }
}