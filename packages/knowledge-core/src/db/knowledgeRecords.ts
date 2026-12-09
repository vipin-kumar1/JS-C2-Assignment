import { randomUUID } from "node:crypto";
import { getPool } from "./pool.js";

export type TeamRecord = {
  id: string;
  name: string;
};

export type DocumentRecord = {
  id: string;
  title: string;
  logicalDocumentId: string;
  teamId: string;
  version: number;
  documentDate: string;
  isCurrentVersion: boolean;
};

export type DocumentSectionRecord = {
  id: string;
  documentId: string;
  sectionTitle: string;
  sectionPath: string;
  content: string;
  chunkIndex: number;
};

export type DemoWriteResult = {
  teamId: string;
  documentId: string;
  sectionId: string;
};

/**
 * Inserts one sample team, document, section, and audit row for learning and smoke tests.
 * Safe to run multiple times (uses a unique team name each run).
 */
export async function insertDemoKnowledgeRecords(): Promise<DemoWriteResult> {
  const pool = getPool();
  const client = await pool.connect();
  const runId = randomUUID().slice(0, 8);
  const logicalDocumentId = randomUUID();

  try {
    await client.query("BEGIN");

    const teamResult = await client.query<{ id: string }>(
      `INSERT INTO teams (name)
       VALUES ($1)
       RETURNING id`,
      [`demo-team-${runId}`],
    );
    const teamId = teamResult.rows[0]?.id;
    if (!teamId) {
      throw new Error("Failed to insert team");
    }

    await client.query(
      `INSERT INTO api_keys (team_id, label, key_hash)
       VALUES ($1, $2, $3)`,
      [teamId, "demo-key", "demo-hash-not-a-real-key"],
    );

    const documentResult = await client.query<{ id: string }>(
      `INSERT INTO documents (
        title,
        logical_document_id,
        team_id,
        version,
        document_date,
        is_current_version
      )
      VALUES ($1, $2, $3, 1, CURRENT_DATE, TRUE)
      RETURNING id`,
      [
        "Annual Leave Policy",
        logicalDocumentId,
        teamId,
      ],
    );
    const documentId = documentResult.rows[0]?.id;
    if (!documentId) {
      throw new Error("Failed to insert document");
    }

    const sectionResult = await client.query<{ id: string }>(
      `INSERT INTO document_sections (
        document_id,
        section_title,
        section_path,
        content,
        chunk_index
      )
      VALUES ($1, $2, $3, $4, 0)
      RETURNING id`,
      [
        documentId,
        "Entitlement",
        "policies/leave/entitlement",
        "Full-time employees receive 20 days of annual leave per year.",
      ],
    );
    const sectionId = sectionResult.rows[0]?.id;
    if (!sectionId) {
      throw new Error("Failed to insert document section");
    }

    await client.query(
      `INSERT INTO audit_logs (team_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        teamId,
        "demo.insert",
        "document",
        documentId,
        JSON.stringify({ source: "insertDemoKnowledgeRecords" }),
      ],
    );

    await client.query("COMMIT");

    return { teamId, documentId, sectionId };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function readDocumentWithSections(
  documentId: string,
): Promise<{
  document: DocumentRecord | null;
  sections: DocumentSectionRecord[];
}> {
  const pool = getPool();

  const documentResult = await pool.query<{
    id: string;
    title: string;
    logical_document_id: string;
    team_id: string;
    version: number;
    document_date: Date;
    is_current_version: boolean;
  }>(
    `SELECT id, title, logical_document_id, team_id, version, document_date, is_current_version
     FROM documents
     WHERE id = $1`,
    [documentId],
  );

  const row = documentResult.rows[0];
  if (!row) {
    return { document: null, sections: [] };
  }

  const document: DocumentRecord = {
    id: row.id,
    title: row.title,
    logicalDocumentId: row.logical_document_id,
    teamId: row.team_id,
    version: row.version,
    documentDate: row.document_date.toISOString().slice(0, 10),
    isCurrentVersion: row.is_current_version,
  };

  const sectionResult = await pool.query<{
    id: string;
    document_id: string;
    section_title: string;
    section_path: string;
    content: string;
    chunk_index: number;
  }>(
    `SELECT id, document_id, section_title, section_path, content, chunk_index
     FROM document_sections
     WHERE document_id = $1
     ORDER BY chunk_index ASC`,
    [documentId],
  );

  const sections: DocumentSectionRecord[] = sectionResult.rows.map((section) => ({
    id: section.id,
    documentId: section.document_id,
    sectionTitle: section.section_title,
    sectionPath: section.section_path,
    content: section.content,
    chunkIndex: section.chunk_index,
  }));

  return { document, sections };
}