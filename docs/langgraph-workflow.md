# LangGraph ask workflow (Phase 10)

`POST /ask` runs `runAskWorkflow` in `@ska/agent` — a compiled `StateGraph` with fixed edges (max one rewrite, no loops).

```mermaid
flowchart TD
  START((START)) --> question_router
  question_router --> retrieve_documents
  retrieve_documents --> rerank_documents
  rerank_documents --> evaluate_relevance
  evaluate_relevance -->|relevant| generate_answer
  evaluate_relevance -->|not relevant, rewrite available| rewrite_query
  evaluate_relevance -->|not relevant after rewrite| abstain
  rewrite_query --> retrieve_documents
  generate_answer --> validate_citations
  validate_citations -->|valid| finish_answered
  validate_citations -->|invalid| abstain
  finish_answered --> END((END))
  abstain --> END
```

Authorization (`AuthenticatedTeamContext`) is injected in API middleware and passed into retrieval nodes only — never from the LLM.

Tests: `npm run test -w @ska/agent`