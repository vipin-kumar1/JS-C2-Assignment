import type { NextFunction, Request, Response } from "express";

const SENSITIVE_QUERY_KEYS = new Set([
  "token",
  "access_token",
  "api_key",
  "apikey",
  "password",
  "secret",
]);

function redactQuery(originalUrl: string): string {
  const questionIndex = originalUrl.indexOf("?");
  if (questionIndex === -1) {
    return originalUrl;
  }

  const path = originalUrl.slice(0, questionIndex);
  const search = new URLSearchParams(originalUrl.slice(questionIndex + 1));
  const redacted = new URLSearchParams();

  for (const [key, value] of search.entries()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
      redacted.set(key, "[REDACTED]");
    } else {
      redacted.set(key, value);
    }
  }

  const query = redacted.toString();
  return query.length > 0 ? `${path}?${query}` : path;
}

/**
 * Structured request logs without Authorization cookies, or raw JSON bodies
 * (bodies may contain secrets once chat and auth are added).
 */
export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = Date.now();

  res.on("finish", () => {
    const entry = {
      level: "info" as const,
      msg: "http_request",
      requestId: res.locals.requestId,
      method: req.method,
      path: redactQuery(req.originalUrl),
      status: res.statusCode,
      durationMs: Date.now() - start,
    };
    console.log(JSON.stringify(entry));
  });

  next();
}