# PROMPT 033 — Tenant Data Ownership Classification

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Six Ownership Tiers

| Tier | Description | RLS Policy Model |
| :--- | :--- | :--- |
| **PLATFORM_OWNED** | Super-admin operations, global feature flags, platform model registry | Platform-admin / system only |
| **USER_OWNED** | Global identity records (`users`, `user_credentials`, `auth_sessions`, `mfa_devices`) enabling multi-org membership per user | Scoped by authenticated `user_id` |
| **ORGANIZATION_OWNED** | Core tenant business data (Events, Forms, Submissions, Surveys, Tickets, Attendees, Workflows, Documents, CRM, AI RAG, Reports, Billing) | Strict `FORCE ROW LEVEL SECURITY` on `app.current_tenant_id` |
| **GLOBALLY_SHARED** | Read-only system templates (`permissions`, system `roles` where `tenant_id IS NULL`, `saas_plans`) | Hybrid RLS (`tenant_id IS NULL` read-only) |
| **ORGANIZATION_CONFIG** | Tenant settings, branding, custom domains, OAuth credentials, webhook endpoints, API keys | Strict `FORCE ROW LEVEL SECURITY` + secret encryption |
| **PUBLIC_CONTROLLED** | Published event pages, published form schemas, public ticket catalogs, public polls | Read-only projection gated by `status = PUBLISHED` & active tenant |

---

## 2. Module-by-Module Classification (All 13 Schema Domains)

Synchronized programmatically in `backend/src/tenancy/entity-classification.ts` (`MODULE_OWNERSHIP_CLASSIFICATIONS`):

| Schema File | Module | Primary Tier | Secondary Tiers | FORCE RLS |
| :--- | :--- | :--- | :--- | :---: |
| `01_identity.prisma` | Identity & Authentication | `USER_OWNED` | `PLATFORM_OWNED` | Hybrid on `auth_audit_logs` |
| `02_tenancy_rbac.prisma` | Tenancy, Organizations & RBAC | `ORGANIZATION_OWNED` | `ORGANIZATION_CONFIG`, `GLOBALLY_SHARED` | Yes |
| `03_events.prisma` | Events & Venues | `ORGANIZATION_OWNED` | `PUBLIC_CONTROLLED` | Yes |
| `04_forms_files.prisma` | Forms, Submissions & Files | `ORGANIZATION_OWNED` | `PUBLIC_CONTROLLED` | Yes |
| `05_surveys.prisma` | Surveys, Polls & Quizzes | `ORGANIZATION_OWNED` | `PUBLIC_CONTROLLED` | Yes |
| `06_ticketing.prisma` | Ticketing, Orders & Registrations | `ORGANIZATION_OWNED` | `PUBLIC_CONTROLLED` | Yes |
| `07_attendees.prisma` | Attendee Management & Check-In | `ORGANIZATION_OWNED` | — | Yes |
| `08_websites.prisma` | Event Websites & Domains | `ORGANIZATION_OWNED` | `ORGANIZATION_CONFIG`, `PUBLIC_CONTROLLED` | Yes |
| `09_workflows.prisma` | Workflow Automation Engine | `ORGANIZATION_OWNED` | — | Yes |
| `10_ai.prisma` | AI Assistants & Knowledge Base | `ORGANIZATION_OWNED` | `PLATFORM_OWNED` | Yes |
| `11_payments_billing.prisma` | Payments, Invoices & SaaS Billing | `ORGANIZATION_OWNED` | `PLATFORM_OWNED`, `GLOBALLY_SHARED` | Yes |
| `12_docs_crm_integ.prisma` | Documents, CRM, Communications & Integrations | `ORGANIZATION_OWNED` | `ORGANIZATION_CONFIG` | Yes |
| `13_analytics_admin_infra.prisma` | Analytics, Reporting & Platform Administration | `ORGANIZATION_OWNED` | `PLATFORM_OWNED`, `GLOBALLY_SHARED` | Yes |

---

## 3. Database-Level Safeguards Verified

- **Composite Foreign Keys `(tenant_id, id)`:** Enforced across tenant-owned parent-child relationships in migrations `0001`–`0004` so PostgreSQL rejects cross-tenant foreign-key inserts even if application code had a bug.
- **Tenant-Scoped Unique Constraints:** Slugs and codes (e.g., `(tenant_id, slug)` on `workspaces`, events, forms) are unique per tenant while global organization slugs are unique platform-wide.
- **Transaction-Local `FORCE RLS`:** Every tenant query executes inside `withTenantContext()` (`SET LOCAL app.current_tenant_id`) on the `app_runtime` (`NOBYPASSRLS`) role.
