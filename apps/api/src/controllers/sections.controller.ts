import { KnowledgeNotFoundError, NOT_FOUND_MESSAGE } from "@ska/knowledge-core";
import type { DocumentSectionResponse } from "@ska/shared-types";
import type { NextFunction, Request, Response } from "express";
import { logApiRequest } from "../audit/logApiRequest.js";
import { HttpError } from "../errors/HttpError.js";
import { loadAuthorizedSection } from "../services/sections.service.js";

export async function getSection(
  req: Request<{ sectionId: string }>,
  res: Response<DocumentSectionResponse>,
  next: NextFunction,
): Promise<void> {
  const requestId = res.locals.requestId ?? req.header("x-request-id") ?? null;
  try {
    const authContext = res.locals.authContext;
    if (!authContext) {
      throw new HttpError(401, "Invalid or missing API key");
    }

    const { sectionId } = req.params;
    const section = await loadAuthorizedSection(sectionId, authContext);
    await logApiRequest({
      teamId: authContext.teamId,
      operation: "GET /sections/:sectionId",
      query: sectionId,
      outcome: "found",
      requestId,
      details: { logicalDocumentId: section.logicalDocumentId },
    });
    res.status(200).json(section);
  } catch (error) {
    const authContext = res.locals.authContext;
    if (error instanceof KnowledgeNotFoundError) {
      await logApiRequest({
        teamId: authContext?.teamId,
        operation: "GET /sections/:sectionId",
        query: req.params.sectionId,
        outcome: "not_found",
        requestId,
        details: { message: NOT_FOUND_MESSAGE },
      });
      next(new HttpError(404, error.message));
      return;
    }
    next(error);
  }
}