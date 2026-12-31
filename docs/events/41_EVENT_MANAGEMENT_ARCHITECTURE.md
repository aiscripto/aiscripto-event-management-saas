# PROMPT 041 — Event Management Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prompt:** 041 of 168 (Architecture & Domain Model)  
**Date:** 2026-12-31  
**Prerequisites Verified:** Prompts 001–040 (PostgreSQL 18 + Prisma 7.10.1 `03_events.prisma` baseline, Auth/MFA/Sessions, Multi-Tenancy & `FORCE RLS`, Organization Management, Settings, Memberships, Teams/Invitations, RBAC, Workspace Switching, and Prompt 040 Security Audit — 0 unresolved Critical/High issues).

---

## 1. Repository Inspection & Existing Baseline

Before designing Batch 05, the actual repository was inspected:

- **Existing Database Foundation (`backend/database/prisma/schema/03_events.prisma`):** 13 event-domain tables are **already provisioned** in PostgreSQL 18 with `FORCE ROW LEVEL SECURITY`, composite `(tenant_id, id)` foreign keys, `updated_at` triggers, GIN search indexes, and immutable audit triggers:
  - `event_categories`, `venues`, `events`, `event_category_links`, `event_settings`, `event_tracks`, `event_sessions`, `event_speakers`, `event_session_speakers`, `event_sponsors`, `event_collaborators`, `event_templates`, and `event_status_history`.
  - Existing constraints verified: `chk_events_date_range (end_at > start_at)` and `chk_events_capacity_nonneg (capacity IS NULL OR capacity >= 0)`.
- **Existing Backend Modules (`backend/src/`):** `auth/`, `tenancy/`, `database/`, `cache/`, `email/`, `errors/`, `health/`, `logging/`, `middleware/`, `queue/`, `storage/`. No `backend/src/events/` module exists yet — Batch 05 introduces `backend/src/events/` cleanly as a peer bounded context reusing `tenancy/` guards, `withTenantContext()`, `RESOURCE_POLICY_MATRIX`, and `isolation.ts`.
- **Existing RBAC & Ownership Classification:**
  - `backend/src/tenancy/entity-classification.ts` already classifies `03_events.prisma` as `ORGANIZATION_OWNED` with `PUBLIC_CONTROLLED` read projection (`events.status = 'PUBLISHED' AND events.visibility = 'PUBLIC'`).
  - `backend/src/tenancy/rbac-catalog.ts` already defines `events.read`, `events.write`, and `events.publish` assigned across `ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER`, `STAFF`, and `VIEWER`.
- **Existing Frontend Foundation (`frontend/src/`):** Next.js 16.5.3 App Router with `TenantContext`, `OrganizationSelector`, `/workspace`, and `/organizations/*`. No `/events/*` or `/e/[orgSlug]/[eventSlug]` routes exist yet.

---

## 2. Architectural Principles & Reuse Decisions

1. **Zero Architecture Duplication:** Reuse Express 4 API factory (`backend/src/app.ts`), Prisma 7.10.1 + `withTenantContext()` (`FORCE RLS`), `authGuards.requireAuth`, `tenantGuards.requireTenantContext`, `tenantGuards.requireResourcePolicy()`, RFC 7807 error classes, Zod `.strict()` validation, Pino structured logging, and `org_audit_logs` + `event_status_history`.
2. **Modular Monolith Bounded Context (`backend/src/events/`):**
   - `constants.ts` — Event types, delivery formats, lifecycle states, registration states, visibility levels, and transition maps.
   - `schemas.ts` — Strict Zod validation schemas for events, venues, rooms, sessions, tracks, speakers, sponsors, settings, registration configs, and capacity/waitlists.
   - `repository.ts` — Tenant-scoped PostgreSQL data access executing exclusively inside `withTenantContext()`.
   - `service.ts` — Core event aggregate orchestration, slug uniqueness, optimistic concurrency (`lock_version`), and lifecycle state machine.
   - `venue-service.ts` — Physical, virtual, and hybrid venue + room management and conflict validation.
   - `schedule-service.ts` — Sessions, tracks, speakers, sponsors, agenda assembly, and room/speaker/time conflict detection.
   - `registration-config-service.ts` — Registration windows, rules, capacity, availability calculation, and waitlist policies.
   - `public-service.ts` — Controlled public event projections & discovery using `SECURITY DEFINER` read-only projection helpers (zero private credentials or internal metadata leakage).
   - `routes.ts` — Authenticated tenant routes (`/api/v1/tenants/current/events/*`, `/api/v1/tenants/current/venues/*`) + public discovery routes (`/api/v1/public/events/*`).
3. **Additive-Only Schema Evolution:** Preserve all 13 existing tables and data from `03_events.prisma`. Only add targeted, reversible migrations (starting at migration `0012`) for missing enterprise attributes (`event_type`, `summary`, `tags`, `registration_status`, `venue_rooms`, encrypted virtual access credentials, and public lookup helpers).

---

## 3. Product Scope & Supported Capabilities

### A. Supported Event Types (`event_type`)
`CONFERENCE`, `CORPORATE`, `SEMINAR`, `WORKSHOP`, `WEBINAR`, `TRAINING`, `TRADE_SHOW`, `EXHIBITION`, `NETWORKING`, `COMMUNITY`, `PRODUCT_LAUNCH`, `FUNDRAISING`, `HYBRID_SUMMIT`, `PRIVATE_GATHERING`, `CUSTOM`.

