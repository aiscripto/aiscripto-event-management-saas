# PROMPT 041 — Event Domain Model (Domain-Driven Design)

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Bounded Context Definition

The **Event Management Bounded Context (`backend/src/events/`)** owns the full lifecycle of an organization's events—from creation, categorization, venue/room setup, scheduling, tracks, speakers, sponsors, agenda assembly, registration configuration, capacity/waitlist policy, and publishing to controlled public discovery.

**Explicit Non-Responsibilities (Delegated to Peer Contexts):**
- **Identity & Tenancy:** Owned by `auth/` and `tenancy/`.
- **Form Schemas & Submissions:** Owned by Batch 06 (`forms/`); events hold a composite FK `registration_form_id`.
- **Ticket Inventory, Orders & Payments:** Owned by Batch 07 & Batch 10 (`ticketing/`, `payments/`); events own top-level capacity, registration window, and waitlist rules.
- **Attendee Check-In & Badges:** Owned by Batch 07 (`attendees/`).
- **Workflow Execution & AI Agents:** Owned by Batch 08–10 (`workflows/`, `ai/`); events emit typed domain events that workflows and AI assistants subscribe to.

---

## 2. Aggregate Roots & Entity Evaluation

To avoid unnecessary database fragmentation while preserving clean transaction boundaries, the 18 candidate concepts from Prompt 041 are mapped onto **3 Aggregate Roots**, **2 Supporting Aggregates**, and **Embedded Value Objects / Configuration Records**:

### Aggregate 1: `Event` (Primary Aggregate Root)
- **Table:** `events`
- **Owned Child Entities (Transactionally Consistent with Event):**
  - `EventSettings` (`event_settings`, 1:1) — Consolidates operational flags, waitlist/transfer/cancellation rules, check-in mode, AI support toggle, and **EventRegistrationConfiguration** (embedded structured JSONB + typed columns on `events` / `event_settings` rather than creating a separate fragmented 1:1 table).
  - `EventPublication` — Modeled as first-class lifecycle columns on `events` (`status`, `registration_status`, `visibility`, `published_at`, `scheduled_publish_at`) + immutable `EventStatusHistory` (`event_status_history`) audit log with pre-flight `checklist_snapshot_jsonb`.
  - `EventCapacity` — Modeled via `events.capacity` + `event_settings.allow_waitlist` + real-time availability projection service (combining `events.capacity`, active reservations, and `waitlist_entries`).
  - `EventCollaborator` (`event_collaborators`) — Event-scoped operational team assignments (granting specific org members event-level roles without elevating org-wide permissions).
  - `EventCategoryLink` (`event_category_links`) — Many-to-many link to `EventCategory`.
  - `EventTag` — Modeled as normalized `tags text[]` array with GIN index on `events` (avoids unnecessary join-table fragmentation for simple keyword tags).
  - `EventMedia` — Modeled via `banner_file_id` + `branding_jsonb` referencing tenant-scoped `file_assets` (Batch 06 / `storage/`).

### Aggregate 2: `Venue` (Reusable Organization/Workspace Aggregate)
- **Table:** `venues`
- **Why Separate:** Venues are reusable across multiple events within a workspace (e.g., an organization's headquarters, convention center, or corporate Zoom/Teams webinar account).
- **Owned Child Entity:**
  - `VenueRoom` (`venue_rooms`, added in Prompt 044) — Physical rooms/halls/stages inside a venue with room-specific capacity, floor/building info, AV/accessibility metadata, and conflict-checking identity.
- **Value Objects:**
  - `PhysicalAddress` (`address_jsonb`: street1, street2, city, stateRegion, postalCode, countryCode, instructions) + `GeoCoordinates` (`geo_lat`, `geo_lng`).
  - `VirtualLocationConfig` (`virtual_platform_meta_jsonb`: provider, publicLobbyNote, streamType) + encrypted `virtual_access_secret_encrypted` (passcodes, host keys, private join links — never returned in public projections).

### Aggregate 3: `EventSchedule` / `EventAgenda` (Composed Sub-Aggregate under `Event`)
- **Entities:**
  - `EventTrack` (`event_tracks`) — Logical groupings (e.g., "Engineering", "Keynotes") with color and sort order.
  - `EventSession` (`event_sessions`) — Individual time-slotted talks, workshops, panels, breaks, or keynotes referencing `event_id`, optional `track_id`, optional `venue_id`/`room_id`, `start_at`, `end_at`, `capacity`, `allow_waitlist`, and `ce_credits`.
  - `EventSpeaker` (`event_speakers`) + `EventSessionSpeaker` (`event_session_speakers`) — Speaker profiles (optionally linked to `crm_contacts`) and their per-session roles (`KEYNOTE`, `SPEAKER`, `MODERATOR`, `PANELIST`, `HOST`).
  - `EventSponsor` (`event_sponsors`) — Tiered sponsor profiles (optionally linked to `crm_companies`) with booth numbers and visibility flags.
- **`EventAgenda` (Read Model / Projection):** Not a separate table; assembled dynamically by `ScheduleService.getAgenda()` grouping `event_sessions` by event-timezone calendar day, track, and start time, hydrated with speakers and room details.

### Supporting Reference Entities
- `EventCategory` (`event_categories`) — Tenant-scoped hierarchical taxonomy (`parent_id`).
- `EventTemplate` (`event_templates`) — Hybrid global (`tenant_id IS NULL`) and tenant-scoped reusable event blueprints (`blueprint_jsonb`).
- `EventAuditLog` — Dual-recorded: lifecycle transitions in immutable `event_status_history` + all administrative mutations in immutable `org_audit_logs` (`target_type = 'EVENT' | 'VENUE' | 'EVENT_SESSION' | ...`).

---

## 3. Domain Services & Invariants

| Domain Service | Key Invariants Enforced |
|---|---|
| `EventService` | Slug unique per tenant (among non-deleted events); `end_at > start_at`; optimistic concurrency via `lock_version`; cannot publish without passing pre-flight checklist; cannot hard-delete published events with active registrations. |
| `EventLifecycleService` | Strict finite state machine transitions for `status` and `registration_status`; records immutable `event_status_history` on every transition; scheduled timestamps are evaluated by a verified transition worker rather than assumed. |
| `VenueService` | Physical venues require address; virtual venues isolate private credentials; room capacity cannot exceed parent venue `max_capacity` (warning/guard); cannot delete a venue actively referenced by a published/ongoing event. |
| `ScheduleService` | Session `[start_at, end_at]` must lie within parent event `[start_at, end_at]`; detects overlapping sessions in the same physical `room_id` (hard conflict or explicit override flag) and double-booked `speaker_id` across concurrent sessions (conflict warning/error). |
| `RegistrationConfigService` | `reg_open_at < reg_close_at`; `capacity >= 0` when set; enforces waitlist eligibility and availability calculation (`remaining = max(0, capacity - confirmedCount - activeHolds)`). |

---

## 4. Domain Events Emitted

Every state-changing operation emits a tenant-scoped domain event (propagated with `tenantId`, `workspaceId`, `eventId`, `actorUserId`, `correlationId`):

- `event.created`, `event.updated`, `event.archived`, `event.deleted`
- `event.published`, `event.unpublished`, `event.cancelled`, `event.completed`
- `event.registration.opened`, `event.registration.closed`
- `event.capacity.threshold_reached`, `event.capacity.sold_out`
- `event.session.created`, `event.session.updated`, `event.session.cancelled`
- `event.venue.updated`

These events power cache invalidation immediately in Batch 05 and connect cleanly to the Workflow Engine (Batch 08), Notifications/CRM (Batch 12), and Analytics (Batch 13).
