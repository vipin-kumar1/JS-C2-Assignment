import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

const REQUEST_ID_PATTERN = /^[\w.-]{8,128}$/;

function resolveRequestId(header: string | undefined): string {
  if (header && REQUEST_ID_PATTERN.test(header.trim())) {
    return header.trim();
  }
  return randomUUID();
}

/**
 * Correlates logs and error payloads for a single HTTP request.
 */
export function requestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const requestId = resolveRequestId(req.header("x-request-id"));
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}