### B. Supported Delivery Formats (`event_format`)
- `IN_PERSON` — Requires physical venue/address before publishing.
- `VIRTUAL` — Requires virtual platform/join metadata before publishing; private passcodes/host keys stored encrypted and withheld from public projections.
- `HYBRID` — Requires both physical venue and virtual delivery configuration.

### C. Event Visibility (`visibility`)
- `PUBLIC` — Discoverable via public event catalog and accessible by slug when `status` is published/active.
- `UNLISTED` — Accessible via direct slug URL, excluded from public directory listings and search engine indexing (`noindex`).
- `PRIVATE` — Requires invitation token, access code, or authenticated organization membership; never returned by public discovery endpoints.

---

## 4. High-Level Component Architecture

```mermaid
flowchart LR
  UI["Next.js 16.5 Event Studio & Public Pages"] --> BFF["Next.js BFF /api/v1/*"]
  BFF --> AUTH["Auth & Tenant Guards (Prompts 026-039)"]
  AUTH --> RBAC["Resource Policy + Event Collaborator Evaluator"]
  RBAC --> EV_SVC["Event Core & Lifecycle Service"]
  RBAC --> VN_SVC["Venue & Room Service"]
  RBAC --> SC_SVC["Schedule, Tracks, Speakers & Agenda Service"]
  RBAC --> RC_SVC["Registration Config, Capacity & Waitlist Service"]
  UI --> PUB["Public Event Discovery & Page API"]
  PUB --> PUB_SVC["Public Event Projection Service (Read-Only)"]
  EV_SVC & VN_SVC & SC_SVC & RC_SVC --> RLS["withTenantContext() -> PG 18 FORCE RLS"]
  PUB_SVC --> SECDEF["SECURITY DEFINER Public Event Lookup"]
  RLS & SECDEF --> PG[("PostgreSQL 18 (03_events.prisma)")]
  EV_SVC --> AUDIT["event_status_history + org_audit_logs"]
  EV_SVC --> EVENTS["Domain Events -> BullMQ / Cache Invalidation"]
```

---

## 5. Timezone & Scheduling Architecture

1. **Storage Strategy (Approved Prompt 023/024 Standard):** All timestamps (`start_at`, `end_at`, `reg_open_at`, `reg_close_at`, `published_at`, `scheduled_publish_at`) are stored in PostgreSQL as `TIMESTAMPTZ(3)` (UTC instant with millisecond precision).
2. **Timezone Inheritance Hierarchy:**
   - Organization default timezone (`organization_settings.localization.timezone`, fallback `UTC`).
   - Event timezone (`events.timezone`, validated IANA timezone string, defaults to organization timezone at creation).
   - Venue timezone (`venues.timezone`, validated IANA string; physical venues default to event timezone, virtual events display in attendee local timezone with event timezone anchor).
   - Session times are stored as `TIMESTAMPTZ(3)` instants and rendered in the event's IANA timezone (with optional attendee local-time toggle in UI).
3. **DST Safety:** Because instants are stored in UTC and converted via IANA zone rules (`Intl.DateTimeFormat` / Luxon/Temporal-safe IANA conversion), spring-forward/fall-back transitions never corrupt stored instants. Multi-day sessions are validated against `[event.start_at, event.end_at]`.
4. **Validation Rules:**
   - `end_at > start_at` (enforced both in Zod and PostgreSQL `chk_events_date_range`).
   - `reg_close_at > reg_open_at` when both are set; `reg_close_at <= end_at` (configurable override for late on-site registration).
   - Session `start_at >= event.start_at` and `end_at <= event.end_at` (with explicit warning/validation if event dates shrink below existing sessions).

---

## 6. Batch 05 Implementation Sequence (Prompts 042–050)

| Prompt | Scope | Key Migration / Deliverable |
|---|---|---|
| **042** | Event Creation & Management | Migration `0012` (event profile/type/summary/tags/registration_status columns), Event CRUD API, Event List + Creation Wizard + Overview UI |
| **043** | Event Lifecycle & Publishing | Migration `0013` (scheduled_publish_at, cancel/archive metadata), Lifecycle State Machine, Publish Pre-Flight Checklist, `event_status_history` audit, Publishing UI |
| **044** | Event Scheduling, Sessions & Venues | Migration `0014` (`venue_rooms` + `event_sessions.room_id` + encrypted virtual credentials), Venue/Room & Session CRUD + conflict detection, Schedule Builder UI |
| **045** | Event Tracks, Speakers & Agenda | Track, Speaker, Sponsor CRUD, Session-Speaker assignments, Multi-day Agenda API & UI |
| **046** | Event Registration Configuration | Registration windows, rules, approval/access modes, custom registration fields link (`registration_form_id`), Registration Config UI |
| **047** | Event Capacity, Availability & Waitlists | Real-time capacity calculation, overbooking/waitlist policy, waitlist queue management, Capacity & Availability UI |
| **048** | Event Public Pages & Discovery | Migration `0015` (`fn_lookup_public_event_by_slug` + public discovery function), Public Event Pages `/e/[orgSlug]/[eventSlug]`, Public Directory, SEO/OG metadata |
| **049** | Event Management Dashboard & Operations | Event Operational Dashboard, KPIs, readiness checklist, schedule timeline, collaborator access UI |
| **050** | Event Security, Testing & Validation | Comprehensive multi-tenant event security audit, BOLA/BFLA/visibility/credential-leak tests, live PG 18 regression suite, Batch 05 readiness gate |
