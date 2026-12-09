# Phase 15 — Audit, security, and evaluation

## Teach me — audit and metrics

| Term | Meaning |
|------|---------|
| **Audit log** | Append-only record of *who did what, when* — for security and compliance |
| **Why audit trails** | Investigate incidents, prove access controls, detect abuse |
| **Retrieval accuracy** | Did the right sections appear in search results? |
| **Recall@5** | Fraction of questions whose gold section appears in the **top 5** retrieval hits |
| **Answer accuracy** | Does the model answer contain required facts (deterministic string checks)? |
| **Citation accuracy** | Do citations point to the correct logical document + section path? |
| **Abstention accuracy** | On refusal questions, does the system abstain with **`I don't know.`** and leak nothing? |
| **Security test** | Deterministic checks (status codes, boundaries) — **no LLM judge** |

## Part A — Request audit logging

Table: `request_audit_logs` (migration `006_request_audit_logs.sql`).

| Field | Stored |
|-------|--------|
| Timestamp | `created_at` |
| Team | `team_id` when authenticated |
| Channel | `api` or `mcp` |
| Operation | e.g. `POST /ask`, `search_knowledge` |
| Query | `query_redacted` via `redactQueryForAudit()` |
| Outcome | `answered`, `abstained`, `unauthorized`, … |
| Request ID | API `X-Request-Id` |

**Never logged:** raw API keys, full document bodies, retrieved chunk text.

Wired in: `postAsk`, `getSection`, MCP knowledge tools (`logApiRequest`, `logMcpRequest`).

## Part B — Evaluation (isolated)

| Path | Role |
|------|------|
| `evaluation/datasets/phase15-benchmark.ts` | **Answer key only** — 35 answerable + 9 refusal + Q42b |
| `evaluation/metrics/scoreBenchmark.ts` | Scoring helpers |
| `database/scripts/run-evaluation.ts` | Full benchmark report |
| `database/scripts/run-chunking-experiment.ts` | Handbook Q15–35 chunk comparison |

Answer key is **never ingested** (`evaluation/` blocked in `knowledgeBasePath.ts`).

```bash
npm run db:migrate
# seed keys, ingest, embed
EVAL_HR_KEY=... EVAL_FINANCE_KEY=... EVAL_GENERAL_KEY=... npm run eval:report
npm run eval:chunking
```

Reports: `evaluation/reports/*.json` (gitignored).

## Part C — Security tests

```bash
AUTH_DEMO_HR_KEY=... AUTH_DEMO_FINANCE_KEY=... npm run eval:security
```

File: `apps/api/src/security/phase15.security.test.ts` (requires `RUN_DB_TESTS=1` + DB).

Covers: A1 team-in-body, A3/A4 boundaries, A5 revoked key, A6 current document version, audit row creation.

## Part D — Chunking experiment

Compares **subsection-level** paths (production chunks) vs **chapter-level** parent paths for handbook questions Q15–35.

**Simple reading:** subsection chunks pinpoint the exact heading (better citations); chapter-sized chunks can surface the right chapter but miss the precise subsection when questions are narrow.