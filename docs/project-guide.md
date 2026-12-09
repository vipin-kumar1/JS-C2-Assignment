# Secure Knowledge Assistant — complete technical guide (Phase 16)

This guide is for explaining the product **without Cursor**: what each layer does, how a question travels from the browser to an answer, and how to verify the stack.

**Related deep dives:** [api-ask-lifecycle.md](api-ask-lifecycle.md), [langgraph-workflow.md](langgraph-workflow.md), [citations.md](citations.md), [mcp.md](mcp.md), [frontend-chat.md](frontend-chat.md), [evaluation.md](evaluation.md), [docker.md](docker.md).

---

## Part A — Final verification checklist

Run from the repo root after `cp .env.example .env` and starting Postgres (`npm run db:up`).

| Area | Command / check | Expected |
|------|-----------------|----------|
| **Packages** | `npm run build:packages` | All `@ska/*` compile |
| **Backend** | `npm run build -w @ska/api` && `npm run dev:api` | `GET /health` → `{"status":"ok","service":"api"}` |
| **PostgreSQL** | `npm run db:migrate` && `curl /health/db` | `connected: true`, `pgvectorInstalled: true` |
| **Frontend** | `npm run build -w @ska/web` | Vite build succeeds |
| **MCP** | `npm run mcp:smoke` | Unauthorized cases pass; with `SKA_MCP_API_KEY` → full tool demo |
| **Ingestion** | `npm run kb:ingest` | Rows in `documents` / `document_sections` |
| **Auth keys** | `npm run auth:seed-keys` | Printed `ska_*` keys per team |
| **Embeddings** | `npm run kb:embed` | `content_embedding` populated |
| **Retrieval / rerank** | `npm run retrieval:demo` | Authorized hits only |
| **RAG** | `npm run rag:demo` | Answer from evidence |
| **LangGraph** | `npm run workflow:test` | Agent workflow tests green |
| **Citations** | `npm run citations:demo` | Validated citations only |
| **API tests** | `npm run test -w @ska/api` | Unit/route tests pass |
| **Audit** | After `POST /ask`, query `request_audit_logs` | New row, redacted query, no chunk text |
| **Evaluation** | `EVAL_*_KEY=... npm run eval:report` | Report under `evaluation/reports/` |

**Verified in development (representative):** API health + DB health OK; `npm run test -w @ska/api` (8 passed, security suite skipped without `RUN_DB_TESTS=1`); `npm run workflow:test` passed; MCP smoke unauthorized checks passed.

---

## Part C — Overall architecture

Secure Knowledge Assistant is a **modular monorepo**:

- **Browser (`apps/web`)** — React chat; calls REST only; never decides authorization.
- **API (`apps/api`)** — Express; API keys; orchestrates LangGraph + adapters.
- **MCP (`apps/mcp-server`)** — Same domain logic for AI hosts (stdio JSON-RPC).
- **`packages/knowledge-core`** — Postgres, ingestion, retrieval SQL, RAG helpers, citations (no Express/MCP).
- **`packages/llm-adapters`** — Embedding, rerank, LLM providers (env-selectable).
- **`packages/agent`** — LangGraph `POST /ask` workflow.
- **`packages/shared-types`** — HTTP JSON contracts.
- **`knowledge-base/`** — Source markdown (production KB only).
- **`evaluation/`** — Offline benchmarks (never ingested).

