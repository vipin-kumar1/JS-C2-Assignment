import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { getMcpServerConfig } from "@ska/config";
import { registerHealthTool } from "../tools/registerHealthTool.js";
import { registerKnowledgeTools } from "../tools/registerKnowledgeTools.js";

export function createMcpServer(): McpServer {
  const { name, version } = getMcpServerConfig();
  const server = new McpServer({ name, version });
  registerHealthTool(server);
  registerKnowledgeTools(server);
  return server;
}