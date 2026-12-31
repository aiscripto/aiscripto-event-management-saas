# 47 — Capacity Concurrency & Security

**Prompt**: 047 — Event Capacity, Availability and Waitlists

---

## 1. Overbooking & Race-Condition Protection

- **Pessimistic Row Locking (`SELECT ... FOR UPDATE`)**: Every allocation and release acquires a row lock on the `events` record (plus `event_registration_categories` and `event_sessions` when scoped) inside `withTenantContext()` before reading remaining capacity and incrementing committed counters.
- **Database CHECK Constraints**: PostgreSQL enforces `reserved_capacity + occupied_capacity <= capacity` (and equivalent constraints on categories and sessions) as a defense-in-depth invariant.
- **Idempotency Deduplication**: `event_capacity_allocations` stores a unique `(tenant_id, event_id, idempotency_key)` constraint. Replaying an allocation request with the same `idempotencyKey` returns `200 OK` with `deduplicated: true` without double-counting capacity.

## 2. RBAC & Tenant Isolation

- Read endpoints (`GET /capacity`, `GET /availability`, `GET /waitlist`) require `event:read` (`requireResourcePolicy('event', 'read')`).
- Mutation endpoints (`PATCH .../capacity`, `POST /capacity/allocate`, `POST .../release`, `POST /waitlist`, `PATCH /waitlist/:entryId`, `POST /waitlist/expire-overdue`) require `event:update` (`VIEWER` rejected with `403 Forbidden`).
- All queries execute under `app_runtime` (`NOBYPASSRLS`) with `FORCE ROW LEVEL SECURITY` and explicit tenant-scoped event existence checks (`404 Not Found` on cross-tenant `eventId`).
- All capacity mutations, allocations, releases, and waitlist status transitions emit immutable records to `org_audit_logs`.
