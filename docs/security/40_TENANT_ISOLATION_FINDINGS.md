# PROMPT 040 — Tenant Isolation & Organization Security Findings

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31

---

## Severity Classification Summary

| Severity | Found | Remediated | Remaining Open |
|---|---:|---:|---:|
| Critical | 0 | 0 | 0 |
| High | 1 | 1 | 0 |
| Medium | 3 | 3 | 0 |
| Low / Informational | 3 | 1 | 2 (tracked backlog) |

---

## Detailed Findings Register

### `MT-SEC-05` — Organization Admin Could Suspend, Archive, or Restore Entire Organization
- **Severity:** **High**
- **Affected Component:** `backend/src/tenancy/service.ts` (`updateTenantStatus`, `archiveCurrentOrganization`, `restoreOrganization`)
- **Description:** Destructive organization lifecycle endpoints (`PATCH /api/v1/tenants/current/status`, `POST /api/v1/tenants/current/archive`, and `POST /api/v1/tenants/:tenantId/restore`) only checked the `'org.manage'` permission. Because `ORG_ADMIN` holds `'org.manage'`, a non-owner administrator could suspend or archive the entire organization, locking out the `ORG_OWNER` and all members.
- **Reproduction Evidence:** Detected directly by the 10-persona security suite (`multi-tenant-security-audit-live.test.ts`): `adminA` (`ORG_ADMIN`) called `PATCH /api/v1/tenants/current/status` with `{ status: 'SUSPENDED' }` and initially received `200 OK` instead of `403 Forbidden`.
- **Impact:** Denial of service and privilege escalation against organization owners.
- **Recommended Fix:** Restrict organization status transitions (`SUSPENDED`, `ARCHIVED`, `PENDING_DELETION`, and `restoreOrganization`) strictly to `ORG_OWNER`.
- **Remediation Status:** **FIXED & VERIFIED** — Enforced `ctx.roleCode === 'ORG_OWNER'` in `updateTenantStatus` and `membership.roleCode === 'ORG_OWNER'` in `restoreOrganization`. Re-tested on live PostgreSQL 18 (`403 Forbidden` returned for `ORG_ADMIN`).

---

### `MT-SEC-01` — Unthrottled Public Invitation Preview Endpoint
- **Severity:** **Medium**
- **Affected Component:** `backend/src/tenancy/routes.ts` (`GET /api/v1/invitations/preview`)
- **Description:** The public recipient invitation preview endpoint had no dedicated IP rate limiter, enabling high-rate automated probing against `fn_lookup_invitation_by_token_hash`.
- **Reproduction Evidence:** Code audit of `registerTenantRoutes` confirmed zero rate-limiting middleware on `GET /api/v1/invitations/preview`.
- **Impact:** Token brute-force / resource exhaustion on unauthenticated endpoint.
- **Recommended Fix:** Enforce a per-IP sliding-window rate limit (30 requests per 15 minutes) returning `429 Too Many Requests`.
- **Remediation Status:** **FIXED & VERIFIED** — Added `enforceInvitationPreviewRateLimit` (30 req / 15 min per IP) and verified `429` enforcement on the 31st rapid probe in `multi-tenant-security-audit-live.test.ts`.

---

### `MT-SEC-02` — Unvalidated Request Envelope & Optimistic Concurrency Bypass on Settings Category Endpoints
- **Severity:** **Medium**
- **Affected Component:** `backend/src/tenancy/routes.ts` (`PATCH /current/settings/:category`, `POST /current/settings/:category/reset`)
- **Description:** `POST /current/settings/:category/reset` accepted arbitrary unvalidated JSON keys instead of a strict Zod schema, and `PATCH /current/settings/:category` silently coerced malformed `expectedLockVersion` values (e.g., strings or negative numbers) to `undefined`, inadvertently bypassing optimistic concurrency checks.
- **Reproduction Evidence:** Direct code review of lines 1289–1340 in `backend/src/tenancy/routes.ts`.
- **Impact:** Mass-assignment surface on reset endpoint and silent optimistic-lock bypass on category patch.
- **Recommended Fix:** Enforce `resetSettingsCategoryBodySchema` with `.strict()` on reset and throw `422 ValidationError` on non-object bodies or invalid `expectedLockVersion` values.
- **Remediation Status:** **FIXED & VERIFIED** — Both endpoints now return `422 Unprocessable Entity` on invalid envelopes or injected fields; covered by regression assertions in `multi-tenant-security-audit-live.test.ts`.

