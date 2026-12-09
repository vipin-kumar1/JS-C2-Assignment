/**
 * Phase 6: generate embeddings for ingested sections and store in PostgreSQL.
 *
 * Usage:
 *   EMBEDDING_PROVIDER=deterministic npm run kb:embed -- --sample
 *   OPENAI_API_KEY=... npm run kb:embed -- --all --limit 50
 */
import { loadRepoRootEnv, getEmbeddingConfig } from "@ska/config";
import {
  closePool,
  getStoredSectionEmbedding,
  listSectionChunksPendingEmbedding,
  saveSectionEmbedding,
} from "@ska/knowledge-core";
import { createEmbeddingProvider } from "@ska/llm-adapters";

loadRepoRootEnv();

const args = process.argv.slice(2);
const sampleOnly = args.includes("--sample");
const embedAll = args.includes("--all");
const limitFlag = args.indexOf("--limit");
const limit =
  limitFlag >= 0
    ? Number.parseInt(args[limitFlag + 1] ?? "32", 10)
    : sampleOnly
      ? 1
      : 32;

async function embedBatch(): Promise<{
  embedded: number;
  sectionIds: string[];
}> {
  const provider = createEmbeddingProvider();
  const config = getEmbeddingConfig();
  const pending = await listSectionChunksPendingEmbedding(limit);

  if (pending.length === 0) {
    return { embedded: 0, sectionIds: [] };
  }

  const vectors = await provider.embedDocuments(
    pending.map((row) => row.content),
  );

  if (vectors.length !== pending.length) {
    throw new Error("Embedding provider returned unexpected batch size");
  }

  const sectionIds: string[] = [];
  for (let i = 0; i < pending.length; i += 1) {
    const row = pending[i];
    const vector = vectors[i];
    if (!row || !vector) {
      continue;
    }
    if (vector.length !== config.dimensions) {
      throw new Error(
        `Vector length ${vector.length} does not match EMBEDDING_DIMENSIONS=${config.dimensions}`,
      );
    }
    await saveSectionEmbedding(row.sectionId, vector, provider.model);
    sectionIds.push(row.sectionId);
  }

  return { embedded: sectionIds.length, sectionIds };
}

async function verifySample(sectionId: string): Promise<void> {
  const stored = await getStoredSectionEmbedding(sectionId);
  if (!stored) {
    throw new Error(`No embedding stored for section ${sectionId}`);
  }

  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "embed_section_verified",
        sectionId,
        model: stored.model,
        dimensions: stored.dimensions,
        embeddedAt: stored.embeddedAt,
        pass: stored.dimensions > 0,
      },
      null,
      2,
    ),
  );
}

async function main(): Promise<void> {
  if (!sampleOnly && !embedAll) {
    console.log(
      JSON.stringify({
        level: "info",
        msg: "embed_usage",
        hint: "Use --sample (one section) or --all with optional --limit N",
      }),
    );
    process.exitCode = 1;
    return;
  }

  const provider = createEmbeddingProvider();
  const config = getEmbeddingConfig();

  let totalEmbedded = 0;
  const allSectionIds: string[] = [];

  if (sampleOnly) {
    const { embedded, sectionIds } = await embedBatch();
    totalEmbedded += embedded;
    allSectionIds.push(...sectionIds);
  } else {
    for (;;) {
      const { embedded, sectionIds } = await embedBatch();
      totalEmbedded += embedded;
      allSectionIds.push(...sectionIds);
      if (embedded < limit) {
        break;
      }
    }
  }

  console.log(
    JSON.stringify(
      {
        level: "info",
        msg: "embed_sections_complete",
        provider: provider.providerName,
        model: provider.model,
        dimensions: config.dimensions,
        embedded: totalEmbedded,
      },
      null,
      2,
    ),
  );

  const verifyId = allSectionIds[0];
  if (verifyId) {
    await verifySample(verifyId);
  }

  await closePool();
}

main().catch(async (error: unknown) => {
  console.error(
    JSON.stringify({
      level: "error",
      msg: "embed_sections_failed",
      detail: error instanceof Error ? error.message : "unknown",
    }),
  );
  await closePool();
  process.exitCode = 1;
});