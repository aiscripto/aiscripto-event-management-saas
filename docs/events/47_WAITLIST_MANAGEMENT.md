# 47 — Waitlist Management

**Prompt**: 047 — Event Capacity, Availability and Waitlists  
**Table**: `event_waitlist_entries` (Migration `0017`, `FORCE ROW LEVEL SECURITY`)  
**UI Route**: `/events/[eventId]/capacity` (`frontend/src/components/EventCapacityView.tsx`)

---

## 1. Waitlist Lifecycle States

`event_waitlist_entries.status` supports 6 explicit states:
- `WAITING` — Active entry in deterministic FIFO queue (`position_seq` per event).
- `OFFERED` — Promoted with configurable `offerExpiryHours` (`offer_expires_at`, `promoted_at`).
- `ACCEPTED` — Attendee accepted the promoted spot.
- `EXPIRED` — Offer window elapsed (`POST /waitlist/expire-overdue`).
- `DECLINED` — Attendee declined the offered spot.
- `REMOVED` — Removed by organizer.

## 2. Ordering, Deduplication & Isolation

- **Deterministic ordering**: `position_seq` (`BIGINT`) is assigned atomically inside the `FOR UPDATE` event transaction and ordered by `("position_seq" ASC, "created_at" ASC)`.
- **Duplicate active entry prevention**: Partial unique index blocks duplicate active (`WAITING` / `OFFERED`) entries for the same `(tenant_id, event_id, category_id, session_id, email_normalized)` (`409 Conflict`).
- **Scope**: Joining a waitlist never automatically creates a confirmed registration.
- **API Endpoints**:
  - `GET /api/v1/tenants/current/events/:eventId/waitlist`
  - `POST /api/v1/tenants/current/events/:eventId/waitlist`
  - `PATCH /api/v1/tenants/current/events/:eventId/waitlist/:entryId`
  - `POST /api/v1/tenants/current/events/:eventId/waitlist/expire-overdue`
