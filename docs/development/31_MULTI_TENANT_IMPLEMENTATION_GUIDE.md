# PROMPT 031 — Multi-Tenant Implementation Guide

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-031-MULTI-TENANT-GUIDE` |
| **Prompt Number** | `PROMPT 031` |
| **Date** | `2026-12-31` |

---

## Standard Pattern for All Future Domain Modules (Events, Forms, Workflows, Ticketing, CRM, AI)

Every future module MUST follow these 5 mandatory rules:

1. **Route Guard Chain**:
   ```ts
   router.get(
     '/events',
     authGuards.requireAuth,
     tenantGuards.requireTenantContext,
     tenantGuards.requireTenantPermission('events.read'),
     asyncHandler(async (req: TenantAuthenticatedRequest, res) => {
       const data = await eventService.list(req.tenantContext!);
       ...
     })
   );
   ```
2. **Never Accept `tenantId` From Request Body**: Define request schemas with Zod 4 `.strict()`. Assign `tenantId` and `organizationId` exclusively from `req.tenantContext!`.
3. **Database Access via `withTenantContext()`**:
   ```ts
   return withTenantContext(prisma, toDbTenantContext(ctx), async (tx) => {
     // Every SELECT/INSERT/UPDATE/DELETE automatically runs under PostgreSQL FORCE RLS
   });
   ```
4. **Cross-Entity Consistency**: Before linking two tenant-owned entities (e.g., attaching a form to an event), verify ownership via `assertConsistentTenantOwnership(ctx.tenantId, [event, form])` in addition to composite `(tenant_id, id)` foreign keys.
5. **Non-SQL Boundaries**:
   - Cache keys: `buildTenantCacheKey(ctx.tenantId, 'module', key)`
   - Storage paths: `buildTenantStorageKey(ctx.tenantId, 'category', filename)`
   - Realtime rooms: `buildTenantRealtimeRoom(ctx.tenantId, 'scope', resourceId)`
   - BullMQ jobs: `createTenantJobEnvelope({ tenantId: ctx.tenantId, jobType, payload })`
