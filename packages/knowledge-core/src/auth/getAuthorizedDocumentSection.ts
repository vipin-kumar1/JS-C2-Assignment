import { formatSectionReference } from "../citations/formatSectionReference.js";
import { getPool } from "../db/pool.js";
import type { AuthenticatedTeamContext } from "./resolveApiKey.js";
import { authorizedOwnerTeamNames } from "../retrieval/authorizedSql.js";

type SectionRow = {
  section_id: string;
  document_id: string;
  logical_document_id: string;
  title: string;
  section_title: string;
  section_path: string;
  content: string;
  chunk_index: number;
  team_name: string;
};

export type AuthorizedDocumentSection = {
  sectionId: string;
  documentId: string;
  logicalDocumentId: string;
  documentTitle: string;
  sectionHeading: string;
  sectionPath: string;
  sectionReference: string;
  ownerTeam: string;
  content: string;
  chunkIndex: number;
};

/**
 * Loads one document section when the viewer team is allowed to read the owner team.
 * Returns null when the section is missing or not authorized (caller maps to 404).
 */
export type GetAuthorizedSectionFilter = {
  /** Optional re-check that the section belongs to this document row id. */
  documentId?: string;
  /** Optional logical id from document front matter. */
  logicalDocumentId?: string;
};

export async function getAuthorizedDocumentSection(
  sectionId: string,
  auth: AuthenticatedTeamContext,
  filter?: GetAuthorizedSectionFilter,
): Promise<AuthorizedDocumentSection | null> {
  const allowedTeams = authorizedOwnerTeamNames(auth);
  if (allowedTeams.length === 0) {
    return null;
  }

  const params: unknown[] = [
    sectionId,
    allowedTeams.map((name) => name.toLowerCase()),
  ];
  let documentClause = "";
  if (filter?.documentId) {
    params.push(filter.documentId);
    documentClause += ` AND d.id = $${params.length}`;
  }
  if (filter?.logicalDocumentId) {
    params.push(filter.logicalDocumentId.toLowerCase());
    documentClause += ` AND LOWER(d.logical_document_id) = $${params.length}`;
  }

  const result = await getPool().query<SectionRow>(
    `SELECT ds.id AS section_id,
            d.id AS document_id,
            d.logical_document_id,
            d.title,
            ds.section_title,
            ds.section_path,
            ds.content,
            ds.chunk_index,
            t.name AS team_name
     FROM document_sections ds
     INNER JOIN documents d ON d.id = ds.document_id
     INNER JOIN teams t ON t.id = d.team_id
     WHERE ds.id = $1
       AND d.is_current_version = TRUE
       AND LOWER(t.name) = ANY($2::text[])${documentClause}`,
    params,
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    sectionId: row.section_id,
    documentId: row.document_id,
    logicalDocumentId: row.logical_document_id,
    documentTitle: row.title,
    sectionHeading: row.section_title,
    sectionPath: row.section_path,
    sectionReference: formatSectionReference(
      row.logical_document_id,
      row.section_path,
      row.section_title,
    ),
    ownerTeam: row.team_name,
    content: row.content,
    chunkIndex: row.chunk_index,
  };
}