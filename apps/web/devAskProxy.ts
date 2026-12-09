import type { IncomingMessage } from "node:http";
import {
  defaultDevProxyApiKey,
  isDevBrowserApiKeyDynamicEnabled,
} from "@ska/knowledge-core";

export function hasDevProxyApiKeyMaterial(env: Record<string, string>): boolean {
  return Boolean(
    env.DEV_BROWSER_API_KEY ||
      env.AUTH_DEMO_HR_KEY ||
      env.AUTH_DEMO_FINANCE_KEY ||
      env.AUTH_DEMO_GENERAL_KEY,
  );
}

/** For non-/ask /api routes only — /ask uses API-side dynamic key injection. */
export function injectDefaultDevProxyAuth(
  req: IncomingMessage,
  env: Record<string, string>,
): void {
  if (req.headers.authorization) {
    return;
  }
  const pathname = req.url?.split("?")[0] ?? "";
  if (pathname === "/api/ask" && isDevBrowserApiKeyDynamicEnabled(env)) {
    return;
  }
  const key = defaultDevProxyApiKey(env);
  if (key) {
    req.headers.authorization = `Bearer ${key}`;
  }
}