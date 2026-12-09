-- Skeleton metadata table (replaced by real schema in a later step).
CREATE TABLE IF NOT EXISTS app_metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_metadata (key, value)
VALUES ('skeleton_stage', 'step_6')
ON CONFLICT (key) DO NOTHING;