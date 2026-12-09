import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { checkDatabaseConnectivity } from "@ska/knowledge-core";
import type { HealthResponse } from "@ska/shared-types";

export function registerHealthTool(server: McpServer): void {
  server.registerTool(
    "ska_health",
    {
      description:
        "Health check for the Secure Knowledge Assistant MCP server (optional DB connectivity).",
    },
    async () => {
      const database = await checkDatabaseConnectivity();

      const payload: HealthResponse & {
        database: Awaited<ReturnType<typeof checkDatabaseConnectivity>>;
      } = {
        status: "ok",
        service: "mcp-server",
        database,
      };

      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify(payload, null, 2),
          },
        ],
      };
    },
  );
}