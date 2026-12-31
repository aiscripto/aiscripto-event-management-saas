# PROMPT 031 — Tenant Data Model

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-031-TENANT-DATA-MODEL` |
| **Prompt Number** | `PROMPT 031` |
| **Date** | `2026-12-31` |

---

## 1. Existing Approved Schema Preserved (`02_tenancy_rbac.prisma`)

Zero existing tables or user/authentication records were dropped or recreated. The existing Prompt 024/025 schema already provides:
- `tenants` (`id`, `slug` unique `citext`, `name`, `status`, `data_region`, `default_currency`, `default_timezone`, `trial_ends_at`, `deletion_scheduled_at`, `purged_at`, `lock_version`, timestamps).
- `organizations` (`id`, `tenant_id`, `slug` unique per tenant, `name`, `legal_name`, `tax_id`, `website_url`, `billing_address_jsonb`, `brand_defaults_jsonb`, `lock_version`, timestamps).
- `workspaces` (`id`, `tenant_id`, `organization_id`, `department_id`, `slug` unique per tenant, `name`, `status`, `currency_code`, `archived_at`, `lock_version`, timestamps).
- `org_memberships` & `workspace_memberships` linking global `users.id` to tenant-scoped `organizations`/`workspaces` and `roles` without duplicating user profile or credential data.
- `tenant_lifecycle_events` & `org_audit_logs` (append-only immutable audit tables).

## 2. Additive Migration Added in Prompt 031

- **Migration**: `backend/database/migrations/20261231000600_tenant_membership_resolver_fn/migration.sql`
- **Applied**: Deployed cleanly via `prisma migrate deploy` to PostgreSQL 18 (`6` total migrations active).
- **Reversibility**: Purely additive (`CREATE OR REPLACE FUNCTION`); safely reversible with `DROP FUNCTION IF EXISTS` without touching any table data.
- **Functions Added**:
  1. `public.fn_list_user_tenant_memberships(p_user_id UUID)`
  2. `public.fn_verify_user_tenant_membership(p_user_id UUID, p_tenant_id UUID)`

## 3. Tenant Lifecycle Behavior

- **Provisioning**: Atomically creates `tenants` (`ACTIVE`), `organizations`, default `workspaces` (`Primary Workspace`), `org_memberships` (`ORG_OWNER`), `workspace_memberships`, `tenant_lifecycle_events` (`PROVISIONING → ACTIVE`), and `org_audit_logs` (`tenant.created`).
- **Suspension (`SUSPENDED`)**: Blocks all operational tenant API requests with `403 ERR-008` while preserving data and audit trails for compliance/reactivation.
- **Deletion Scheduling (`PENDING_DELETION`)**: Sets `deletion_scheduled_at = NOW() + 30 days`, blocks operational access (`403 ERR-008`), and records an immutable lifecycle event prior to future purge workflows.
- **Workspace Archival (`ARCHIVED`)**: Soft-archives workspace (`status = 'ARCHIVED'`, `archived_at = NOW()`) so historical references remain intact.
