-- ==============================================================================
-- Migration 0015: Event Tracks, Reusable Speaker Profiles & Agenda (PROMPT 045)
-- Strictly tenant-isolated under PostgreSQL 18 FORCE ROW LEVEL SECURITY.
-- ==============================================================================

ALTER TABLE "event_tracks"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "event_tracks"
  ADD CONSTRAINT "chk_event_tracks_status" CHECK ("status" IN ('ACTIVE', 'ARCHIVED'));

DROP TRIGGER IF EXISTS "trg_event_tracks_updated_at" ON "event_tracks";
CREATE TRIGGER "trg_event_tracks_updated_at"
  BEFORE UPDATE ON "event_tracks"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TABLE IF NOT EXISTS "speaker_profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "tenant_id" UUID NOT NULL,
  "workspace_id" UUID NOT NULL,
  "contact_id" UUID,
  "photo_file_id" UUID,
  "full_name" VARCHAR(160) NOT NULL,
  "title" VARCHAR(140),
  "organization" VARCHAR(160),
  "bio" TEXT,
  "website_url" TEXT,
  "social_links_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "expertise_tags" TEXT[] NOT NULL DEFAULT '{}'::text[],
  "private_email" VARCHAR(255),
  "private_notes" TEXT,
  "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "speaker_profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "uq_speaker_profiles_tenant_id" UNIQUE ("tenant_id", "id"),
  CONSTRAINT "chk_speaker_profiles_status" CHECK ("status" IN ('ACTIVE', 'ARCHIVED')),
  CONSTRAINT "fk_speaker_profiles_workspace_composite" FOREIGN KEY ("tenant_id", "workspace_id")
    REFERENCES "workspaces" ("tenant_id", "id") ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS "idx_speaker_profiles_tenant_name"
  ON "speaker_profiles" ("tenant_id", "status", "full_name");

DROP TRIGGER IF EXISTS "trg_speaker_profiles_updated_at" ON "speaker_profiles";
CREATE TRIGGER "trg_speaker_profiles_updated_at"
  BEFORE UPDATE ON "speaker_profiles"
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE "speaker_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "speaker_profiles" FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pol_speaker_profiles_tenant_isolation" ON "speaker_profiles";
CREATE POLICY "pol_speaker_profiles_tenant_isolation"
  ON "speaker_profiles"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "speaker_profiles" TO app_runtime;

ALTER TABLE "event_speakers"
  ADD COLUMN IF NOT EXISTS "speaker_profile_id" UUID,
  ADD COLUMN IF NOT EXISTS "website_url" TEXT,
  ADD COLUMN IF NOT EXISTS "expertise_tags" TEXT[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS "private_notes" TEXT;

ALTER TABLE "event_speakers"
  ADD CONSTRAINT "fk_event_speakers_profile_composite"
    FOREIGN KEY ("tenant_id", "speaker_profile_id")
    REFERENCES "speaker_profiles" ("tenant_id", "id") ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "uq_event_speakers_event_profile"
  ON "event_speakers" ("event_id", "speaker_profile_id")
  WHERE "speaker_profile_id" IS NOT NULL;

-- Controlled read-only SECURITY DEFINER lookup for public event agenda (strips all private fields)
CREATE OR REPLACE FUNCTION public.fn_lookup_public_event_for_agenda(
  p_org_slug CITEXT,
  p_event_slug CITEXT
)
RETURNS TABLE (
  event_id UUID,
  tenant_id UUID,
  organization_name VARCHAR(160),
  organization_slug TEXT,
  event_slug TEXT,
  title VARCHAR(200),
  subtitle VARCHAR(300),
  summary VARCHAR(500),
  event_format VARCHAR(16),
  status VARCHAR(24),
  visibility VARCHAR(16),
  start_at TIMESTAMPTZ(3),
  end_at TIMESTAMPTZ(3),
  timezone VARCHAR(64)
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    e."id" AS event_id,
    e."tenant_id",
    o."name" AS organization_name,
    o."slug"::text AS organization_slug,
    e."slug"::text AS event_slug,
    e."title",
    e."subtitle",
    e."summary",
    e."event_format",
    e."status",
    e."visibility",
    e."start_at",
    e."end_at",
    e."timezone"
  FROM "events" e
  JOIN "tenants" t ON t."id" = e."tenant_id"
  JOIN "organizations" o ON o."tenant_id" = e."tenant_id"
  WHERE o."slug" = p_org_slug
    AND e."slug" = p_event_slug
    AND t."status" IN ('ACTIVE', 'TRIAL')
    AND e."deleted_at" IS NULL
    AND e."status" IN ('PUBLISHED', 'ONGOING', 'COMPLETED')
    AND e."visibility" IN ('PUBLIC', 'UNLISTED')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.fn_lookup_public_event_for_agenda(CITEXT, CITEXT) TO app_runtime;
