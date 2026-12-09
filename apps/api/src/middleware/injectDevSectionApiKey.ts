import {
  DEV_VIEWER_TEAM_HEADER,
  isDevBrowserApiKeyDynamicEnabled,
  resolveDevBrowserApiKeyForOwnerTeam,
} from "@ska/knowledge-core";
import type { NextFunction, Request, Response } from "express";

/**
 * Local/docker dev: section GET uses the general demo key from nginx/Vite unless the UI
 * sends the citation's owner team. Override Authorization so HR/finance sections load.
 */
export function injectDevSectionApiKey(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!isDevBrowserApiKeyDynamicEnabled(process.env)) {
    next();
    return;
  }

  const ownerTeam = req.header(DEV_VIEWER_TEAM_HEADER);
  if (!ownerTeam) {
    next();
    return;
  }

  const key = resolveDevBrowserApiKeyForOwnerTeam(ownerTeam, process.env);
  if (key) {
    req.headers.authorization = `Bearer ${key}`;
  }

  next();
}