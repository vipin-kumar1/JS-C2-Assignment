import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { hasDevProxyApiKeyMaterial, injectDefaultDevProxyAuth } from "./devAskProxy.js";

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

export default defineConfig(({ mode }) => {
  // Vite does not inject repo-root `.env` into `process.env` for this file unless we load it.
  const env = loadEnv(mode, repoRoot, "");

  const apiTarget =
    env.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "http://127.0.0.1:3001";
  const useDevApiProxy =
    env.VITE_USE_DEV_API_PROXY === "true" ||
    (mode === "development" && env.VITE_USE_DEV_API_PROXY !== "false");

  const injectDevApiKeyPlugin = {
    name: "ska-inject-dev-api-key",
    configureServer(
      server: import("vite").ViteDevServer,
    ): void {
      if (!useDevApiProxy || !hasDevProxyApiKeyMaterial(env)) {
        return;
      }

      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith("/api")) {
          injectDefaultDevProxyAuth(req, env);
        }
        next();
      });
    },
  };

  return {
    plugins: [react(), injectDevApiKeyPlugin],
    envDir: repoRoot,
    // Monorepo: ensure client bundle sees repo-root `.env` flags (envDir alone can miss in dev).
    define: {
      "import.meta.env.VITE_USE_DEV_API_PROXY": JSON.stringify(
        useDevApiProxy ? "true" : "false",
      ),
    },
    server: {
      port: Number(env.WEB_PORT) || 5173,
      strictPort: true,
      proxy: useDevApiProxy
        ? {
            "/api": {
              target: apiTarget,
              changeOrigin: true,
              rewrite: (path) => path.replace(/^\/api/, ""),
              configure: (proxy) => {
                proxy.on("proxyReq", (proxyReq, req) => {
                  injectDefaultDevProxyAuth(req, env);
                  const forwarded = req.headers.authorization;
                  if (forwarded) {
                    proxyReq.setHeader("Authorization", forwarded);
                  }
                });
              },
            },
          }
        : undefined,
    },
  };
});