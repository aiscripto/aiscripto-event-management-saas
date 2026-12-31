# PROMPT 035 — Organization Settings Security

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Security Controls Implemented

1. **Tenant Isolation:** `organization_settings` enforces PostgreSQL 18 `FORCE ROW LEVEL SECURITY` on `app.current_tenant_id` and composite FK `(tenant_id, organization_id)`. Cross-tenant reads and writes are rejected (`403 Forbidden`).
2. **Permission Separation:** Reading settings requires `organization:read` (`org.read`); updating, validating, or resetting settings requires `organization:update` (`org.manage`). The frontend hides edit/save/reset actions when `org.manage` is absent.
3. **Strict Schema Enforcement:** Every category uses Zod `.strict()` schemas; arbitrary or unrecognized JSON keys are rejected (`422 Unprocessable Entity`).
4. **Branding Asset XSS Protection:** `logoUrl` and `faviconUrl` must use `http:`/`https:` and cannot end in `.svg`/`.svgz` (preventing script-bearing SVG injection); colors must match `#RRGGBB`.
5. **Entitlement Non-Bypass:** Enabling any module toggle in `features` checks `tenant_entitlements`; disabled plan entitlements fail with `403 Forbidden` and are forced `false` in `getEffectiveConfig()`.
6. **Optimistic Concurrency & Audit Trail:** `lock_version` prevents lost updates (`409 Conflict`). Every update/reset records an immutable `org_audit_logs` entry (`organization.settings_updated` / `organization.settings_reset`) containing category names, actor, correlation ID, and safe before/after diffs (zero credentials/secrets).
