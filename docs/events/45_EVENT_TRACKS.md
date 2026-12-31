# PROMPT 045 — Event Tracks Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Data Model & Isolation

Extends `event_tracks` (`03_events.prisma`, Migration `0015`) under PostgreSQL 18 `FORCE ROW LEVEL SECURITY` with composite FK `(tenant_id, event_id) -> events(tenant_id, id)`:

- **Fields:** `id`, `tenant_id`, `workspace_id`, `event_id`, `slug` (`CITEXT`, unique per event), `name`, `description`, `color_hex` (`#RRGGBB`), `status` (`ACTIVE`/`ARCHIVED`), `sort_order`, `created_at`, `updated_at`.
- **Cross-Event Protection:** `SessionService` validates that any `trackId` assigned to a session belongs to the exact same `(tenant_id, event_id)` (`404` on mismatch).
- **UI:** Tracks tab inside `/events/[eventId]/agenda` (`EventAgendaBuilderView.tsx`) with color swatch picker and instant session track assignment.
