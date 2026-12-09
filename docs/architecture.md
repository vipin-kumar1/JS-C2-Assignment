# Architecture

**Start here for the full mentor guide (Phase 16):** [project-guide.md](project-guide.md) — architecture, verification, E2E traces, and Mermaid diagrams.

This page summarizes dependency direction; details live in the guide and topic docs linked below.

## Dependency direction

- `apps/web` → `@ska/shared-types`
- `apps/api`, `apps/mcp-server` → `@ska/config`, `@ska/knowledge-core`, `@ska/agent`, `@ska/llm-adapters`, `@ska/shared-types`
- `@ska/agent` → `@ska/knowledge-core`, `@ska/llm-adapters`, `@ska/shared-types`
- `@ska/knowledge-core` → `@ska/shared-types` only (no HTTP/MCP)
- `@ska/llm-adapters` → `@ska/shared-types` only (no knowledge-core)

Build shared packages before running the API: `npm run build:packages`.

## Database (Step 6)

- `docker-compose.yml` runs `pgvector/pgvector:pg16` only.
- SQL files live in `database/migrations/`; `npm run db:migrate` applies them via `@ska/knowledge-core`.
- Core tables (Phase 3): `teams`, `api_keys`, `documents`, `document_sections`, `audit_logs` — see [database-schema.md](database-schema.md).
- Connection pool and connectivity checks live in `packages/knowledge-core/src/db/` (not in Express).

## MCP (Step 7)

- `apps/mcp-server` uses `@modelcontextprotocol/sdk` with **stdio** transport.
- Tools delegate to `packages/*` (e.g. `ska_health` → `checkDatabaseConnectivity()`).
- See `docs/mcp.md` for Cursor wiring.

## Docker (Step 8)

- Root `docker-compose.yml` runs `postgres`, `api`, `web`, `mcp-server`.
- Images build from monorepo context; see `docs/docker.md`.