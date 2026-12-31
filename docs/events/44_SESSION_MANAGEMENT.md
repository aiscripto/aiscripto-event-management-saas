# PROMPT 044 — Session Management & Conflict Validation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Implementation:** `backend/src/events/session-service.ts`  
**Date:** 2026-12-31

---

## 1. Session Endpoints

Mounted at `/api/v1/tenants/current/events/:eventId`:
- `GET /schedule` — Full multi-day calendar overview grouped by event-timezone `dateKey`.
- `GET /sessions` — Filtered session list (`roomId`, `trackId`, `dateKey`).
- `POST /sessions` — Create session with full placement & conflict validation.
- `PATCH /sessions/:sessionId` — Update/move session time or room with re-validation.
- `DELETE /sessions/:sessionId` — Remove session + audit log.

## 2. Conflict & Invariant Rules Enforced Server-Side

1. **Valid Time Range:** `endAt > startAt` (Zod + PostgreSQL `chk_event_sessions_date_range`).
2. **Event Window Containment:** Session `[startAt, endAt]` must fall within parent event `[event.start_at, event.end_at]` (`422`).
3. **Tenant & Event Ownership:** `venueId`, `roomId`, and `trackId` verified against `ctx.tenantId` (and `eventId` for tracks; `404` on foreign references).
4. **Room-Venue Consistency & Status:** `room.venue_id` must match `venueId` (`422`), and `room.status` must be `ACTIVE` (`409` if `MAINTENANCE`/`ARCHIVED`).
5. **Capacity Consistency:** `session.capacity <= room.capacity` when both are specified (`422`).
6. **Room Booking Conflict Detection:** Overlapping non-cancelled sessions in the **same `room_id`** (`start_at < newEnd AND end_at > newStart`) return `409 Conflict` listing conflicting titles unless `allowConflictOverride: true` is explicitly passed. Concurrent sessions in **different rooms** are allowed without restriction.
