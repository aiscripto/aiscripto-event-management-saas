# PROMPT 031 — Tenant Context Design

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-031-TENANT-CONTEXT-DESIGN` |
| **Prompt Number** | `PROMPT 031` |
| **Date** | `2026-12-31` |

---

## 1. Unified Request Context (Zero Competing Context Systems)

Tenant context extends the existing `AsyncLocalStorage<RequestContext>` in `backend/src/logging/logger.ts` (`setRequestTenantContext`), preserving correlation ID propagation and automatically stamping `tenantId` onto every structured Pino log emitted during a tenant-scoped request.

## 2. Server-Side Tenant Context Resolution Pipeline

```
HTTP Request (Bearer JWT + optional X-Tenant-Id / X-Workspace-Id)
  │
  ▼ 1. requireAuth (verifies EdDSA JWT, deny-list, DB session, user eligibility)
  ▼ 2. requireTenantContext
       ├─ Extracts candidate tenantId (route param > X-Tenant-Id > req.auth.activeTenantId)
       ├─ Validates non-zero UUID format (400 if missing or malformed)
       ├─ Calls public.fn_verify_user_tenant_membership(userId, tenantId) [SECURITY DEFINER]
       ├─ Rejects non-members with 403 Forbidden (never trusts client header)
       ├─ Rejects non-operational tenants (SUSPENDED / PENDING_DELETION / PURGED) with 403 ERR-008
       ├─ When X-Workspace-Id is supplied, verifies workspace exists inside this exact tenant (404 otherwise)
       └─ Attaches frozen TrustedTenantContext to req.tenantContext & AsyncLocalStorage
  ▼ 3. requireTenantPermission('org.read' | 'org.manage' | ...)
       └─ Default-deny check against verified role permissions (403 ERR-006)
  ▼ 4. Service / Repository executes inside withTenantContext(prisma, dbCtx, tx => ...)
       └─ Sets transaction-local PostgreSQL GUCs:
            set_config('app.current_tenant_id', tenantId, true)
            set_config('app.current_workspace_id', workspaceId, true)
            set_config('app.current_user_id', userId, true)
            set_config('app.current_actor_type', 'USER', true)
```

## 3. Asynchronous, Cache, Storage & Realtime Context Propagation

- **Cache Keys**: `buildTenantCacheKey(tenantId, namespace, key)` → `t:{tenantId}:{namespace}:{key}`.
- **Object Storage**: `buildTenantStorageKey(tenantId, category, filename)` → `tenants/{tenantId}/{category}/{sanitizedFilename}` (strips path traversal).
- **Realtime Rooms**: `buildTenantRealtimeRoom(tenantId, scope, resourceId)` → `t:{tenantId}:{scope}:{resourceId}`.
- **Background Jobs (BullMQ)**: `createTenantJobEnvelope({ tenantId, jobType, payload, correlationId })` validates non-zero `tenantId` UUID and propagates `correlationId` so workers re-bind `withTenantContext()` before touching PostgreSQL.

## 4. Frontend Synchronization (`frontend/src/tenancy/TenantContext.tsx`)

- Fetches authorized organizations from `GET /api/v1/tenants` upon authentication.
- Switching organizations calls `POST /api/v1/auth/switch-tenant`, updating `auth_sessions.active_tenant_id` on the server and refreshing the in-memory EdDSA JWT via `AuthContext.updateAccessToken()`.
- `tenantFetch()` attaches `X-Tenant-Id` and `X-Workspace-Id` headers through the Next.js `/api/v1/[...path]` BFF proxy.
- Non-operational organizations (`SUSPENDED` / `PENDING_DELETION`) display a clear unavailable state rather than workspace data.
