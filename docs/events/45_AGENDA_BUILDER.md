# PROMPT 045 — Agenda Builder & Public Agenda Presentation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Date:** 2026-12-31

---

## 1. Administrative Agenda Builder (`/events/[eventId]/agenda`)

- Combines **Agenda**, **Tracks**, and **Speakers** tabs in one cohesive Next.js workspace (`EventAgendaBuilderView.tsx`).
- Hydrates multi-day event calendar days (`getEventCalendarDays` in event IANA timezone) with ordered sessions (`start_at ASC, sort_order ASC`), track color pills, assigned rooms, and assigned speakers.
- Supports inline track assignment (`PATCH /sessions/:sessionId`), inline speaker assignment (`PUT /sessions/:sessionId/speakers`), and track filtering (`?trackId=...`).

## 2. Public Agenda Projection (`GET /api/v1/public/events/:orgSlug/:eventSlug/agenda`)

- Backed by read-only `SECURITY DEFINER` function `public.fn_lookup_public_event_for_agenda(p_org_slug, p_event_slug)`:
  - Strictly enforces `tenants.status IN ('ACTIVE','TRIAL')`, `events.status IN ('PUBLISHED','ONGOING','COMPLETED')`, `events.visibility IN ('PUBLIC','UNLISTED')`, and `events.deleted_at IS NULL`.
  - Draft or private events return `404 Not Found`.
  - Returns only `PublicSpeakerProjection` fields — stripping `privateEmail`, `privateNotes`, and encrypted virtual credentials.
