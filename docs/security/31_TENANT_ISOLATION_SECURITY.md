# PROMPT 031 — Tenant Isolation Security

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-031-TENANT-ISOLATION-SECURITY` |
| **Prompt Number** | `PROMPT 031` |
| **Date** | `2026-12-31` |

---

## 1. Defense-in-Depth Isolation Layers

1. **Zero Client Trust**: Client-supplied `X-Tenant-Id` or `tenantId` is never trusted. Membership is verified server-side via `fn_verify_user_tenant_membership(user_id, tenant_id)` on every request; Zod 4 `.strict()` schemas reject client-supplied `tenantId` fields on create/update payloads (`422`).
2. **Engine-Enforced PostgreSQL `FORCE ROW LEVEL SECURITY`**: `app_runtime` runs with `NOBYPASSRLS`. Every tenant-owned query executes inside `withTenantContext()` binding transaction-local `set_config('app.current_tenant_id', ..., true)` so pooled PgBouncer/pg connections automatically clear tenant context at `COMMIT`/`ROLLBACK`.
3. **Composite `(tenant_id, id)` Foreign Keys**: Prevents cross-tenant parent-child associations at the database constraint layer (e.g., `workspaces.(tenant_id, organization_id)` → `organizations.(tenant_id, id)`).
4. **Application-Layer Ownership Assertions**: `assertTenantOwnership()` and `assertConsistentTenantOwnership()` verify every fetched or linked record matches the active `tenantId`.
5. **Uniform Cross-Tenant Error Semantics**:
   - Non-member attempting another tenant's `X-Tenant-Id` or `switch-tenant` → `403 Forbidden`.
   - Member of Tenant A requesting, updating, or archiving a resource UUID belonging to Tenant B → `404 Not Found` (zero existence leakage).
   - Suspended / non-operational tenant → `403 ERR-008 TENANT_SUSPENDED`.
6. **Immutable Tenant Audit Trail**: Provisioning, organization updates, status changes, and workspace create/update/archive actions persist append-only rows to `org_audit_logs` and `tenant_lifecycle_events`.
7. **Controlled `SECURITY DEFINER` Boundary**: Only tightly scoped, read-only `STABLE` functions (`fn_list_user_tenant_memberships`, `fn_verify_user_tenant_membership`, `fn_resolve_tenant_by_slug`) are granted to `app_runtime` with locked `SET search_path = public, pg_temp`.
