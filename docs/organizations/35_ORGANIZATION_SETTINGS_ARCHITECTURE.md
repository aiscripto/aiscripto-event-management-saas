# PROMPT 035 — Organization Settings Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 08 — Multi-Tenant SaaS  
**Date:** 2026-12-31  

---

## 1. Storage & Isolation Architecture

Organization settings are persisted in `public.organization_settings` (migration `20261231000800_organization_settings_table`):
- **Strict Tenant Isolation:** Enforces `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY` (`pol_organization_settings_tenant_isolation` on `app.current_tenant_id`) and composite FK `(tenant_id, organization_id) -> organizations(tenant_id, id) ON DELETE CASCADE`.
- **Category Separation:** Each category is stored in its own typed JSONB column (`general_jsonb`, `branding_jsonb`, `localization_jsonb`, `notifications_jsonb`, `security_jsonb`, `workspace_jsonb`, `features_jsonb`, `integrations_jsonb`, `enterprise_jsonb`) and strictly validated via Zod `.strict()` schemas in `backend/src/tenancy/settings-schema.ts` — arbitrary unvalidated JSON is rejected with `422 Unprocessable Entity`.
- **Platform vs. Organization Separation:** Platform-wide settings (`platform_feature_flags`, global config) and per-user preferences (`user_preferences`) remain strictly separate tables.
- **Optimistic Concurrency:** Every mutation checks `WHERE lock_version = $expectedLockVersion` and increments `lock_version = lock_version + 1`; stale updates fail safely with `409 Conflict`.
- **Entitlement Overlay:** `getEffectiveConfig()` overlays `tenant_entitlements` onto `features`, forcing disabled plan entitlements to `false` and blocking attempts to toggle them on (`403 Forbidden`).
