import { recordRequestAudit } from "@ska/knowledge-core";

export async function logApiRequest(input: {
  teamId?: string | null;
  operation: string;
  query?: string | null;
  outcome: string;
  requestId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await recordRequestAudit({
      channel: "api",
      teamId: input.teamId,
      operation: input.operation,
      query: input.query,
      outcome: input.outcome,
      requestId: input.requestId,
      details: input.details,
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "audit_log_failed",
        operation: input.operation,
        detail: error instanceof Error ? error.message : "unknown",
      }),
    );
  }
}