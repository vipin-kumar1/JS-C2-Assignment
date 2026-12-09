import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepoRootEnv } from "@ska/config";
import { closePool, runMigrations } from "@ska/knowledge-core";

async function main(): Promise<void> {
  loadRepoRootEnv();

  const migrationsDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../migrations",
  );

  const applied = await runMigrations(migrationsDir);
  await closePool();

  if (applied.length === 0) {
    console.log(JSON.stringify({ level: "info", msg: "db_migrations_up_to_date" }));
  } else {
    console.log(
      JSON.stringify({
        level: "info",
        msg: "db_migrations_applied",
        migrations: applied,
      }),
    );
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "db_migrations_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  process.exitCode = 1;
});