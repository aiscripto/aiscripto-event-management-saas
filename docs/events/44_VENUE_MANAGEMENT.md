# PROMPT 044 — Venue & Room Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management  
**Migration:** `20261231001400_venue_rooms_and_session_scheduling`  
**Date:** 2026-12-31

---

## 1. Organization-Scoped Reusable Venues (`venues`)

- **Venue Types:** `PHYSICAL`, `VIRTUAL`, `HYBRID`.
- **Capabilities:** Name, slug, description, structured `address_jsonb` (street, city, stateRegion, postalCode, country, instructions), `contact_jsonb`, IANA `timezone`, `max_capacity`, `image_file_id`, `accessibility_notes`, `virtual_platform_meta_jsonb`, and `status` (`ACTIVE`/`ARCHIVED`).
- **Virtual Credential Security:** Optional `privateAccessSecret` is encrypted at rest using AES-256-GCM bound to AAD (`tenantId:venueId`) in `virtual_access_secret_encrypted` and **never** returned in API responses (responses expose only boolean `hasPrivateVirtualAccess`).
- **Historical Preservation:** Archiving a venue is blocked (`409 Conflict`) if referenced by an active `PUBLISHED`, `ONGOING`, or `SCHEDULED` event, and soft-archiving preserves all historical event references.

## 2. Venue Rooms & Spaces (`venue_rooms`)

- Dedicated `venue_rooms` table under PostgreSQL 18 `FORCE ROW LEVEL SECURITY` with composite FK `(tenant_id, venue_id) -> venues(tenant_id, id)` and `UNIQUE (tenant_id, venue_id, name)`.
- Fields: `name`, `code`, `description`, `floor`, `capacity`, `room_type`, `status` (`ACTIVE`/`MAINTENANCE`/`ARCHIVED`), `accessibility_notes`, `amenities_jsonb`.
- Enforces `room.capacity <= venue.max_capacity` when both are set (`422 ValidationError`).
- **Endpoints:** `GET/POST /api/v1/tenants/current/venues`, `GET/PATCH/POST(archive) /venues/:venueId`, `GET/POST /venues/:venueId/rooms`, `PATCH/POST(archive) /venues/:venueId/rooms/:roomId`.
- **Frontend UI:** `/venues` (`VenuesManagerView.tsx`).
