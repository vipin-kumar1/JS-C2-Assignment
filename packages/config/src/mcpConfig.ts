export type McpTransport = "stdio";

export type McpServerConfig = {
  name: string;
  version: string;
  transport: McpTransport;
};

export function getMcpServerConfig(): McpServerConfig {
  const transport = process.env.MCP_TRANSPORT ?? "stdio";
  if (transport !== "stdio") {
    throw new Error(
      `Unsupported MCP_TRANSPORT="${transport}" (skeleton supports "stdio" only; HTTP in Step 8)`,
    );
  }

  return {
    name: process.env.MCP_SERVER_NAME ?? "secure-knowledge-assistant-mcp",
    version: process.env.MCP_SERVER_VERSION ?? "0.1.0",
    transport: "stdio",
  };
}