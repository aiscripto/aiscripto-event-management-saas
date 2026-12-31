# PROMPT 038 — Organization RBAC Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 09 — Organization  
**Date:** 2026-12-31  

---

## 1. Organization-Scoped RBAC Model

AIScripto implements a clean, unambiguous, single-active-org-role-per-membership RBAC model backed by PostgreSQL 18 (`roles`, `permissions`, `role_permissions`, `org_memberships`):
- **Platform vs. Organization Separation:** Platform super-admin privileges (`users.is_platform_admin`) are evaluated strictly outside organization RBAC and can never be created or delegated through organization roles.
- **Built-In vs. Custom Roles:** System roles (`is_system = true`, `tenant_id IS NULL`) are globally shared read-only templates protected from modification or archival (`403 Forbidden`). Custom roles (`is_system = false`, `tenant_id = ctx.tenantId`) are strictly tenant-isolated under PostgreSQL 18 `FORCE ROW LEVEL SECURITY`.
- **Unambiguous Precedence:**
  1. Authenticated identity + verified email + active session (`401` if invalid).
  2. Active organization membership + active organization status (`403` / `403 ERR-008`).
  3. Resource ownership (`tenant_id` match — `404` on cross-tenant mismatch) + optional workspace scope.
  4. Effective permission set loaded from `role_permissions` for the membership's assigned `role_id` (`403` on missing permission).
  5. Team-level roles (`LEAD` | `MEMBER`) scope operational collaboration inside a team and NEVER elevate organization-level permissions.
- **Delegation-Scope Anti-Escalation:** An administrator creating, updating, or assigning a role can ONLY grant permissions that they themselves hold (`ctx.permissions.has(perm)`), preventing privilege escalation through custom role synthesis.
- **Tenant-Scoped Permission Cache Invalidation:** `OrganizationRbacService` caches role permission sets keyed by `${tenantId}:${roleId}` and invalidates them immediately on every role creation, update, archival, or assignment.
