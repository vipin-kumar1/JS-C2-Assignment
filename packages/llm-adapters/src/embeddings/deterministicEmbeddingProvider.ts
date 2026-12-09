import { createHash } from "node:crypto";
import type { EmbeddingProvider, EmbeddingVector } from "./types.js";

/**
 * Dev/test provider: maps text → pseudo-vectors (not real semantics).
 * Use only for local verification without calling an external API.
 */
export class DeterministicEmbeddingProvider implements EmbeddingProvider {
  readonly providerName = "deterministic";
  readonly model: string;
  readonly dimensions: number;

  constructor(options: { model: string; dimensions: number }) {
    this.model = options.model;
    this.dimensions = options.dimensions;
  }

  async embedDocument(text: string): Promise<EmbeddingVector> {
    return this.vectorForText(text);
  }

  async embedDocuments(texts: string[]): Promise<EmbeddingVector[]> {
    return texts.map((text) => this.vectorForText(text));
  }

  async embedQuery(text: string): Promise<EmbeddingVector> {
    return this.vectorForText(`query:${text}`);
  }

  private vectorForText(text: string): EmbeddingVector {
    const digest = createHash("sha256").update(text).digest();
    const values: number[] = [];
    for (let i = 0; i < this.dimensions; i += 1) {
      const byte = digest[i % digest.length] ?? 0;
      values.push((byte - 127.5) / 127.5);
    }
    return this.l2Normalize(values);
  }

  private l2Normalize(values: number[]): number[] {
    const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
    if (norm === 0) {
      return values;
    }
    return values.map((v) => v / norm);
  }
}