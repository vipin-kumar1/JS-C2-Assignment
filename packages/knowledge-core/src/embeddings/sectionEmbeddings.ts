import { getPool } from "../db/pool.js";
import { setSectionContentEmbedding } from "./pgVector.js";

export type SectionChunkForEmbedding = {
  sectionId: string;
  content: string;
  sectionPath: string;
  chunkIndex: number;
  documentTitle: string;
};

export async function listSectionChunksPendingEmbedding(
  limit: number,
): Promise<SectionChunkForEmbedding[]> {
  const result = await getPool().query<{
    section_id: string;
    content: string;
    section_path: string;
    chunk_index: number;
    title: string;
  }>(
    `SELECT ds.id AS section_id,
            ds.content,
            ds.section_path,
            ds.chunk_index,
            d.title
     FROM document_sections ds
     INNER JOIN documents d ON d.id = ds.document_id
     WHERE ds.content_embedding IS NULL
       AND d.is_current_version = TRUE
     ORDER BY ds.created_at ASC
     LIMIT $1`,
    [limit],
  );

  return result.rows.map((row) => ({
    sectionId: row.section_id,
    content: row.content,
    sectionPath: row.section_path,
    chunkIndex: row.chunk_index,
    documentTitle: row.title,
  }));
}

export async function saveSectionEmbedding(
  sectionId: string,
  embedding: readonly number[],
  model: string,
): Promise<void> {
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await setSectionContentEmbedding(client, sectionId, embedding, model);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export type StoredSectionEmbedding = {
  sectionId: string;
  model: string | null;
  embeddedAt: string | null;
  dimensions: number;
};

export async function getStoredSectionEmbedding(
  sectionId: string,
): Promise<StoredSectionEmbedding | null> {
  const result = await getPool().query<{
    section_id: string;
    embedding_model: string | null;
    embedded_at: string | null;
    vector_text: string | null;
  }>(
    `SELECT id AS section_id,
            embedding_model,
            embedded_at,
            content_embedding::text AS vector_text
     FROM document_sections
     WHERE id = $1`,
    [sectionId],
  );

  const row = result.rows[0];
  if (!row || row.vector_text === null) {
    return null;
  }

  const dimensions = parsePgVectorLiteral(row.vector_text).length;
  return {
    sectionId: row.section_id,
    model: row.embedding_model,
    embeddedAt: row.embedded_at,
    dimensions,
  };
}

function parsePgVectorLiteral(text: string): number[] {
  const trimmed = text.trim();
  if (!trimmed.startsWith("[") || !trimmed.endsWith("]")) {
    throw new Error("Invalid pgvector text");
  }
  const inner = trimmed.slice(1, -1).trim();
  if (inner.length === 0) {
    return [];
  }
  return inner.split(",").map((part) => Number.parseFloat(part.trim()));
}

/** For tests: confirm literal round-trips through `::vector`. */
export async function assertSectionEmbeddingMatches(
  sectionId: string,
  expected: readonly number[],
): Promise<boolean> {
  const result = await getPool().query<{ vector_text: string }>(
    `SELECT content_embedding::text AS vector_text
     FROM document_sections
     WHERE id = $1`,
    [sectionId],
  );
  const stored = result.rows[0]?.vector_text;
  if (!stored) {
    return false;
  }
  const parsed = parsePgVectorLiteral(stored);
  if (parsed.length !== expected.length) {
    return false;
  }
  return parsed.every((value, index) => Math.abs(value - (expected[index] ?? 0)) < 1e-5);
}