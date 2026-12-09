#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { getMcpServerConfig, loadRepoRootEnv } from "@ska/config";
import { createMcpServer } from "./server/createMcpServer.js";

function logStderr(message: string, extra?: Record<string, unknown>): void {
  console.error(
    JSON.stringify({
      level: "info",
      msg: message,
      ...extra,
    }),
  );
}

async function main(): Promise<void> {
  loadRepoRootEnv();
  const { name, transport } = getMcpServerConfig();

  if (transport !== "stdio") {
    throw new Error(`Unsupported transport: ${transport}`);
  }

  const mcpServer = createMcpServer();
  const stdio = new StdioServerTransport();

  await mcpServer.connect(stdio);

  logStderr("mcp_server_ready", { name, transport });
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "mcp_server_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  process.exit(1);
});