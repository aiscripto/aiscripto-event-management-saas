# PROMPT 031 — Multi-Tenant Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-031-MULTI-TENANT-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 031` |
| **Phase** | Phase 08 — Multi-Tenant SaaS (Batch 04: Prompts 031–040) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `ADR-001`–`ADR-013`, `DOC-015`, `DOC-024`, `DOC-025`, `DOC-030` |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Multi-Tenant Strategy

Per approved **ADR-002** and **ADR-003**, the platform implements a **shared-application, shared-database architecture with engine-enforced logical tenant isolation** backed by PostgreSQL 18 `FORCE ROW LEVEL SECURITY` (`app.current_tenant_id`) and composite `(tenant_id, id)` foreign keys. This architecture supports multi-tenant cloud SaaS and future single-tenant / self-hosted enterprise deployments without code forks.

---

## 2. Entity Ownership Classification

Not every table requires a `tenant_id`. Entities are strictly classified into four ownership tiers:

| Tier | Tables (Examples) | Isolation Mechanism | Reasoning |
| :--- | :--- | :--- | :--- |
| **Global Identity / User-Owned** | `users`, `user_credentials`, `user_profiles`, `user_security_settings`, `user_mfa_factors`, `user_recovery_codes`, `account_verification_tokens`, `password_reset_tokens` | Scoped by authenticated `user_id` | A single user may belong to multiple independent organizations without duplicating credentials or MFA factors. |
| **Platform / System-Managed** | `permissions`, `feature_definitions`, `pricing_plans`, `system_settings` | Read-only system catalog (`tenant_id` absent or `NULL`) | Shared platform definitions referenced across all tenants. |
| **Hybrid (System + Tenant-Owned)** | `roles`, `role_permissions`, `auth_audit_logs` | `tenant_id IS NULL` (system/pre-tenant) OR `tenant_id = app.current_tenant_id` | System roles (`ORG_OWNER`, `ORG_ADMIN`, etc.) are shared read-only while custom roles and tenant-scoped audit events remain tenant-isolated. |
| **Strictly Tenant-Owned** | `tenants`, `organizations`, `departments`, `workspaces`, `teams`, `org_memberships`, `workspace_memberships`, `invitations`, `resource_acls`, `org_audit_logs`, `events`, `forms`, `form_submissions`, `workflows`, `tickets`, `attendees`, `crm_*`, `integrations`, `analytics_*` | Mandatory `tenant_id` + `FORCE RLS` + composite `(tenant_id, id)` FKs + `withTenantContext()` | Zero cross-tenant read/write visibility at both application and PostgreSQL engine layers. |

---

## 3. Conceptual Hierarchy & Module Layout

```
Platform
 └── Tenant (tenants: billing, region, lifecycle status, quotas, entitlements)
      └── Organization (organizations: legal profile, brand defaults, slug)
           ├── Org Memberships & Roles (org_memberships, roles, role_permissions)
           ├── Departments & Teams (departments, teams)
           └── Workspaces (workspaces: operational scope)
                └── Domain Modules (Events, Forms, Submissions, Workflows, Ticketing, Attendees, AI, CRM, Docs)
```

### Implemented Backend Module (`backend/src/tenancy/`)
- `constants.ts`: Canonical tenant/workspace statuses, operational states, headers (`X-Tenant-Id`, `X-Workspace-Id`), reserved slugs, and audit actions.
- `context.ts`: `TrustedTenantContext`, unified `AsyncLocalStorage` propagation, slug validation, and tenant-scoped key/path/room/job builders.
- `repository.ts`: `TenantRepository` & `createPrismaTenantRepository` executing every tenant-owned query inside `withTenantContext()`.
- `service.ts`: Provisioning, membership-verified context resolution, `switchActiveTenant` (re-scoping JWT + `auth_sessions.active_tenant_id`), organization updates, tenant status transitions, and workspace CRUD.
- `middleware.ts`: `requireTenantContext` and `requireTenantPermission(key)` Express guards.
- `routes.ts`: `/api/v1/tenants/*` and `/api/v1/auth/switch-tenant`.
