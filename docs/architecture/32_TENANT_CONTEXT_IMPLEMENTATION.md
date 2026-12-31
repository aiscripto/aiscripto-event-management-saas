# PROMPT 032 — Tenant Context Implementation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 08 — Multi-Tenant SaaS  
**Date:** 2026-12-31  
**Status:** Implemented & Verified

---

## 1. Architectural Overview

Prompt 032 hardens the multi-tenant foundation from Prompt 031 into a single, end-to-end **Trusted Tenant Context and Isolation System** spanning:

1. **Unified `AsyncLocalStorage` Request Context** (`backend/src/logging/logger.ts` + `backend/src/tenancy/context.ts`) — zero competing context systems and zero global mutable tenant state.
2. **Server-Side Tenant Resolution & Authorization** (`backend/src/tenancy/service.ts`, `backend/src/tenancy/guards.ts`, `backend/src/tenancy/repository.ts`) — client-supplied tenant IDs (`X-Tenant-Id`, route `:tenantId`, or active JWT `tid` claim) are treated strictly as selection hints and verified against PostgreSQL 18 membership + tenant operational status before trust is granted.
3. **Database Transaction & Pool Isolation** (`backend/src/database/rls.ts`) — every tenant-owned query executes inside `withTenantContext()`, which sets transaction-local `SET LOCAL app.current_tenant_id` under `FORCE ROW LEVEL SECURITY` so PgBouncer / `pg.Pool` connection reuse cannot leak state across requests.
4. **Cross-Cutting Isolation Primitives** (`backend/src/tenancy/isolation.ts`):
   - `TenantCache` (Redis + bounded in-memory TTL cache with tenant-only invalidation).
   - `TenantRealtimeAuthorizer` (channel join authorization & broadcast room scoping).
   - `TenantFileAccessService` (wraps `ObjectStoragePort`, derives upload tenant strictly from trusted context, enforces `tenants/<tenantId>/` key prefix on reads/deletes/signed URLs).
   - `TenantJobExecutor` (revalidates tenant status in PostgreSQL before executing any background job; never trusts serialized job payloads as authorization proof).
5. **Frontend Stale-Tenant Prevention** (`frontend/src/tenancy/TenantContext.tsx`, `frontend/src/components/EventFlowApp.tsx`) — clears tenant-scoped state immediately upon switch initiation, increments a monotonic `tenantScopeKey` (`${activeTenantId}:${switchEpoch}`) to remount tenant-scoped UI subtrees cleanly, and refreshes authorized tenant lists on `403`.

---

## 2. Trusted Tenant Context Lifecycle

```mermaid
sequenceDiagram
    participant Client
    participant Express as Express Middleware
    participant Auth as requireAuth (EdDSA + DB Session)
    participant Guard as requireTenantContext
    participant ALS as AsyncLocalStorage
    participant PG as PostgreSQL 18 (FORCE RLS)
    participant Service as Domain Service

    Client->>Express: Request + Bearer JWT + X-Tenant-Id / :tenantId
    Express->>ALS: runWithRequestContext({ correlationId, ip, userAgent })
    Express->>Auth: Verify JWT signature, deny-list, active DB session
    Auth-->>Express: req.auth = { userId, sessionId, activeTenantId }
    Express->>Guard: Resolve candidate tenantId (route > header > JWT)
    Guard->>PG: fn_verify_user_tenant_membership(userId, candidateTenantId)
    PG-->>Guard: Membership + tenantStatus + role + permissions
    alt Missing / Invalid / Non-member / Inactive / Suspended
        Guard->>Express: Structured security warning + 400/403 RFC 7807 error
    else Active Member & Active Tenant
        Guard->>ALS: setRequestTenantContext(trustedTenant)
        Guard->>Service: Next() with req.tenant & ALS trustedTenant
        Service->>PG: withTenantContext({ tenantId, userId }, tx => ...)
        PG-->>Service: Tenant-scoped rows only (FORCE RLS)
    end
```

---

## 3. Unified Request Context API

| Function | Module | Purpose |
| :--- | :--- | :--- |
| `getRequestContext()` | `backend/src/logging/logger.ts` | Returns current `AsyncLocalStorage` request context (`correlationId`, `tenantId`, `userId`, `trustedTenant`). |
| `setRequestTenantContext(tenantId, trustedTenant)` | `backend/src/logging/logger.ts` | Attaches verified tenant metadata to the active request store. |
| `getTrustedTenantContext()` | `backend/src/tenancy/context.ts` | Returns the verified `TenantContext` for the current async execution chain, or `undefined`. |
| `requireTrustedTenantContext()` | `backend/src/tenancy/context.ts` | Returns the verified `TenantContext` or throws `403 Forbidden` (`ERR-003`) if missing (fail-closed). |
| `runWithTrustedTenantContext(ctx, correlationId, fn)` | `backend/src/tenancy/context.ts` | Executes an async operation (e.g., background worker or internal handler) inside a fresh, isolated `AsyncLocalStorage` scope. |

---

## 4. Key Files Created / Modified

| File | Role in Prompt 032 |
| :--- | :--- |
| `backend/src/logging/logger.ts` | Extended `RequestContext` with `trustedTenant` and added `setRequestTenantContext()`. |
| `backend/src/tenancy/context.ts` | Added `getTrustedTenantContext()`, `requireTrustedTenantContext()`, and `runWithTrustedTenantContext()`. |
| `backend/src/tenancy/repository.ts` | Added `getTenantStatus(tenantId)` using `withTenantContext` (`actorType: 'SYSTEM'`) for worker revalidation. |
| `backend/src/tenancy/service.ts` | Added structured security audit warnings for missing/invalid tenant IDs, non-members, inactive memberships, and suspended/archived organizations. |
| `backend/src/tenancy/isolation.ts` | Implemented `createTenantCache`, `createTenantRealtimeAuthorizer`, `createTenantFileAccessService`, and `createTenantJobExecutor`. |
| `backend/src/tenancy/index.ts` | Re-exported all Prompt 032 context helpers and isolation primitives. |
| `frontend/src/tenancy/TenantContext.tsx` | Added `tenantScopeKey`, immediate state clearing on switch, and automatic tenant-list refresh on `403`. |
| `frontend/src/components/EventFlowApp.tsx` | Keyed workspace subtree on `tenantScopeKey` and added switching overlay to prevent stale-tenant UI flashing. |
