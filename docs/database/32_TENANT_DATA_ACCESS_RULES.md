# PROMPT 032 — Tenant Data Access Rules

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Mandatory Database Isolation Rules

All backend repositories and services accessing tenant-owned tables MUST obey these rules:

1. **Wrap Every Tenant Query in `withTenantContext()`** (`backend/src/database/rls.ts`):
   - Opens a transaction on the `app_runtime` (`NOBYPASSRLS`) pool.
   - Executes `SELECT set_config('app.current_tenant_id', $1, true)` (transaction-local `SET LOCAL`).
   - Executes `SELECT set_config('app.current_user_id', $2, true)` and `app.current_actor_type` when provided.
   - PostgreSQL 18 `FORCE ROW LEVEL SECURITY` enforces `tenant_id = current_setting('app.current_tenant_id', true)::uuid` on `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
2. **Never Trust Client-Supplied `tenantId` in Payloads**:
   - Record creation MUST derive `tenant_id` exclusively from `req.tenant.tenantId` or `requireTrustedTenantContext().tenantId`.
   - Any `tenantId` field sent inside a JSON body MUST be rejected by Zod `.strict()` schemas or ignored.
3. **Verify Ownership on Updates and Deletes**:
   - Always include `WHERE id = $1 AND tenant_id = $2` (in addition to RLS) and verify `rowCount === 1`.
   - Return `404 Not Found` when `rowCount === 0` to avoid leaking cross-tenant UUID existence.
4. **Verify Nested / Related Record Tenant Consistency**:
   - Foreign keys on tenant-owned tables use composite `(tenant_id, id)` constraints in PostgreSQL where defined in Prompt 025, and service layers verify parent/child records belong to the same `ctx.tenantId` within the same transaction.
5. **Pre-Tenant Membership Resolution**:
   - Before a tenant context is established, membership lookup uses the two narrow `SECURITY DEFINER` functions added in migration `0006`:
     - `fn_list_user_tenant_memberships(p_user_id uuid)`
     - `fn_verify_user_tenant_membership(p_user_id uuid, p_tenant_id uuid)`
   - Direct table scans of `tenant_memberships` without a tenant context remain blocked by `FORCE RLS`.
6. **Background Worker Status Revalidation**:
   - `TenantRepository.getTenantStatus(tenantId)` executes inside `withTenantContext({ tenantId, actorType: 'SYSTEM' })` so workers verify live tenant status (`ACTIVE` vs `SUSPENDED`/`DELETED`/`ARCHIVED`) under RLS without needing `BYPASSRLS`.

---

## 2. Connection Pooling Safety

- `app.current_tenant_id` is ALWAYS set with `is_local = true` (`SET LOCAL`) inside an explicit PostgreSQL transaction.
- When the transaction commits or rolls back, PostgreSQL automatically resets the session GUC before the connection returns to `pg.Pool` or PgBouncer (`transaction` pooling mode).
- Unscoped queries on tenant-owned tables fail closed (return 0 rows / reject insert) because `app.current_tenant_id` is unset.

---

## 3. PostgreSQL Row-Level Security Status

PostgreSQL 18 `FORCE ROW LEVEL SECURITY` is **already enabled and live-verified** across tenant-owned tables (established in Prompt 025, extended with pre-tenant `auth_audit_logs` policy fix in migration `0005` and membership resolvers in migration `0006`, and verified live on PostgreSQL 18 under `app_runtime` `NOBYPASSRLS` in `tenancy-postgres-live.test.ts` and `auth-postgres-live.test.ts`).
