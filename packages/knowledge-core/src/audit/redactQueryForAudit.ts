const MAX_QUERY_LENGTH = 240;

/**
 * Safe representation for audit storage — never persists secrets or full documents.
 */
export function redactQueryForAudit(query: string | null | undefined): string | null {
  if (query == null) {
    return null;
  }
  let trimmed = query.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0) {
    return null;
  }

  trimmed = trimmed.replace(/\bBearer\s+[A-Za-z0-9._-]+\b/gi, "Bearer [REDACTED]");
  trimmed = trimmed.replace(/\bska_[A-Za-z0-9_-]{8,}\b/gi, "ska_[REDACTED]");

  if (trimmed.length > MAX_QUERY_LENGTH) {
    return `${trimmed.slice(0, MAX_QUERY_LENGTH - 1)}…`;
  }
  return trimmed;
}