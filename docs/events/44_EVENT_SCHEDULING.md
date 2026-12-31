# PROMPT 044 — Event Scheduling Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Multi-Day & Midnight-Spanning Schedule Engine

Implemented in `backend/src/events/timezone.ts` and `backend/src/events/session-service.ts` (`GET /api/v1/tenants/current/events/:eventId/schedule`):

- **Calendar Day Decomposition (`getEventCalendarDays`):** Partitions any event `[start_at, end_at]` into ordered `YYYY-MM-DD` day buckets in the event's IANA timezone, handling single-day, multi-day, midnight-spanning (e.g. 23:00 → 02:00 next day), and DST-transition spans without relying on the server's local timezone.
- **Setup & Breakdown Windows:** Migration `0014` adds optional `setup_start_at` and `breakdown_end_at` (`TIMESTAMPTZ(3)`) on `events`.
- **Frontend Schedule Builder (`/events/[eventId]/schedule`):** Displays day-by-day tabs (`All Days` or individual calendar days) with exact UTC offset badges, room selector, inline session creation, and live conflict feedback.
