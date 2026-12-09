# POST /ask request lifecycle (Phase 12)

## HTTP contract

```http
POST /ask
Authorization: Bearer <API_KEY>
Content-Type: application/json
X-Request-Id: <optional correlation id>

{ "question": "How many annual leave days are available?" }
```

Do **not** send `team` in the body — team comes from the API key.

## Pipeline (file → function)

| Step | Location |
|------|-----------|
| Express app | `apps/api/src/app/createApp.ts` — CORS, JSON, middleware order |
| Request ID | `middleware/requestId.ts` → `res.locals.requestId`, `X-Request-Id` |
| Access log | `middleware/requestLogger.ts` |
| Route | `routes/ask.routes.ts` → `POST /ask` |
| Auth | `middleware/authenticateApiKey.ts` → `resolveTeamFromApiKey` (`knowledge-core`) |
| Controller | `controllers/ask.controller.ts` → `postAsk`, `parseQuestion` |
| Service | `services/ask.service.ts` → `createAuthorizedAnswer` → `runAskWorkflow` (`@ska/agent`) |
| Workflow | `packages/agent/src/workflow/createAskWorkflow.ts` (LangGraph nodes) |
| Retrieval / RAG / citations | `knowledge-core` + `llm-adapters` (inside workflow) |
| Errors | `middleware/errorHandler.ts` → `ApiErrorBody` + `requestId` |

## Tests (API client, no browser)

```bash
npm run test -w @ska/api
```

`ask.routes.lifecycle.test.ts` exercises the full HTTP stack with Supertest (mocks auth + workflow for deterministic assertions).

## Manual curl (after `auth:seed-keys`, ingest, embed)

```bash
curl -s -X POST http://127.0.0.1:3001/ask \
  -H "Authorization: Bearer $YOUR_KEY" \
  -H "Content-Type: application/json" \
  -H "X-Request-Id: manual-demo-1" \
  -d '{"question":"How many annual leave days are available?"}' | jq .
```