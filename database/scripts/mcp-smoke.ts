/**
 * Phase 14 MCP verification: connect, discover tools, authZ/authN, invoke knowledge tools.
 *
 * Usage:
 *   SKA_MCP_API_KEY=<hr key> SKA_MCP_FINANCE_KEY=<finance key> npm run mcp:smoke
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { loadRepoRootEnv } from "@ska/config";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

const serverEntry = path.join(repoRoot, "apps/mcp-server/dist/index.js");

type ToolResult = {
  isError?: boolean;
  content?: Array<{ type: string; text?: string }>;
};

function textFromResult(result: ToolResult): string {
  const block = result.content?.find((row) => row.type === "text");
  return block?.text ?? "";
}

async function withMcpClient(
  envPatch: Record<string, string | undefined>,
  run: (client: Client) => Promise<void>,
): Promise<void> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (typeof value === "string") {
      env[key] = value;
    }
  }
  for (const [key, value] of Object.entries(envPatch)) {
    if (value === undefined) {
      delete env[key];
      delete env.SKA_MCP_API_KEY;
      delete env.MCP_API_KEY;
    } else {
      env[key] = value;
    }
  }

  const transport = new StdioClientTransport({
    command: "node",
    args: [serverEntry],
    cwd: repoRoot,
    stderr: "pipe",
    env,
  });

  const client = new Client(
    { name: "ska-mcp-smoke", version: "0.1.0" },
    { capabilities: {} },
  );

  await client.connect(transport);
  try {
    await run(client);
  } finally {
    await client.close();
  }
}

async function main(): Promise<void> {
  loadRepoRootEnv();

  const hrKey =
    process.env.SKA_MCP_API_KEY ??
    process.env.AUTH_DEMO_HR_KEY ??
    process.env.MCP_API_KEY;
  const financeKey = process.env.SKA_MCP_FINANCE_KEY ?? process.env.AUTH_DEMO_FINANCE_KEY;

  const report: Array<Record<string, unknown>> = [];

  await withMcpClient(
    { SKA_MCP_API_KEY: undefined, MCP_API_KEY: undefined },
    async (client) => {
      const denied = await client.callTool({
        name: "search_knowledge",
        arguments: { question: "annual leave" },
      });
      report.push({
        case: "unauthorized_missing_key",
        isError: denied.isError === true,
        pass: denied.isError === true,
      });
    },
  );

  await withMcpClient(
    { SKA_MCP_API_KEY: "ska_invalid_key_for_smoke", MCP_API_KEY: undefined },
    async (client) => {
      const denied = await client.callTool({
        name: "list_sources",
        arguments: {},
      });
      report.push({
        case: "unauthorized_invalid_key",
        isError: denied.isError === true,
        pass: denied.isError === true,
      });
    },
  );

  if (!hrKey) {
    console.log(
      JSON.stringify({
        level: "warn",
        msg: "mcp_smoke_partial",
        report,
        skipped: "Set SKA_MCP_API_KEY after npm run auth:seed-keys for authorized demos",
      }),
    );
    return;
  }

  await withMcpClient({ SKA_MCP_API_KEY: hrKey, MCP_API_KEY: undefined }, async (client) => {
    const tools = await client.listTools();
    const names = tools.tools.map((tool) => tool.name).sort();
    const expected = [
      "get_document_section",
      "list_sources",
      "search_knowledge",
      "ska_health",
    ];
    const discoveryOk = expected.every((name) => names.includes(name));

    const listResult = (await client.callTool({
      name: "list_sources",
      arguments: {},
    })) as ToolResult;
    const listPayload = JSON.parse(textFromResult(listResult) || "{}") as {
      viewerTeam?: string;
      documents?: unknown[];
    };

    const searchResult = (await client.callTool({
      name: "search_knowledge",
      arguments: { question: "How many annual leave days are available?" },
    })) as ToolResult;
    const searchPayload = JSON.parse(textFromResult(searchResult) || "{}") as {
      viewerTeam?: string;
      resultCount?: number;
      citations?: Array<{ sectionId: string }>;
    };

    let sectionOk = false;
    const firstSectionId = searchPayload.citations?.[0]?.sectionId;
    if (firstSectionId) {
      const sectionResult = (await client.callTool({
        name: "get_document_section",
        arguments: { sectionId: firstSectionId },
      })) as ToolResult;
      sectionOk = sectionResult.isError !== true;
    }

    report.push({
      case: "authorized_hr_discovery",
      pass: discoveryOk,
      tools: names,
    });
    report.push({
      case: "authorized_hr_list_sources",
      pass: listResult.isError !== true && listPayload.viewerTeam === "hr",
      viewerTeam: listPayload.viewerTeam,
      documentCount: listPayload.documents?.length ?? 0,
    });
    report.push({
      case: "authorized_hr_search",
      pass:
        searchResult.isError !== true &&
        (searchPayload.resultCount ?? 0) > 0 &&
        (searchPayload.citations?.length ?? 0) > 0,
      resultCount: searchPayload.resultCount,
    });
    report.push({
      case: "authorized_hr_get_section",
      pass: sectionOk,
    });
  });

  if (financeKey) {
    await withMcpClient(
      { SKA_MCP_API_KEY: financeKey, MCP_API_KEY: undefined },
      async (client) => {
        const searchResult = (await client.callTool({
          name: "search_knowledge",
          arguments: { question: "How many annual leave days are available?" },
        })) as ToolResult;
        const searchPayload = JSON.parse(textFromResult(searchResult) || "{}") as {
          viewerTeam?: string;
          results?: Array<{ ownerTeam?: string }>;
        };
        const hasHrOwner = (searchPayload.results ?? []).some(
          (row) => row.ownerTeam?.toLowerCase() === "hr",
        );
        report.push({
          case: "finance_hr_content_not_exposed",
          pass: searchResult.isError !== true && !hasHrOwner,
          viewerTeam: searchPayload.viewerTeam,
        });
      },
    );
  }

  const failed = report.filter((row) => row.pass === false);
  console.log(
    JSON.stringify({
      level: failed.length === 0 ? "info" : "error",
      msg: failed.length === 0 ? "mcp_smoke_ok" : "mcp_smoke_failed",
      report,
    }),
  );

  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "mcp_smoke_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  process.exitCode = 1;
});