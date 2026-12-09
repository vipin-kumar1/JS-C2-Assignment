import type { EmbeddingConfig } from "@ska/config";
import type { EmbeddingProvider, EmbeddingVector } from "./types.js";

type OpenAiEmbeddingsResponse = {
  data: Array<{ embedding: number[]; index: number }>;
};

export class OpenAiEmbeddingProvider implements EmbeddingProvider {
  readonly providerName = "openai";
  readonly model: string;
  readonly dimensions: number;
  private readonly apiKey: string;

  constructor(config: EmbeddingConfig) {
    if (!config.openAiApiKey) {
      throw new Error("OpenAiEmbeddingProvider requires OPENAI_API_KEY");
    }
    this.model = config.model;
    this.dimensions = config.dimensions;
    this.apiKey = config.openAiApiKey;
  }

  async embedDocument(text: string): Promise<EmbeddingVector> {
    const [vector] = await this.requestEmbeddings([text]);
    if (!vector) {
      throw new Error("OpenAI embeddings returned no vector");
    }
    return vector;
  }

  async embedDocuments(texts: string[]): Promise<EmbeddingVector[]> {
    if (texts.length === 0) {
      return [];
    }
    return this.requestEmbeddings(texts);
  }

  async embedQuery(text: string): Promise<EmbeddingVector> {
    return this.embedDocument(text);
  }

  private async requestEmbeddings(inputs: string[]): Promise<EmbeddingVector[]> {
    const body: Record<string, unknown> = {
      model: this.model,
      input: inputs,
    };
    if (this.model.startsWith("text-embedding-3")) {
      body.dimensions = this.dimensions;
    }

    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(
        `OpenAI embeddings failed (${response.status}): ${detail.slice(0, 300)}`,
      );
    }

    const payload = (await response.json()) as OpenAiEmbeddingsResponse;
    const sorted = [...payload.data].sort((a, b) => a.index - b.index);
    return sorted.map((row) => {
      if (row.embedding.length !== this.dimensions) {
        throw new Error(
          `Expected embedding length ${this.dimensions}, got ${row.embedding.length}`,
        );
      }
      return row.embedding;
    });
  }
}