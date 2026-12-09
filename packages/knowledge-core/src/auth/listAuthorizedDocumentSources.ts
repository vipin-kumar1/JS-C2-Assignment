import { getPool } from "../db/pool.js";
import type { AuthenticatedTeamContext } from "./resolveApiKey.js";
import { authorizedOwnerTeamNames } from "../retrieval/authorizedSql.js";

type SourceRow = {
  document_id: string;
  logical_document_id: string;
  title: string;
  team_name: string;
  section_count: string;
};

export type AuthorizedDocumentSource = {
  documentId: string;
  logicalDocumentId: string;
  documentTitle: string;
  ownerTeam: string;
  sectionCount: number;
};

/**
 * Lists current-version documents the authenticated viewer team may access.
 */
export async function listAuthorizedDocumentSources(
  auth: AuthenticatedTeamContext,
): Promise<AuthorizedDocumentSource[]> {
  const allowedTeams = authorizedOwnerTeamNames(auth);
  if (allowedTeams.length === 0) {
    return [];
  }

  const result = await getPool().query<SourceRow>(
    `SELECT d.id AS document_id,
            d.logical_document_id,
            d.title,
            t.name AS team_name,
            COUNT(ds.id)::text AS section_count
     FROM documents d
     INNER JOIN teams t ON t.id = d.team_id
     LEFT JOIN document_sections ds ON ds.document_id = d.id
     WHERE d.is_current_version = TRUE
       AND LOWER(t.name) = ANY($1::text[])
     GROUP BY d.id, d.logical_document_id, d.title, t.name
     ORDER BY d.title ASC`,
    [allowedTeams.map((name) => name.toLowerCase())],
  );

  return result.rows.map((row) => ({
    documentId: row.document_id,
    logicalDocumentId: row.logical_document_id,
    documentTitle: row.title,
    ownerTeam: row.team_name,
    sectionCount: Number.parseInt(row.section_count, 10) || 0,
  }));
}