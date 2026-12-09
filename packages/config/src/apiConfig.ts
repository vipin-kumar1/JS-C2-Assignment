export type ApiConfig = {
  nodeEnv: string;
  host: string;
  port: number;
  corsOrigin: string;
};

function parsePort(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 65_535) {
    throw new Error(`Invalid API_PORT: ${value}`);
  }
  return parsed;
}

export function getApiConfig(): ApiConfig {
  return {
    nodeEnv: process.env.NODE_ENV ?? "development",
    host: process.env.API_HOST ?? "0.0.0.0",
    port: parsePort(process.env.API_PORT, 3001),
    corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  };
}