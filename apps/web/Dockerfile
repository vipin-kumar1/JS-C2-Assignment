# Build from monorepo root: docker build -f apps/web/Dockerfile .
FROM node:20-bookworm-slim AS build

WORKDIR /app

ARG VITE_API_BASE_URL=/api
ARG VITE_USE_DEV_API_PROXY=true
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_USE_DEV_API_PROXY=${VITE_USE_DEV_API_PROXY}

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

COPY packages/shared-types packages/shared-types
COPY packages/config packages/config
COPY packages/knowledge-core packages/knowledge-core
COPY apps/web apps/web

RUN npm run build -w @ska/shared-types && \
    npm run build -w @ska/config && \
    npm run build -w @ska/knowledge-core && \
    npm run build -w @ska/web

FROM nginx:1.27-alpine AS runner

# Official nginx image substitutes ${VAR} from container env into templates.
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/ > /dev/null 2>&1 || exit 1