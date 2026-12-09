import { getPool } from "../db/pool.js";
import { redactQueryForAudit } from "./redactQueryForAudit.js";

export type RequestAuditChannel = "api" | "mcp";

export type RecordRequestAuditInput = {
  teamId?: string | null;
  channel: RequestAuditChannel;
  operation: string;
  query?: string | null;
  outcome: string;
  requestId?: string | null;
  details?: Record<string, unknown>;
};

/**
 * Persists one request/tool audit row. Never stores raw API keys or retrieved chunk text.
 */
export async function recordRequestAudit(input: RecordRequestAuditInput): Promise<void> {
  const queryRedacted = redactQueryForAudit(input.query ?? null);
  const details = input.details ?? {};

  await getPool().query(
    `INSERT INTO request_audit_logs (
       team_id, channel, operation, query_redacted, outcome, request_id, details
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      input.teamId ?? null,
      input.channel,
      input.operation,
      queryRedacted,
      input.outcome,
      input.requestId ?? null,
      JSON.stringify(details),
    ],
  );
}