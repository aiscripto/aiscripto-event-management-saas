# 47 — Event Capacity Architecture

**Prompt**: 047 — Event Capacity, Availability and Waitlists  
**Phase / Batch**: Phase 10 (Event Management) / Batch 05  
**Migration**: `backend/database/migrations/20261231001700_event_capacity_allocations_and_waitlists/migration.sql` (`0017`)

---

## 1. Capacity Model Overview

The capacity domain separates **event/registration capacity** from **physical venue/room capacity** while cross-checking session allocations against assigned room limits:

| Scope | Table | Capacity Columns | Unlimited Representation |
|---|---|---|---|
| **Event** | `events` | `capacity`, `reserved_capacity`, `occupied_capacity` | `capacity IS NULL` |
| **Registration Category** | `event_registration_categories` | `max_quantity`, `reserved_quantity`, `occupied_quantity` | `max_quantity IS NULL` |
| **Session** | `event_sessions` | `capacity`, `reserved_capacity`, `occupied_capacity` | `capacity IS NULL` |
| **Allocation Ledger** | `event_capacity_allocations` | `quantity`, `allocation_type` (`RESERVED` \| `OCCUPIED`), `status` (`ACTIVE` \| `RELEASED`), `idempotency_key` | — |

## 2. Database Integrity & Tenant Isolation

- **Non-negative & upper-bound CHECK constraints** on `events`, `event_registration_categories`, and `event_sessions` prevent committed counts (`reserved + occupied`) from exceeding configured capacity at the PostgreSQL layer.
- **Composite foreign keys** enforce `(tenant_id, event_id)` and `(tenant_id, category_id)` / `(tenant_id, session_id)` integrity on `event_capacity_allocations`.
- **PostgreSQL 18 `FORCE ROW LEVEL SECURITY`** is enabled on `event_capacity_allocations` and `event_waitlist_entries` under `app_runtime` (`NOBYPASSRLS`) via `withTenantContext()`.

## 3. Capacity Adjustments & Warnings

- **Increases** to event, category, or session capacity are permitted immediately with a mandatory audit `reason` recorded in `org_audit_logs`.
- **Decreases** below already committed (`reserved + occupied`) allocations are rejected with `409 Conflict` (`ConflictError`).
- **Snapshot warnings** surface operational alerts when category caps sum above event capacity, when a session capacity exceeds its assigned room capacity, or when remaining seats drop to `<= 15%`.

## 4. API Endpoints

Mounted under `/api/v1/tenants/current/events/:eventId`:
- `GET /capacity` — Full organizer snapshot (totals, category/session breakdowns, waitlist counts, warnings).
- `PATCH /capacity` — Update event capacity or reserved delta with audit reason.
- `PATCH /registration-categories/:categoryId/capacity` — Adjust category cap.
- `PATCH /sessions/:sessionId/capacity` — Adjust session cap (checked against assigned room capacity).
- `POST /capacity/allocate` — Transaction-safe atomic allocation with idempotency key.
- `POST /capacity/allocations/:allocationId/release` — Idempotent allocation release.
