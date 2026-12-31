# PROMPT 034 — Organization Creation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 08 — Multi-Tenant SaaS  
**Date:** 2026-12-31  

---

## 1. Creation Flow & Transactional Guarantees

When an authenticated, email-verified user submits `POST /api/v1/tenants`:

1. **Strict Validation (Zod `.strict()`):** Validates `name` (2–160 chars), optional `slug` (3–63 chars), `organizationType`, `industry`, `organizationSize`, `description`, `websiteUrl`, `contactEmail`, `contactPhone`, `dataRegion`, `defaultCurrency`, and `defaultTimezone`. Rejects unapproved/spoofed fields (`ownerId`, `creatorUserId`, `tenantId`, `roleCode`) with `422 Unprocessable Entity`.
2. **Slug Normalization & Reserved Protection:** `normalizeTenantSlug()` lowercases and hyphenates the slug; `isValidTenantSlug()` blocks reserved platform slugs (`admin`, `api`, `auth`, `billing`, `platform`, etc.).
3. **Concurrent Uniqueness Safety:** PostgreSQL enforces `UNIQUE (slug)` (`citext`) on `tenants`. Concurrent requests racing on the same slug resolve safely: 1 commits (`201 Created`), and the loser catches Prisma `P2010` / PostgreSQL SQLSTATE `23505` mapped cleanly to `409 Conflict` via `mapPrismaError()`.
4. **Atomic Provisioning Transaction (`withTenantContext()`):**
   - Inserts `tenants` (`status = 'ACTIVE'`).
   - Inserts `organizations` with profile metadata (migration `0007`).
   - Inserts default `workspaces` (`slug = 'default'`, `name = 'Primary Workspace'`).
   - Assigns the authenticated creator as `ORG_OWNER` in `org_memberships` (`status = 'ACTIVE'`) and `workspace_memberships`.
   - Records `tenant_lifecycle_events` (`PROVISIONING -> ACTIVE`) and `org_audit_logs` (`tenant.created`).
5. **Session Context Binding:** Updates `auth_sessions.active_tenant_id` to the newly created tenant.

---

## 2. Database Migration

Migration `20261231000700_organization_profile_fields` adds 7 nullable, non-destructive columns to `public.organizations`:
- `organization_type VARCHAR(48)`
- `industry VARCHAR(80)`
- `organization_size VARCHAR(32)`
- `description TEXT`
- `contact_email VARCHAR(255)`
- `contact_phone VARCHAR(40)`
- `logo_url TEXT`
