import type { RetrievalConfig } from "@ska/config";
import { getPool } from "../db/pool.js";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";
import { authorizedOwnerTeamNames } from "./authorizedSql.js";
import type { SectionRetrievalHit } from "./types.js";

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "is",
  "are",
  "was",
  "were",
  "be",
  "been",
  "being",
  "how",
  "what",
  "when",
  "where",
  "who",
  "which",
  "why",
  "must",
  "should",
  "can",
  "could",
  "would",
  "do",
  "does",
  "did",
  "have",
  "has",
  "had",
  "i",
  "me",
  "my",
  "we",
  "our",
  "you",
  "your",
  "in",
  "on",
  "at",
  "to",
  "for",
  "of",
  "and",
  "or",
  "it",
  "its",
  "this",
  "that",
  "there",
  "any",
  "many",
  "much",
  "soon",
  "get",
  "give",
  "tell",
]);

function escapeIlikeLiteral(term: string): string {
  return term.replaceAll("%", "\\%").replaceAll("_", "\\_");
}

/** Tokens used for ILIKE keyword retrieval (full questions rarely appear verbatim in docs). */
export function extractKeywordTerms(question: string): string[] {
  const tokens = question.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  const terms = tokens.filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
  const unique = [...new Set(terms)];

  if (unique.length >= 2) {
    for (let i = 0; i < tokens.length - 1; i += 1) {
      const a = tokens[i];
      const b = tokens[i + 1];
      if (
        a &&
        b &&
        a.length >= 3 &&
        b.length >= 3 &&
        !STOP_WORDS.has(a) &&
        !STOP_WORDS.has(b)
      ) {
        unique.push(`${a} ${b}`);
      }
    }
  }

  const lower = question.toLowerCase();
  const phraseMatch = lower.match(
    /\b([a-z0-9]+(?:\s+(?:of|and|for|in|to)\s+[a-z0-9]+)+)\b/g,
  );
  if (phraseMatch) {
    for (const phrase of phraseMatch) {
      const phraseTokens = phrase.match(/[a-z0-9]+/g) ?? [];
      if (phraseTokens.some((t) => !STOP_WORDS.has(t) && t.length >= 4)) {
        unique.push(phrase.trim());
      }
    }
  }

  return [...new Set(unique)].slice(0, 12);
}

function toIlikePatterns(question: string): string[] {
  const trimmed = question.trim();
  const terms = extractKeywordTerms(trimmed);
  if (terms.length === 0 && trimmed.length > 0) {
    return [`%${escapeIlikeLiteral(trimmed)}%`];
  }
  return terms.map((term) => `%${escapeIlikeLiteral(term)}%`);
}

type KeywordRow = {
  section_id: string;
  document_id: string;
  logical_document_id: string;
  content: string;
  section_title: string;
  section_path: string;
  chunk_index: number;
  title: string;
  team_name: string;
  match_rank: number;
};

/**
 * Keyword search with team + current-version filters in SQL (no post-filter in app).
 */
export async function searchAuthorizedKeyword(
  question: string,
  auth: AuthenticatedTeamContext,
  config: RetrievalConfig,
): Promise<SectionRetrievalHit[]> {
  const allowedTeams = authorizedOwnerTeamNames(auth);
  if (allowedTeams.length === 0) {
    return [];
  }

  const patterns = toIlikePatterns(question);
  const result = await getPool().query<KeywordRow>(
    `SELECT ds.id AS section_id,
            d.id AS document_id,
            d.logical_document_id,
            ds.content,
            ds.section_title,
            ds.section_path,
            ds.chunk_index,
            d.title,
            t.name AS team_name,
            ROW_NUMBER() OVER (
              ORDER BY (
                SELECT SUM(
                  CASE
                    WHEN ds.section_title ILIKE p.pattern ESCAPE '\\' THEN 2
                    WHEN ds.section_path ILIKE p.pattern ESCAPE '\\' THEN 2
                    WHEN ds.content ILIKE p.pattern ESCAPE '\\' THEN 1
                    WHEN d.title ILIKE p.pattern ESCAPE '\\' THEN 1
                    ELSE 0
                  END
                )::int
                FROM unnest($2::text[]) AS p(pattern)
                WHERE ds.content ILIKE p.pattern ESCAPE '\\'
                   OR ds.section_title ILIKE p.pattern ESCAPE '\\'
                   OR ds.section_path ILIKE p.pattern ESCAPE '\\'
                   OR d.title ILIKE p.pattern ESCAPE '\\'
              ) DESC,
              LENGTH(ds.content) ASC,
              ds.chunk_index ASC
            ) AS match_rank
     FROM document_sections ds
     INNER JOIN documents d ON d.id = ds.document_id
     INNER JOIN teams t ON t.id = d.team_id
     WHERE d.is_current_version = TRUE
       AND LOWER(t.name) = ANY($1::text[])
       AND (
         ds.content ILIKE ANY($2)
         OR ds.section_title ILIKE ANY($2)
         OR ds.section_path ILIKE ANY($2)
         OR d.title ILIKE ANY($2)
       )
     ORDER BY match_rank
     LIMIT $3`,
    [allowedTeams, patterns, config.keywordSearchLimit],
  );

  return result.rows.map((row) => {
    const keywordScore = 1 / row.match_rank;
    return {
      sectionId: row.section_id,
      documentId: row.document_id,
      logicalDocumentId: row.logical_document_id,
      content: row.content,
      sectionPath: row.section_path,
      sectionTitle: row.section_title,
      documentTitle: row.title,
      ownerTeamName: row.team_name,
      chunkIndex: row.chunk_index,
      vectorScore: null,
      keywordScore,
      combinedScore: keywordScore,
      sources: ["keyword"],
    };
  });
}