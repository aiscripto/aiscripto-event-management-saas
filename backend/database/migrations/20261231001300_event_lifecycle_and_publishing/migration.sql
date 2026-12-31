-- PROMPT 043 — Event Lifecycle and Publishing additive columns & indexes
-- Preserves all existing 03_events.prisma tables, FORCE RLS policies, and immutable event_status_history.

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "scheduled_publish_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "cancelled_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "cancel_reason" VARCHAR(512),
  ADD COLUMN IF NOT EXISTS "unpublished_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "last_lifecycle_job_key" VARCHAR(128);

CREATE INDEX IF NOT EXISTS "idx_events_scheduled_publish"
  ON "events" ("status", "scheduled_publish_at")
  WHERE "status" = 'SCHEDULED' AND "deleted_at" IS NULL;
