/** Public abstain / deny copy — no hints about restricted vs missing content (Phase 15). */
export const NOT_FOUND_MESSAGE = "I don't know.";

/**
 * Which document owner teams a viewer team may read.
 * Owner team comes from documents → teams.name at ingest time (hr, finance, all).
 */
const VIEWER_ACCESS: Record<string, readonly string[]> = {
  hr: ["hr", "all"],
  finance: ["finance", "all"],
  general: ["all"],
};

export function allowedOwnerTeamsForViewer(viewerTeamName: string): string[] {
  const allowed = VIEWER_ACCESS[viewerTeamName.toLowerCase()];
  if (!allowed) {
    return [];
  }
  return [...allowed];
}

export function canViewerAccessOwnerTeam(
  viewerTeamName: string,
  ownerTeamName: string,
): boolean {
  return allowedOwnerTeamsForViewer(viewerTeamName).includes(
    ownerTeamName.toLowerCase(),
  );
}