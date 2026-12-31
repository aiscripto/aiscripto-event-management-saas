# PROMPT 041 — Event Lifecycle & Registration State Machine

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Separation of Event Status vs. Registration Status

A critical design principle of AIScripto is **strictly separating Event Lifecycle Status (`events.status`) from Registration Availability Status (`events.registration_status`)**:

- **Why separate?** An event can be `PUBLISHED` while registration is `NOT_OPEN` (coming soon), `OPEN`, `WAITLIST_ONLY`, `PAUSED`, or `CLOSED` (sold out or past registration cutoff) — and an `ONGOING` conference may still allow walk-in `OPEN` registration or have `CLOSED` registration.
- **Explicit Transitions Only:** Scheduled timestamps (`scheduled_publish_at`, `start_at`, `end_at`, `reg_open_at`, `reg_close_at`) are **never** treated as proof that a transition occurred. Every transition must execute through `EventLifecycleService.transitionStatus()` (triggered either by an authorized user or by a verified background job with live DB revalidation), producing an immutable row in `event_status_history`.

---

## 2. Event Lifecycle State Machine (`events.status`)

### States
1. **`DRAFT`** — Initial editable state; invisible to public users.
2. **`SCHEDULED`** — Passed publish pre-flight validation; queued for automatic publication at `scheduled_publish_at`.
3. **`PUBLISHED`** — Live and accessible according to `visibility` (`PUBLIC`, `UNLISTED`, or `PRIVATE`).
4. **`ONGOING`** — Event has officially started (`start_at` reached and transitioned).
5. **`COMPLETED`** — Event has concluded (`end_at` reached and transitioned); read-only for operational schedule changes, open for post-event surveys/analytics.
6. **`CANCELLED`** — Event was cancelled before completion; triggers attendee/workflow notification hooks; irreversible back to `DRAFT` (can only be `ARCHIVED`).
7. **`ARCHIVED`** — Retired from active operational lists; preserved for historical reporting, compliance, and audit. Can be restored to `DRAFT` (if previously `DRAFT`/`CANCELLED`) or kept read-only.

### State Transition Diagram

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> SCHEDULED: Schedule Publish (pre-flight pass)
  DRAFT --> PUBLISHED: Publish Now (pre-flight pass)
  DRAFT --> ARCHIVED: Archive Draft
  SCHEDULED --> DRAFT: Unschedule / Edit
  SCHEDULED --> PUBLISHED: Scheduled Publish Executed
  SCHEDULED --> CANCELLED: Cancel Event
  PUBLISHED --> DRAFT: Unpublish (only if 0 confirmed registrations)
  PUBLISHED --> ONGOING: Start Event
  PUBLISHED --> CANCELLED: Cancel Event (reason required)
  ONGOING --> COMPLETED: Complete Event
  ONGOING --> CANCELLED: Emergency Cancel (reason required)
  COMPLETED --> ARCHIVED: Archive Completed Event
  CANCELLED --> ARCHIVED: Archive Cancelled Event
  ARCHIVED --> DRAFT: Restore Draft (if never completed/cancelled)
```

### Transition Authorization & Preconditions Matrix

| From | To | Required Permission | Preconditions | Audit Action |
|---|---|---|---|---|
| `DRAFT` | `SCHEDULED` | `events.publish` | Pre-flight checklist passes; `scheduled_publish_at > NOW()` | `EVENT_SCHEDULED` |
| `DRAFT` / `SCHEDULED` | `PUBLISHED` | `events.publish` | Pre-flight checklist passes; if `require_approval_to_publish = true`, approval recorded | `EVENT_PUBLISHED` |
| `PUBLISHED` | `DRAFT` | `events.publish` | Zero active/confirmed registrations (prevents stranding registered attendees) | `EVENT_UNPUBLISHED` |
| `PUBLISHED` | `ONGOING` | `events.write` or System Worker | `status = PUBLISHED` | `EVENT_STARTED` |
| `ONGOING` | `COMPLETED` | `events.write` or System Worker | `status = ONGOING` | `EVENT_COMPLETED` |
| `SCHEDULED` / `PUBLISHED` / `ONGOING` | `CANCELLED` | `events.publish` or `ORG_ADMIN`/`ORG_OWNER` | Non-empty `reason` required; forces `registration_status = CLOSED` | `EVENT_CANCELLED` |
| `DRAFT` / `COMPLETED` / `CANCELLED` | `ARCHIVED` | `events.write` | None (if `DRAFT`, soft-retires; preserves all audit/order history) | `EVENT_ARCHIVED` |
| `ARCHIVED` | `DRAFT` | `events.write` | Previous status was `DRAFT` (never `COMPLETED` or `CANCELLED`) | `EVENT_RESTORED` |

---

## 3. Publish Pre-Flight Validation Checklist

Before transitioning to `SCHEDULED` or `PUBLISHED`, `EventLifecycleService.evaluatePublishChecklist()` verifies and snapshots the checklist into `event_status_history.checklist_snapshot_jsonb`:

1. `title` present (3–200 chars) and `slug` valid & unique in tenant.
2. `start_at` and `end_at` valid (`end_at > start_at`) and valid IANA `timezone`.
3. Delivery format requirements satisfied:
   - `IN_PERSON`: `venue_id` assigned to an active `PHYSICAL` or `HYBRID` venue in the same tenant/workspace.
   - `VIRTUAL`: `virtual_join_url` or virtual venue metadata configured.
   - `HYBRID`: Both physical venue and virtual delivery configured.
4. Registration window valid (`reg_open_at < reg_close_at` if both set).
5. Capacity valid (`capacity IS NULL OR capacity > 0` for publishable events).
6. Organization/tenant status is `ACTIVE` or `TRIALING`.

---

## 4. Registration Status State Machine (`events.registration_status`)

| State | Meaning | Valid When `events.status` Is |
|---|---|---|
| `NOT_OPEN` | Registration has not opened yet (default on `DRAFT`/`SCHEDULED` or before `reg_open_at`). | `DRAFT`, `SCHEDULED`, `PUBLISHED` |
| `OPEN` | Accepting registrations within capacity. | `PUBLISHED`, `ONGOING` |
| `PAUSED` | Temporarily paused by organizer without closing permanently. | `PUBLISHED`, `ONGOING` |
| `WAITLIST_ONLY` | Primary capacity reached and `event_settings.allow_waitlist = true`. | `PUBLISHED`, `ONGOING` |
| `CLOSED` | Registration permanently closed (cutoff reached, sold out without waitlist, cancelled, or completed). | `PUBLISHED`, `ONGOING`, `COMPLETED`, `CANCELLED`, `ARCHIVED` |

### Automatic Enforcement Rules
- Cancelling, completing, or archiving an event **atomically forces** `registration_status = 'CLOSED'`.
- Unpublishing (`PUBLISHED -> DRAFT`) resets `registration_status = 'NOT_OPEN'`.
- Opening registration (`OPEN`) requires `events.status IN ('PUBLISHED', 'ONGOING')` and `events.write` or `events.publish` permission.
