# Citations (Phase 11)

Every answerable `POST /ask` response includes `citations[]` built **only** from sections in the current retrieval set.

## Validation

`validateAnswerCitations` in `@ska/knowledge-core`:

- Accepts `citedSectionIds` from the LLM.
- Maps each id to a retrieved `EvidenceSectionHit` (title, logical `doc_id`, DB ids, heading, path, excerpt).
- Rejects invented section ids → workflow **abstains** (404).

## UI

`apps/web` Chat shows `sectionReference` (handbook numbered headings like `1.1 …`), logical document id, and `supportingExcerpt`.

```bash
npm run citations:demo
```