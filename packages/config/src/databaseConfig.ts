export type DatabaseConfig = {
  url: string;
  host: string;
  port: number;
  user: string;
  database: string;
};

function parsePort(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 65_535) {
    throw new Error(`Invalid POSTGRES_PORT: ${value}`);
  }
  return parsed;
}

/**
 * Database connection settings (Step 6 will use this for the pool).
 * Password is read only from `DATABASE_URL` / env — never export it in logs.
 */
export function getDatabaseConfig(): DatabaseConfig {
  const host = process.env.POSTGRES_HOST ?? "127.0.0.1";
  const port = parsePort(process.env.POSTGRES_PORT, 5433);
  const user = process.env.POSTGRES_USER ?? "ska";
  const database = process.env.POSTGRES_DB ?? "secure_knowledge_assistant";
  const url =
    process.env.DATABASE_URL ??
    `postgresql://${user}:${encodeURIComponent(process.env.POSTGRES_PASSWORD ?? "")}@${host}:${port}/${database}`;

  return { url, host, port, user, database };
}