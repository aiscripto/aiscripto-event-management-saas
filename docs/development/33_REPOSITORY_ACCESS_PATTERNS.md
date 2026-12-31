# PROMPT 033 — Repository Access Patterns Developer Guide

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Standard Route + Policy + Repository Composition

```ts
router.get(
  '/current/workspaces/export',
  authGuards.requireAuth,
  tenantGuards.requireTenantContext,
  tenantGuards.requireResourcePolicy('workspace', 'export'),
  asyncHandler(async (req: TenantAuthenticatedRequest, res) => {
    const exported = await tenantService.exportWorkspacesCsv(req.tenantContext!);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.status(200).send(exported.csv);
  })
);
```

## 2. Executing Tenant-Scoped Queries

Use `createTenantDataAccess(prisma).inTenantTransaction(ctx, fn)` or `withTenantContext(client, toDbTenantContext(ctx), fn)`:
- Always include `WHERE tenant_id = ${ctx.tenantId}::uuid` in SQL queries alongside PostgreSQL `FORCE RLS` (defense-in-depth).
- Always assign `tenant_id` on `INSERT` from `ctx.tenantId`, never from `req.body`.
- Always verify parent ownership inside the same transaction via `assertNestedTenantOwnership(ctx, parent, child)` or an explicit `SELECT ... WHERE tenant_id = $1 AND id = $2`.

## 3. Search & Keyset Pagination

```ts
const { limit, cursorId } = normalizeTenantPagination({ limit: rawLimit, cursorId: rawCursor });
const escapedSearch = sanitizeTenantSearchQuery(rawQuery); // Escapes %, _, \
const rowsPlusOne = await repo.search(ctx, { escapedSearch, cursorId, limit });
return buildTenantPageResult(ctx, rowsPlusOne, limit); // Asserts every row.tenantId === ctx.tenantId
```

## 4. Bulk Operations

```ts
const ids = normalizeBulkResourceIds(req.body.workspaceIds, 50);
// SQL filters strictly by BOTH tenant_id = ctx.tenantId AND id = ANY(ids::uuid[])
// Foreign tenant IDs are silently ignored (zero existence disclosure)
const archivedIds = await repo.bulkArchiveWorkspaces(dbCtx, ids, auditMeta);
```

## 5. Safe CSV Exports

```ts
const csv = formatTenantCsvExport(ctx, columns, rows);
```
- Neutralizes OWASP CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r` prefixed with `'`).
- Aborts with `ConflictError` if any row has `row.tenantId !== ctx.tenantId`.
