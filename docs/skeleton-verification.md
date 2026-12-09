# Step 9 — Skeleton verification

## Checklist (verified)

| Criterion | How to verify |
|-----------|----------------|
| Frontend starts | `npm run dev:web` or Docker `http://localhost:5173` |
| API starts | `npm run build:packages && npm run start -w @ska/api` |
| Database accepts connections | `npm run db:up` + `npm run db:migrate` or API `GET /health/db` |
| MCP starts | `npm run start -w @ska/mcp-server` or `npm run mcp:smoke` |
| Docker Compose | `npm run docker:up` → all services `healthy` |
| Types | `npm run typecheck` |

## Port conflicts (macOS)

- **PostgreSQL:** default host port **5433** (avoids local Postgres on 5432). Use `127.0.0.1`, not `localhost`, in `.env`.
- **API 3001:** stop local `node apps/api` before relying on Docker-published `3001`, or set `API_HOST_PORT=3002` and rebuild.

## Quick verification commands

```bash
npm install
npm run typecheck
npm run build:packages
npm run build -w @ska/api -w @ska/web -w @ska/mcp-server

npm run db:up && npm run db:migrate
npm run dev:api    # terminal 1
npm run dev:web    # terminal 2

curl -s http://127.0.0.1:3001/health
curl -s http://127.0.0.1:3001/health/db
npm run mcp:smoke

npm run docker:up
docker compose ps
```

Skeleton stage **stops here** — no RAG, ingestion, auth, or LangGraph business logic yet.