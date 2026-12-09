import { randomBytes } from "node:crypto";
import { loadRepoRootEnv, getApiKeyPepper } from "@ska/config";
import { closePool, getPool, hashApiKey } from "@ska/knowledge-core";

const DEV_TEAMS = ["hr", "finance", "general"] as const;

function generateRawKey(team: string): string {
  return `ska_${team}_${randomBytes(24).toString("base64url")}`;
}

async function upsertTeam(name: string): Promise<string> {
  const result = await getPool().query<{ id: string }>(
    `INSERT INTO teams (name)
     VALUES ($1)
     ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    [name],
  );
  const id = result.rows[0]?.id;
  if (!id) {
    throw new Error(`Failed to upsert team ${name}`);
  }
  return id;
}

async function main(): Promise<void> {
  loadRepoRootEnv();
  const pepper = getApiKeyPepper();
  const issued: Array<{ team: string; apiKey: string; label: string }> = [];

  for (const team of DEV_TEAMS) {
    const teamId = await upsertTeam(team);
    const rawKey = generateRawKey(team);
    const keyHash = hashApiKey(rawKey, pepper);
    const label = `development-${team}`;

    await getPool().query(
      `INSERT INTO api_keys (team_id, label, key_hash)
       VALUES ($1, $2, $3)`,
      [teamId, label, keyHash],
    );

    issued.push({ team, apiKey: rawKey, label });
  }

  await closePool();

  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "dev_api_keys_issued",
        warning: "Save these keys now. They are not stored in plaintext.",
        keys: issued,
      },
      null,
      2,
    ),
  );
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "seed_api_keys_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});