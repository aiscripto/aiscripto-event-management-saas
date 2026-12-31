-- ==============================================================================
-- Migration 0010: Team Lifecycle & Invitation Token Resolver (PROMPT 037)
-- Additive, non-destructive columns on teams & invitations plus SECURITY DEFINER
-- token-hash lookup so recipients can validate invitations before tenant binding.
-- ==============================================================================

ALTER TABLE "teams"
  ADD COLUMN IF NOT EXISTS "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "created_by_user_id" UUID REFERENCES "users" ("id") ON DELETE SET NULL;

ALTER TABLE "invitations"
  ADD COLUMN IF NOT EXISTS "declined_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "resent_at" TIMESTAMPTZ(3);

CREATE OR REPLACE FUNCTION public.fn_lookup_invitation_by_token_hash(p_token_hash TEXT)
RETURNS TABLE (
  invitation_id UUID,
  tenant_id UUID,
  tenant_status VARCHAR(24),
  organization_id UUID,
  organization_slug TEXT,
  organization_name VARCHAR(160),
  email_normalized TEXT,
  role_id UUID,
  role_code VARCHAR(64),
  role_name VARCHAR(120),
  team_ids UUID[],
  status VARCHAR(16),
  expires_at TIMESTAMPTZ,
  accepted_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  declined_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    i.id AS invitation_id,
    i.tenant_id,
    t.status AS tenant_status,
    i.organization_id,
    o.slug::text AS organization_slug,
    o.name AS organization_name,
    i.email_normalized::text AS email_normalized,
    i.role_id,
    r.code AS role_code,
    r.name AS role_name,
    i.team_ids,
    i.status,
    i.expires_at,
    i.accepted_at,
    i.revoked_at,
    i.declined_at,
    i.created_at
  FROM public.invitations i
  JOIN public.tenants t ON t.id = i.tenant_id
  JOIN public.organizations o ON o.tenant_id = i.tenant_id AND o.id = i.organization_id
  JOIN public.roles r ON r.id = i.role_id
  WHERE i.token_hash = p_token_hash
    AND t.purged_at IS NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.fn_lookup_invitation_by_token_hash(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_lookup_invitation_by_token_hash(TEXT) TO app_runtime;
