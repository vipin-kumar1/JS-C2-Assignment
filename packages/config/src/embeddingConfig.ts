export type EmbeddingProviderId = "openai" | "deterministic";

export type EmbeddingConfig = {
  provider: EmbeddingProviderId;
  model: string;
  dimensions: number;
  openAiApiKey?: string;
};

function parseProvider(value: string | undefined): EmbeddingProviderId {
  const raw = (value ?? "openai").trim().toLowerCase();
  if (raw === "openai" || raw === "deterministic") {
    return raw;
  }
  throw new Error(
    `Invalid EMBEDDING_PROVIDER="${value}" (supported: openai, deterministic)`,
  );
}

function parseDimensions(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 4096) {
    throw new Error(`Invalid EMBEDDING_DIMENSIONS: ${value}`);
  }
  return parsed;
}

export function getEmbeddingConfig(): EmbeddingConfig {
  const dimensions = parseDimensions(process.env.EMBEDDING_DIMENSIONS, 1536);
  const provider = parseProvider(process.env.EMBEDDING_PROVIDER);
  const model =
    process.env.EMBEDDING_MODEL?.trim() ||
    (provider === "deterministic"
      ? "deterministic-v1"
      : "text-embedding-3-small");

  const openAiApiKey = process.env.OPENAI_API_KEY?.trim();
  if (provider === "openai" && (!openAiApiKey || openAiApiKey.length === 0)) {
    throw new Error(
      "OPENAI_API_KEY is required when EMBEDDING_PROVIDER=openai",
    );
  }

  return {
    provider,
    model,
    dimensions,
    openAiApiKey,
  };
}