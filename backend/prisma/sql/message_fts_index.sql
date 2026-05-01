-- GIN index backing the full-text search query in SearchService.
-- Append this to your first migration's migration.sql, or run it manually:
--   psql $DATABASE_URL -f prisma/sql/message_fts_index.sql

CREATE INDEX IF NOT EXISTS "message_content_fts_idx"
  ON "Message"
  USING GIN (to_tsvector('simple', "content"));
