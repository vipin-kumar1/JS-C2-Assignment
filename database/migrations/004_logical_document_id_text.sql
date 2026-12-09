-- Support human-readable doc_id values from front matter (e.g. hr-leave-policy).
ALTER TABLE documents
  ALTER COLUMN logical_document_id TYPE TEXT
  USING logical_document_id::text;