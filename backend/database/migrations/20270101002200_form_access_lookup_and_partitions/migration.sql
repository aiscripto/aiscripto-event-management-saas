-- PROMPT 058: Extended public form lookup (access rules, limits, event link) + submission partitions
DROP FUNCTION IF EXISTS public.fn_lookup_public_form(CITEXT, CITEXT);

CREATE OR REPLACE FUNCTION public.fn_lookup_public_form(
  p_org_slug CITEXT,
  p_form_slug CITEXT
)
RETURNS TABLE (
  tenant_id UUID,
  workspace_id UUID,
  organization_name VARCHAR(200),
  organization_slug TEXT,
  form_id UUID,
  event_id UUID,
  title VARCHAR(200),
  form_slug TEXT,
  description TEXT,
  form_kind VARCHAR(24),
  visibility VARCHAR(16),
  settings_jsonb JSONB,
  submission_limit INTEGER,
  closes_at TIMESTAMPTZ,
  total_submissions_count BIGINT,
  version_id UUID,
  version_number INTEGER,
  schema_jsonb JSONB,
  access_mode VARCHAR(24),
  has_password BOOLEAN,
  allowed_domains TEXT[],
  max_submissions_per_email INTEGER
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    f."tenant_id",
    f."workspace_id",
    o."name" AS organization_name,
    o."slug"::text AS organization_slug,
    f."id" AS form_id,
    f."event_id",
    f."title",
    f."slug"::text AS form_slug,
    f."description",
    f."form_kind",
    f."visibility",
    f."settings_jsonb",
    f."submission_limit",
    f."closes_at",
    f."total_submissions_count",
    v."id" AS version_id,
    v."version_number",
    v."schema_jsonb",
    COALESCE(ar."access_mode", 'PUBLIC') AS access_mode,
    (ar."password_hash" IS NOT NULL) AS has_password,
    COALESCE(ar."allowed_domains", ARRAY[]::text[]) AS allowed_domains,
    ar."max_submissions_per_email"
  FROM "forms" f
  JOIN "tenants" t ON t."id" = f."tenant_id"
  JOIN "organizations" o ON o."tenant_id" = f."tenant_id"
  JOIN "form_versions" v ON v."tenant_id" = f."tenant_id" AND v."id" = f."active_version_id"
  LEFT JOIN "form_access_rules" ar ON ar."tenant_id" = f."tenant_id" AND ar."form_id" = f."id"
  WHERE o."slug" = p_org_slug
    AND f."slug" = p_form_slug
    AND t."status" IN ('ACTIVE', 'TRIAL')
    AND f."deleted_at" IS NULL
    AND f."status" = 'PUBLISHED'
    AND f."visibility" IN ('PUBLIC', 'UNLISTED')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.fn_lookup_public_form(CITEXT, CITEXT) TO app_runtime;

SELECT public.fn_ensure_monthly_partitions('form_submissions', 1, 6);
SELECT public.fn_ensure_monthly_partitions('form_submission_answers', 1, 6);
