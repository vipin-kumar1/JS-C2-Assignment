-- Phase 15: API/MCP request audit trail (no document content or raw API keys).

CREATE TABLE request_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  team_id UUID REFERENCES teams (id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('api', 'mcp')),
  operation TEXT NOT NULL,
  query_redacted TEXT,
  outcome TEXT NOT NULL,
  request_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX request_audit_logs_team_id_idx ON request_audit_logs (team_id);
CREATE INDEX request_audit_logs_created_at_idx ON request_audit_logs (created_at);
CREATE INDEX request_audit_logs_request_id_idx ON request_audit_logs (request_id)
  WHERE request_id IS NOT NULL;