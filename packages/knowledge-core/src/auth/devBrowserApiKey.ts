import {
  resolveDevViewerTeamForQuestion,
  type DevViewerTeam,
} from "./questionAccessPolicy.js";

function teamApiKey(
  env: Record<string, string | undefined>,
  team: DevViewerTeam,
): string | undefined {
  const byTeam: Record<DevViewerTeam, string | undefined> = {
    hr: env.AUTH_DEMO_HR_KEY ?? env.DEV_BROWSER_API_KEY_HR,
    finance: env.AUTH_DEMO_FINANCE_KEY ?? env.DEV_BROWSER_API_KEY_FINANCE,
    general: env.AUTH_DEMO_GENERAL_KEY ?? env.DEV_BROWSER_API_KEY_GENERAL,
  };
  return byTeam[team];
}

export function isDevBrowserApiKeyDynamicEnabled(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.DEV_BROWSER_API_KEY_DYNAMIC === "false") {
    return false;
  }
  if (env.DEV_BROWSER_API_KEY_DYNAMIC === "true") {
    return true;
  }
  return Boolean(
    env.AUTH_DEMO_HR_KEY &&
      env.AUTH_DEMO_FINANCE_KEY &&
      env.AUTH_DEMO_GENERAL_KEY,
  );
}

export function resolveDevBrowserApiKeyForQuestion(
  question: string,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  if (!isDevBrowserApiKeyDynamicEnabled(env)) {
    return env.DEV_BROWSER_API_KEY;
  }
  const team = resolveDevViewerTeamForQuestion(question);
  return teamApiKey(env, team) ?? env.DEV_BROWSER_API_KEY;
}

/** Dev-only: browser sends citation owner team so proxy/API pick the matching demo key. */
export const DEV_VIEWER_TEAM_HEADER = "x-ska-dev-viewer-team";

const OWNER_TEAM_TO_VIEWER: Record<string, DevViewerTeam> = {
  hr: "hr",
  finance: "finance",
  all: "general",
};

/**
 * Maps a document owner team (hr | finance | all) to the demo API key that may read it.
 */
export function resolveDevBrowserApiKeyForOwnerTeam(
  ownerTeam: string,
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  if (!isDevBrowserApiKeyDynamicEnabled(env)) {
    return env.DEV_BROWSER_API_KEY;
  }
  const viewerTeam = OWNER_TEAM_TO_VIEWER[ownerTeam.toLowerCase()];
  if (!viewerTeam) {
    return defaultDevProxyApiKey(env);
  }
  return teamApiKey(env, viewerTeam) ?? env.DEV_BROWSER_API_KEY;
}

export function defaultDevProxyApiKey(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  if (isDevBrowserApiKeyDynamicEnabled(env)) {
    return (
      env.AUTH_DEMO_GENERAL_KEY ??
      env.DEV_BROWSER_API_KEY_GENERAL ??
      env.DEV_BROWSER_API_KEY
    );
  }
  return env.DEV_BROWSER_API_KEY;
}