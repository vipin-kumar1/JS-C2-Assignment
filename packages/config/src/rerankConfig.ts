export type RerankProviderId = "heuristic";

export type RerankConfig = {
  provider: RerankProviderId;
  model: string;
};

export function getRerankConfig(): RerankConfig {
  const provider = (process.env.RERANK_PROVIDER ?? "heuristic")
    .trim()
    .toLowerCase() as RerankProviderId;
  if (provider !== "heuristic") {
    throw new Error(
      `Invalid RERANK_PROVIDER="${process.env.RERANK_PROVIDER}" (supported: heuristic)`,
    );
  }
  const model =
    process.env.RERANK_MODEL?.trim() || "heuristic-lexical-v1";
  return { provider, model };
}