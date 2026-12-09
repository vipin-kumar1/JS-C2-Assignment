# Database schema (Phase 3)

## Table roles

| Table | Purpose |
|-------|---------|
| `teams` | Organization / tenant that owns documents and API keys. |
| `api_keys` | Hashed API credentials scoped to a **team** (authentication in a later phase). |
| `documents` | One **version** of a policy or guide; `logical_document_id` links versions together. |
| `document_sections` | Text chunks inside a document (path + `chunk_index` for ordering); optional `content_embedding` (`vector`, Phase 6). |
| `audit_logs` | Ingestion / entity actions (e.g. document writes). |
| `request_audit_logs` | Per-request API/MCP audit (redacted query, outcome, request ID) — Phase 15. |
| `schema_migrations` | Which SQL files have already been applied. |

## Relationships

- `teams` 1 ── * `api_keys`
- `teams` 1 ── * `documents`
- `documents` 1 ── * `document_sections`
- `teams` 0..1 ── * `audit_logs`

**`document_sections` embedding columns (Phase 6):** `content_embedding vector(1536)`, `embedding_model`, `embedded_at` — populated by `npm run kb:embed` (see [knowledge-ingestion.md](knowledge-ingestion.md)).