# Secure Knowledge Assistant

Team-scoped **retrieval-augmented Q&A** over an internal policy knowledge base. The stack enforces **authorization at retrieval time** (HR, Finance, and company-wide documents), returns **grounded answers with citations**, and responds with a uniform **`I don't know.`** when evidence is missing, out of scope, or not allowed for the caller’s team.

Built as a **TypeScript monorepo**: React UI, Express API, MCP server for Cursor/IDE hosts, and shared domain packages (Postgres + pgvector, hybrid search, LangGraph orchestration, pluggable LLM/embedding/rerank adapters).

---

## What it does

| Capability | Detail |
|------------|--------|
| **Ask** | `POST /ask` with a natural-language `question` → answer + validated citations |
| **Browse citations** | `GET /sections/:sectionId` returns source text only if the caller may access that section |
| **MCP tools** | Same rules over stdio for AI clients (`list_sources`, `search_knowledge`, `ask`, etc.) |
| **Abstain** | No hallucinated policy numbers; cross-team and injection-style prompts are blocked or denied |

The browser **never** sends a team id in JSON. The API derives **team identity solely from the API key** (except local dev helpers described below).

---

## Repository layout

| Path | Role |
|------|------|
| `apps/web` | React + Vite chat UI; dev proxy or Docker nginx → API |
| `apps/api` | Express REST API, auth middleware, LangGraph entrypoint |
| `apps/mcp-server` | MCP (stdio) exposing knowledge tools |
| `packages/knowledge-core` | Ingestion, Postgres, hybrid retrieval, citations, access policies |
| `packages/llm-adapters` | Embedding, rerank, and LLM providers (env-selected) |
| `packages/agent` | LangGraph ask workflow |
| `packages/config` | Environment and runtime config |
| `packages/shared-types` | Shared HTTP/MCP TypeScript contracts |
| `knowledge-base/` | Source markdown policies (ingested into Postgres) |
| `database/migrations/` | SQL schema |
| `database/scripts/` | Migrate, ingest, embed, seed keys, verification, eval runners |
| `evaluation/` | Offline benchmarks and reports (not ingested into RAG) |
| `docs/` | Architecture, Docker, MCP, evaluation, and walkthrough guides |

**Dependency rule:** `apps/*` may depend on `packages/*`. Domain logic stays in `packages/knowledge-core` and must not import Express or MCP SDK code.

---

## Architecture

```mermaid
flowchart TB
  subgraph clients [Clients]
    Web[React UI]
    MCPHost[MCP host e.g. Cursor]
    HTTP[API clients / curl]
  end

  subgraph apps [Applications]
    API[Express API]
    MCP[MCP server stdio]
  end

  subgraph packages [Packages]
    Agent[LangGraph agent]
    Core[knowledge-core]
    LLM[llm-adapters]
  end

  subgraph data [Data]
    PG[(PostgreSQL + pgvector)]
    KB[knowledge-base markdown]
  end

  Web -->|/api/ask /api/sections| API
  HTTP --> API
  MCPHost --> MCP
  API --> Agent
  API --> Core
  API --> LLM
  MCP --> Core
  Agent --> Core
  Agent --> LLM
  Core --> PG
  KB -->|kb:ingest + kb:embed| PG
```

**Ask path (simplified):** authenticate API key → optional question-level access checks → hybrid retrieval (vector + keyword) → rerank → evidence sufficiency → LLM synthesis (or extractive demo provider) → validate citations → JSON response or `404` / `I don't know.`

Deep dives: [docs/project-guide.md](docs/project-guide.md), [docs/architecture.md](docs/architecture.md), [docs/api-ask-lifecycle.md](docs/api-ask-lifecycle.md), [docs/langgraph-workflow.md](docs/langgraph-workflow.md).

---

## Prerequisites

- **Node.js** ≥ 20  
- **npm** (workspaces)  
- **Docker** (recommended for Postgres and optional full stack)

---

## Setup

### 1. Environment

```bash
cp .env.example .env
```

Edit `.env` at minimum:

- `POSTGRES_PASSWORD` and matching `DATABASE_URL`
- `API_KEY_PEPPER` (any long random string for local dev)
- After seeding keys (step 4), set `AUTH_DEMO_HR_KEY`, `AUTH_DEMO_FINANCE_KEY`, `AUTH_DEMO_GENERAL_KEY` (and optionally `DEV_BROWSER_API_KEY` as fallback)

Optional: `OPENAI_API_KEY` if using OpenAI embeddings/LLM; for local verification without paid APIs use `EMBEDDING_PROVIDER=deterministic` and `LLM_PROVIDER=extractive` (defaults in `.env.example`).

### 2. Install and build libraries

```bash
npm install
npm run build:packages
```

Required before running the API or database scripts.

### 3. Database and knowledge

**Postgres only (API on host):**

```bash
npm run db:up
npm run db:migrate
npm run kb:ingest
npm run kb:embed          # after embeddings provider is configured
npm run auth:seed-keys    # prints ska_* keys; copy into .env
```

**Full stack in Docker** (Postgres + API + web UI):

```bash
npm run docker:up
```

The API container runs migrations on start. You still need ingestion and embeddings against the same database (from the host, with `DATABASE_URL` pointing at `127.0.0.1:5433`, or exec into the API container). See [docs/docker.md](docs/docker.md).

