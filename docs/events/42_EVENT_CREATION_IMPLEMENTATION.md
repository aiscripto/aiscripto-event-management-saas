# PROMPT 042 — Event Creation & Management Implementation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Database Migration (`0012`)

Applied `backend/database/migrations/20261231001200_event_creation_and_profile_fields/migration.sql` to live PostgreSQL 18 (`event_saas_dev`), extending the existing `events` table (`03_events.prisma`) without altering existing `FORCE ROW LEVEL SECURITY` policies or composite foreign keys:

- **Additive Columns:** `event_type`, `summary`, `tags` (`TEXT[]`), `registration_status`, `branding_jsonb`, `organizer_meta_jsonb`, `location_details_jsonb`, `archived_at`.
- **Integrity `CHECK` Constraints:** `chk_events_status`, `chk_events_reg_status`, `chk_events_format`, `chk_events_visibility`, `chk_events_reg_window`.
- **Indexes:** `idx_events_tags_gin` (GIN on `tags`) and `idx_events_tenant_reg_status`.

---

## 2. Backend Module (`backend/src/events/`)

| File | Responsibility |
|---|---|
| `constants.ts` | 15 event types, 3 delivery formats (`IN_PERSON`, `VIRTUAL`, `HYBRID`), 7 lifecycle statuses, 5 registration statuses, reserved slugs, HTML XSS sanitizer, and binary PNG/JPEG/WebP magic-byte detector. |
| `schemas.ts` | Strict Zod `.strict()` schemas for create/update event, categories, archive/restore reason, and base64 image upload envelopes. |
| `service.ts` | Real PostgreSQL persistence inside `withTenantContext()` (`FORCE RLS`): atomic event + `event_settings` + `event_category_links` + `event_status_history` + `org_audit_logs` creation; optimistic concurrency (`lock_version`); archive/restore/soft-delete; and `ObjectStoragePort` + `file_objects` media management. |
| `routes.ts` | Express 4 router mounted at `/api/v1/tenants/current/events` enforcing `requireAuth`, `requireTenantContext`, and `requireResourcePolicy('event', action)`, with route-scoped 8 MB JSON limit on `/media`. |
| `index.ts` | Barrel exports wired into `backend/src/app.ts` and `backend/src/server.ts`. |

---

## 3. Frontend Implementation (`frontend/src/`)

- **`/events` (`EventsListView.tsx`):** Searchable, filterable (status, format, archived toggle), paginated event directory with `tenantScopeKey` isolation and permission-aware actions.
- **`/events/new` (`EventCreationWizardView.tsx`):** 7-step guided creation wizard (Basic Info, Type & Format, Date & Timezone, Location, Registration, Branding & Media, Review & Save) with per-tenant `sessionStorage` draft persistence, live slug availability checks, and real cover banner & logo uploads.
- **`/events/[eventId]` (`EventDetailView.tsx`):** Full event overview & editor with optimistic concurrency (`expectedLockVersion`), Archive/Restore/Delete controls, and automatic redirect to `/events` on organization switch.
- **Workspace Navigation (`UserWorkspaceView.tsx`):** Added permission-gated `Events` module card.
