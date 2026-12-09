import type { PoolClient } from "pg";

/** Format a JavaScript number array for PostgreSQL `vector` columns. */
export function toPgVectorLiteral(values: readonly number[]): string {
  return `[${values.join(",")}]`;
}

export async function setSectionContentEmbedding(
  client: PoolClient,
  sectionId: string,
  embedding: readonly number[],
  model: string,
): Promise<void> {
  await client.query(
    `UPDATE document_sections
     SET content_embedding = $1::vector,
         embedding_model = $2,
         embedded_at = NOW()
     WHERE id = $3`,
    [toPgVectorLiteral(embedding), model, sectionId],
  );
}