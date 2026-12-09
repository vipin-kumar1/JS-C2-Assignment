import { NOT_FOUND_MESSAGE } from "@ska/knowledge-core";
import type { AskRequest, AskResponse } from "@ska/shared-types";
import type { NextFunction, Request, Response } from "express";
import { logApiRequest } from "../audit/logApiRequest.js";
import { HttpError } from "../errors/HttpError.js";
import { createAuthorizedAnswer } from "../services/ask.service.js";

function parseQuestion(body: unknown): string {
  if (typeof body !== "object" || body === null || !("question" in body)) {
    throw new HttpError(400, 'Request body must include a "question" string');
  }

  const { question } = body as AskRequest;
  if (typeof question !== "string") {
    throw new HttpError(400, '"question" must be a string');
  }

  const trimmed = question.trim();
  if (trimmed.length === 0) {
    throw new HttpError(400, '"question" must not be empty');
  }

  if (trimmed.length > 4000) {
    throw new HttpError(400, '"question" is too long (max 4000 characters)');
  }

  if ("team" in (body as Record<string, unknown>)) {
    throw new HttpError(400, "Team identity must not be sent in the request body");
  }

  return trimmed;
}

export async function postAsk(
  req: Request,
  res: Response<AskResponse>,
  next: NextFunction,
): Promise<void> {
  const requestId = res.locals.requestId ?? req.header("x-request-id") ?? null;
  try {
    const authContext = res.locals.authContext;
    if (!authContext) {
      throw new HttpError(401, "Invalid or missing API key");
    }

    const question = parseQuestion(req.body);
    const response = await createAuthorizedAnswer(question, authContext);
    await logApiRequest({
      teamId: authContext.teamId,
      operation: "POST /ask",
      query: question,
      outcome: "answered",
      requestId,
      details: { citationCount: response.citations.length },
    });
    res.status(200).json(response);
  } catch (error) {
    const authContext = res.locals.authContext;
    if (error instanceof HttpError && error.statusCode === 404) {
      await logApiRequest({
        teamId: authContext?.teamId,
        operation: "POST /ask",
        query: typeof req.body === "object" && req.body && "question" in req.body
          ? String((req.body as AskRequest).question)
          : null,
        outcome: "abstained",
        requestId,
        details: { message: NOT_FOUND_MESSAGE },
      });
    } else if (error instanceof HttpError && error.statusCode === 400) {
      await logApiRequest({
        teamId: authContext?.teamId,
        operation: "POST /ask",
        query: null,
        outcome: "validation_error",
        requestId,
        details: { message: error.message },
      });
    }
    next(error);
  }
}