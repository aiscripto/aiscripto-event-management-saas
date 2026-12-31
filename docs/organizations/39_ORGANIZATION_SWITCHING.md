# PROMPT 039 — Secure Organization Switching

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Switching Protocol (`frontend/src/tenancy/TenantContext.tsx`)

1. **Monotonic Sequence Guard (`switchSeqRef`):** Each `switchTenant(tenantId)` call increments `switchSeqRef.current`. If a user rapidly switches A → B → C, any late-arriving HTTP response from B is discarded and can never overwrite C's workspace state.
2. **Immediate Cache & State Clearing:** At the start of a switch, `workspaces`, `activeWorkspaceId`, and `workspaceSummary` (including `activePermissions`) are immediately cleared so previous-organization data never flashes during loading.
3. **Server-Side Authorization (`POST /api/v1/auth/switch-tenant`):** Validates the authenticated session, verifies active membership and operational tenant status (`ACTIVE`/`TRIAL`), updates `auth_sessions.active_tenant_id`, and issues a freshly scoped EdDSA JWT (`tid` claim).
4. **React Tree Remount (`tenantScopeKey`):** `tenantScopeKey` (`${activeTenantId}:${switchEpoch}`) forces tenant-scoped React subtrees (`<main key={tenantScopeKey}>`) to unmount stale local component state atomically.
5. **Revocation/Suspension Recovery:** If switching returns `403`, `TenantContext` automatically resynchronizes the user's authorized tenant list from `GET /api/v1/tenants`.
