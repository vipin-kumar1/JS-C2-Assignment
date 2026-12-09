import { getDatabaseConfig } from "@ska/config";
import pg from "pg";

const { Pool } = pg;

let pool: pg.Pool | undefined;

/**
 * Lazy singleton pool. Reuse connections instead of opening one TCP session per query.
 */
export function getPool(): pg.Pool {
  if (!pool) {
    const { url } = getDatabaseConfig();
    pool = new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}