# Phase 13 — React chat and API integration

## Teach me — frontend concepts

| Concept | In this app |
|--------|-------------|
| **Component state** | `useState` in `ChatPage.tsx` — `thread`, `question`, `isLoading`, `error`, `sectionPreview` |
| **Controlled input** | `value={question}` + `onChange` updates state; React owns the input value |
| **Event handlers** | `onSubmit={handleSubmit}`, `onClick` on citation buttons |
| **Async / Promises** | `async function handleSubmit` → `await submitAsk()` → `setThread` in `try/finally` |
| **fetch** | `apps/web/src/services/api.ts` — no Axios; shared `apiFetch` helper |
| **Loading** | `isLoading` disables form; inline spinner row in the message list |
| **Errors** | `ApiRequestError` → banner; **404 abstain** → assistant row with `abstained: true` |
| **Rendering API data** | Map `thread` → messages; map `citations` → buttons; `sectionPreview` panel |

The UI **never** chooses team or filters documents. It only sends `question` and displays what the API returns.

## Auth without secrets in the bundle

**Preferred (local dev):**

1. `VITE_USE_DEV_API_PROXY=true` in `.env`
2. After `npm run auth:seed-keys`, set `AUTH_DEMO_HR_KEY`, `AUTH_DEMO_FINANCE_KEY`, and `AUTH_DEMO_GENERAL_KEY` in `.env` (no `VITE_` prefix). Vite picks the key from the question (finance / HR / general) on `POST /api/ask`. Optional `DEV_BROWSER_API_KEY` is a fallback; set `DEV_BROWSER_API_KEY_DYNAMIC=false` to always use that single key.
3. `getApiBaseUrl()` → `/api`; Vite proxies other `/api/*` routes with the general demo key unless you send `Authorization` yourself.

**Production:** terminate TLS at a gateway or BFF that attaches the caller’s key — do not embed keys in static assets.

## End-to-end flow

```text
ChatPage.handleSubmit
  → submitAsk (fetch POST /api/ask)
  → Vite proxy + DEV_BROWSER_API_KEY (dev)
  → Express createApp → requestId → authenticateApiKey
  → postAsk → createAuthorizedAnswer → runAskWorkflow (LangGraph)
  → AskResponse JSON
  → setThread assistant message + citations

Citation click
  → fetchDocumentSection (GET /api/sections/:sectionId)
  → getAuthorizedDocumentSection (SQL + team matrix)
  → setSectionPreview → panel UI
```

## Verification scenarios

| Scenario | Expected UI |
|----------|-------------|
| Supported question (HR key) | Answer + citations; citation click shows full section |
| Unsupported / no evidence | 404 → abstain row in thread (not a red auth error) |
| No API key / bad key | Red error banner (401) |

```bash
npm run build:packages
npm run build -w @ska/api
npm run test -w @ska/api
npm run typecheck -w @ska/web

# Terminal 1
npm run dev:api

# Terminal 2 — set DEV_BROWSER_API_KEY in .env, then
npm run dev:web
```

Open `http://localhost:5173`, ask leave policy questions, then try nonsense text and (with proxy off and no key) an unauthorized call.