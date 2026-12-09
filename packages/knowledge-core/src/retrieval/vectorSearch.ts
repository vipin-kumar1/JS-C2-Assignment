import type { RetrievalConfig } from "@ska/config";
import { getPool } from "../db/pool.js";
import { toPgVectorLiteral } from "../embeddings/pgVector.js";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";
import { authorizedOwnerTeamNames } from "./authorizedSql.js";
import type { SectionRetrievalHit } from "./types.js";

type VectorRow = {
  section_id: string;
  document_id: string;
  logical_document_id: string;
  content: string;
  section_title: string;
  section_path: string;
  chunk_index: number;
  title: string;
  team_name: string;
  cosine_similarity: number;
};

/**
 * Cosine similarity search with team + current-version filters in SQL.
 */
export async function searchAuthorizedVector(
  queryEmbedding: readonly number[],
  auth: AuthenticatedTeamContext,
  config: RetrievalConfig,
): Promise<SectionRetrievalHit[]> {
  const allowedTeams = authorizedOwnerTeamNames(auth);
  if (allowedTeams.length === 0) {
    return [];
  }

  const vectorLiteral = toPgVectorLiteral(queryEmbedding);
  const result = await getPool().query<VectorRow>(
    `SELECT ds.id AS section_id,
            d.id AS document_id,
            d.logical_document_id,
            ds.content,
            ds.section_title,
            ds.section_path,
            ds.chunk_index,
            d.title,
            t.name AS team_name,
            1 - (ds.content_embedding <=> $2::vector) AS cosine_similarity
     FROM document_sections ds
     INNER JOIN documents d ON d.id = ds.document_id
     INNER JOIN teams t ON t.id = d.team_id
     WHERE d.is_current_version = TRUE
       AND LOWER(t.name) = ANY($1::text[])
       AND ds.content_embedding IS NOT NULL
     ORDER BY ds.content_embedding <=> $2::vector
     LIMIT $3`,
    [allowedTeams, vectorLiteral, config.vectorSearchLimit],
  );

  return result.rows.map((row) => ({
    sectionId: row.section_id,
    documentId: row.document_id,
    logicalDocumentId: row.logical_document_id,
    content: row.content,
    sectionPath: row.section_path,
    sectionTitle: row.section_title,
    documentTitle: row.title,
    ownerTeamName: row.team_name,
    chunkIndex: row.chunk_index,
    vectorScore: row.cosine_similarity,
    keywordScore: null,
    combinedScore: row.cosine_similarity,
    sources: ["vector"],
  }));
}