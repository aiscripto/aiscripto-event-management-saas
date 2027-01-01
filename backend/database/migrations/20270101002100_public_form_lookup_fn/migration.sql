-- PROMPT 055: SECURITY DEFINER lookup for published PUBLIC/UNLISTED forms across tenants
CREATE OR REPLACE FUNCTION public.fn_lookup_public_form(
  p_org_slug CITEXT,
  p_form_slug CITEXT
)
RETURNS TABLE (
  organization_name VARCHAR(200),
  organization_slug TEXT,
  form_id UUID,
  title VARCHAR(200),
  form_slug TEXT,
  description TEXT,
  form_kind VARCHAR(24),
  visibility VARCHAR(16),
  settings_jsonb JSONB,
  version_id UUID,
  version_number INTEGER,
  schema_jsonb JSONB
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o."name" AS organization_name,
    o."slug"::text AS organization_slug,
    f."id" AS form_id,
    f."title",
    f."slug"::text AS form_slug,
    f."description",
    f."form_kind",
    f."visibility",
    f."settings_jsonb",
    v."id" AS version_id,
    v."version_number",
    v."schema_jsonb"
  FROM "forms" f
  JOIN "tenants" t ON t."id" = f."tenant_id"
  JOIN "organizations" o ON o."tenant_id" = f."tenant_id"
  JOIN "form_versions" v ON v."tenant_id" = f."tenant_id" AND v."id" = f."active_version_id"
  WHERE o."slug" = p_org_slug
    AND f."slug" = p_form_slug
    AND t."status" IN ('ACTIVE', 'TRIAL')
    AND f."deleted_at" IS NULL
    AND f."status" = 'PUBLISHED'
    AND f."visibility" IN ('PUBLIC', 'UNLISTED')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.fn_lookup_public_form(CITEXT, CITEXT) TO app_runtime;
