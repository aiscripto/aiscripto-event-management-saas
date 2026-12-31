# PROMPT 045 — Event Program API Reference (Tracks, Speakers & Agenda)

**Date:** 2026-12-31

---

## Authenticated Tenant Endpoints

| Method | Endpoint | Policy | Description |
|---|---|---|---|
| `GET` / `POST` | `/api/v1/tenants/current/events/:eventId/tracks` | `event:read` / `event:update` | List or create event tracks. |
| `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/tracks/:trackId` | `event:update` | Update or delete an event track. |
| `GET` / `POST` | `/api/v1/tenants/current/speakers` | `event:read` / `event:create` | List or create reusable org speaker profiles. |
| `PATCH` | `/api/v1/tenants/current/speakers/:profileId` | `event:update` | Update reusable org speaker profile. |
| `GET` / `POST` | `/api/v1/tenants/current/events/:eventId/speakers` | `event:read` / `event:update` | List or attach speaker (reusable `speakerProfileId` or inline) to an event. |
| `PATCH` / `DELETE` | `/api/v1/tenants/current/events/:eventId/speakers/:speakerId` | `event:update` | Update or remove event speaker. |
| `PUT` | `/api/v1/tenants/current/events/:eventId/sessions/:sessionId/speakers` | `event:update` | Replace & order session speaker assignments (rejects cross-event speakers `404`). |
| `GET` | `/api/v1/tenants/current/events/:eventId/agenda` | `event:read` | Assembled multi-day admin agenda (`?trackId=...`). |

## Public Read-Only Endpoint

| Method | Endpoint | Visibility Gate | Description |
|---|---|---|---|
| `GET` | `/api/v1/public/events/:orgSlug/:eventSlug/agenda` | `PUBLISHED`/`ONGOING`/`COMPLETED` + `PUBLIC`/`UNLISTED` | Public agenda projection with private speaker fields stripped (`404` for drafts/private events). |