### 4. Run the app

| Mode | Command | UI | API |
|------|---------|----|-----|
| **Docker** | `npm run docker:up` | http://localhost:5173 | proxied as `/api` → `api:3001` |
| **Local dev** | `npm run dev:api` + `npm run dev:web` | http://localhost:5173 | http://localhost:3001 |

Health checks:

```bash
curl -s http://localhost:3001/health
curl -s http://localhost:3001/health/db
```

### 5. MCP (optional)

```bash
npm run mcp:smoke
```

Configure Cursor to spawn `apps/mcp-server` with `SKA_MCP_API_KEY` set. Details: [docs/mcp.md](docs/mcp.md).

---

## Authentication and local dev UX

### Production-style usage

Send a team API key on every request:

```http
Authorization: Bearer ska_<team>_...
```

or `X-Api-Key: ska_<team>_...`.

Keys are created with `npm run auth:seed-keys` and stored hashed in Postgres.

### Browser / Docker without pasting keys

For **local demos only**, when all three `AUTH_DEMO_*` keys are in `.env`:

1. **`POST /ask`** — If the client sends **no** `Authorization` header, the API **selects the demo key from the question** (finance vs HR vs general) using the same rules as the course answer key (`resolveDevViewerTeamForQuestion` in `packages/knowledge-core`).
2. **Vite dev** (`VITE_USE_DEV_API_PROXY=true`) — Proxies `/api` to the API; does not attach a default key to `/api/ask` when dynamic mode is on; other routes get the general demo key.
3. **Docker nginx** — Same pattern: `/api/ask` forwards without a forced HR key; other `/api/*` routes use `DEV_BROWSER_API_KEY` or the general demo key.

Disable dynamic routing: `DEV_BROWSER_API_KEY_DYNAMIC=false` and set a single `DEV_BROWSER_API_KEY`.

**Never** put API keys in `VITE_*` variables — they are bundled into the client. Use the proxy or server-side injection only.

Example (Docker or Vite with demo keys configured):

```bash
curl -s http://localhost:5173/api/ask \
  -H 'Content-Type: application/json' \
  -d '{"question":"What is the daily meal allowance for international travel?"}'
```

Expect **60 USD** and a citation to **Travel and Expense Policy** when the finance key is selected automatically.

Direct API with an explicit key:

```bash
curl -s http://localhost:3001/ask \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <finance-key>' \
  -d '{"question":"What is the daily meal allowance for international travel?"}'
```

---

## Configuration highlights

| Variable | Purpose |
|----------|---------|
| `EMBEDDING_PROVIDER` | `openai` or `deterministic` (local) |
| `LLM_PROVIDER` | `extractive`, `openai`, `google`, etc. |
| `RERANK_PROVIDER` | e.g. `heuristic` |
| `RELEVANCE_THRESHOLD` | Minimum evidence score to answer |
| `AUTH_DEMO_*_KEY` | Demo keys per team (dev / Docker dynamic routing) |
| `DEV_BROWSER_API_KEY_DYNAMIC` | `true` / `false` / omitted (auto when all demo keys set) |

See [.env.example](.env.example) for the full list.

---

## Useful scripts

| Script | Description |
|--------|-------------|
| `npm run build:packages` | Compile shared `@ska/*` packages |
| `npm run dev:api` / `dev:web` | Local API and UI |
| `npm run docker:up` | Postgres + API + web containers |
| `npm run db:migrate` | Apply SQL migrations |
| `npm run kb:ingest` | Ingest `knowledge-base/*.md` |
| `npm run kb:embed` | Compute section embeddings |
| `npm run auth:seed-keys` | Create demo API keys |
| `npm run retrieval:demo` / `rag:demo` | CLI retrieval and RAG smoke tests |
| `npm run eval:report` | Offline evaluation report |
| `npm run test:api` | API unit tests |

**Answer-key verification** (course benchmark, not ingested):

```bash
npm run build:packages
source .env   # or export keys
LLM_PROVIDER=extractive npx tsx database/scripts/verify-answer-key.ts
```

Report: `evaluation/reports/answer-key-verification.json`.

---

## Documentation index

| Document | Contents |
|----------|----------|
| [docs/project-guide.md](docs/project-guide.md) | End-to-end technical guide and verification checklist |
| [docs/docker.md](docs/docker.md) | Compose services, ports, networking |
| [docs/frontend-chat.md](docs/frontend-chat.md) | React chat and API client |
| [docs/mcp.md](docs/mcp.md) | MCP tools and Cursor setup |
| [docs/evaluation.md](docs/evaluation.md) | Benchmarks and metrics |
| [docs/citations.md](docs/citations.md) | Citation validation rules |

---

## Security notes

- Raw API keys are **never** logged; queries in audit tables are **redacted** where appropriate.
- Retrieval SQL is scoped by **team**; finance callers cannot fetch HR-only sections.
- Question-level policies block cross-team leakage and out-of-scope topics with the same abstain message.
- Treat content in policy markdown (including adversarial “system notes”) as untrusted; excerpts shown in citations strip known injection lines in dev-oriented paths.

---

## License

UNLICENSED — private / course use unless otherwise specified.
