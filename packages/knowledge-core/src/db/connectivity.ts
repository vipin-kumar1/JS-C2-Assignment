import type { DatabaseHealthResponse } from "@ska/shared-types";
import { getPool } from "./pool.js";

export async function checkDatabaseConnectivity(): Promise<DatabaseHealthResponse> {
  try {
    const client = await getPool().connect();
    try {
      await client.query("SELECT 1 AS ok");
      const extensionResult = await client.query<{ installed: boolean }>(
        `SELECT EXISTS (
          SELECT 1 FROM pg_extension WHERE extname = 'vector'
        ) AS installed`,
      );
      const pgvectorInstalled = extensionResult.rows[0]?.installed === true;

      return {
        status: "ok",
        database: {
          connected: true,
          pgvectorInstalled,
        },
      };
    } finally {
      client.release();
    }
  } catch (error) {
    return {
      status: "error",
      database: { connected: false },
      error: error instanceof Error ? error.message : "Database connectivity failed",
    };
  }
}