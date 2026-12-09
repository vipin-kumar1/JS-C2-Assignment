import { resolveTeamFromApiKey } from "@ska/knowledge-core";
import type { NextFunction, Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";

function extractRawApiKey(req: Request): string | null {
  const header = req.header("authorization");
  if (header?.startsWith("Bearer ")) {
    return header.slice("Bearer ".length).trim();
  }

  const apiKeyHeader = req.header("x-api-key");
  if (typeof apiKeyHeader === "string" && apiKeyHeader.length > 0) {
    return apiKeyHeader.trim();
  }

  return null;
}

/**
 * Authenticates the caller and stores team identity on res.locals.authContext.
 * Never reads team from body, query, or client-supplied metadata.
 */
export async function authenticateApiKey(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawKey = extractRawApiKey(req);
    if (!rawKey) {
      throw new HttpError(401, "Invalid or missing API key");
    }

    const authContext = await resolveTeamFromApiKey(rawKey);
    if (!authContext) {
      throw new HttpError(401, "Invalid or missing API key");
    }

    res.locals.authContext = authContext;
    next();
  } catch (error) {
    next(error);
  }
}