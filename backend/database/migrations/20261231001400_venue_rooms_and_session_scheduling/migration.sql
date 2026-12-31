-- ==============================================================================
-- Migration 0014: Venues, Venue Rooms, and Event Session Scheduling (PROMPT 044)
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY with
-- composite FKs, room conflict index, and encrypted virtual access metadata.
-- ==============================================================================

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "setup_start_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "breakdown_end_at" TIMESTAMPTZ(3);

ALTER TABLE "venues"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "contact_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "image_file_id" UUID,
  ADD COLUMN IF NOT EXISTS "virtual_access_secret_encrypted" TEXT,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3);

ALTER TABLE "venues"
  ADD CONSTRAINT "chk_venues_status" CHECK ("status" IN ('ACTIVE', 'ARCHIVED')),
  ADD CONSTRAINT "chk_venues_type" CHECK ("venue_type" IN ('PHYSICAL', 'VIRTUAL', 'HYBRID')),
  ADD CONSTRAINT "chk_venues_capacity_nonneg" CHECK ("max_capacity" IS NULL OR "max_capacity" >= 0);

CREATE TABLE IF NOT EXISTS "venue_rooms" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "venue_id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "code" VARCHAR(32),
  "description" TEXT,
  "floor" VARCHAR(40),
  "capacity" INTEGER,
  "room_type" VARCHAR(32) NOT NULL DEFAULT 'SESSION_ROOM',
  "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  "accessibility_notes" TEXT,
  "amenities_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archived_at" TIMESTAMPTZ(3),

  CONSTRAINT "venue_rooms_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_venue_rooms_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_venue_rooms_venue_name" UNIQUE ("tenant_id", "venue_id", "name"),
  CONSTRAINT "chk_venue_rooms_capacity_nonneg" CHECK ("capacity" IS NULL OR "capacity" >= 0),
  CONSTRAINT "chk_venue_rooms_status" CHECK ("status" IN ('ACTIVE', 'MAINTENANCE', 'ARCHIVED')),
  CONSTRAINT "fk_venue_rooms_venue_composite" FOREIGN KEY ("tenant_id", "venue_id")
    REFERENCES "venues" ("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_venue_rooms_tenant_venue"
  ON "venue_rooms" ("tenant_id", "venue_id", "status");

DROP TRIGGER IF EXISTS "trg_venue_rooms_updated_at" ON "venue_rooms";
CREATE TRIGGER "trg_venue_rooms_updated_at"
  BEFORE UPDATE ON "venue_rooms"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "venue_rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "venue_rooms" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_venue_rooms_tenant_isolation" ON "venue_rooms";
CREATE POLICY "pol_venue_rooms_tenant_isolation"
  ON "venue_rooms"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "venue_rooms" TO app_runtime;

ALTER TABLE "event_sessions"
  ADD COLUMN IF NOT EXISTS "room_id" UUID,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED',
  ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "registration_required" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "virtual_access_secret_encrypted" TEXT;

ALTER TABLE "event_sessions"
  ADD CONSTRAINT "chk_event_sessions_status"
    CHECK ("status" IN ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
  ADD CONSTRAINT "chk_event_sessions_date_range"
    CHECK ("end_at" > "start_at"),
  ADD CONSTRAINT "chk_event_sessions_capacity_nonneg"
    CHECK ("capacity" IS NULL OR "capacity" >= 0),
  ADD CONSTRAINT "fk_event_sessions_room_composite"
    FOREIGN KEY ("tenant_id", "room_id")
    REFERENCES "venue_rooms" ("tenant_id", "id") ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS "idx_event_sessions_room_time"
  ON "event_sessions" ("tenant_id", "room_id", "start_at", "end_at")
  WHERE "room_id" IS NOT NULL AND "status" <> 'CANCELLED';
