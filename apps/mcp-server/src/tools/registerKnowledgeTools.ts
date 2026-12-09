import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { logMcpRequest } from "../audit/logMcpRequest.js";
import { McpAuthError, requireMcpAuthContext } from "../auth/requireMcpAuth.js";
import { jsonToolText, toolError } from "../lib/mcpToolResponse.js";
import {
  getDocumentSection,
  listSources,
  searchKnowledge,
} from "../services/knowledgeToolHandlers.js";

type SearchArgs = { question: string };
type SectionArgs = {
  sectionId: string;
  documentId?: string;
  logicalDocumentId?: string;
};

type RegisterToolFn = <TArgs>(
  name: string,
  config: { description: string; inputSchema?: Record<string, unknown> },
  handler: (args: TArgs) => Promise<CallToolResult>,
) => void;

export function registerKnowledgeTools(server: McpServer): void {
  const registerTool = (server.registerTool as RegisterToolFn).bind(server);

  registerTool(
    "search_knowledge",
    {
      description:
        "Search authorized knowledge sections for the authenticated team. Returns ranked excerpts and traceable citations.",
      inputSchema: {
        question: z.string(),
      },
    },
    async (args: SearchArgs): Promise<CallToolResult> => {
      const question = args.question?.trim() ?? "";
      if (question.length === 0 || question.length > 4000) {
        return toolError('"question" must be between 1 and 4000 characters');
      }
      try {
        const auth = await requireMcpAuthContext();
        const result = await searchKnowledge(question, auth);
        await logMcpRequest({
          teamId: auth.teamId,
          operation: "search_knowledge",
          query: question,
          outcome: "success",
          details: { resultCount: result.resultCount },
        });
        return jsonToolText(result);
      } catch (error) {
        if (error instanceof McpAuthError) {
          await logMcpRequest({
            operation: "search_knowledge",
            query: question,
            outcome: "unauthorized",
          });
          return toolError(error.message);
        }
        if (error instanceof Error) {
          return toolError(error.message);
        }
        return toolError("search_knowledge failed");
      }
    },
  );

  registerTool(
    "get_document_section",
    {
      description:
        "Load full text for one document section after re-checking team authorization.",
      inputSchema: {
        sectionId: z.string(),
        documentId: z.string().optional(),
        logicalDocumentId: z.string().optional(),
      },
    },
    async (args: SectionArgs): Promise<CallToolResult> => {
      const sectionId = args.sectionId?.trim() ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(sectionId)) {
        return toolError("sectionId must be a valid UUID");
      }
      try {
        const auth = await requireMcpAuthContext();
        const section = await getDocumentSection(auth, {
          sectionId,
          documentId: args.documentId,
          logicalDocumentId: args.logicalDocumentId,
        });
        await logMcpRequest({
          teamId: auth.teamId,
          operation: "get_document_section",
          query: sectionId,
          outcome: "found",
        });
        return jsonToolText(section);
      } catch (error) {
        if (error instanceof McpAuthError) {
          await logMcpRequest({
            operation: "get_document_section",
            query: sectionId,
            outcome: "unauthorized",
          });
          return toolError(error.message);
        }
        if (error instanceof Error) {
          return toolError(error.message);
        }
        return toolError("get_document_section failed");
      }
    },
  );

  registerTool<Record<string, never>>(
    "list_sources",
    {
      description:
        "List current documents and section counts available to the authenticated team.",
    },
    async (): Promise<CallToolResult> => {
      try {
        const auth = await requireMcpAuthContext();
        const result = await listSources(auth);
        await logMcpRequest({
          teamId: auth.teamId,
          operation: "list_sources",
          outcome: "success",
          details: { documentCount: result.documentCount },
        });
        return jsonToolText(result);
      } catch (error) {
        if (error instanceof McpAuthError) {
          await logMcpRequest({
            operation: "list_sources",
            outcome: "unauthorized",
          });
          return toolError(error.message);
        }
        if (error instanceof Error) {
          return toolError(error.message);
        }
        return toolError("list_sources failed");
      }
    },
  );
}