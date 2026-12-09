# MCP server (Phase 14)

## What is MCP?

**Model Context Protocol (MCP)** is an open standard for connecting AI applications (clients) to external **context and tools** (servers). A client such as Cursor spawns an MCP server process and exchanges JSON-RPC messages over **stdio** (or HTTP in other deployments).

| Term | Meaning |
|------|---------|
| **MCP server** | This repo’s `apps/mcp-server` — registers tools and runs them on behalf of the client |
| **MCP client** | Cursor, Claude Desktop, or `database/scripts/mcp-smoke.ts` |
| **MCP tool** | Named capability with a JSON schema (`search_knowledge`, …) |
| **Discovery** | Client calls `tools/list`; server returns names + `inputSchema` |
| **Invocation** | Client calls `tools/call` with `name` + `arguments` |

### MCP vs REST

| REST (`POST /ask`) | MCP (`search_knowledge`) |
|--------------------|---------------------------|
| HTTP request/response | JSON-RPC over stdio |
| Browser or curl | AI host spawns server |
| One API contract | Tool catalog per server |
| Bearer header per request | API key in **server env** (stdio) |

**Same backend:** both use `@ska/knowledge-core` (`retrieveRerankedEvidence`, `getAuthorizedDocumentSection`, `listAuthorizedDocumentSources`) and `resolveTeamFromApiKey` — no duplicated authorization SQL.

### Real-world example

A support bot in Cursor connects to `secure-knowledge-assistant` MCP, discovers `search_knowledge`, asks “What is the meal allowance?”, receives citations, then calls `get_document_section` for the full policy text — without embedding Postgres credentials in the chat UI.

## Transport

**stdio** only in this phase: logs go to **stderr**; JSON-RPC uses **stdout**.

## Authentication

Set **`SKA_MCP_API_KEY`** (or `MCP_API_KEY`) in the MCP server environment when the client spawns the process. Each tool calls `requireMcpAuthContext()` → `resolveTeamFromApiKey()` — same hashing and DB lookup as Express `authenticateApiKey`.

Never pass `team` in tool arguments.

## Tools

| Tool | Purpose |
|------|---------|
| `ska_health` | Service + optional DB connectivity |
| `search_knowledge` | Hybrid retrieval + rerank → excerpts + `AskCitation[]` |
| `get_document_section` | Full section text; optional `documentId` / `logicalDocumentId` re-check |
| `list_sources` | Documents visible to the authenticated team |

## Cursor configuration

After `npm run build:packages && npm run build -w @ska/mcp-server`:

```json
{
  "mcpServers": {
    "secure-knowledge-assistant": {
      "command": "node",
      "args": ["/absolute/path/to/Secure-Knowledge-Assistant/apps/mcp-server/dist/index.js"],
      "env": {
        "SKA_MCP_API_KEY": "ska_hr_…",
        "MCP_TRANSPORT": "stdio"
      }
    }
  }
}
```

Run from repo root or ensure `loadRepoRootEnv()` can find `.env` (Postgres, pepper, embeddings).

## Verification

```bash
npm run build:packages && npm run build -w @ska/mcp-server

# Unauthorized (no key)
npm run mcp:smoke

# Authorized + finance isolation (after seed + ingest + embed)
SKA_MCP_API_KEY=<hr> SKA_MCP_FINANCE_KEY=<finance> npm run mcp:smoke
```

Expected: tool discovery lists four tools; HR search returns citations; missing/invalid keys return `isError`; finance search must not return `ownerTeam: hr` rows.