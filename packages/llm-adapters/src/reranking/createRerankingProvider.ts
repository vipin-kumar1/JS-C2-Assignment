import { getRerankConfig } from "@ska/config";
import { HeuristicRerankingProvider } from "./heuristicRerankingProvider.js";
import type { RerankingProvider } from "./types.js";

export function createRerankingProvider(
  config = getRerankConfig(),
): RerankingProvider {
  if (config.provider === "heuristic") {
    return new HeuristicRerankingProvider({ model: config.model });
  }
  throw new Error(`Unsupported rerank provider: ${config.provider}`);
}