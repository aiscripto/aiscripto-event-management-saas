-- ==============================================================================
-- Migration 0008: Organization Settings & Configuration Table (PROMPT 035)
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY with
-- composite FK (tenant_id, organization_id) and optimistic concurrency lock_version.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS "organization_settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "organization_id" UUID NOT NULL,
  "general_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "branding_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "localization_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "notifications_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "security_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "workspace_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "features_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "integrations_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "enterprise_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "lock_version" INTEGER NOT NULL DEFAULT 1,
  "updated_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "organization_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_organization_settings_tenant_org" UNIQUE ("tenant_id", "organization_id"),
  CONSTRAINT "chk_org_settings_lock_version_pos" CHECK ("lock_version" >= 1),
  CONSTRAINT "fk_org_settings_tenant" FOREIGN KEY ("tenant_id")
    REFERENCES "tenants" ("id") ON DELETE CASCADE,
  CONSTRAINT "fk_org_settings_org_composite" FOREIGN KEY ("tenant_id", "organization_id")
    REFERENCES "organizations" ("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_org_settings_updated_by" FOREIGN KEY ("updated_by_user_id")
    REFERENCES "users" ("id") ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS "idx_organization_settings_tenant"
  ON "organization_settings" ("tenant_id");

DROP TRIGGER IF EXISTS "trg_organization_settings_updated_at" ON "organization_settings";
CREATE TRIGGER "trg_organization_settings_updated_at"
  BEFORE UPDATE ON "organization_settings"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "organization_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organization_settings" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_organization_settings_tenant_isolation" ON "organization_settings";
CREATE POLICY "pol_organization_settings_tenant_isolation"
  ON "organization_settings"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "organization_settings" TO app_runtime;
