# 46 — Event Registration Types & Categories

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prompt:** 046 of 168  
**Date:** 2026-12-31  

---

## 1. Overview

AIScripto supports configurable, event-scoped **Registration Categories** (`event_registration_categories`) so organizers can segment attendees by role, access level, or eligibility without coupling to paid ticketing transactions.

Each category belongs strictly to `(tenant_id, event_id)` and is enforced by PostgreSQL 18 `FORCE ROW LEVEL SECURITY` and a composite foreign key to `events(tenant_id, id)`.

---

## 2. Supported Category Types

| Category Type (`category_type`) | Intended Use Case |
| :--- | :--- |
| `GENERAL_ADMISSION` | Standard attendee registration |
| `VIP` | Executive, VIP, or priority-access attendees |
| `SPEAKER` | Conference speakers and panelists |
| `SPONSOR` | Event sponsor representatives |
| `EXHIBITOR` | Booth/exhibition staff |
| `STAFF` | Internal event operations staff |
| `VOLUNTEER` | Event volunteers |
| `MEDIA` | Press, journalists, and media pass holders |
| `INVITE_ONLY` | Restricted invitation-only participants |
| `CUSTOM` | Organizer-defined custom registration categories |

---

## 3. Category Attributes & Constraints

| Field | Type / Constraint | Purpose |
| :--- | :--- | :--- |
| `id` | `UUID` | Unique category identifier |
| `tenant_id` | `UUID` | Organization owner (from trusted tenant context) |
| `event_id` | `UUID` | Parent event (composite FK `(tenant_id, event_id)`) |
| `code` | `VARCHAR(64)` | Uppercase/normalized identifier, unique per `(tenant_id, event_id)` |
| `label` | `VARCHAR(120)` | Human-readable category name |
| `description` | `TEXT` | Attendee-facing description |
| `category_type` | Enum (`CHECK`) | One of the 10 supported category types above |
| `status` | `ACTIVE \| PAUSED \| CLOSED \| ARCHIVED` | Category lifecycle state |
| `visibility` | `PUBLIC \| HIDDEN \| INVITE_ONLY` | Controls whether category appears in public registration preview |
| `max_capacity` | `INT NULL (> 0)` | Optional per-category seat cap (integrated with Prompt 047 capacity engine) |
| `max_per_order` | `INT (> 0, default 1)` | Maximum registrations per submission |
| `requires_approval` | `BOOLEAN` | Category-level override requiring manual approval |
| `waitlist_eligible` | `BOOLEAN` | Whether waitlist applies when category is full |
| `sales_start_at` / `sales_end_at` | `TIMESTAMPTZ NULL` | Optional category availability window (`end > start`) |
| `eligibility_rules_jsonb` | `JSONB` | Extensible domain/role/code eligibility metadata |
| `sort_order` | `INT` | Display ordering in registration UI |

---

## 4. Future Ticketing Integration Contract

Prompt 046 intentionally does **not** implement paid ticket pricing, checkout, or payment collection. Future ticketing modules (Batch 07 — Prompts 061–070) will attach pricing tiers and tax/invoice rules to `event_registration_categories.id` via foreign key without breaking existing free/invite-only registration configurations.
