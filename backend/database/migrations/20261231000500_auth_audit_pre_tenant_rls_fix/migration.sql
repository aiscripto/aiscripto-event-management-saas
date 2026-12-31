-- PROMPT 030 Remediation (VULN-05):
-- Allow app_runtime to insert pre-tenant authentication security events (tenant_id IS NULL)
-- into auth_audit_logs while preserving tenant-scoped RLS enforcement when tenant_id IS NOT NULL.
-- Aligns pol_auth_audit_logs_hybrid_insert with pol_auth_audit_logs_hybrid_select.

DROP POLICY IF EXISTS "pol_auth_audit_logs_hybrid_insert" ON "auth_audit_logs";
CREATE POLICY "pol_auth_audit_logs_hybrid_insert" ON "auth_audit_logs"
  FOR INSERT TO app_runtime
  WITH CHECK (
    "tenant_id" IS NULL
    OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );
