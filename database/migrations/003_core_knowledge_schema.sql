-- Phase 3: core knowledge tables (no embeddings / vectors yet).

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES teams (id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE INDEX api_keys_team_id_idx ON api_keys (team_id);

CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  logical_document_id UUID NOT NULL,
  team_id UUID NOT NULL REFERENCES teams (id) ON DELETE RESTRICT,
  version INTEGER NOT NULL CHECK (version >= 1),
  document_date DATE NOT NULL,
  is_current_version BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT documents_logical_version_unique UNIQUE (logical_document_id, version)
);

-- Only one row per logical document may be marked current.
CREATE UNIQUE INDEX documents_one_current_version_idx
  ON documents (logical_document_id)
  WHERE is_current_version = TRUE;

CREATE INDEX documents_team_id_idx ON documents (team_id);
CREATE INDEX documents_logical_document_id_idx ON documents (logical_document_id);

CREATE TABLE document_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL REFERENCES documents (id) ON DELETE CASCADE,
  section_title TEXT NOT NULL,
  section_path TEXT NOT NULL,
  content TEXT NOT NULL,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT document_sections_document_chunk_unique UNIQUE (document_id, chunk_index)
);

CREATE INDEX document_sections_document_id_idx ON document_sections (document_id);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES teams (id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX audit_logs_team_id_idx ON audit_logs (team_id);
CREATE INDEX audit_logs_entity_idx ON audit_logs (entity_type, entity_id);