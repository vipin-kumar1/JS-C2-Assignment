import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadRepoRootEnv } from "@ska/config";
import { closePool, runMigrations } from "@ska/knowledge-core";

loadRepoRootEnv();

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const migrationsDir = path.join(repoRoot, "database/migrations");

const applied = await runMigrations(migrationsDir);
await closePool();

console.log(
  JSON.stringify({
    level: "info",
    msg: applied.length ? "db_migrations_applied" : "db_migrations_up_to_date",
    migrations: applied,
  }),
);