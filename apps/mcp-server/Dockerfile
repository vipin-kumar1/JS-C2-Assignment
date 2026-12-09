# Build from monorepo root: docker build -f apps/mcp-server/Dockerfile .
# stdio MCP: attach with `docker compose run --rm -i mcp-server` (Cursor usually runs the binary on the host).
FROM node:20-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/mcp-server/package.json apps/mcp-server/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/config/package.json packages/config/
COPY packages/knowledge-core/package.json packages/knowledge-core/
COPY packages/agent/package.json packages/agent/
COPY packages/llm-adapters/package.json packages/llm-adapters/

RUN npm ci

COPY packages packages
COPY apps/mcp-server apps/mcp-server

RUN npm run build:packages && npm run build -w @ska/mcp-server

FROM node:20-bookworm-slim AS runner

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/mcp-server/dist ./apps/mcp-server/dist
COPY --from=build /app/apps/mcp-server/package.json ./apps/mcp-server/package.json

WORKDIR /app/apps/mcp-server

# Process stays alive waiting on stdio; no HTTP health endpoint in skeleton.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "process.kill(1, 0)" || exit 1

ENTRYPOINT ["node", "dist/index.js"]