# PROMPT 041 — Event Management API Specification

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Conventions:** Express 4 REST `/api/v1/*`, JSON envelope `{ data, meta: { correlationId, apiVersion } }`, RFC 7807 Problem Details errors, Zod `.strict()` payload validation, keyset/cursor pagination, `Authorization: Bearer <token>` + `X-Tenant-Id: <uuid>`.  
**Date:** 2026-12-31

---

## 1. Authenticated Tenant Event Endpoints (`/api/v1/tenants/current/events`)

All routes below enforce `requireAuth` -> `requireTenantContext` -> `requireResourcePolicy('event', action)` (with event-collaborator check where applicable).

### A. Event Core CRUD (Prompt 042)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/tenants/current/events` | `events.read` | List/search events with filters (`status`, `registrationStatus`, `eventFormat`, `eventType`, `visibility`, `categoryId`, `from`, `to`, `q`, `includeArchived`), sort (`startAt`, `createdAt`, `title`), and keyset pagination (`cursor`, `limit`). |
| `POST` | `/api/v1/tenants/current/events` | `events.write` | Create a new event in `DRAFT` status + initialize 1:1 `event_settings` + initial `event_status_history` entry in a single `withTenantContext` transaction. |
| `GET` | `/api/v1/tenants/current/events/slug-availability` | `events.read` | Validate & check event slug availability within the active tenant (`?slug=...&excludeEventId=...`). |
| `GET` | `/api/v1/tenants/current/events/:eventId` | `events.read` | Retrieve full event detail, settings, venue summary, categories, and availability summary (`404` if foreign tenant or missing). |
| `PATCH` | `/api/v1/tenants/current/events/:eventId` | `events.write` | Update event details with optimistic concurrency (`expectedLockVersion`, returns `409 Conflict` on mismatch). |
| `DELETE` | `/api/v1/tenants/current/events/:eventId` | `events.write` | Soft-delete `DRAFT` event (`deleted_at = NOW()`). Published/completed events with registrations cannot be deleted (must be cancelled/archived; returns `409`). |

### B. Event Lifecycle & Publishing (Prompt 043)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/tenants/current/events/:eventId/publish-checklist` | `events.read` | Evaluate pre-flight publish readiness (returns `{ ready, checks: [{ code, passed, message }] }`). |
| `POST` | `/api/v1/tenants/current/events/:eventId/publish` | `events.publish` | Transition `DRAFT`/`SCHEDULED` -> `PUBLISHED` (fails `422` if checklist fails). |
| `POST` | `/api/v1/tenants/current/events/:eventId/schedule-publish` | `events.publish` | Transition `DRAFT` -> `SCHEDULED` with future `scheduledPublishAt`. |
| `POST` | `/api/v1/tenants/current/events/:eventId/unpublish` | `events.publish` | Transition `PUBLISHED`/`SCHEDULED` -> `DRAFT` (only if 0 confirmed registrations). |
| `POST` | `/api/v1/tenants/current/events/:eventId/status` | `events.write` / `events.publish` | Explicit lifecycle transition (`ONGOING`, `COMPLETED`, `CANCELLED`, `ARCHIVED`, `RESTORE`) with required `reason` for `CANCELLED`. |
| `GET` | `/api/v1/tenants/current/events/:eventId/status-history` | `events.read` | Retrieve immutable `event_status_history` timeline. |

### C. Event Settings, Registration Config, Capacity & Waitlists (Prompts 046–047)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` / `PATCH` | `/api/v1/tenants/current/events/:eventId/settings` | `events.read` / `events.write` | Read/update `event_settings` (waitlist, transfer, cancellation, refund policy, check-in mode, AI support). |
| `GET` / `PATCH` | `/api/v1/tenants/current/events/:eventId/registration-config` | `events.read` / `events.write` | Read/update registration window (`regOpenAt`, `regCloseAt`), `registrationStatus`, `registrationFormId`, approval mode, and access-code settings. |
| `GET` | `/api/v1/tenants/current/events/:eventId/capacity` | `events.read` | Real-time capacity & availability snapshot (`capacity`, `confirmed`, `reserved`, `remaining`, `waitlistCount`, `registrationStatus`). |
| `GET` / `POST` / `PATCH` | `/api/v1/tenants/current/events/:eventId/waitlist` | `events.read` / `events.write` | Manage event waitlist entries, promotion offers, and expirations. |

