# Docker (Step 8)

## Service map

| Service | Host port | In-network DNS | Role |
|---------|-----------|----------------|------|
| `postgres` | `${POSTGRES_PORT}` (default **5433**) | `postgres:5432` | PostgreSQL + pgvector + volume |
| `api` | `${API_HOST_PORT}` (default **3001**) | `api:3001` | Express; runs migrations on start |
| `web` | `${WEB_HOST_PORT}` (default **5173**) | `web:80` | Nginx + static Vite build |
| `mcp-server` | _(none)_ | `mcp-server` | stdio MCP (see below) |

## Networking

- All services share the **`ska`** bridge network.
- **Inside** containers, the API uses `POSTGRES_HOST=postgres` and port **5432**.
- **On the host**, the `web` container serves the UI and proxies **`/api/*`** to `api:3001`. For **`POST /api/ask`**, nginx does not inject a key; the **API** picks `AUTH_DEMO_HR_KEY` / `AUTH_DEMO_FINANCE_KEY` / `AUTH_DEMO_GENERAL_KEY` from the question when all three are in `.env`. Other `/api` routes fall back to `DEV_BROWSER_API_KEY` or the general demo key. Rebuild **`api`** and **`web`** after changing this behavior: `docker compose up -d --build api web`.

## MCP in Docker

The MCP server uses **stdio**. Cursor normally spawns the binary on your **host**, not inside Compose. The `mcp-server` service stays available for:

```bash
docker compose run --rm -i mcp-server
```

## Commands

```bash
cp .env.example .env
npm run docker:up
npm run docker:ps

curl -s http://localhost:3001/health
curl -s http://localhost:3001/health/db
open http://localhost:5173
```