---

### `MT-SEC-03` — Cross-Tenant Team UUIDs Accepted at Invitation Creation Time
- **Severity:** **Medium**
- **Affected Component:** `backend/src/tenancy/invitation-service.ts` (`createInvitation`)
- **Description:** While `acceptInvitation` already filtered `teams` by `found.tenant_id`, `createInvitation` stored caller-supplied UUIDs in `invitations.team_ids` without verifying that each team belonged to `ctx.tenantId` and `ctx.organizationId`.
- **Reproduction Evidence:** Code audit of `createInvitation` in `backend/src/tenancy/invitation-service.ts`.
- **Impact:** Allowed persisting foreign tenant team UUIDs inside another tenant's invitation record.
- **Recommended Fix:** Verify inside `withTenantContext` that every supplied `teamId` exists and is `ACTIVE` within `(ctx.tenantId, ctx.organizationId)`, throwing `404 NotFoundError` otherwise.
- **Remediation Status:** **FIXED & VERIFIED** — Added tenant-scoped team ownership check in `createInvitation`; verified Org A cannot reference Org B's `teamBId` (`404 Not Found`) in `multi-tenant-security-audit-live.test.ts`.

---

### `MT-SEC-04` — Canonical Role Lookup Bound to Unseeded Global System Role Rows
- **Severity:** **Low** (Functional / Authorization Consistency)
- **Affected Component:** `backend/src/tenancy/membership-service.ts` (`addMember`, `updateMemberRole`) and `backend/src/tenancy/invitation-service.ts` (`createInvitation`)
- **Description:** Role lookup queried `WHERE ("tenant_id" IS NULL OR "tenant_id" = $tenantId) ORDER BY "tenant_id" NULLS FIRST`, which matched global `tenant_id IS NULL` rows (such as `VIEWER`) that lacked canonical tenant `role_permissions` (e.g., `'org.read'`), causing legitimate `VIEWER` members to receive `403` on read-only workspace summary endpoints.
- **Reproduction Evidence:** Caught by live 10-persona test when `viewerA` received `403` on `GET /api/v1/tenants/current/workspace-summary`.
- **Impact:** Broken least-privilege `VIEWER` role authorization and cross-tenant reliance on shared global role rows.
- **Recommended Fix:** Resolve and provision canonical roles strictly under `tenant_id = ctx.tenantId AND archived_at IS NULL` so every tenant has isolated role-permission rows under `FORCE RLS`.
- **Remediation Status:** **FIXED & VERIFIED** — Updated all 3 role lookups; `viewerA` now gets `200 OK` on read-only endpoints and `403 Forbidden` on all mutating endpoints.

---

### `MT-INFO-01` — In-Memory Rate Limiter Scope on Single-Node Dev/Test Deployment
- **Severity:** **Informational**
- **Affected Component:** `backend/src/tenancy/routes.ts` & `backend/src/tenancy/invitation-service.ts`
- **Description:** Invitation creation and preview rate limiters currently use in-process sliding windows (`Map<string, number[]>`). For multi-replica horizontal scaling in production, these counters should be backed by the Redis rate-limit store introduced in Batch 03/Batch 15.
- **Remediation Status:** **DOCUMENTED (Tracked for Phase 15 / Production Scaling)** — Safe for single-instance deployment; no cross-tenant data leakage.

---

### `MT-INFO-02` — Legacy Route Guard Naming Consistency (`requireTenantPermission` vs `requireResourcePolicy`)
- **Severity:** **Informational**
- **Affected Component:** `backend/src/tenancy/routes.ts` (`GET /current`, `PATCH /current/organization`, `POST/PATCH/DELETE /current/workspaces/:workspaceId`)
- **Description:** Four early Prompt 031 routes invoke `requireTenantPermission('org.read' | 'org.manage')` directly while newer routes invoke `requireResourcePolicy(domain, action)`. Both evaluate the exact same underlying permission set (`org.read` / `org.manage`) and service-layer `authorizeResourceOrThrow()`.
- **Remediation Status:** **DOCUMENTED (Informational)** — Functionally equivalent; no security gap.
