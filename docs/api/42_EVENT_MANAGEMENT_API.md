# PROMPT 042 — Event Creation & Management API Reference

**Base Path:** `/api/v1/tenants/current/events`  
**Auth Headers:** `Authorization: Bearer <accessToken>` + `X-Tenant-Id: <tenantUuid>`  
**Date:** 2026-12-31

---

## Endpoints Implemented

| Method | Path | Policy (`domain`, `action`) | Description |
|---|---|---|---|
| `GET` | `/categories` | `('event', 'read')` | List tenant-scoped event categories. |
| `POST` | `/categories` | `('event', 'create')` | Create an event category with unique slug per tenant. |
| `GET` | `/slug-availability` | `('event', 'read')` | Validate and check event slug availability (`?slug=...&excludeEventId=...`). |
| `POST` | `/media` | `('event', 'update')` | Upload PNG/JPEG/WebP cover banner, logo, or gallery image (max 5 MiB, magic-byte verified, stored in `ObjectStoragePort` + `file_objects`). |
| `GET` | `/media/:fileId` | `('event', 'read')` | Download tenant-owned event media (`404` on foreign tenant UUID). |
| `GET` | `/` | `('event', 'read')` | List/search/filter/paginate events (`q`, `status`, `registrationStatus`, `eventFormat`, `eventType`, `visibility`, `categoryId`, `includeArchived`, `sortBy`, `sortDir`, `limit`, `offset`). |
| `POST` | `/` | `('event', 'create')` | Create draft event + `event_settings` + `event_category_links` + `event_status_history` + `org_audit_logs`. |
| `GET` | `/:eventId` | `('event', 'read')` | Retrieve event details (`404` if missing or foreign tenant). |
| `PATCH` | `/:eventId` | `('event', 'update')` | Update event fields with optional `expectedLockVersion` (`409` on stale version, `409` on duplicate slug). |
| `POST` | `/:eventId/archive` | `('event', 'archive')` | Archive event (`status = ARCHIVED`, `registration_status = CLOSED`) + immutable history. |
| `POST` | `/:eventId/restore` | `('event', 'update')` | Restore `ARCHIVED` event back to `DRAFT` + immutable history. |
| `DELETE` | `/:eventId` | `('event', 'delete')` | Soft-delete `DRAFT` or `ARCHIVED` event (`409` if active/published). |

## Security & Validation Enforced

- All JSON payloads validated with Zod `.strict()` (`422` on mass-assignment keys like `tenantId`, `status`, `createdByUserId`).
- `endAt > startAt` and `regCloseAt > regOpenAt` enforced in both Zod and PostgreSQL `CHECK` constraints.
- `descriptionHtml` sanitized server-side before storage.
- Referenced `venueId`, `categoryIds`, `bannerFileId`, `logoFileId`, and `galleryFileIds` verified for active tenant ownership (`404` on foreign tenant UUIDs).
