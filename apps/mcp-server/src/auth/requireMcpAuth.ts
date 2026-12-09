import {
  resolveTeamFromApiKey,
  type AuthenticatedTeamContext,
} from "@ska/knowledge-core";

const API_KEY_ENV_NAMES = ["SKA_MCP_API_KEY", "MCP_API_KEY"] as const;

export class McpAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "McpAuthError";
  }
}

function readRawApiKeyFromEnv(): string | null {
  for (const name of API_KEY_ENV_NAMES) {
    const value = process.env[name];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }
  return null;
}

/**
 * Resolves team identity from the MCP process environment (stdio transport).
 * The host (Cursor, smoke script) injects SKA_MCP_API_KEY when spawning the server.
 */
export async function requireMcpAuthContext(): Promise<AuthenticatedTeamContext> {
  const rawKey = readRawApiKeyFromEnv();
  if (!rawKey) {
    throw new McpAuthError(
      "Missing API key. Set SKA_MCP_API_KEY (or MCP_API_KEY) in the MCP server environment.",
    );
  }

  const authContext = await resolveTeamFromApiKey(rawKey);
  if (!authContext) {
    throw new McpAuthError("Invalid or missing API key");
  }

  return authContext;
}