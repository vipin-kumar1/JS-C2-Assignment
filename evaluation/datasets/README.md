# Evaluation datasets (offline only)

**Never ingest, embed, or expose these files** through `POST /ask`, MCP tools, or the LLM context.

| File | Purpose |
|------|---------|
| `phase15-benchmark.ts` | Questions 1–44, security attacks A1–A6, Q42b supplement — **answer key** |

Runners import from here; production ingestion blocks the `evaluation/` path segment.