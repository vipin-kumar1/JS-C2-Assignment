export type LlmProviderId = "extractive" | "openai" | "google";

export type LlmConfig = {
  provider: LlmProviderId;
  model: string;
  openAiApiKey?: string;
  googleApiKey?: string;
  maxOutputTokens: number;
};

function parseProvider(value: string | undefined): LlmProviderId {
  const raw = (value ?? "extractive").trim().toLowerCase();
  if (raw === "extractive" || raw === "openai") {
    return raw;
  }
  if (raw === "google" || raw === "gemini") {
    return "google";
  }
  throw new Error(
    `Invalid LLM_PROVIDER="${value}" (supported: extractive, openai, google, gemini)`,
  );
}

function parseMaxTokens(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return 800;
  }
  const parsed = Number.parseInt(value, 10);
  if (Number.isNaN(parsed) || parsed < 64 || parsed > 4096) {
    throw new Error(`Invalid LLM_MAX_OUTPUT_TOKENS: ${value}`);
  }
  return parsed;
}

export function getLlmConfig(): LlmConfig {
  const provider = parseProvider(process.env.LLM_PROVIDER);
  const model =
    process.env.LLM_MODEL?.trim() ||
    (provider === "openai"
      ? "gpt-4o-mini"
      : provider === "google"
        ? "gemini-2.5-flash-lite"
        : "extractive-rag-v1");
  const openAiApiKey = process.env.OPENAI_API_KEY?.trim();
  if (provider === "openai" && (!openAiApiKey || openAiApiKey.length === 0)) {
    throw new Error("OPENAI_API_KEY is required when LLM_PROVIDER=openai");
  }
  const googleApiKey =
    process.env.GOOGLE_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (provider === "google" && (!googleApiKey || googleApiKey.length === 0)) {
    throw new Error(
      "GOOGLE_API_KEY or GEMINI_API_KEY is required when LLM_PROVIDER=google",
    );
  }
  return {
    provider,
    model,
    openAiApiKey,
    googleApiKey,
    maxOutputTokens: parseMaxTokens(process.env.LLM_MAX_OUTPUT_TOKENS),
  };
}