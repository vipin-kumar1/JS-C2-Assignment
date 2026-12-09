import {
  KnowledgeNotFoundError,
  getAuthorizedDocumentSection,
  type AuthenticatedTeamContext,
} from "@ska/knowledge-core";
import type { DocumentSectionResponse } from "@ska/shared-types";
import { HttpError } from "../errors/HttpError.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function loadAuthorizedSection(
  sectionId: string,
  auth: AuthenticatedTeamContext,
): Promise<DocumentSectionResponse> {
  if (!UUID_RE.test(sectionId)) {
    throw new HttpError(400, "sectionId must be a valid UUID");
  }

  const section = await getAuthorizedDocumentSection(sectionId, auth);
  if (!section) {
    throw new KnowledgeNotFoundError();
  }

  return section;
}