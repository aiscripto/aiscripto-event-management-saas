# PROMPT 032 — Tenant Context Security Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Threat Model & Enforcement Controls

| Threat | Mitigation Implemented | Verification |
| :--- | :--- | :--- |
| **Tenant ID Spoofing (`X-Tenant-Id` / route param tampering)** | Client-supplied tenant ID is validated as UUID and verified server-side via `fn_verify_user_tenant_membership(userId, tenantId)` in PostgreSQL. Never trusted directly. | `tenancy-postgres-live.test.ts` (403 on cross-tenant/nonexistent/non-member) |
| **Suspended or Archived Tenant Access** | `TenantService.resolveTenantContext` checks `tenantStatus` (`SUSPENDED`, `DELETED`, `ARCHIVED`) and rejects with `403 ERR-008`. Workers revalidate status in DB via `getTenantStatus()` before executing. | `tenancy-postgres-live.test.ts` & `tenancy-isolation.test.ts` |
| **Inactive / Revoked Membership** | Explicit guard enforces `membershipStatus === 'ACTIVE'`; `INVITED`, `SUSPENDED`, or `REMOVED` memberships fail closed with `403`. | `tenancy-foundation.test.ts` & `tenancy-service.ts` |
| **Cross-Request Context Leakage** | `AsyncLocalStorage` binds `trustedTenant` per async call tree. No module-level or global mutable tenant state exists. | `tenancy-isolation.test.ts` & concurrent `Promise.all` live PG test |
| **Connection Pool Context Leakage** | `withTenantContext()` uses transaction-scoped `SET LOCAL app.current_tenant_id` inside `BEGIN ... COMMIT/ROLLBACK` so pooled connections return clean. | `backend/src/database/rls.ts` + live PG 18 `FORCE RLS` tests |
| **IDOR on Tenant Resources (Workspaces, Files)** | All reads, updates, and deletes execute inside `withTenantContext({ tenantId })` and filter by `tenant_id`. Cross-tenant IDs return `404 Not Found` (preventing resource existence disclosure). | `tenancy-postgres-live.test.ts` & `tenancy-isolation.test.ts` |
| **Background Job Payload Tampering** | `TenantJobExecutor.runTenantJob()` validates envelope UUIDs and re-queries PostgreSQL `tenants.status` via `getTenantStatus(tenantId)` before running the handler. | `tenancy-isolation.test.ts` & live PG `tenancy-postgres-live.test.ts` |
| **Cross-Tenant Cache Poisoning / Leakage** | `TenantCache` strictly prefixes every key with `t:<tenantId>:<namespace>:<key>` and `invalidateTenant(tenantId)` deletes only keys matching `t:<tenantId>:*`. | `tenancy-isolation.test.ts` |
| **Cross-Tenant Realtime Subscription / Broadcast** | `TenantRealtimeAuthorizer` verifies live membership via `TenantService` before allowing channel join (`tenant:<id>:<scope>`) and asserts `room.startsWith('tenant:' + ctx.tenantId + ':')` on broadcast. | `tenancy-isolation.test.ts` |
| **Cross-Tenant Object Storage Access** | `TenantFileAccessService` builds upload keys strictly from `ctx.tenantId` and rejects any read/metadata/delete/signed-URL key not prefixed with `tenants/<ctx.tenantId>/` (`404 Not Found` + security warning). | `tenancy-isolation.test.ts` |
| **Stale Tenant Data Flash in Browser UI** | `TenantContext` immediately clears `workspaces` and `activeWorkspaceId` on `switchTenant` start and increments `tenantScopeKey` to remount tenant-scoped React trees. | `frontend/src/tenancy/TenantContext.tsx` & `EventFlowApp.tsx` |

---

## 2. Authorization Outcome Matrix

| Condition | HTTP Status | Error Code | Disclosure Policy |
| :--- | :---: | :--- | :--- |
| Unauthenticated / invalid or revoked session | `401` | `ERR-001` | Generic auth failure; no tenant info exposed. |
| Missing tenant selection | `400` | `ERR-011` | Instructs caller to supply tenant context. |
| Malformed tenant UUID | `400` | `ERR-011` | Rejects before DB query. |
| Nonexistent tenant OR non-member OR inactive membership | `403` | `ERR-003` | Indistinguishable error message (`You do not have access to the requested organization.`) to prevent tenant ID enumeration. |
| Suspended / archived / deleted tenant | `403` | `ERR-008` | Explicit status message (`Organization is currently suspended or archived.`) only for verified members. |
| Missing required permission / role | `403` | `ERR-003` | Generic permission denial. |
| Cross-tenant resource read / update / delete / file access | `404` | `ERR-004` | Returns Not Found so callers cannot probe whether a resource UUID exists in another tenant. |

---

## 3. Structured Security Audit Events

All security denials emit structured Pino warnings (redacting secrets, tokens, and passwords) with `correlationId`, `userId`, `tenantId`, and `event`:

- `tenancy.context.missing`
- `tenancy.context.invalid`
- `tenancy.access.denied_non_member`
- `tenancy.access.denied_inactive_membership`
- `tenancy.access.blocked_status`
- `tenancy.realtime.join_denied`
- `tenancy.realtime.broadcast_blocked`
- `tenancy.cross_tenant.file_blocked`
- `tenancy.job.rejected_invalid_envelope`
- `tenancy.job.rejected_nonexistent_tenant`
- `tenancy.job.rejected_inactive_tenant`

Additionally, sensitive tenant mutations (creation, tenant switching, workspace creation/update/delete, status updates) are persisted to `auth_audit_logs` in PostgreSQL.
