import { readFile } from "node:fs/promises";
import { getPool } from "../db/pool.js";
import { buildSectionChunks, type SectionChunk } from "./chunkSections.js";
import {
  parseMarkdownDocument,
  type ParsedFrontMatter,
  type ParsedMarkdownSection,
} from "./parseMarkdown.js";
import { resolveKnowledgeBaseMarkdownPath } from "./knowledgeBasePath.js";

export type IngestPreview = {
  sourceFile: string;
  frontMatter: ParsedFrontMatter;
  sections: ParsedMarkdownSection[];
  chunks: SectionChunk[];
};

export type IngestPersistResult = {
  preview: IngestPreview;
  teamId: string;
  documentId: string;
  sectionRowCount: number;
  isCurrentVersion: boolean;
};

export async function readAndParseKnowledgeMarkdown(
  knowledgeBaseDir: string,
  fileName: string,
): Promise<IngestPreview> {
  const absolutePath = resolveKnowledgeBaseMarkdownPath(knowledgeBaseDir, fileName);
  const markdown = await readFile(absolutePath, "utf8");
  const parsed = parseMarkdownDocument(markdown);
  const chunks = buildSectionChunks(parsed.sections);

  return {
    sourceFile: fileName,
    frontMatter: parsed.frontMatter,
    sections: parsed.sections,
    chunks,
  };
}

async function upsertTeam(client: import("pg").PoolClient, teamName: string): Promise<string> {
  const result = await client.query<{ id: string }>(
    `INSERT INTO teams (name)
     VALUES ($1)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [teamName],
  );
  const teamId = result.rows[0]?.id;
  if (!teamId) {
    throw new Error(`Failed to resolve team: ${teamName}`);
  }
  return teamId;
}

export async function ingestKnowledgeMarkdownFile(
  knowledgeBaseDir: string,
  fileName: string,
  options?: { dryRun?: boolean },
): Promise<IngestPersistResult | IngestPreview> {
  const preview = await readAndParseKnowledgeMarkdown(knowledgeBaseDir, fileName);

  if (options?.dryRun) {
    return preview;
  }

  const pool = getPool();
  const client = await pool.connect();
  const { frontMatter, chunks } = preview;

  try {
    await client.query("BEGIN");

    const teamId = await upsertTeam(client, frontMatter.team);

    if (frontMatter.current) {
      await client.query(
        `UPDATE documents
         SET is_current_version = FALSE, updated_at = NOW()
         WHERE logical_document_id = $1`,
        [frontMatter.docId],
      );
    }

    const documentResult = await client.query<{ id: string }>(
      `INSERT INTO documents (
         title,
         logical_document_id,
         team_id,
         version,
         document_date,
         is_current_version
       )
       VALUES ($1, $2, $3, $4, $5::date, $6)
       ON CONFLICT (logical_document_id, version)
       DO UPDATE SET
         title = EXCLUDED.title,
         team_id = EXCLUDED.team_id,
         document_date = EXCLUDED.document_date,
         is_current_version = EXCLUDED.is_current_version,
         updated_at = NOW()
       RETURNING id`,
      [
        frontMatter.title,
        frontMatter.docId,
        teamId,
        frontMatter.version,
        frontMatter.date,
        frontMatter.current,
      ],
    );

    const documentId = documentResult.rows[0]?.id;
    if (!documentId) {
      throw new Error("Failed to upsert document");
    }

    await client.query(`DELETE FROM document_sections WHERE document_id = $1`, [
      documentId,
    ]);

    for (const chunk of chunks) {
      await client.query(
        `INSERT INTO document_sections (
           document_id,
           section_title,
           section_path,
           content,
           chunk_index
         )
         VALUES ($1, $2, $3, $4, $5)`,
        [
          documentId,
          chunk.sectionTitle,
          chunk.sectionPath,
          chunk.content,
          chunk.chunkIndex,
        ],
      );
    }

    await client.query(
      `INSERT INTO audit_logs (team_id, action, entity_type, entity_id, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [
        teamId,
        "knowledge.ingest",
        "document",
        documentId,
        JSON.stringify({
          sourceFile: fileName,
          logicalDocumentId: frontMatter.docId,
          version: frontMatter.version,
          chunkCount: chunks.length,
        }),
      ],
    );

    await client.query("COMMIT");

    return {
      preview,
      teamId,
      documentId,
      sectionRowCount: chunks.length,
      isCurrentVersion: frontMatter.current,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}