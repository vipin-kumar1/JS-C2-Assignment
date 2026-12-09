import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { getPool } from "./pool.js";

const MIGRATIONS_TABLE = "schema_migrations";

async function ensureMigrationsTable(): Promise<void> {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      id TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

async function appliedMigrationIds(): Promise<Set<string>> {
  const result = await getPool().query<{ id: string }>(
    `SELECT id FROM ${MIGRATIONS_TABLE} ORDER BY id`,
  );
  return new Set(result.rows.map((row) => row.id));
}

function migrationIdFromFileName(fileName: string): string {
  return path.basename(fileName, ".sql");
}

/**
 * Apply ordered `*.sql` files from `migrationsDir`. Each file runs once in a transaction.
 */
export async function runMigrations(migrationsDir: string): Promise<string[]> {
  await ensureMigrationsTable();

  const fileNames = (await readdir(migrationsDir))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const alreadyApplied = await appliedMigrationIds();
  const appliedNow: string[] = [];

  for (const fileName of fileNames) {
    const id = migrationIdFromFileName(fileName);
    if (alreadyApplied.has(id)) {
      continue;
    }

    const sql = await readFile(path.join(migrationsDir, fileName), "utf8");
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(`INSERT INTO ${MIGRATIONS_TABLE} (id) VALUES ($1)`, [id]);
      await client.query("COMMIT");
      appliedNow.push(id);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  return appliedNow;
}