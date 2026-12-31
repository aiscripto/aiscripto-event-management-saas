# PROMPT 043 — Event State Transition Matrix

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Date:** 2026-12-31

---

## 1. Event Lifecycle Transitions (`events.status`)

| From Status | Allowed Target Statuses | Required Permission | Side Effects & Guards |
|---|---|---|---|
| `DRAFT` | `SCHEDULED`, `PUBLISHED`, `ARCHIVED` | `events.publish` (`SCHEDULED`/`PUBLISHED`); `events.write` (`ARCHIVED`) | `SCHEDULED`/`PUBLISHED` require passing 8-point pre-flight checklist. |
| `SCHEDULED` | `DRAFT`, `PUBLISHED`, `CANCELLED` | `events.publish` | `DRAFT` (unpublish) clears `scheduled_publish_at`; `CANCELLED` forces `registration_status = CLOSED`. |
| `PUBLISHED` | `DRAFT`, `ONGOING`, `CANCELLED` | `events.publish` (`DRAFT`/`CANCELLED`); `events.write` (`ONGOING`) | `DRAFT` blocked (`409`) if active `event_attendees` exist; `CANCELLED` requires reason + confirmation. |
| `ONGOING` | `COMPLETED`, `CANCELLED` | `events.write` (`COMPLETED`); `events.publish` (`CANCELLED`) | Both force `registration_status = CLOSED`. |
| `COMPLETED` | `ARCHIVED` | `events.write` | Preserves full history & registration records; `registration_status` stays `CLOSED`. |
| `CANCELLED` | `ARCHIVED` | `events.write` | Cannot return to `DRAFT` or `PUBLISHED`. |
| `ARCHIVED` | `DRAFT` | `events.write` | Blocked (`409`) if `cancelled_at IS NOT NULL`. |

---

## 2. Registration Availability Matrix (`events.registration_status`)

| Event Status | Allowed `registration_status` Values |
|---|---|
| `DRAFT`, `SCHEDULED` | `NOT_OPEN` only |
| `PUBLISHED`, `ONGOING` | `NOT_OPEN`, `OPEN`, `PAUSED`, `WAITLIST_ONLY`, `CLOSED` |
| `COMPLETED`, `CANCELLED`, `ARCHIVED` | `CLOSED` only |

Any attempt outside these matrices returns `409 Conflict`.
