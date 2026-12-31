# PROMPT 036 — Organization Membership Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 09 — Organization  
**Date:** 2026-12-31  

---

## 1. Single Identity, Multi-Organization Architecture

AIScripto uses a single global user identity (`public.users` + `user_profiles`) linked to zero or more organizations via `public.org_memberships`:
- **Uniqueness Guarantee:** `UNIQUE (tenant_id, organization_id, user_id)` prevents duplicate memberships for the same user and organization.
- **Tenant Isolation:** `org_memberships` enforces PostgreSQL 18 `FORCE ROW LEVEL SECURITY` (`app.current_tenant_id`) and composite FK `(tenant_id, organization_id) -> organizations(tenant_id, id)`.
- **Pre-Tenant Resolution:** `fn_list_user_tenant_memberships(p_user_id)` and `fn_verify_user_tenant_membership(p_user_id, p_tenant_id)` (migration `0006`) filter strictly on `m.status = 'ACTIVE'`, guaranteeing suspended or removed memberships immediately lose access to that organization without affecting the user's active memberships in other organizations.
- **Historical Auditability:** Migration `20261231000900_org_membership_lifecycle_columns` adds `invited_at`, `suspended_at`, `removed_at`, `last_active_at`, and `status_reason`. Removing a member transitions `status = 'REMOVED'` and records `removed_at` rather than silently deleting the row.