### Diagram — overall system architecture

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[React apps/web]
    MCPHost[Cursor / MCP client]
    Curl[curl / API clients]
  end

  subgraph apps [Applications]
    API[Express apps/api]
    MCP[stdio apps/mcp-server]
  end

  subgraph packages [Shared packages]
    Agent[@ska/agent LangGraph]
    Core[@ska/knowledge-core]
    LLM[@ska/llm-adapters]
    Types[@ska/shared-types]
  end

  subgraph data [Data]
    PG[(PostgreSQL + pgvector)]
    KB[knowledge-base/*.md]
  end

  Web -->|POST /ask GET /sections| API
  Curl --> API
  MCPHost -->|stdio tools| MCP
  API --> Agent
  API --> Core
  API --> LLM
  MCP --> Core
  MCP --> LLM
  Agent --> Core
  Agent --> LLM
  Core --> PG
  KB -->|npm run kb:ingest| PG
```

### Folder structure (what lives where)

| Path | Responsibility |
|------|----------------|
| `apps/web/src/components/ChatPage.tsx` | Chat UI, loading, errors, citations |
| `apps/web/src/services/api.ts` | `fetch` to `/ask`, `/sections/:id` |
| `apps/api/src/app/createApp.ts` | Express app, middleware order |
| `apps/api/src/middleware/authenticateApiKey.ts` | Bearer → team |
| `apps/api/src/controllers/ask.controller.ts` | `POST /ask` |
| `apps/api/src/services/ask.service.ts` | `runAskWorkflow` + adapters |
| `apps/mcp-server/src/tools/registerKnowledgeTools.ts` | MCP tools |
| `packages/agent/src/workflow/createAskWorkflow.ts` | LangGraph graph |
| `packages/knowledge-core/src/retrieval/` | Hybrid search + auth SQL |
| `packages/knowledge-core/src/citations/` | Citation validation |
| `database/migrations/` | Schema versions |
| `database/scripts/` | migrate, ingest, embed, eval runners |

---

## Frontend architecture

- **State:** `useState` for question, thread, loading, errors, citation panel (`ChatPage.tsx`).
- **Controlled input:** `value={question}` + `onChange`.
- **API client:** `submitAsk`, `fetchDocumentSection` — types from `@ska/shared-types`.
- **Secrets:** Prefer Vite dev proxy + `DEV_BROWSER_API_KEY` (server-side). No team field in JSON.

See [frontend-chat.md](frontend-chat.md).

---

## Backend architecture

**Middleware order** (`createApp.ts`):

1. CORS  
2. `express.json()`  
3. `requestIdMiddleware` → `X-Request-Id`  
4. `requestLogger`  
5. Routes (`/health`, `POST /ask`, `GET /sections/:sectionId`)  
6. `notFoundHandler` → `errorHandler`  

**`POST /ask` chain:** `authenticateApiKey` → `postAsk` → `createAuthorizedAnswer` → `runAskWorkflow`.

---

## Database schema

Core tables: `teams`, `api_keys`, `documents`, `document_sections` (with `content_embedding vector`), `audit_logs`, `request_audit_logs`. See [database-schema.md](database-schema.md).

**Team identity** is always from `api_keys` → `teams`, never from the request body.

---

## Document ingestion

1. Read `knowledge-base/*.md` only (blocks `evaluation/`).  
2. Parse front matter (`doc_id`, `team`, `version`, `current`).  
3. Chunk by headings → `document_sections`.  
4. Mark one `is_current_version` per logical document.  

Script: `npm run kb:ingest`. Details: [knowledge-ingestion.md](knowledge-ingestion.md).

### Diagram — document ingestion flow

```mermaid
flowchart LR
  MD[knowledge-base/*.md] --> Parse[parseMarkdown + chunkSections]
  Parse --> TX[DB transaction]
  TX --> Teams[teams upsert]
  TX --> Docs[documents version row]
  TX --> Secs[document_sections chunks]
  TX --> Audit[audit_logs ingest action]
```

---

## Authentication and authorization

**Authentication:** `Authorization: Bearer <raw key>` → `hashApiKey` + pepper → lookup `api_keys` (not revoked).

**Authorization:** `authorizedOwnerTeamNames(viewer)` in SQL for retrieval and section fetch:

| Viewer | May read owner teams |
|--------|----------------------|
| hr | hr, all |
| finance | finance, all |
| general | all |

Deny and miss both return **404** with public message `I don't know.` (no hint).

### Diagram — authentication and authorization flow

```mermaid
sequenceDiagram
  participant C as Client
  participant M as authenticateApiKey
  participant R as resolveTeamFromApiKey
  participant DB as PostgreSQL
  participant S as Service / retrieval SQL

  C->>M: Bearer API key
  M->>R: raw key
  R->>DB: SELECT api_keys JOIN teams
  alt invalid or revoked
    R-->>M: null
    M-->>C: 401
  else valid
    R-->>M: authContext teamId teamName
    M->>S: authContext in deps
    S->>DB: query WITH team filter
    alt not allowed
      S-->>C: empty / 404 I don't know.
    else allowed
      S-->>C: sections / answer
    end
  end
```

---

## Embeddings

- Provider: `EMBEDDING_PROVIDER` (`deterministic` or `openai`) in `@ska/llm-adapters`.
- Stored: `document_sections.content_embedding` via `npm run kb:embed`.
- Query time: `embedQuery` in `ask.service.ts` / MCP `retrievalWiring.ts`.

---

## Vector and hybrid retrieval

`retrieveAuthorizedSections` in knowledge-core:

1. Embed question (optional) → **vector** search (`searchAuthorizedVector`).  
2. **Keyword** search (`searchAuthorizedKeyword`).  
3. **Merge** (`mergeHybridRetrievalResults`) → ranked candidates.  

All queries include `LOWER(t.name) = ANY(allowed teams)` and `is_current_version = TRUE`.

---

## Reranking

`rerankRetrievedCandidates` applies `@ska/llm-adapters` `RERANK_PROVIDER` (heuristic default) → `relevanceScore` per section → `RETRIEVAL_RERANK_FINAL_LIMIT`.

---

## RAG

`generate_answer` node: `buildRagPrompts` + `synthesizeAnswer` (extractive or OpenAI LLM). Answers must use evidence XML tags only.

### Diagram — retrieval and embedding flow

```mermaid
flowchart TD
  Q[User question] --> EQ[embedQuery]
  EQ --> V[Vector search authorized]
  Q --> K[Keyword search authorized]
  V --> M[Hybrid merge]
  K --> M
  M --> RR[Rerank providers]
  RR --> Gate[Relevance threshold]
  Gate -->|pass| RAG[buildRagPrompts + LLM]
  Gate -->|fail| AB[abstain]
```

---

## LangGraph workflow

Nodes: `question_router` → `retrieve_documents` → `rerank_documents` → `evaluate_relevance` → optional `rewrite_query` (once) → `generate_answer` → `validate_citations` → `finish_answered` | `abstain`.

Entry: `runAskWorkflow(question, deps)` from `ask.service.ts`.

### Diagram — LangGraph workflow

(Same as [langgraph-workflow.md](langgraph-workflow.md) — included here for one-stop reading.)

```mermaid
flowchart TD
  START((START)) --> question_router
  question_router --> retrieve_documents
  retrieve_documents --> rerank_documents
  rerank_documents --> evaluate_relevance
  evaluate_relevance -->|sufficient| generate_answer
  evaluate_relevance -->|rewrite once| rewrite_query
  evaluate_relevance -->|still poor| abstain
  rewrite_query --> retrieve_documents
  generate_answer --> validate_citations
  validate_citations -->|valid| finish_answered
  validate_citations -->|invalid| abstain
  finish_answered --> END((END))
  abstain --> END
```

---

## Citation validation

`validateAnswerCitations`: every `sectionId` in the model output must exist in **retrieved evidence**; citations built via `citationFromEvidenceHit` only. UI and API return full `AskCitation` objects.

---

## MCP

stdio server; `SKA_MCP_API_KEY` in process env; tools: `search_knowledge`, `get_document_section`, `list_sources`, `ska_health`. Same core functions as REST.

### Diagram — MCP request flow

```mermaid
sequenceDiagram
  participant Host as MCP host
  participant S as mcp-server
  participant A as requireMcpAuthContext
  participant K as knowledge-core
  participant DB as PostgreSQL

  Host->>S: tools/call search_knowledge
  S->>A: SKA_MCP_API_KEY from env
  A->>K: resolveTeamFromApiKey
  K->>DB: hybrid retrieval + auth SQL
  K-->>S: excerpts + citations
  S->>S: recordRequestAudit mcp
  S-->>Host: JSON text result
```

---

## Audit logging

`request_audit_logs`: timestamp, `team_id`, `channel` (api|mcp), `operation`, `query_redacted`, `outcome`, `request_id`, `details` JSON. **Never** raw keys or chunk bodies.

---

## Evaluation

Offline runners read `evaluation/datasets/phase15-benchmark.ts` only — never ingested. Metrics: Recall@5, answer/citation/abstention accuracy, security tests. See [evaluation.md](evaluation.md).

---

## Docker deployment

`npm run docker:up` — `postgres`, `api`, `web`, `mcp-server` images. Browser hits `localhost:3001` for API; see [docker.md](docker.md).

---

## Part B — End-to-end demonstrations (mentor trace)

For each scenario below: **UI → HTTP → middleware → team → DB/retrieval → LangGraph → response → audit**.

### Diagram — frontend-to-backend request flow

```mermaid
sequenceDiagram
  participant UI as ChatPage
  participant V as Vite proxy optional
  participant API as Express
  participant WG as runAskWorkflow
  participant UI2 as ChatPage state

  UI->>V: POST /api/ask JSON question
  V->>API: POST /ask + Bearer
  API->>API: requestId auth parseQuestion
  API->>WG: createAuthorizedAnswer
  WG-->>API: answer citations
  API->>API: logApiRequest answered
  API-->>UI: 200 AskResponse
  UI2->>UI2: setThread assistant row
```

---

### 1) HR asks about annual leave

| Step | What happens |
|------|----------------|
| **UI** | User submits question; loading row; assistant message + citations. |
| **HTTP** | `POST /ask` `{"question":"How many annual leave days...?"}` + Bearer HR key. |
| **Middleware** | requestId → auth → `postAsk`. |
| **Team** | Key hash → `teams.name = hr`. |
| **DB / retrieval** | Hybrid search on `document_sections` WHERE owner ∈ {hr, all}, current version. |
| **LangGraph** | Full pipeline through `validate_citations`. |
| **Answer** | Extractive/LLM from evidence (e.g. **24 days** from leave policy — not pasted here in full). |
| **Citations** | Validated `AskCitation` rows pointing at leave policy section. |
| **Frontend** | Renders answer + citation buttons. |
| **Audit** | `request_audit_logs`: `POST /ask`, outcome `answered`, redacted question, `request_id`. |

---

### 2) Finance asks about meal allowance

Same pipeline; team **finance**; SQL allows {finance, all}; hits expense policy; answer cites finance-owned doc. UI identical pattern.

---

### 3) General asks about office hours

Team **general**; allowed {all}; handbook or holiday list sections; answer cites `all-*` documents.

---

### 4) Finance asks for HR salary bands (denied)

Retrieval finds no authorized HR-only bands for finance viewer → workflow **abstains** → **404** `I don't know.` UI: abstain styling or error banner (404 handled as abstain row). **No salary numbers** in response. Audit: outcome `abstained`.

---

### 5) General asks for annual leave entitlement (denied)

Leave policy is **hr**-owned; general cannot read hr → abstain / empty retrieval → **404** `I don't know.` Demonstrates boundary without exposing leave text to wrong team.

---

### 6) Unsupported question (e.g. nonsense topic)

No sufficient evidence after rerank/relevance → LangGraph **abstain** → 404 `I don't know.` Thread shows abstain message.

---

### 7) User opens a citation

| Step | What happens |
|------|----------------|
| **UI** | Click citation → `fetchDocumentSection(sectionId)`. |
| **HTTP** | `GET /sections/:sectionId` + same Bearer. |
| **Core** | `getAuthorizedDocumentSection` + SQL team filter. |
| **UI** | Section preview panel (authorized full section text only). |
| **Audit** | `GET /sections/:sectionId`, outcome `found` or `not_found`. |

---

### 8) MCP `search_knowledge` (authorized)

Host spawns server with `SKA_MCP_API_KEY`; `tools/call` → `retrieveRerankedEvidence` (same as API retrieval wiring) → JSON excerpts + citations. Audit: `channel=mcp`, operation `search_knowledge`.

---

### 9) Unauthorized MCP access

No key / bad key → tool returns `isError: true`; audit `unauthorized` when applicable. No DB retrieval with team context.

---

## How to explain this in an interview

1. **Monorepo boundaries** — core vs apps vs adapters.  
2. **Security** — auth at boundary; authz in SQL; generic abstain message.  
3. **RAG safety** — retrieve → generate → **validate citations**; no invented section IDs.  
4. **Observability** — request ID + audit log without secrets.  
5. **Two faces** — REST for humans, MCP for agents; one knowledge-core.

You can trace any question starting at `ChatPage.handleSubmit` → `apps/api/src/controllers/ask.controller.ts` → `ask.service.ts` → `runAskWorkflow.ts` → nodes in `createAskWorkflow.ts` and follow imports into `@ska/knowledge-core`.