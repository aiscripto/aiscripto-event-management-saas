# PROMPT 041 — Event Logical & Physical Data Model

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Baseline Schema:** `backend/database/prisma/schema/03_events.prisma` (Already deployed in PostgreSQL 18 via Prompt 025)  
**Date:** 2026-12-31

---

## 1. Multi-Tenant Data Integrity Guarantees

Every table in the Event Management domain adheres to the Prompt 024/031/033 PostgreSQL 18 standards:

1. **Mandatory `tenant_id UUID NOT NULL`** on every organization-owned event table (except hybrid `event_templates` where `tenant_id IS NULL` denotes platform-global read-only templates).
2. **PostgreSQL `FORCE ROW LEVEL SECURITY`** enforced on all 13 existing tables and every new table added in Batch 05 (`venue_rooms`), using `tenant_id = app.current_tenant_id()`.
3. **Composite Tenant Foreign Keys (`(tenant_id, parent_id) -> (tenant_id, id)`):** Makes cross-tenant foreign-key references mathematically impossible at the PostgreSQL engine level.
4. **Optimistic Concurrency:** `events.lock_version INTEGER NOT NULL DEFAULT 1` incremented on updates to prevent lost concurrent edits.
5. **Immutable Audit Trail:** `event_status_history` protected by PostgreSQL append-only triggers (denying `UPDATE`/`DELETE`), paired with `org_audit_logs`.

