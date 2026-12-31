# 46 — Event Registration Configuration Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prompt:** 046 of 168  
**Date:** 2026-12-31  

---

## 1. Purpose & Scope

This document describes the **Event Registration Configuration** subsystem implemented in Prompt 046. It enables authorized organization members to configure registration availability, windows, modes, approval workflows, waitlist eligibility, registration limits, consent policies, form-builder bindings, and registration categories independently of event publication status.

Out of scope for Prompt 046 (scheduled for later prompts):
- Live registration checkout, attendee submission processing, and ticket issuance (Prompts 047, 061–070).
- Paid ticket pricing tiers, payment gateways, and refund transactions (Prompts 095–105).

---

## 2. Database Architecture (`Migration 0016`)

Migration: `backend/database/migrations/20261231001600_event_registration_configuration/migration.sql`  
Prisma Schema: `backend/database/prisma/schema/03_events.prisma`

### 2.1 Extended Event Registration Statuses
`events.chk_events_reg_status` was extended from 5 states to 7 states, cleanly decoupled from `events.status`:

| Registration Status | Meaning |
| :--- | :--- |
| `NOT_OPEN` | Registration has not opened yet (default for drafts/scheduled events) |
| `OPEN` | Registration is actively accepting entries |
| `PAUSED` | Registration is temporarily paused by organizer |
| `WAITLIST_ONLY` | Primary capacity filled; only waitlist entries permitted |
| `FULL` | Registration has reached maximum capacity and is no longer accepting entries |
| `APPROVAL_REQUIRED` | Registration accepts applications pending organizer approval |
| `CLOSED` | Registration is closed (end of window, cancelled, or completed) |

### 2.2 Event Settings JSONB Storage
Added `event_settings.registration_config_jsonb JSONB NOT NULL DEFAULT '{}'` (strictly validated on every write via Zod `.strict()` schemas in `backend/src/events/schemas.ts`).

Stored structured configuration fields:
- `enabled` (`boolean`): Master enable/disable toggle for registration.
- `registrationMode` (`OPEN_PUBLIC | APPROVAL_REQUIRED | INVITE_ONLY | ORGANIZATION_ONLY`)
- `visibility` (`PUBLIC | UNLISTED | PRIVATE | INVITE_ONLY`)
- `timezone` (IANA timezone identifier, defaults to `events.timezone`)
- `instructions` (sanitized organizer instructions)
- `confirmationMessage` (post-registration confirmation text)
- `organizerContactName`, `organizerContactEmail`, `organizerContactPhone`
- `approvalRequired` (`boolean`)
- `waitlistEnabled` (`boolean`)
- `maxRegistrations` (`number | null`)
- `maxPerUser` (`number`, 1–100)
- `duplicateEmailPolicy` (`BLOCK | ALLOW_UPDATE | ALLOW_MULTIPLE`)
- `minAge` (`number | null`, 13–120)
- `eligibilityNotes` (`string | null`)
- `orgRestrictionMode` (`NONE | MEMBERS_ONLY | ALLOWED_DOMAINS`)
- `allowedEmailDomains` (`string[]`)
- `cancellationPolicy` (`string | null`)
- `consentRequired` (`boolean`)
- `consentText` (`string | null` — required when `consentRequired = true`)
- `privacyPolicyUrl`, `termsUrl`
- `registrationFormId` (`UUID | null` — verified tenant-owned row in `forms` table)
- `defaultFields`: Ordered configuration of standard registration fields (`full_name`, `email`, `phone`, `company`, `job_title`, `country`, `dietary_preferences`, `accessibility_requirements`, `terms_consent`) with `enabled`, `required`, and `label`.

### 2.3 `event_registration_categories` Table
Tenant-isolated table with PostgreSQL 18 `FORCE ROW LEVEL SECURITY`:
- Composite primary/unique constraints: `PRIMARY KEY (id)`, `UNIQUE (tenant_id, event_id, code)`.
- Composite foreign key: `FOREIGN KEY (tenant_id, event_id) REFERENCES events(tenant_id, id) ON DELETE CASCADE` (blocks cross-tenant parent references at the database layer).
- Check constraints: `category_type`, `status`, `visibility`, `max_capacity > 0`, `max_per_order > 0`.
- `updated_at` trigger and `GRANT SELECT, INSERT, UPDATE, DELETE` to `app_runtime`.

---

## 3. Form Builder Integration

Rather than duplicating form rendering or submission engines, `EventRegistrationConfigService` integrates directly with the existing `forms` table:
- `GET /api/v1/tenants/current/events/:eventId/available-forms` lists non-archived forms belonging strictly to the active `tenant_id` under `withTenantContext()` (`FORCE RLS`).
- Assigning `registrationFormId` on `PUT /registration-config` executes an explicit tenant-scoped lookup on `forms` (`WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`). Any foreign-tenant or nonexistent UUID is rejected with `404 ERR-014` (`Registration form not found in this organization`), preventing cross-tenant form injection.
- When `registrationFormId` is omitted or `null`, the organizer can configure standard `defaultFields` directly and preview the resulting registration form via `GET /registration-config/preview`.

---

## 4. Backend Service & Security Architecture

Implemented in:
- `backend/src/events/registration-config-service.ts` (`EventRegistrationConfigService`)
- `backend/src/events/schemas.ts` (Zod `.strict()` validation)
- `backend/src/events/constants.ts` (Registration statuses & event-status compatibility matrix)
- `backend/src/events/routes.ts` (9 tenant-scoped REST endpoints)

Security controls enforced on every request:
1. **Trusted Tenant Context**: Every route runs behind `authenticate` → `resolveTenantContext` → `requirePermission('events.read' | 'events.write')` → `withTenantContext()` (`SET LOCAL app.current_tenant_id`).
2. **Event Status & Registration Status Independence**: Registration status transitions are validated against `VALID_REGISTRATION_STATUS_BY_EVENT_STATUS` without mutating `events.status`.
3. **Immutable Audit Trail**: Every configuration update and registration category create/update/delete writes an append-only record into `org_audit_logs` (`event.registration_config.updated`, `event.registration_category.created`, `event.registration_category.updated`, `event.registration_category.deleted`).
4. **No Sensitive Data Leakage**: Private/internal organizer notes and hidden/invite-only categories are filtered cleanly in registration previews.

---

## 5. Frontend Organizer Interface

Implemented in:
- `frontend/src/components/EventRegistrationConfigView.tsx`
- `frontend/src/app/events/[eventId]/registration/page.tsx`
- Navigation link from `frontend/src/components/EventDetailView.tsx`

Capabilities:
- Tabbed configuration workspace: **Overview & Status**, **Rules & Consent**, **Registration Form**, **Categories**, and **Preview**.
- Permission-aware controls (`activePermissions.has('events.write')`) so read-only viewers see configuration without edit controls.
- Unsaved-change tracking banner and `beforeunload` guard.
- Real-time server-side validation report (`POST /registration-config/validate`) surfacing errors and warnings before saving or opening registration.
- Category CRUD drawer/form with support for all 10 category types, availability windows, capacity limits, visibility, and approval overrides.
