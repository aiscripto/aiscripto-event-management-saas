# PROMPT 033 — Tenant-Aware Data Access Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 08 — Multi-Tenant SaaS  
**Date:** 2026-12-31  
**Status:** Implemented & Verified

---

## 1. Architectural Separation of Concerns

Prompt 033 establishes a strict three-stage pipeline for every tenant-owned resource operation so authentication, tenant resolution, and resource authorization remain cleanly decoupled:

```mermaid
flowchart LR
    A["1. Authentication<br/>(requireAuth: EdDSA JWT + DB Session)"] --> B["2. Tenant Resolution<br/>(requireTenantContext: Membership + Active Status + ALS)"]
    B --> C["3. Resource Authorization<br/>(requireResourcePolicy / authorizeResourceOrThrow)"]
    C --> D["4. Tenant-Aware Data Access<br/>(withTenantContext -> PG 18 FORCE RLS + Ownership Assertions)"]
```

1. **Authentication (`backend/src/auth/middleware.ts`)** verifies identity (`userId`, `sessionId`, `amr`).
2. **Tenant Resolution (`backend/src/tenancy/middleware.ts`, `service.ts`)** verifies active organization membership, tenant operational status (`ACTIVE`/`TRIAL`), and binds `TrustedTenantContext` to `req.tenantContext` and `AsyncLocalStorage`.
3. **Resource Authorization (`backend/src/tenancy/authorization.ts`)** evaluates canonical `(domain, action)` policies (`read`, `create`, `update`, `delete`, `publish`, `archive`, `export`, `share`, `admin`) plus resource-level tenant and workspace ownership.
4. **Tenant-Aware Data Access (`backend/src/tenancy/data-access.ts`, `repository.ts`)** wraps every PostgreSQL query inside `withTenantContext()` (`SET LOCAL app.current_tenant_id` under `FORCE RLS`), enforces parent-child nested ownership, normalizes search/keyset-pagination/bulk IDs, and asserts row ownership before returning results or formatting CSV exports.

---

## 2. Reusable Components Implemented

| Module | File | Key Exports |
| :--- | :--- | :--- |
| **Entity Ownership Registry** | `backend/src/tenancy/entity-classification.ts` | `MODULE_OWNERSHIP_CLASSIFICATIONS`, `EntityOwnershipTier` |
| **Resource Policy Engine** | `backend/src/tenancy/authorization.ts` | `RESOURCE_POLICY_MATRIX`, `evaluateResourcePolicy()`, `authorizeResourceOrThrow()` |
| **Data-Access & Export Helpers** | `backend/src/tenancy/data-access.ts` | `createTenantDataAccess()`, `sanitizeTenantSearchQuery()`, `normalizeTenantPagination()`, `buildTenantPageResult()`, `requireOwnedTenantRecord()`, `assertNestedTenantOwnership()`, `normalizeBulkResourceIds()`, `formatTenantCsvExport()` |
| **Declarative Route Guard** | `backend/src/tenancy/middleware.ts` | `tenantGuards.requireResourcePolicy(domain, action)` |
| **Live RLS Search/Bulk/Report/Export** | `backend/src/tenancy/repository.ts`, `service.ts`, `routes.ts` | `GET /api/v1/tenants/current/workspaces` (`?q=&limit=&cursor=`), `POST .../bulk-archive`, `GET .../report`, `GET .../export` |
