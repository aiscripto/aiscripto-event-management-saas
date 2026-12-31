# PROMPT 043 — Event Publishing & Cancellation Workflow

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Date:** 2026-12-31

---

## 1. Pre-Flight Publication Validation Checklist

Before transitioning an event to `PUBLISHED` or `SCHEDULED`, `evaluatePublishChecklistForRow()` verifies 8 rules and returns a structured report (`{ ready, checks }`):

1. `TITLE_VALID` — Title >= 3 characters.
2. `DESCRIPTION_PRESENT` — Summary (>= 5 chars) or description (>= 10 chars) present.
3. `FORMAT_VALID` — `IN_PERSON`, `VIRTUAL`, or `HYBRID`.
4. `DATE_RANGE_VALID` — `end_at > start_at` with valid IANA `timezone`.
5. `LOCATION_COMPLETE` — Physical venue (`venue_id` or `venueName + city`) for `IN_PERSON`, virtual URL/platform for `VIRTUAL`, both for `HYBRID`.
6. `VISIBILITY_VALID` — `PUBLIC`, `UNLISTED`, or `PRIVATE`.
7. `CAPACITY_VALID` — Unlimited (`null`) or `> 0`.
8. `REGISTRATION_WINDOW_VALID` — `reg_close_at > reg_open_at` when both are set.

Failing any check returns `422 Unprocessable Entity` listing every unmet requirement.

---

## 2. Publishing Controls & Preview Privacy

- **Publication Preview (`GET /:eventId/preview`):** Returns the exact sanitized public projection with `privateAccessNotes` stripped and `isPubliclyAccessible: false` while `DRAFT` or `PRIVATE`.
- **Publish Immediately (`POST /:eventId/publish`):** Supports optional `openRegistration: true` and detects republishing (`unpublished_at IS NOT NULL`) to emit `event.republished`.
- **Schedule Publication (`POST /:eventId/schedule-publish`):** Requires future `scheduledPublishAt`, passes pre-flight checks, and enqueues an idempotent delayed BullMQ job.
- **Unpublish (`POST /:eventId/unpublish`):** Transitions `PUBLISHED`/`SCHEDULED` → `DRAFT`, resets `registration_status = 'NOT_OPEN'`, and blocks with `409 Conflict` if active confirmed attendees exist in `event_attendees`.
- **Cancellation (`POST /:eventId/cancel`):** Requires `events.publish`, non-empty `reason` (5+ chars), and `confirmCancellation: true`. Immediately forces `registration_status = 'CLOSED'`, records `cancelled_at` & `cancel_reason`, emits `event.cancelled` with `automaticRefundsIssued: false` (never triggers automatic refunds outside the dedicated payment workflow).
