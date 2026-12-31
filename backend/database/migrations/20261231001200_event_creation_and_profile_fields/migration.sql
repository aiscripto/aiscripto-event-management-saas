-- PROMPT 042 — Event Creation and Management additive fields & integrity checks
-- Preserves all existing 03_events.prisma tables, FORCE RLS policies, and composite FKs.

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "event_type" VARCHAR(32) NOT NULL DEFAULT 'CONFERENCE',
  ADD COLUMN IF NOT EXISTS "summary" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "tags" TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  ADD COLUMN IF NOT EXISTS "registration_status" VARCHAR(24) NOT NULL DEFAULT 'NOT_OPEN',
  ADD COLUMN IF NOT EXISTS "branding_jsonb" JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS "organizer_meta_jsonb" JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS "location_details_jsonb" JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3);

ALTER TABLE "events"
  ADD CONSTRAINT "chk_events_status"
    CHECK ("status" IN ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ONGOING', 'COMPLETED', 'CANCELLED', 'ARCHIVED')),
  ADD CONSTRAINT "chk_events_reg_status"
    CHECK ("registration_status" IN ('NOT_OPEN', 'OPEN', 'PAUSED', 'WAITLIST_ONLY', 'CLOSED')),
  ADD CONSTRAINT "chk_events_format"
    CHECK ("event_format" IN ('IN_PERSON', 'VIRTUAL', 'HYBRID')),
  ADD CONSTRAINT "chk_events_visibility"
    CHECK ("visibility" IN ('PUBLIC', 'UNLISTED', 'PRIVATE')),
  ADD CONSTRAINT "chk_events_reg_window"
    CHECK ("reg_open_at" IS NULL OR "reg_close_at" IS NULL OR "reg_close_at" > "reg_open_at");

CREATE INDEX IF NOT EXISTS "idx_events_tags_gin" ON "events" USING GIN ("tags");
CREATE INDEX IF NOT EXISTS "idx_events_tenant_reg_status" ON "events" ("tenant_id", "registration_status", "start_at" DESC);
