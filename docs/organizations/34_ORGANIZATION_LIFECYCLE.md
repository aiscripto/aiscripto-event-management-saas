# PROMPT 034 — Organization Lifecycle Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Lifecycle States & Valid Transitions

Defined in `VALID_TENANT_STATUS_TRANSITIONS` (`backend/src/tenancy/constants.ts`):

| Current State | Permitted Target States | Operational API Access |
| :--- | :--- | :---: |
| `PROVISIONING` | `ACTIVE`, `TRIAL`, `SUSPENDED` | Blocked (`403 ERR-008`) |
| `TRIAL` | `ACTIVE`, `SUSPENDED`, `ARCHIVED`, `PENDING_DELETION` | **Allowed** |
| `ACTIVE` | `SUSPENDED`, `ARCHIVED`, `PENDING_DELETION` | **Allowed** |
| `SUSPENDED` | `ACTIVE`, `ARCHIVED`, `PENDING_DELETION` | Blocked (`403 ERR-008`) |
| `ARCHIVED` | `ACTIVE`, `PENDING_DELETION` | Blocked (`403 ERR-008`) |
| `PENDING_DELETION` | `ACTIVE`, `PURGED` | Blocked (`403 ERR-008`) |
| `PURGED` | *(terminal)* | Blocked (`403`) |

---

## 2. Archive & Restore Behavior

- **Archive (`POST /api/v1/tenants/current/archive`):** Requires `organization:archive` permission (`org.manage`). Transitions `ACTIVE`/`TRIAL` → `ARCHIVED`, writes an immutable `tenant_lifecycle_events` row and `org_audit_logs` entry. Existing members and organization-owned data are preserved intact, but all operational APIs and background jobs immediately fail closed with `403 ERR-008`.
- **Restore (`POST /api/v1/tenants/:tenantId/restore`):** Verifies the caller has an `ACTIVE` membership with `org.manage` permission for `:tenantId`, validates the state transition (`ARCHIVED`/`SUSPENDED`/`PENDING_DELETION` → `ACTIVE`), restores operational status, and logs both `tenant_lifecycle_events` and `org_audit_logs`. Attempting to restore an already `ACTIVE` organization returns `409 Conflict`.
