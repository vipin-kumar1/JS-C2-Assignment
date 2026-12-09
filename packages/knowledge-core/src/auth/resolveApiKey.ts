import { getApiKeyPepper } from "@ska/config";
import { getPool } from "../db/pool.js";
import { hashApiKey } from "./apiKeyCrypto.js";

export type AuthenticatedTeamContext = {
  apiKeyId: string;
  teamId: string;
  teamName: string;
};

/**
 * Validates a raw API key and returns the owning team (server-side identity).
 */
export async function resolveTeamFromApiKey(
  rawApiKey: string,
): Promise<AuthenticatedTeamContext | null> {
  const trimmed = rawApiKey.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const pepper = getApiKeyPepper();
  const keyHash = hashApiKey(trimmed, pepper);

  const result = await getPool().query<{
    api_key_id: string;
    team_id: string;
    team_name: string;
  }>(
    `SELECT k.id AS api_key_id, t.id AS team_id, t.name AS team_name
     FROM api_keys k
     INNER JOIN teams t ON t.id = k.team_id
     WHERE k.key_hash = $1
       AND k.revoked_at IS NULL
     LIMIT 1`,
    [keyHash],
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    apiKeyId: row.api_key_id,
    teamId: row.team_id,
    teamName: row.team_name,
  };
}