### D. Venues & Rooms (Prompt 044)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` / `POST` | `/api/v1/tenants/current/venues` | `events.read` / `events.write` | List/search workspace venues or create a physical/virtual/hybrid venue. |
| `GET` / `PATCH` / `DELETE` | `/api/v1/tenants/current/venues/:venueId` | `events.read` / `events.write` | Manage venue details (delete blocked `409` if linked to active/published event). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/tenants/current/venues/:venueId/rooms[/:roomId]` | `events.read` / `events.write` | Manage rooms/spaces inside a venue. |

### E. Tracks, Sessions, Speakers, Sponsors & Agenda (Prompts 044–045)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/tracks[/:trackId]` | `events.read` / `events.write` | Manage event tracks. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/sessions[/:sessionId]` | `events.read` / `events.write` | Manage sessions with automatic room & speaker time-conflict detection (`409` with conflict details unless explicitly allowed). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/speakers[/:speakerId]` | `events.read` / `events.write` | Manage event speakers & assign to sessions (`PUT .../sessions/:sessionId/speakers`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/sponsors[/:sponsorId]` | `events.read` / `events.write` | Manage event sponsors. |
| `GET` | `/api/v1/tenants/current/events/:eventId/agenda` | `events.read` | Assembled multi-day agenda grouped by event-timezone day, track, and start time. |

### F. Event Operational Dashboard & Collaborators (Prompt 049)
| Method | Endpoint | Permission | Description |
|---|---|---|---|
| `GET` | `/api/v1/tenants/current/events/:eventId/dashboard` | `events.read` | Operational KPIs (capacity utilization, session/speaker/venue counts, publish readiness, recent audit activity). |
| `GET` / `POST` / `DELETE` | `/api/v1/tenants/current/events/:eventId/collaborators[/:userId]` | `events.read` / `events.write` | Assign/remove existing active organization members as event-scoped collaborators. |

---

## 2. Public Event Pages & Discovery API (`/api/v1/public/events`, Prompt 048)

All public routes are **read-only**, enforce IP sliding-window rate limiting, return `Cache-Control: public, max-age=30, stale-while-revalidate=60` (or `no-store` for unlisted/access-code events), and strip all sensitive/internal fields:

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/v1/public/events` | Public (rate-limited) | Discover `PUBLIC` + `PUBLISHED`/`ONGOING` events with search, category, format, and date filters. |
| `GET` | `/api/v1/public/events/:orgSlug/:eventSlug` | Public / Unlisted | Retrieve safe public event projection, venue public address, tracks, speakers, visible sponsors, and published agenda. |
| `POST` | `/api/v1/public/events/:orgSlug/:eventSlug/verify-access` | Rate-limited | Verify access code for `PRIVATE` events without exposing private details on failure (`403`). |

---

## 3. Standard Error Codes

- `400 Bad Request` — Invalid query/path syntax or invalid IANA timezone.
- `401 Unauthorized` — Missing/expired Bearer session.
- `403 Forbidden` — Missing RBAC permission, suspended member/tenant, or private event access denied.
- `404 Not Found` — Missing resource **or** cross-tenant UUID mismatch (anti-enumeration).
- `409 Conflict` — Duplicate event slug, optimistic `lock_version` conflict, invalid lifecycle state transition, or room/speaker schedule conflict.
- `422 Unprocessable Entity` — Zod `.strict()` schema violation or failed publish pre-flight checklist.
- `429 Too Many Requests` — Public discovery or private access-code brute-force rate limit triggered.
