-- Phase 6: store embedding vectors for document sections (pgvector).
-- Dimension must match EMBEDDING_DIMENSIONS / migration (default 1536).

ALTER TABLE document_sections
  ADD COLUMN IF NOT EXISTS content_embedding vector(1536),
  ADD COLUMN IF NOT EXISTS embedding_model TEXT,
  ADD COLUMN IF NOT EXISTS embedded_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS document_sections_content_embedding_hnsw_idx
  ON document_sections
  USING hnsw (content_embedding vector_cosine_ops)
  WHERE content_embedding IS NOT NULL;