# PROMPT 041 — Event Module Dependencies & Platform Integration Map

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Date:** 2026-12-31

---

## 1. Upstream Dependencies (Already Implemented in Batches 01–04)

The Event Management module (`backend/src/events/`) directly consumes these verified foundations:

| Dependency Module | Location | How Event Management Uses It |
|---|---|---|
| **Authentication & Sessions** | `backend/src/auth/` | `requireAuth`, `requireVerifiedEmail`, EdDSA JWT, active session validation, AES-256-GCM encryption pattern for virtual credentials. |
| **Multi-Tenant Context & RLS** | `backend/src/tenancy/`, `backend/src/database/tenant-context.ts` | `requireTenantContext`, `withTenantContext()` (`SET LOCAL app.current_tenant_id`), `assertTenantOwnership()`, `buildTenantCacheKey()`, `buildTenantStoragePath()`, `TenantJobExecutor`. |
| **RBAC & Resource Policies** | `backend/src/tenancy/authorization.ts`, `rbac-catalog.ts` | `requireResourcePolicy('event', action)` evaluating `events.read`, `events.write`, `events.publish`, `analytics.read`. |
| **Organization Settings & Entitlements** | `backend/src/tenancy/settings-service.ts` | Default organization timezone/locale/currency inheritance and `effectiveFeatures.events` entitlement check. |
| **Database & Schema** | `backend/database/prisma/schema/03_events.prisma` | 13 pre-provisioned PostgreSQL 18 tables with `FORCE RLS`, composite `(tenant_id, id)` FKs, and immutable `event_status_history`. |
| **Email & Audit Infrastructure** | `backend/src/email/`, `org_audit_logs` | Transactional notifications (e.g., cancellation/waitlist alerts in later batches) and immutable audit logging. |
| **Frontend Workspace Shell** | `frontend/src/tenancy/TenantContext.tsx`, `OrganizationSelector.tsx` | Active organization switching, `tenantScopeKey` cache isolation, and permission-aware navigation. |

---

## 2. Downstream Integration Contracts (Foundations Now, Implemented in Later Batches)

To prevent circular dependencies and keep Batch 05 cleanly scoped, Batch 05 establishes **explicit schema foreign keys and domain-event contracts** for future batches without inventing unfinished downstream logic:

| Downstream Module | Planned Batch | Integration Point Established in Batch 05 |
|---|---|---|
| **Form Builder & Rendering** | Batch 06 (Prompts 051–060) | `events.registration_form_id` composite FK `(tenant_id, registration_form_id) -> forms(tenant_id, id)`; Registration Config UI allows selecting a published form once forms exist. |
| **Surveys & Quizzes** | Batch 06 (Prompts 058–061) | `surveys.event_id` and `polls.event_id`/`session_id` already reference `events` and `event_sessions` in `05_surveys.prisma`. |
| **Ticketing & Registration Checkout** | Batch 07 (Prompts 062–067) | `events.capacity`, `events.registration_status`, `event_settings.allow_waitlist/allow_ticket_transfers/allow_cancellations`, and `waitlist_entries` provide the contract consumed by Ticket Inventory & Checkout. |
| **Attendee Management & Check-In** | Batch 07 (Prompts 068–072) | `event_settings.checkin_mode`, `event_sessions.id`, and `event_collaborators` feed Check-In Stations and Session Attendance tracking. |
| **Event Website Builder** | Batch 08 (Prompts 073–077) | Prompt 048 builds the standard Public Event Page (`/e/[orgSlug]/[eventSlug]`); Batch 08 extends it with custom drag-and-drop `event_sites` themes & custom domains. |
| **Workflow Engine** | Batch 08–09 (Prompts 078–085) | Event domain events (`event.published`, `event.cancelled`, `event.capacity.sold_out`, `event.registration.opened`) serve as first-class workflow triggers. |
| **AI Infrastructure & Assistants** | Batch 09–10 (Prompts 086–099) | `event_settings.enable_ai_support` and structured event/agenda/venue projections feed the AI Event Planning Assistant and AI Attendee Support Agent (RAG). |
| **Payments & Financial Ledger** | Batch 10–11 (Prompts 100–105) | `event_settings.refund_policy_jsonb` and `event_sponsors.sponsorship_amount_minor` align with minor-unit currency standards. |
| **Documents & Signatures** | Batch 11 (Prompts 106–109) | Event metadata & organizer details populate certificates, sponsor agreements, and invoices. |
| **CRM & Communications** | Batch 11–12 (Prompts 110–115) | `event_speakers.contact_id -> crm_contacts` and `event_sponsors.company_id -> crm_companies` composite FKs already exist in `03_events.prisma`. |
| **Analytics & Integrations** | Batch 12–13 (Prompts 116–125) | `event_status_history`, capacity snapshots, and domain webhooks feed executive analytics and outbound integration triggers. |

---

## 3. Architectural Boundary Rules (Enforced by `scripts/check-boundaries.ts`)

1. `backend/src/events/` may import from `database/`, `errors/`, `logging/`, `tenancy/`, `auth/` (types/crypto helpers only), `cache/`, `storage/`, and `queue/`.
2. `backend/src/tenancy/` and `backend/src/auth/` **must never** import from `backend/src/events/` (strictly acyclic dependency graph).
3. All database queries inside `backend/src/events/` must execute inside `withTenantContext()` (except controlled read-only `SECURITY DEFINER` public lookup functions in `public-service.ts`).