---

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
  WORKSPACES ||--o{ EVENTS : "contains"
  WORKSPACES ||--o{ VENUES : "owns"
  VENUES ||--o{ VENUE_ROOMS : "has rooms (M0014)"
  VENUES ||--o{ EVENTS : "hosts"
  EVENTS ||--|| EVENT_SETTINGS : "configured by"
  EVENTS ||--o{ EVENT_CATEGORY_LINKS : "tagged with"
  EVENT_CATEGORIES ||--o{ EVENT_CATEGORY_LINKS : "categorizes"
  EVENTS ||--o{ EVENT_TRACKS : "organizes"
  EVENTS ||--o{ EVENT_SESSIONS : "schedules"
  EVENT_TRACKS ||--o{ EVENT_SESSIONS : "groups"
  VENUES ||--o{ EVENT_SESSIONS : "located at"
  VENUE_ROOMS ||--o{ EVENT_SESSIONS : "assigned room"
  EVENTS ||--o{ EVENT_SPEAKERS : "features"
  EVENT_SESSIONS ||--o{ EVENT_SESSION_SPEAKERS : "presented by"
  EVENT_SPEAKERS ||--o{ EVENT_SESSION_SPEAKERS : "speaks at"
  EVENTS ||--o{ EVENT_SPONSORS : "sponsored by"
  EVENTS ||--o{ EVENT_COLLABORATORS : "managed by"
  EVENTS ||--o{ EVENT_STATUS_HISTORY : "audits transitions"
  EVENT_TEMPLATES ||--o{ EVENTS : "instantiates"
```

---

## 3. Core Tables & Additive Batch 05 Migrations

### A. `events` (Existing in `03_events.prisma` + Additive Migration `0012` / `0013`)
- **Primary Key:** `id UUID` (UUIDv7 generated in application)
- **Tenant & Workspace Scope:** `tenant_id UUID NOT NULL`, `workspace_id UUID NOT NULL`
- **Existing Columns:** `venue_id`, `registration_form_id`, `template_id`, `slug CITEXT`, `title VARCHAR(200)`, `subtitle VARCHAR(300)`, `description_html TEXT`, `event_format VARCHAR(16)`, `status VARCHAR(24)`, `visibility VARCHAR(16)`, `start_at TIMESTAMPTZ(3)`, `end_at TIMESTAMPTZ(3)`, `timezone VARCHAR(64)`, `capacity INT`, `reg_open_at TIMESTAMPTZ(3)`, `reg_close_at TIMESTAMPTZ(3)`, `virtual_join_url TEXT`, `banner_file_id UUID`, `search_tsv TSVECTOR`, `published_at TIMESTAMPTZ(3)`, `lock_version INT`, `created_by_user_id UUID`, `created_at`, `updated_at`, `deleted_at`.
- **Planned Additive Columns (Migrations `0012` & `0013`):**
  - `event_type VARCHAR(32) NOT NULL DEFAULT 'CONFERENCE'`
  - `summary VARCHAR(500)` (plain-text summary for cards/SEO)
  - `tags TEXT[] NOT NULL DEFAULT '{}'` (GIN indexed)
  - `registration_status VARCHAR(24) NOT NULL DEFAULT 'NOT_OPEN'`
  - `branding_jsonb JSONB NOT NULL DEFAULT '{}'` (accent color, logo override, banner alt)
  - `organizer_meta_jsonb JSONB NOT NULL DEFAULT '{}'` (organizer display name, support email, website)
  - `scheduled_publish_at TIMESTAMPTZ(3)`
  - `cancelled_at TIMESTAMPTZ(3)`, `cancel_reason VARCHAR(512)`
  - `archived_at TIMESTAMPTZ(3)`
  - `virtual_access_secret_encrypted TEXT` (AES-256-GCM encrypted host/attendee passcode; never returned in public projections)
- **Constraints & Indexes:**
  - `UNIQUE (tenant_id, id)`
  - Partial unique slug: `UNIQUE (tenant_id, slug) WHERE deleted_at IS NULL`
  - `CHECK (end_at > start_at)` (existing)
  - `CHECK (capacity IS NULL OR capacity >= 0)` (existing)
  - `CHECK (reg_open_at IS NULL OR reg_close_at IS NULL OR reg_close_at > reg_open_at)` (Migration `0012`)
  - `CHECK (status IN ('DRAFT','SCHEDULED','PUBLISHED','ONGOING','COMPLETED','CANCELLED','ARCHIVED'))` (Migration `0012`)
  - `CHECK (registration_status IN ('NOT_OPEN','OPEN','PAUSED','WAITLIST_ONLY','CLOSED'))` (Migration `0012`)
  - `INDEX (tenant_id, workspace_id, status, start_at DESC)` (existing)
  - `GIN (search_tsv)` & `GIN (tags)`

### B. `event_settings` (Existing 1:1 with `events`)
- **Columns:** `id`, `tenant_id`, `workspace_id`, `event_id`, `allow_waitlist`, `allow_ticket_transfers`, `transfer_cutoff_hours`, `allow_cancellations`, `refund_policy_jsonb`, `checkin_mode`, `require_approval_to_publish`, `enable_ai_support`, `locale_codes`, `custom_meta_jsonb`, `updated_at`.
- **Additive Registration Configuration (Prompt 046):** `registration_config_jsonb JSONB NOT NULL DEFAULT '{}'` storing structured Zod-validated registration rules (`requireApproval`, `maxTicketsPerOrder`, `allowGuestRegistration`, `accessCodeHash`, `waitlistAutoPromote`, `waitlistOfferExpiryHours`, `showRemainingCapacity`).

### C. `venues` (Existing) & `venue_rooms` (New in Migration `0014`)
- **`venues`:** `id`, `tenant_id`, `workspace_id`, `slug CITEXT`, `venue_type` (`PHYSICAL`/`VIRTUAL`/`HYBRID`), `name`, `address_jsonb`, `geo_lat`, `geo_lng`, `timezone`, `max_capacity`, `accessibility_notes`, `virtual_platform_meta_jsonb`, `created_at`, `updated_at`.
- **`venue_rooms` (Migration `0014`):**
  - `id UUID PK`, `tenant_id UUID NOT NULL`, `workspace_id UUID NOT NULL`, `venue_id UUID NOT NULL`
  - `name VARCHAR(120) NOT NULL`, `code VARCHAR(32)`, `floor VARCHAR(40)`, `capacity INT CHECK (capacity IS NULL OR capacity >= 0)`, `room_type VARCHAR(32) DEFAULT 'SESSION_ROOM'`, `amenities_jsonb JSONB DEFAULT '{}'`, `is_active BOOLEAN DEFAULT true`, `created_at`, `updated_at`.
  - Composite FK: `(tenant_id, venue_id) REFERENCES venues(tenant_id, id) ON DELETE CASCADE`.
  - `UNIQUE (tenant_id, id)`, `UNIQUE (tenant_id, venue_id, name)`.
  - `FORCE ROW LEVEL SECURITY` policy matching `venues`.

### D. `event_tracks`, `event_sessions`, `event_speakers`, `event_session_speakers`, `event_sponsors` (Existing)
- All 5 tables already exist with `(tenant_id, event_id)` composite FKs and `FORCE RLS`.
- **Additive in Migration `0014`:** Add `room_id UUID` + composite FK `(tenant_id, room_id) REFERENCES venue_rooms(tenant_id, id) ON DELETE SET NULL`, `sort_order INT NOT NULL DEFAULT 0`, and `virtual_access_secret_encrypted TEXT` to `event_sessions`.

### E. `event_categories`, `event_category_links`, `event_collaborators`, `event_templates`, `event_status_history` (Existing)
- Reused directly as provisioned in Prompt 025 with zero structural breaking changes.

---

## 4. Public Discovery & Slug Routing Strategy

- **Tenant-Scoped Slug Routing:** Public URLs follow `/e/:orgSlug/:eventSlug` (guaranteed globally unique because `organizations.slug` is globally unique and `events.slug` is unique per `tenant_id` among non-deleted events).
- **Controlled Public Read (`Migration 0015` in Prompt 048):** A `SECURITY DEFINER` PostgreSQL function `public.fn_lookup_public_event_by_slug(p_org_slug citext, p_event_slug citext)` executes under strict read-only projection rules:
  - Requires `tenants.status IN ('ACTIVE', 'TRIALING')`.
  - Requires `events.deleted_at IS NULL`, `events.status IN ('PUBLISHED', 'ONGOING', 'COMPLETED')`, and `events.visibility IN ('PUBLIC', 'UNLISTED')`.
  - Explicitly **excludes** `virtual_access_secret_encrypted`, internal `custom_meta_jsonb`, `created_by_user_id`, and `event_collaborators`.
