import type {
  ApiErrorBody,
  AskRequest,
  AskResponse,
  DocumentSectionResponse,
  HealthResponse,
} from "@ska/shared-types";

/**
 * HTTP client layer for the Express API (`apps/api`).
 *
 * In local dev, prefer `VITE_USE_DEV_API_PROXY=true` with `DEV_BROWSER_API_KEY` in
 * the repo `.env` (no `VITE_` prefix). Vite injects the Bearer token on the proxy
 * so the browser bundle never contains secrets.
 */

const DEFAULT_API_BASE_URL = "http://localhost:3001";

export function usesDevApiProxy(): boolean {
  if (import.meta.env.VITE_USE_DEV_API_PROXY === "false") {
    return false;
  }
  if (import.meta.env.VITE_USE_DEV_API_PROXY === "true") {
    return true;
  }
  // Local Vite dev without an injected flag: same-origin /api + server-injected key.
  return import.meta.env.DEV;
}

export function getApiBaseUrl(): string {
  if (usesDevApiProxy()) {
    return "/api";
  }
  const fromEnv = import.meta.env.VITE_API_BASE_URL;
  if (typeof fromEnv === "string" && fromEnv.length > 0) {
    return fromEnv.replace(/\/$/, "");
  }
  return DEFAULT_API_BASE_URL;
}

export async function fetchApiHealth(): Promise<HealthResponse> {
  const response = await fetch(`${getApiBaseUrl()}/health`);
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return (await response.json()) as HealthResponse;
}

export class ApiRequestError extends Error {
  readonly statusCode: number;
  readonly requestId?: string;

  constructor(statusCode: number, message: string, requestId?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.statusCode = statusCode;
    this.requestId = requestId;
  }
}

function buildAuthHeaders(): Record<string, string> {
  if (usesDevApiProxy()) {
    return {};
  }
  const fromEnv = import.meta.env.VITE_SKA_API_KEY;
  if (typeof fromEnv === "string" && fromEnv.length > 0) {
    return { Authorization: `Bearer ${fromEnv}` };
  }
  return {};
}

async function apiFetch(
  path: string,
  init: RequestInit,
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...buildAuthHeaders(),
    ...(init.headers as Record<string, string> | undefined),
  };

  return fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
  });
}

async function parseApiError(response: Response): Promise<ApiRequestError> {
  let message = `Request failed with status ${response.status}`;
  let requestId: string | undefined;
  try {
    const errorBody = (await response.json()) as ApiErrorBody;
    if (errorBody.error?.message) {
      message = errorBody.error.message;
    }
    requestId = errorBody.error?.requestId;
  } catch {
    // use default message
  }
  return new ApiRequestError(response.status, message, requestId);
}

/**
 * Sends the user's question to POST /ask and returns the JSON body.
 */
export async function submitAsk(question: string): Promise<AskResponse> {
  const body: AskRequest = { question };

  const response = await apiFetch("/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseApiError(response);
  }

  return (await response.json()) as AskResponse;
}

/**
 * Loads full section text for a citation the user selected.
 * Authorization is enforced by the API; the UI only displays the response.
 */
/** Citation `ownerTeam` — dev proxy/API map this to the correct demo API key. */
const DEV_VIEWER_TEAM_HEADER = "X-Ska-Dev-Viewer-Team";

export async function fetchDocumentSection(
  sectionId: string,
  ownerTeam?: string,
): Promise<DocumentSectionResponse> {
  const headers: Record<string, string> = {};
  if (usesDevApiProxy() && ownerTeam) {
    headers[DEV_VIEWER_TEAM_HEADER] = ownerTeam;
  }

  const response = await apiFetch(
    `/sections/${encodeURIComponent(sectionId)}`,
    { method: "GET", headers },
  );

  if (!response.ok) {
    throw await parseApiError(response);
  }

  return (await response.json()) as DocumentSectionResponse;
}