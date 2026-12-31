-- ==============================================================================
-- Migration 0017: Event Capacity, Atomic Allocations & Waitlists (PROMPT 047)
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY.
-- ==============================================================================

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "reserved_capacity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "occupied_capacity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "events"
  ADD CONSTRAINT "chk_events_reserved_nonneg" CHECK ("reserved_capacity" >= 0),
  ADD CONSTRAINT "chk_events_occupied_nonneg" CHECK ("occupied_capacity" >= 0),
  ADD CONSTRAINT "chk_events_capacity_commitment"
    CHECK ("capacity" IS NULL OR ("reserved_capacity" + "occupied_capacity") <= "capacity");

ALTER TABLE "event_registration_categories"
  ADD COLUMN IF NOT EXISTS "reserved_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "occupied_quantity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "event_registration_categories"
  ADD CONSTRAINT "chk_event_reg_cat_reserved_nonneg" CHECK ("reserved_quantity" >= 0),
  ADD CONSTRAINT "chk_event_reg_cat_occupied_nonneg" CHECK ("occupied_quantity" >= 0),
  ADD CONSTRAINT "chk_event_reg_cat_commitment"
    CHECK ("max_quantity" IS NULL OR ("reserved_quantity" + "occupied_quantity") <= "max_quantity");

ALTER TABLE "event_sessions"
  ADD COLUMN IF NOT EXISTS "reserved_capacity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "occupied_capacity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "event_sessions"
  ADD CONSTRAINT "chk_event_sessions_reserved_nonneg" CHECK ("reserved_capacity" >= 0),
  ADD CONSTRAINT "chk_event_sessions_occupied_nonneg" CHECK ("occupied_capacity" >= 0),
  ADD CONSTRAINT "chk_event_sessions_commitment"
    CHECK ("capacity" IS NULL OR ("reserved_capacity" + "occupied_capacity") <= "capacity");

CREATE TABLE IF NOT EXISTS "event_capacity_allocations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "category_id" UUID,
  "session_id" UUID,
  "idempotency_key" VARCHAR(160) NOT NULL,
  "allocation_type" VARCHAR(16) NOT NULL DEFAULT 'OCCUPIED',
  "quantity" INTEGER NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  "reason" VARCHAR(512),
  "created_by_user_id" UUID,
  "released_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "event_capacity_allocations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_event_cap_alloc_tenant_idempotency" UNIQUE ("tenant_id", "event_id", "idempotency_key"),
  CONSTRAINT "chk_event_cap_alloc_qty_pos" CHECK ("quantity" > 0),
  CONSTRAINT "chk_event_cap_alloc_type" CHECK ("allocation_type" IN ('RESERVED', 'OCCUPIED')),
  CONSTRAINT "chk_event_cap_alloc_status" CHECK ("status" IN ('ACTIVE', 'RELEASED')),
  CONSTRAINT "fk_event_cap_alloc_event_composite" FOREIGN KEY ("tenant_id", "event_id")
    REFERENCES "events" ("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_event_cap_alloc_cat_composite" FOREIGN KEY ("tenant_id", "category_id")
    REFERENCES "event_registration_categories" ("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "fk_event_cap_alloc_sess_composite" FOREIGN KEY ("tenant_id", "session_id")
    REFERENCES "event_sessions" ("tenant_id", "id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "idx_event_cap_alloc_tenant_event"
  ON "event_capacity_allocations" ("tenant_id", "event_id", "status");

DROP TRIGGER IF EXISTS "trg_event_capacity_allocations_updated_at" ON "event_capacity_allocations";
CREATE TRIGGER "trg_event_capacity_allocations_updated_at"
  BEFORE UPDATE ON "event_capacity_allocations"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "event_capacity_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_capacity_allocations" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_event_capacity_allocations_tenant_isolation" ON "event_capacity_allocations";
CREATE POLICY "pol_event_capacity_allocations_tenant_isolation"
  ON "event_capacity_allocations"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "event_capacity_allocations" TO app_runtime;

CREATE TABLE IF NOT EXISTS "event_waitlist_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "event_id" UUID NOT NULL,
  "category_id" UUID,
  "session_id" UUID,
  "position_seq" BIGINT NOT NULL,
  "email_normalized" CITEXT NOT NULL,
  "full_name" VARCHAR(160) NOT NULL,
  "quantity_requested" SMALLINT NOT NULL DEFAULT 1,
  "status" VARCHAR(16) NOT NULL DEFAULT 'WAITING',
  "offer_expires_at" TIMESTAMPTZ(3),
  "promoted_at" TIMESTAMPTZ(3),
  "notes" VARCHAR(512),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "event_waitlist_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_event_waitlist_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "chk_event_waitlist_qty_pos" CHECK ("quantity_requested" > 0 AND "quantity_requested" <= 20),
  CONSTRAINT "chk_event_waitlist_status"
    CHECK ("status" IN ('WAITING', 'OFFERED', 'ACCEPTED', 'EXPIRED', 'REMOVED', 'DECLINED')),
  CONSTRAINT "fk_event_waitlist_event_composite" FOREIGN KEY ("tenant_id", "event_id")
    REFERENCES "events" ("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_event_waitlist_cat_composite" FOREIGN KEY ("tenant_id", "category_id")
    REFERENCES "event_registration_categories" ("tenant_id", "id") ON DELETE SET NULL,
  CONSTRAINT "fk_event_waitlist_sess_composite" FOREIGN KEY ("tenant_id", "session_id")
    REFERENCES "event_sessions" ("tenant_id", "id") ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "uq_event_waitlist_active_scope_email"
  ON "event_waitlist_entries" (
    "tenant_id",
    "event_id",
    COALESCE("category_id", '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE("session_id", '00000000-0000-0000-0000-000000000000'::uuid),
    "email_normalized"
  )
  WHERE "status" IN ('WAITING', 'OFFERED');

CREATE INDEX IF NOT EXISTS "idx_event_waitlist_order"
  ON "event_waitlist_entries" ("tenant_id", "event_id", "status", "position_seq" ASC);

DROP TRIGGER IF EXISTS "trg_event_waitlist_entries_updated_at" ON "event_waitlist_entries";
CREATE TRIGGER "trg_event_waitlist_entries_updated_at"
  BEFORE UPDATE ON "event_waitlist_entries"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "event_waitlist_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_waitlist_entries" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_event_waitlist_entries_tenant_isolation" ON "event_waitlist_entries";
CREATE POLICY "pol_event_waitlist_entries_tenant_isolation"
  ON "event_waitlist_entries"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "event_waitlist_entries" TO app_runtime;
