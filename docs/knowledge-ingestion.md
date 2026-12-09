# Knowledge ingestion (Phase 4)

## Source of truth

- Only Markdown files in **`knowledge-base/`** (non-recursive list of `*.md`).
- Never ingest from `evaluation/`, `node_modules`, or other repo paths.

## Front matter (required)

```yaml
---
title: Annual Leave Policy
doc_id: <shared-uuid-across-versions>
team: hr
date: 2025-06-01
version: 2
current: true
---
```

## Commands

```bash
npm run db:migrate
npm run kb:ingest:file leave-policy-v1.md
npm run kb:ingest
```

Search (later phases) should filter `documents.is_current_version = TRUE`.

## Embeddings (Phase 6)

After ingest, generate vectors for current sections:

```bash
# Local smoke test (no external API)
EMBEDDING_PROVIDER=deterministic npm run kb:embed -- --sample

# Production-style (requires OPENAI_API_KEY; must match migration dimensions)
OPENAI_API_KEY=... npm run kb:embed -- --all --limit 32
```

Flow: **chunk text** → `@ska/llm-adapters` `embedDocuments` → **number[]** → `document_sections.content_embedding` (pgvector).

## Retrieval (Phase 7)

`POST /ask` uses **hybrid** search in `@ska/knowledge-core`:

1. Embed the question (`embedQuery` in API via `@ska/llm-adapters`).
2. **Vector** SQL: cosine similarity on `content_embedding`, filtered by `is_current_version` and allowed owner teams **in the query**.
3. **Keyword** SQL: `ILIKE` on section/title, same auth filters in SQL.
4. Merge, dedupe by `section_id`, weighted score, **top-K** (`RETRIEVAL_FINAL_LIMIT`).

```bash
EMBEDDING_PROVIDER=deterministic npm run kb:embed -- --all
EMBEDDING_PROVIDER=deterministic AUTH_DEMO_*_KEY=... npm run retrieval:demo
```

## Reranking (Phase 8)

Flow: **question → authorized hybrid retrieval (initial K)** → **reranker** → **relevance threshold** → answer.

Config: `RETRIEVAL_INITIAL_LIMIT`, `RETRIEVAL_RERANK_FINAL_LIMIT`, `RELEVANCE_THRESHOLD`, `RERANK_PROVIDER`.

```bash
AUTH_DEMO_HR_KEY=... EMBEDDING_PROVIDER=deterministic npm run rerank:demo
```

## RAG answer (Phase 9)

After retrieval + rerank, `generateAnswerFromEvidence` builds prompts and calls `LlmProvider.generateAnswer` (no DB in the LLM).

```bash
LLM_PROVIDER=extractive EMBEDDING_PROVIDER=deterministic \
  AUTH_DEMO_HR_KEY=... npm run rag:demo
```