import { allowedOwnerTeamsForViewer } from "../auth/accessMatrix.js";
import type { AuthenticatedTeamContext } from "../auth/resolveApiKey.js";

export function authorizedOwnerTeamNames(auth: AuthenticatedTeamContext): string[] {
  return allowedOwnerTeamsForViewer(auth.teamName).map((name) => name.toLowerCase());
}