# 49 — Event Operations, Alerts & Bulk Actions

**Prompt**: 049 — Event Management Dashboard and Operations  
**Service**: [operations-service.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/backend/src/events/operations-service.ts)

---

## 1. Operational Alerts Engine

Alerts are computed deterministically from persisted event, registration, capacity, and session/room state (never noisy or duplicated):
- `MISSING_MEDIA` (`LOW`) — Published/Scheduled/Ongoing event missing a banner image.
- `INCOMPLETE_INFO` (`MEDIUM`) — Draft/Scheduled event missing summary, description, or physical venue.
- `REGISTRATION_NOT_CONFIGURED` (`MEDIUM`) — Published/Scheduled event with registration disabled or `NOT_OPEN`.
- `APPROACHING_START` (`LOW`) — Published/Scheduled event starting within 7 days.
- `REGISTRATION_CLOSING_SOON` (`MEDIUM`) — Event registration closing within 48 hours.
- `CAPACITY_REACHED` (`HIGH`) — Committed allocations at 100% of configured event capacity.
- `SESSION_CAPACITY_EXCEEDS_ROOM` (`HIGH`) — One or more sessions exceed assigned room capacity.

## 2. Event Quick Actions & Bulk Operations

- **Duplicate Event (`POST /:eventId/duplicate`)**: Requires `event:create`; clones source event and `event_settings` into a fresh `DRAFT` with `NOT_OPEN` registration and `0` committed capacity.
- **Bulk Archive (`POST /bulk/archive`)**: Requires `event:archive`; transaction-safe archive of selected organization events with confirmation and audit logging.
- **Bulk Category Assign (`POST /bulk/assign-category`)**: Requires `event:update`; validates category ownership in `ctx.tenantId` and links idempotently.
- **CSV Export (`POST /export`)**: Requires `event:read`; exports tenant-scoped events with formula-injection neutralization (`=`, `+`, `-`, `@`, tab/CR prefixing).
- Unsafe bulk publishing and bulk cancellation without individual pre-flight validation remain intentionally disallowed.
