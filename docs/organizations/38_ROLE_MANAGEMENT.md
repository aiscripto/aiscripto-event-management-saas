# PROMPT 038 — Role Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Baseline Role Catalog (`BUILTIN_ROLE_CATALOG`)

- **`ORG_OWNER`:** Full organization ownership, billing, RBAC, and all 27 organization permissions. Protected against modification, archival, and last-owner demotion/removal.
- **`ORG_ADMIN`:** Organization settings, members, teams, custom roles, and operational modules (excludes `billing.manage` by default so admins cannot escalate into billing ownership).
- **`EVENT_MANAGER`:** Events, forms, ticketing, workflows, attendee check-in, AI assistants, and analytics.
- **`STAFF`:** Day-of-event operations, attendee check-in, and read access to events/forms.
- **`VIEWER`:** Read-only access to organization overview, members, events, forms, and analytics.

## Custom Role Lifecycle

1. **Create (`POST /api/v1/tenants/current/roles`):** Validates all permission keys against `VALID_PERMISSION_KEYS`, checks actor delegation scope, persists `roles` (`is_system = false`, `tenant_id = ctx.tenantId`) + `role_permissions`, invalidates cache, logs `role.created`.
2. **Update (`PATCH /api/v1/tenants/current/roles/:roleId`):** Blocks modification of built-in roles (`403`) or archived roles (`409`), enforces delegation scope, replaces `role_permissions` atomically, invalidates cache, logs `role.updated`.
3. **Archive (`DELETE /api/v1/tenants/current/roles/:roleId`):** Blocks archiving built-in roles (`403`) or roles currently assigned to active/suspended members (`409 Conflict` until reassigned). Sets `archived_at` (migration `0011`) and logs `role.archived`.
4. **Assign (`POST /api/v1/tenants/current/roles/:roleId/assign`):** Assigns built-in or active custom role to a membership in the same tenant with delegation-scope, owner, and last-owner guards.
