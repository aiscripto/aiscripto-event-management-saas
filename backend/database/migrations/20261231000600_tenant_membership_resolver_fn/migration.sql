-- ==============================================================================
-- Migration 0006 (PROMPT 031): Secure Tenant Membership Resolver Functions
-- Purpose: Allow least-privilege app_runtime (NOBYPASSRLS) to list and verify
--          a specific authenticated user's authorized tenant/organization
--          memberships prior to binding app.current_tenant_id, without weakening
--          FORCE ROW LEVEL SECURITY on tenants, organizations, or org_memberships.
-- Safety:  Additive, idempotent, non-destructive. Preserves all existing data.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.fn_list_user_tenant_memberships(p_user_id UUID)
RETURNS TABLE (
  membership_id UUID,
  tenant_id UUID,
  tenant_slug TEXT,
  tenant_name VARCHAR(160),
  tenant_status VARCHAR(24),
  organization_id UUID,
  organization_slug TEXT,
  organization_name VARCHAR(160),
  role_id UUID,
  role_code VARCHAR(64),
  role_name VARCHAR(120),
  membership_status VARCHAR(16),
  joined_at TIMESTAMPTZ
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    m.id AS membership_id,
    t.id AS tenant_id,
    t.slug::text AS tenant_slug,
    t.name AS tenant_name,
    t.status AS tenant_status,
    o.id AS organization_id,
    o.slug::text AS organization_slug,
    o.name AS organization_name,
    r.id AS role_id,
    r.code AS role_code,
    r.name AS role_name,
    m.status AS membership_status,
    m.joined_at
  FROM public.org_memberships m
  JOIN public.tenants t ON t.id = m.tenant_id
  JOIN public.organizations o ON o.tenant_id = m.tenant_id AND o.id = m.organization_id
  JOIN public.roles r ON r.id = m.role_id
  WHERE m.user_id = p_user_id
    AND m.status = 'ACTIVE'
    AND t.purged_at IS NULL
  ORDER BY m.joined_at ASC;
$$;

REVOKE ALL ON FUNCTION public.fn_list_user_tenant_memberships(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_list_user_tenant_memberships(UUID) TO app_runtime;

CREATE OR REPLACE FUNCTION public.fn_verify_user_tenant_membership(p_user_id UUID, p_tenant_id UUID)
RETURNS TABLE (
  membership_id UUID,
  tenant_id UUID,
  tenant_slug TEXT,
  tenant_name VARCHAR(160),
  tenant_status VARCHAR(24),
  organization_id UUID,
  organization_slug TEXT,
  organization_name VARCHAR(160),
  role_id UUID,
  role_code VARCHAR(64),
  role_name VARCHAR(120),
  membership_status VARCHAR(16),
  permissions TEXT[]
)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT
    m.id AS membership_id,
    t.id AS tenant_id,
    t.slug::text AS tenant_slug,
    t.name AS tenant_name,
    t.status AS tenant_status,
    o.id AS organization_id,
    o.slug::text AS organization_slug,
    o.name AS organization_name,
    r.id AS role_id,
    r.code AS role_code,
    r.name AS role_name,
    m.status AS membership_status,
    COALESCE(
      (
        SELECT array_agg(rp.permission_key ORDER BY rp.permission_key)
        FROM public.role_permissions rp
        WHERE rp.role_id = r.id
      ),
      ARRAY[]::TEXT[]
    ) AS permissions
  FROM public.org_memberships m
  JOIN public.tenants t ON t.id = m.tenant_id
  JOIN public.organizations o ON o.tenant_id = m.tenant_id AND o.id = m.organization_id
  JOIN public.roles r ON r.id = m.role_id
  WHERE m.user_id = p_user_id
    AND m.tenant_id = p_tenant_id
    AND m.status = 'ACTIVE'
    AND t.purged_at IS NULL
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.fn_verify_user_tenant_membership(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fn_verify_user_tenant_membership(UUID, UUID) TO app_runtime;
