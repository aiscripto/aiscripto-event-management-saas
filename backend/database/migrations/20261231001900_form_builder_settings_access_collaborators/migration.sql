-- PROMPT 052: Form Data Model and Database Implementation
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY.

ALTER TABLE "forms"
  ADD COLUMN IF NOT EXISTS "settings_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS "visibility" VARCHAR(16) NOT NULL DEFAULT 'PUBLIC',
  ADD COLUMN IF NOT EXISTS "published_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3);

ALTER TABLE "forms"
  DROP CONSTRAINT IF EXISTS "chk_forms_status",
  ADD CONSTRAINT "chk_forms_status" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'PAUSED', 'CLOSED', 'ARCHIVED'));

ALTER TABLE "forms"
  DROP CONSTRAINT IF EXISTS "chk_forms_visibility",
  ADD CONSTRAINT "chk_forms_visibility" CHECK ("visibility" IN ('PUBLIC', 'UNLISTED', 'PRIVATE'));

-- Immutability trigger on published form_versions (prevents silent post-publish mutation)
DROP TRIGGER IF EXISTS "trg_form_versions_immutable" ON "form_versions";
CREATE TRIGGER "trg_form_versions_immutable"
  BEFORE UPDATE OR DELETE ON "form_versions"
  FOR EACH ROW EXECUTE FUNCTION public.fn_block_mutation();

-- Form Access Rules
CREATE TABLE IF NOT EXISTS "form_access_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "form_id" UUID NOT NULL,
  "access_mode" VARCHAR(24) NOT NULL DEFAULT 'PUBLIC',
  "password_hash" TEXT,
  "allowed_domains" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "require_email_verification" BOOLEAN NOT NULL DEFAULT false,
  "max_submissions_per_email" INTEGER,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_form_access_rules" PRIMARY KEY ("id"),
  CONSTRAINT "uq_form_access_rules_tenant_form" UNIQUE ("tenant_id", "form_id"),
  CONSTRAINT "chk_form_access_mode" CHECK ("access_mode" IN ('PUBLIC', 'UNLISTED', 'AUTHENTICATED_ORG', 'PASSWORD_PROTECTED', 'INVITE_ONLY')),
  CONSTRAINT "chk_form_access_max_per_email" CHECK ("max_submissions_per_email" IS NULL OR "max_submissions_per_email" >= 1),
  CONSTRAINT "fk_form_access_rules_form" FOREIGN KEY ("tenant_id", "form_id")
    REFERENCES "forms" ("tenant_id", "id") ON DELETE CASCADE
);

ALTER TABLE "form_access_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_access_rules" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_form_access_rules_tenant_isolation" ON "form_access_rules";
CREATE POLICY "pol_form_access_rules_tenant_isolation" ON "form_access_rules"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "form_access_rules" TO app_runtime;

DROP TRIGGER IF EXISTS "trg_form_access_rules_updated_at" ON "form_access_rules";
CREATE TRIGGER "trg_form_access_rules_updated_at"
  BEFORE UPDATE ON "form_access_rules"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- Form Collaborators
CREATE TABLE IF NOT EXISTS "form_collaborators" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "form_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "collaborator_role" VARCHAR(24) NOT NULL DEFAULT 'EDITOR',
  "added_by_user_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "pk_form_collaborators" PRIMARY KEY ("id"),
  CONSTRAINT "uq_form_collaborators_form_user" UNIQUE ("tenant_id", "form_id", "user_id"),
  CONSTRAINT "chk_form_collaborator_role" CHECK ("collaborator_role" IN ('OWNER', 'EDITOR', 'VIEWER', 'SUBMISSION_REVIEWER')),
  CONSTRAINT "fk_form_collaborators_form" FOREIGN KEY ("tenant_id", "form_id")
    REFERENCES "forms" ("tenant_id", "id") ON DELETE CASCADE,
  CONSTRAINT "fk_form_collaborators_user" FOREIGN KEY ("user_id")
    REFERENCES "users" ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "idx_form_collaborators_user"
  ON "form_collaborators" ("tenant_id", "user_id");

ALTER TABLE "form_collaborators" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_collaborators" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_form_collaborators_tenant_isolation" ON "form_collaborators";
CREATE POLICY "pol_form_collaborators_tenant_isolation" ON "form_collaborators"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "form_collaborators" TO app_runtime;

DROP TRIGGER IF EXISTS "trg_form_collaborators_updated_at" ON "form_collaborators";
CREATE TRIGGER "trg_form_collaborators_updated_at"
  BEFORE UPDATE ON "form_collaborators"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();
