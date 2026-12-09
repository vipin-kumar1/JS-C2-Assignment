import path from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotenv } from "dotenv";

/**
 * Load the monorepo root `.env` from `packages/config` location.
 */
export function loadRepoRootEnv(): void {
  const repoRoot = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../../..",
  );
  loadDotenv({ path: path.join(repoRoot, ".env") });
}