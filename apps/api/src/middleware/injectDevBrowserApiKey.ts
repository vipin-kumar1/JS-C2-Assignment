import {
  defaultDevProxyApiKey,
  isDevBrowserApiKeyDynamicEnabled,
  resolveDevBrowserApiKeyForQuestion,
} from "@ska/knowledge-core";
import type { NextFunction, Request, Response } from "express";

function hasAuthorization(req: Request): boolean {
  const header = req.header("authorization");
  if (header?.startsWith("Bearer ") && header.slice(7).trim().length > 0) {
    return true;
  }
  const apiKeyHeader = req.header("x-api-key");
  return typeof apiKeyHeader === "string" && apiKeyHeader.trim().length > 0;
}

/**
 * Local/docker dev: when the browser proxy sends no API key, pick demo key from question category.
 */
export function injectDevBrowserApiKey(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (hasAuthorization(req)) {
    next();
    return;
  }

  const env = process.env;
  const dynamic = isDevBrowserApiKeyDynamicEnabled(env);
  const question =
    typeof req.body === "object" &&
    req.body !== null &&
    "question" in req.body &&
    typeof req.body.question === "string"
      ? req.body.question
      : "";

  const key = dynamic
    ? resolveDevBrowserApiKeyForQuestion(question, env)
    : defaultDevProxyApiKey(env);

  if (key) {
    req.headers.authorization = `Bearer ${key}`;
  }

  next();
}