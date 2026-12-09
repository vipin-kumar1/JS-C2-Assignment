import { recordRequestAudit } from "@ska/knowledge-core";

export async function logMcpRequest(input: {
  teamId?: string | null;
  operation: string;
  query?: string | null;
  outcome: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await recordRequestAudit({
      channel: "mcp",
      teamId: input.teamId,
      operation: input.operation,
      query: input.query,
      outcome: input.outcome,
      requestId: null,
      details: input.details,
    });
  } catch (error) {
    console.error(
      JSON.stringify({
        level: "error",
        msg: "mcp_audit_log_failed",
        operation: input.operation,
        detail: error instanceof Error ? error.message : "unknown",
      }),
    );
  }
}