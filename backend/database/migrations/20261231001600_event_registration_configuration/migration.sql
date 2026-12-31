-- ==============================================================================
-- Migration 0016: Event Registration Configuration & Categories (PROMPT 046)
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY.
-- ==============================================================================

ALTER TABLE "events"
  DROP CONSTRAINT IF EXISTS "chk_events_reg_status";

ALTER TABLE "events"
  ADD CONSTRAINT "chk_events_reg_status"
    CHECK ("registration_status" IN ('NOT_OPEN', 'OPEN', 'PAUSED', 'WAITLIST_ONLY', 'FULL', 'APPROVAL_REQUIRED', 'CLOSED'));

ALTER TABLE "event_settings"
  ADD COLUMN IF NOT EXISTS "registration_config_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS "event_registration_categories" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "code" CITEXT NOT NULL,
  "category_type" VARCHAR(32) NOT NULL DEFAULT 'GENERAL_ADMISSION',
  "label" VARCHAR(120) NOT NULL,
  "description" TEXT,
  "visibility" VARCHAR(16) NOT NULL DEFAULT 'PUBLIC',
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "requires_approval" BOOLEAN NOT NULL DEFAULT false,
  "invite_only" BOOLEAN NOT NULL DEFAULT false,
  "max_quantity" INTEGER,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "restrictions_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "event_registration_categories_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_event_reg_categories_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "uq_event_reg_categories_event_code" UNIQUE ("tenant_id", "event_id", "code"),
  CONSTRAINT "chk_event_reg_categories_max_qty" CHECK ("max_quantity" IS NULL OR "max_quantity" >= 0),
  CONSTRAINT "chk_event_reg_categories_visibility" CHECK ("visibility" IN ('PUBLIC', 'UNLISTED', 'PRIVATE')),
  CONSTRAINT "fk_event_reg_categories_event_composite" FOREIGN KEY ("tenant_id", "event_id")
    REFERENCES "events" ("tenant_id", "id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_event_reg_categories_tenant_event"
  ON "event_registration_categories" ("tenant_id", "event_id", "sort_order");

DROP TRIGGER IF EXISTS "trg_event_reg_categories_updated_at" ON "event_registration_categories";
CREATE TRIGGER "trg_event_reg_categories_updated_at"
  BEFORE UPDATE ON "event_registration_categories"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "event_registration_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_registration_categories" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_event_reg_categories_tenant_isolation" ON "event_registration_categories";
CREATE POLICY "pol_event_reg_categories_tenant_isolation"
  ON "event_registration_categories"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "event_registration_categories" TO app_runtime;
