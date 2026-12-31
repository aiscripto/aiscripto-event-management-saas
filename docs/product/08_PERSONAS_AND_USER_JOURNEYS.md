# PROMPT 008 — User Personas and End-to-End User Journeys

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-008-PERSONAS-JOURNEYS` |
| **Prompt Number** | `PROMPT 008` |
| **Prompt Title** | User Personas and End-to-End User Journeys |
| **Phase** | Phase 02 — Requirements (Batch 01: Prompts 001–010) |
| **Authoring Role** | Enterprise UX Researcher, Business Analyst & Product Designer |
| **Document Version** | `1.0.0` (Authoritative Baseline Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 001` (`docs/product/01_PRODUCT_VISION.md`), `PROMPT 002` (`docs/research/02_JOTFORM_BENCHMARK.md`), `PROMPT 003` (`docs/research/03_COMPETITOR_INTELLIGENCE.md`), `PROMPT 004` (`docs/research/04_COMPETITOR_FEATURE_MATRIX.md`), `PROMPT 005` (`docs/research/05_MARKET_GAPS_AND_INNOVATION.md`), `PROMPT 006` (`docs/product/06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 007` (`docs/requirements/07_FUNCTIONAL_REQUIREMENTS.md`) |
| **Downstream Consumers** | `PROMPT 009` (Acceptance Criteria), `PROMPT 010–014` (Architecture & API Strategy), `PROMPT 015–018` (Design System, Navigation, Wireframes, Components), `PROMPT 026–168` (Implementation, RBAC/RLS Security Tests, E2E QA & Final Audit) |
| **Product Classification** | Complete Commercial, Enterprise-Grade Multi-Tenant SaaS Platform (Non-MVP, Non-Prototype) |
| **Coverage Summary** | **16 Roles/Personas** · **19 End-to-End User Journeys (10 Dimensions Each)** · **38-Domain Role-to-Feature Matrix** · **7 Workflow Diagrams (Covering All 19 Journeys — Success + Failure Paths)** · **6 Surface Navigation Blueprints** · **48-Entry Edge Case Register** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Traceability Note**: While the high-level batch summary labels Prompt 008 as "User stories", the authoritative prompt directive specifies **User Personas and End-to-End User Journeys**. This document delivers 100% of the requested deliverables and preserves exact traceability to `DOC-001`–`DOC-007`, including the canonical `<domain>:<resource>:<action>` permission keys and `ERR-001`–`ERR-118` error envelope from `DOC-007-FRS`.

---

## Governance & Notation Conventions

1. **Canonical API Error Envelope (`DOC-007` §8.2)**: Every failure path references exact machine codes and `ERR-###` identifiers returned via `{ "error": { "code", "ref", "message", "details", "correlationId", "retryable" } }`.
2. **Permission Format (`DOC-006` §9, `DOC-007` Part I)**: All permissions use `<domain>:<resource>:<action>`, evaluated server-side by the default-deny RBAC + Resource-ACL engine (`P029`, `P038`, `P039`) atop PostgreSQL Row-Level Security (`P033`).
3. **Database Persistence Rule (`CON-02`)**: Every journey persists state transactionally to real PostgreSQL tables (RLS-enforced for tenant tables) via Prisma ORM, emits typed internal Event-Bus events, and never relies on mock data or client-only state.
4. **Persona Lineage**: The 16 formal role personas (`PER-01`–`PER-16`) expand and formalize the 10 named archetype personas (`P-01`–`P-10`) from `DOC-001` §7 and `DOC-006` §4 and the 5-Tier Hierarchical RBAC model from `DOC-006` §9 without removing or contradicting any upstream definition.
5. **Dual-Path Mandate**: Every single journey (`UJ-01`–`UJ-19`) documents both a **Successful Completion Path** and explicit **Failure & Recovery Scenarios**.

---

# PART I — DELIVERABLE 1: PERSONA CATALOG (16 ENTERPRISE ROLES)

## 1.1 Persona Overview & RBAC Tier Hierarchy

| Persona ID | Formal Role / Persona | RBAC Tier | Scope Boundary | Upstream Archetype (`DOC-001` / `DOC-006`) | Target Segment(s) (`DOC-006` §3) | Primary Surface(s) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`PER-01`** | **Platform Owner** | Tier 1 — Platform | Global SaaS (Executive & Governance Root) | Internal Executive *(extends `P-10`)* | Internal SaaS Operator | Admin Portal (Executive & Global Config) |
| **`PER-02`** | **SaaS Super Administrator** | Tier 1 — Platform | Global SaaS (Operations & Support) | `P-10` Nadia | Internal SaaS Operator | Admin Portal (`Ph 29`) |
| **`PER-03`** | **Organization Owner** | Tier 2 — Organization | Single Tenant / Root Organization | `P-01` Elena / `P-05` Sofia / `P-08` Kenji *(root authority)* | SEG-01 through SEG-07 | Organizer Portal, Billing & Security Consoles |
| **`PER-04`** | **Organization Administrator** | Tier 2 — Organization | Single Tenant (Delegated Org Admin) | `P-01` Elena / `P-08` Kenji | SEG-03 through SEG-07 | Organizer Portal, Org/IAM/AI Governance |
| **`PER-05`** | **Workspace Administrator** | Tier 3 — Workspace | Assigned Workspace(s) | `P-03` Priya | SEG-04, SEG-05, SEG-06, SEG-07 | Organizer Portal (Workspace Studio) |
| **`PER-06`** | **Department Manager** | Tier 3 — Department | Assigned Dept + Child Workspaces | `P-04` David | SEG-06, SEG-07 | Organizer Portal (Dept Rollup & Approvals) |
| **`PER-07`** | **Event Manager** | Tier 3/4 — Workspace / Event | Assigned Event(s) / Workspace | `P-01` Elena / `P-05` Sofia | SEG-01 through SEG-07 | Organizer Portal (Events, Tickets, Sites) |
| **`PER-08`** | **Event Staff** | Tier 4 — Event | Assigned Event(s) Only (On-Site Ops) | `P-06` Liam | SEG-03, SEG-06, SEG-07 | Staff Mobile Check-In PWA (`Ph 15, 25`) |
| **`PER-09`** | **Form Creator** | Tier 3 — Workspace | Assigned Workspace Forms/Surveys | `P-04` David / `P-02` Marcus | SEG-01 through SEG-07 | Organizer Portal (Form & Survey Studios) |
| **`PER-10`** | **Workflow Administrator** | Tier 3 — Workspace / Org | Automation & Approval Topology | `P-02` Marcus | SEG-04, SEG-05, SEG-07 | Organizer Portal (Workflow DAG & DLQ Ops) |
| **`PER-11`** | **Finance User** | Tier 2/3 — Org / Workspace | Billing, Payments, Taxes & Ledger | *Dedicated Finance Function* | SEG-03 through SEG-07 | Organizer Portal (Payments, Ledger, Billing) |
| **`PER-12`** | **Analyst** | Tier 3 — Workspace / Org | Read-Only BI, Submissions & Exports | *Dedicated Insights Function* | SEG-04 through SEG-07 | Organizer Portal (Analytics, Reports, AI BI) |
| **`PER-13`** | **Attendee** | Tier 5 — End-User | Self-Owned Orders, Tickets & Docs | `P-07` Maya | End-Users (B2B2C / B2C) | Public Sites, Form Renderer, Attendee PWA |
| **`PER-14`** | **External Collaborator** | Tier 4 — Resource ACL | Specific Shared Resource(s) Only | *Agency Client / Vendor / Speaker* | SEG-03, SEG-05, SEG-06, SEG-07 | Scoped Review / Approval / Edit Portal |
| **`PER-15`** | **Custom-Role User** | Tier 2–4 — Configurable | Tenant-Defined Capability Set | *Hybrid Operational Specialist* | SEG-04 through SEG-07 | Dynamic Portal (Permission-Filtered Nav) |
| **`PER-16`** | **Developer / API User** | Tier 4 — Org / Workspace API | Sandbox, API Keys, Webhooks, SDKs | `P-09` Aris | SEG-05, SEG-07, Partners | Developer Portal (`Ph 28`) & REST/Webhook APIs |

---

## 1.2 Detailed Persona Profiles

### `PER-01` — Platform Owner
* **Profile**: Founder, VP of Platform, or Chief Operating Officer responsible for commercial viability, regulatory posture, global pricing catalog, SLA commitments, and final release governance of the SaaS platform.
* **RBAC Tier & Scope**: Tier 1 (Global SaaS Executive Root). Strictly enforced WebAuthn/TOTP MFA + corporate IP allowlist + zero standing direct DB write access.
* **Core Goals**: Protect platform ARR/gross margin (≥75% target), ensure 99.9%+ uptime and zero cross-tenant breaches, govern SaaS pricing plans/entitlements, review compliance readiness, and approve high-risk global configuration changes and production releases.
* **Key Pain Points**: Blind spots into AI/SMS variable cost drift, unapproved pricing overrides eroding margin, delayed incident escalation, and fragmented compliance evidence across security/billing tools.
* **Primary Tasks & Features**: SaaS pricing plan & entitlement catalog (`AE`), platform KPI/revenue & AI margin oversight (`AI`, `M`), compliance evidence packages (`AG`), global feature flag approvals (`AI`), disaster recovery sign-off (`AJ`), final production release approval (`AL`).
* **Devices & Environment**: Desktop (macOS/Windows, wide viewport) for governance dashboards; mobile browser for P0 incident escalations.
* **Key Success Metrics**: Platform MRR/NRR, gross margin post-AI/ESP COGS, SLA uptime (`≥99.9%`), zero P0 security/isolation breaches.
* **Mapped Journeys**: `UJ-02` (Login), `UJ-17` (Reporting — Platform KPIs), plus oversight hooks in `UJ-18` (Subscription Upgrade) and `UJ-19` (Account Cancellation).

### `PER-02` — SaaS Super Administrator
* **Profile**: Internal Platform Operations Lead / SRE / Senior Customer Operations Administrator (`P-10` Nadia).
* **RBAC Tier & Scope**: Tier 1 (Global SaaS Operations). Mandatory MFA (`BR-004`), IP allowlist (`ERR-111`), and mandatory ticket-referenced audited impersonation (`ERR-112`).
* **Core Goals**: Maintain tenant health, rapidly diagnose customer support issues, enforce abuse/phishing takedowns, tune global feature flags, manage queue/DLQ incidents, and execute billing/quota support adjustments safely.
* **Key Pain Points**: Investigating tenant issues without violating PII privacy, slow phishing form takedowns damaging sender reputation (`R-05`), and noisy-neighbor workflow storms (`R-08`).
* **Primary Tasks & Features**: Global tenant directory & health (`ADMIN`), audited time-limited impersonation (`ERR-112`), tenant suspension/abuse takedown (`ERR-113`), quota & billing overrides, prompt registry promotion (`AI`), feature flags, incident management console, OpenTelemetry/DR dashboards (`PERF`).
* **Devices & Environment**: Multi-monitor desktop workstation; on-call mobile alerts for P0/P1 incidents.
* **Key Success Metrics**: Mean Time to Detect/Resolve (MTTD/MTTR), phishing takedown SLA (`<15 min`), zero unlogged support impersonations.
* **Mapped Journeys**: `UJ-02` (Login), `UJ-15` (Approval — Abuse/Override Escalations), `UJ-16` (AI Infrastructure Prompt/Quota Oversight), `UJ-17` (Reporting — Tenant Health & Deliverability), `UJ-19` (Account Cancellation — Suspension/Purge Verification).

### `PER-03` — Organization Owner
* **Profile**: Root economic buyer and legal/technical account holder of a customer tenant (e.g., Founder, VP of Operations, Director of Events, or IT Director — `P-01`/`P-05`/`P-08` root authority).
* **RBAC Tier & Scope**: Tier 2 (Single Tenant Root). Protected by `BR-008` (minimum 1 active Owner per organization; cannot self-delete without ownership transfer — `ERR-012`).
* **Core Goals**: Stand up the tenant rapidly, invite trusted leaders, govern billing/subscription plans, enforce enterprise SSO/MFA/retention/DSR compliance, protect brand/domain assets, and maintain full legal control over tenant lifecycle and offboarding.
* **Key Pain Points**: Paying for disconnected point tools, surprise overage bills mid-event, inability to enforce SSO or retrieve audit trails for procurement, and lock-in during offboarding.
* **Primary Tasks & Features**: Tenant provisioning (`TENANT`), SSO/MFA & security policies (`AUTH`, `SEC`), GDPR/CCPA DSR governance (`PRIVACY`), subscription checkout/upgrades/cancellation (`BILLING`), ownership transfer & tenant deletion (`ORG`), payment gateway activation (`PAYMENT`), AI budget caps (`AI`).
* **Devices & Environment**: Desktop primarily; mobile browser for urgent approvals and security alerts.
* **Key Success Metrics**: Total cost of ownership reduction (`HY-01`), zero security audit findings, smooth event launch velocity, predictable billing.
* **Mapped Journeys**: `UJ-01`, `UJ-02`, `UJ-03`, `UJ-04`, `UJ-05`, `UJ-06`, `UJ-07`, `UJ-15`, `UJ-16`, `UJ-17`, `UJ-18`, `UJ-19`.

### `PER-04` — Organization Administrator
* **Profile**: Senior IT Administrator, Operations Director, or Security Lead delegated broad org-wide administration without root ownership transfer or tenant deletion rights (`P-01` Elena, `P-08` Kenji).
* **RBAC Tier & Scope**: Tier 2 (Single Tenant Admin — excludes `tenant:lifecycle:delete` and root ownership transfer).
* **Core Goals**: Structure departments/workspaces, onboard/offboard staff, maintain custom roles and least-privilege RBAC, configure integrations/OAuth/AI guardrails, monitor org audit logs, and enforce SSO/retention policies.
* **Key Pain Points**: Repetitive manual user provisioning, shadow-IT form tools without SSO, accidental over-permissioning, and fragmented audit logs across event and workflow systems.
* **Primary Tasks & Features**: Org/department/workspace tree (`ORG`), invitations & seat management, custom role builder (`P038`), SAML/OIDC SSO & JIT mapping (`P028`), integration marketplace & OAuth vault (`INTEG`), AI governance/KB/guardrails (`AI`), security & org audit exports (`SEC`, `ORG`).
* **Devices & Environment**: Desktop enterprise workstation; dual-factor hardware key (WebAuthn) or TOTP authenticator.
* **Key Success Metrics**: Provisioning time per employee, 100% SSO/MFA compliance rate, zero privilege-escalation incidents.
* **Mapped Journeys**: `UJ-01`, `UJ-02`, `UJ-04`, `UJ-05`, `UJ-14`, `UJ-15`, `UJ-16`, `UJ-17`.

### `PER-05` — Workspace Administrator
* **Profile**: Agency Account Lead, Regional Business Manager, or Subsidiary Operations Lead running a self-contained Workspace (`P-03` Priya).
* **RBAC Tier & Scope**: Tier 3 (Assigned Workspace(s) only; strictly isolated from sibling workspaces).
* **Core Goals**: Launch branded events, custom-domain sites, forms, surveys, workflows, CRM segments, and omnichannel campaigns for their client/region rapidly—without waiting on central IT or risking cross-client data leaks.
* **Key Pain Points**: Rebuilding templates from scratch per client, juggling separate logins for each brand, lacking custom domains below Enterprise, and slow manual weekly client reporting.
* **Primary Tasks & Features**: Workspace team & resource ACL sharing (`ORG`), reusable templates (`EVENT`, `FORM`), Event Website Builder & custom domains (`SITE`), CRM segmentation & campaigns (`CRM`, `EMAIL`, `MSG`), approvals & scheduled client reports (`ANALYTICS`), AI Marketing/Optimization Assistants.
* **Devices & Environment**: Laptop/desktop; tablet/mobile for client review approvals.
* **Key Success Metrics**: Time-to-launch per client campaign/event, client retention, conversion lift from AI Form Optimization.
* **Mapped Journeys**: `UJ-02`, `UJ-04`, `UJ-05`, `UJ-06`, `UJ-07`, `UJ-08`, `UJ-09`, `UJ-14`, `UJ-15`, `UJ-16`, `UJ-17`.

### `PER-06` — Department Manager
* **Profile**: University Department Head, Corporate Business Unit Director, or Regional Operations Head overseeing nested departments (`depth ≤ 3`) and multiple subordinate workspaces (`P-04` David).
* **RBAC Tier & Scope**: Tier 3 (Assigned Department + Child Workspaces; hierarchical budget, approval & reporting rollup).
* **Core Goals**: Oversee departmental event calendars, admissions/intake operations, staff access across child units, budget/spend governance, AI token limits per team, and human-in-the-loop publishing/spend approvals.
* **Key Pain Points**: Unapproved public forms/events exposing brand/compliance risk, lack of consolidated multi-workspace department metrics, and cross-department permission bleed.
* **Primary Tasks & Features**: Department workspace governance (`ORG`), cross-workspace event/form review, approval inbox & SLA escalations (`APPROVAL`), departmental analytics rollups (`ANALYTICS`), AI budget visibility, academic/departmental template standardization.
* **Devices & Environment**: Desktop/laptop and mobile browser (for rapid one-tap approval decisions).
* **Key Success Metrics**: Approval turnaround SLA, departmental budget variance, registration/completion targets across sub-units.
* **Mapped Journeys**: `UJ-02`, `UJ-04`, `UJ-05`, `UJ-06`, `UJ-07`, `UJ-15`, `UJ-16`, `UJ-17`.

### `PER-07` — Event Manager
* **Profile**: Professional Conference Producer, Field Marketing Manager, Freelance Planner, or Program Coordinator responsible for end-to-end event delivery (`P-01` Elena, `P-05` Sofia).
* **RBAC Tier & Scope**: Tier 3/4 (Assigned Workspace or Specific Event(s)).
* **Core Goals**: Plan tracks/sessions/speakers, configure ticket tiers/promo codes/waitlists, link dynamic registration forms, publish SEO-optimized branded microsites, coordinate check-in staff, handle transfers/comps, and drive high attendance and post-event NPS.
* **Key Pain Points**: Disconnected ticketing vs. registration forms vs. website vs. email reminders; overselling during flash sales; manual waitlist backfilling; slow post-event reporting.
* **Primary Tasks & Features**: Event CRUD/tracks/sessions/templates (`EVENT`), ticket types/inventory/promos/waitlists (`TICKET`), Event Website Builder (`SITE`), attendee management & badge design (`ATTEND`), AI Event Planning & Copy Assistants (`AIEVENT`, `AIBIZ`), live check-in monitoring, post-event surveys (`SURVEY`).
* **Devices & Environment**: Desktop for planning/configuration; tablet/mobile on event day for live attendance & waitlist monitoring.
* **Key Success Metrics**: Ticket sell-through rate, registration conversion rate, check-in throughput, post-event CSAT/NPS.
* **Mapped Journeys**: `UJ-02`, `UJ-06`, `UJ-07`, `UJ-08`, `UJ-09`, `UJ-13`, `UJ-15`, `UJ-16`, `UJ-17`.

### `PER-08` — Event Staff
* **Profile**: On-Site Registration Desk Worker, Temporary Event Contractor, Volunteer, or Venue Door Supervisor (`P-06` Liam).
* **RBAC Tier & Scope**: Tier 4 (Assigned Event(s) **Only**; zero access to financial ledger, billing, CRM bulk exports, or org settings).
* **Core Goals**: Scan attendee QR codes instantaneously (even with degraded venue Wi-Fi), immediately spot valid vs. duplicate vs. revoked vs. wrong-tier passes, print badges on demand, and track breakout session capacities accurately.
* **Key Pain Points**: Slow camera scanners causing lobby queues, offline app crashes losing scan records, confusion over transferred tickets, and complex multi-menu desktop apps forced onto small screens.
* **Primary Tasks & Features**: Staff Mobile Check-In PWA (`CHECKINPWA`), encrypted local manifest sync, camera/barcode QR validation (`ATTEND`), duplicate/override handling (supervisor-scoped), manual attendee lookup, badge printing trigger, session-level scanning.
* **Devices & Environment**: Smartphone (iOS/Android mobile browser installed as PWA), tablet kiosk stand, Bluetooth badge printer. Variable/noisy/low-light venue environments, intermittent Wi-Fi.
* **Key Success Metrics**: Median scan-to-decision time (`<200ms` online / `<50ms` offline), queue wait time, zero lost offline scans (`ERR-099` reconciled).
* **Mapped Journeys**: `UJ-02` (Login — short-lived event-scoped session), `UJ-13` (Attendee Check-In — online & offline).

### `PER-09` — Form Creator
* **Profile**: Marketing Specialist, Admissions Officer, HR Intake Coordinator, or UX/Survey Designer (`P-04` David, `P-02` Marcus form-authoring subset).
* **RBAC Tier & Scope**: Tier 3 (Assigned Workspace; may require approval before publishing if workspace policy dictates).
* **Core Goals**: Rapidly build complex Classic or Conversational forms, repeating sections, file uploads, conditional logic, formulas, surveys, live polls, and auto-graded quizzes—with zero coding and built-in WCAG accessibility checks.
* **Key Pain Points**: Rigid form builders forcing duplicate forms, broken formulas or hidden required fields blocking respondents, no immutable version history when changing live forms, and manual grading of assessments.
* **Primary Tasks & Features**: Drag-and-drop Form Builder (`FORM`), conditional logic & formula editor, immutable version snapshots & rollback, public embed/QR generation, submissions view & export (`SUBM`), Survey/Poll/Quiz studios (`SURVEY`), AI Form Generation & Optimization Assistants (`AIFORM`).
* **Devices & Environment**: Desktop/laptop (drag-and-drop precision + live responsive mobile preview toggle).
* **Key Success Metrics**: Form completion rate, build time per form, WCAG AA pass rate, zero schema regressions after version publish.
* **Mapped Journeys**: `UJ-02`, `UJ-08`, `UJ-09`, `UJ-15` (if gated publishing), `UJ-16` (AI Form Gen/Opt), `UJ-17` (Submission/Survey Analytics).

### `PER-10` — Workflow Administrator
* **Profile**: Business Operations Architect, RevOps Specialist, or Automation Engineer (`P-02` Marcus).
* **RBAC Tier & Scope**: Tier 3 (Assigned Workspace or Org-level Automation Scope).
* **Core Goals**: Replace fragile external Zapier/Make glue with native, deterministic visual DAG workflows spanning forms, events, payments, documents/e-signatures, approvals, CRM, messaging, and webhooks—with full observability and DLQ recovery.
* **Key Pain Points**: Silent webhook failures losing leads/tickets, infinite automation loops exhausting quotas, zero human-approval audit trail, and inability to dry-run or replay failed executions safely.
* **Primary Tasks & Features**: Visual DAG Workflow Designer (`WORKFLOW`), Event-Bus triggers/branching/split-merge/HTTP actions, cycle & SSRF validation, Approval node routing/SLA escalations (`APPROVAL`), run execution inspector & DLQ replay, Document Template triggers (`DOC`/`ESIGN`), AI Workflow Generation Assistant (`AIWF`).
* **Devices & Environment**: Desktop wide-screen (node canvas ergonomics).
* **Key Success Metrics**: Workflow success rate (`>99.5%`), DLQ recovery MTTR, hours of manual reconciliation eliminated.
* **Mapped Journeys**: `UJ-02`, `UJ-14` (Workflow Creation), `UJ-15` (Approval Routing & Decision Audit), `UJ-16` (AI Workflow Generation), `UJ-17` (Workflow Execution Reporting).

### `PER-11` — Finance User
* **Profile**: Controller, Accounts Receivable Specialist, Finance Manager, or Procurement Approver (*Billing & Finance Manager* system role).
* **RBAC Tier & Scope**: Tier 2/3 (Organization-wide financial & billing visibility; strictly segregated from event/form schema editing to preserve Separation of Duties).
* **Core Goals**: Reconcile gross ticket revenue, promo discounts, taxes, gateway fees, payouts, and refunds accurately via balanced double-entry journals; issue compliant invoices/credit notes; manage SaaS subscriptions, payment methods, and overage alerts.
* **Key Pain Points**: Mismatched Stripe payouts vs. ticketing exports, mutable invoices breaking tax compliance, unauthorized staff issuing refunds, and surprise SaaS renewal charges.
* **Primary Tasks & Features**: Payment gateway config (`PAYMENT`), transaction review, refund execution/approval, payout reconciliation, tax rules & immutable invoices/credit notes (`LEDGER`), double-entry journal exports, SaaS Billing Portal & subscription upgrades (`BILLING`), high-value refund approvals (`APPROVAL`).
* **Devices & Environment**: Desktop (multi-column financial tables, CSV/XLSX accounting exports).
* **Key Success Metrics**: 100% balanced ledger reconciliation (`ERR-068` zero tolerance), refund processing SLA, zero tax calculation discrepancies.
* **Mapped Journeys**: `UJ-02`, `UJ-12` (Payment Confirmation & Reconciliation), `UJ-15` (Approval — Refunds/Budgets), `UJ-17` (Financial Reporting), `UJ-18` (Subscription Upgrade), `UJ-19` (Account Cancellation — Billing Verification).

### `PER-12` — Analyst
* **Profile**: BI Analyst, Marketing Operations Analyst, Executive Stakeholder, or Auditor requiring verified read-only insights without write risk (*Analyst / Viewer* system role).
* **RBAC Tier & Scope**: Tier 3 (Assigned Workspace or Org Read-Only; PII masking enforced automatically unless custom role grants `form:submission:read_unmasked_pii`).
* **Core Goals**: Explore live registration funnels, form drop-off, survey/quiz distributions, campaign attribution, attendance heatmaps, and financial summaries; build custom cross-domain reports; schedule recurring stakeholder digests; ask natural-language BI questions safely.
* **Key Pain Points**: Exporting stale CSVs into Excel every week, waiting on engineers for ad-hoc queries, accidental exposure of PII in shared decks, and hallucinated numbers from ungoverned AI chatbots.
* **Primary Tasks & Features**: Out-of-the-box dashboards (`ANALYTICS`), Custom Report Builder, async CSV/XLSX/PDF exports, scheduled report digests, Survey/Quiz Analytics (`SURVEY`), read-only submission browsing (`SUBM`), AI Business Analytics Assistant (`AIBIZ` — grounded read-only semantic queries).
* **Devices & Environment**: Desktop (chart exploration, report builder); tablet/email (consuming scheduled PDF digests).
* **Key Success Metrics**: Report delivery automation rate, dashboard load latency (`<800ms`), zero unauthorized PII disclosures.
* **Mapped Journeys**: `UJ-02`, `UJ-16` (AI Business Analytics Assistant), `UJ-17` (Reporting & Scheduled Exports).

### `PER-13` — Attendee
* **Profile**: External Conference Registrant, Workshop Buyer, Form/Survey Respondent, Student, or Waiver Signer (`P-07` Maya).
* **RBAC Tier & Scope**: Tier 5 (Public anonymous browsing + Authenticated self-owned records **only**: own orders, QR tickets, transfers, invoices, signed docs, preferences).
* **Core Goals**: Discover event details quickly, register/complete forms effortlessly on mobile, pay securely with transparent pricing/tax, sign required waivers inline, receive instant QR tickets & receipts, manage self-serve transfers/cancellations, and get 24/7 accurate answers on schedule/policy.
* **Key Pain Points**: Slow or broken mobile forms, losing ticket confirmation PDFs, opaque refund policies, long waits for basic event support emails, and being locked out when tickets sell out without waitlist alerts.
* **Primary Tasks & Features**: Public Event Website (`SITE`), Public Form Renderer (`SUBM`), ticket selection/promo/checkout/waitlist (`TICKET`), e-signature waiver signing (`ESIGN`), Attendee Mobile PWA & QR Wallet (`MOBILE`), self-serve transfers/cancellations, communication preferences (`MSG`), AI Registration & Support Assistants (`AIATT`), DSR privacy requests (`PRIVACY`).
* **Devices & Environment**: Mobile-first (iOS/Android Safari/Chrome, ~65–75% of traffic) plus desktop for B2B registration/invoice download.
* **Key Success Metrics**: Checkout completion rate, mobile Lighthouse/LCP (`≤1.8s`), self-serve support deflection rate via AI Agent, ticket retrieval time (`<5s`).
* **Mapped Journeys**: `UJ-01` (optional portal account creation), `UJ-02` (Login / magic link), `UJ-10` (Registration), `UJ-11` (Ticket Purchase), `UJ-12` (Payment Confirmation & Receipt/QR), `UJ-13` (Attendee Check-In — presenting QR), `UJ-16` (AI Registration & Support Assistants).

### `PER-14` — External Collaborator
* **Profile**: Agency Client Reviewer, External Event Sponsor, Guest Speaker, Vendor Coordinator, or Legal Counsel invited strictly to specific resource(s) via Resource-Level ACL (`P039`, `P044`).
* **RBAC Tier & Scope**: Tier 4 (Explicit Resource-ACL Only — e.g., `VIEW`, `COMMENT`, `EDIT`, `APPROVE`, with optional `expires_at` TTL; **zero** visibility into sibling workspaces, org directory, CRM, or billing).
* **Core Goals**: Review draft event websites/forms/documents, upload speaker assets, inspect sponsor-scoped session attendance, approve client-facing campaigns/budgets, and sign contracts quickly without creating complex enterprise accounts or viewing unrelated client data.
* **Key Pain Points**: Receiving massive insecure email attachments, getting locked out of corporate SaaS portals, or agencies accidentally exposing another client's data when granting access.
* **Primary Tasks & Features**: Guest/invited sign-in, viewing/commenting/editing assigned Event/Form/Document/Report (`ORG` Resource ACL), executing assigned Approval task (`APPROVAL`), completing e-signature envelope (`ESIGN`).
* **Devices & Environment**: Desktop and mobile browsers (lightweight zero-clutter scoped shell).
* **Key Success Metrics**: Fast review/approval turnaround, zero cross-resource/cross-client leakage, clean expiry revocation (`ERR-006`).
* **Mapped Journeys**: `UJ-01` (via Invitation), `UJ-02`, `UJ-04` (accepting scoped invite), `UJ-08` (if ACL=`EDIT`), `UJ-15` (Approval), `UJ-17` (viewing shared report).

### `PER-15` — Custom-Role User
* **Profile**: Specialized hybrid employee defined by an enterprise, university, or agency via Custom Role Builder (`P038`) — e.g., *"Regional Marketing Coordinator (Can edit sites/forms/emails, cannot export unmasked PII or issue refunds)"*, *"Lab Safety Officer"*, or *"Ticket Box-Office Supervisor"*.
* **RBAC Tier & Scope**: Tier 2–4 (Tenant-defined strict subset of creator's privilege ceiling — `BR-009` / `ERR-013`). Supports field-level flags like `pii:mask_in_exports`.
* **Core Goals**: Perform their exact job function efficiently without clutter from unauthorized modules and without requiring excessive admin permissions just to unlock one missing action.
* **Key Pain Points**: Binary "all-or-nothing" RBAC roles in legacy SaaS tools that force admins to either over-privilege junior staff or bottleneck every request through IT.
* **Primary Tasks & Features**: Dynamically filtered Organizer Portal showing strictly permitted modules/buttons while enforcing every `<domain>:<resource>:<action>` predicate server-side.
* **Devices & Environment**: Desktop/tablet/mobile depending on composed role definition.
* **Key Success Metrics**: Zero over-privileged seat assignments, low access-denied support tickets, accurate PII masking compliance.
* **Mapped Journeys**: `UJ-02` (Login), plus dynamic execution across permitted journeys (`UJ-06`–`UJ-09`, `UJ-13`–`UJ-17`) verifying both allowed actions and `ERR-006` default-deny enforcement on restricted capabilities.

### `PER-16` — Developer / API User
* **Profile**: Enterprise Integration Engineer, Agency Technical Lead, or Partner SaaS Developer building ERP/CRM/SIEM/custom-app integrations (`P-09` Aris).
* **RBAC Tier & Scope**: Tier 4 (Developer Portal, Sandbox, Scoped API Keys, Inbound/Outbound Webhooks, OAuth Apps — no billing/org-deletion authority unless separately granted).
* **Core Goals**: Integrate platform events, forms, registrations, payments, and CRM cleanly via documented OpenAPI 3.1 REST endpoints, HMAC-signed webhooks, generated TypeScript/Python SDKs, and MCP-compatible agentic tool schemas.
* **Key Pain Points**: Undocumented payload schemas, missing idempotency keys causing duplicate orders, unverified webhook spoofing risks, opaque rate limits, and testing against production data.
* **Primary Tasks & Features**: Developer Portal (`DEVPORTAL`), interactive OpenAPI 3.1 Sandbox, scoped/CIDR-restricted API key lifecycle (`WEBHOOK`), HMAC webhook registration/debugger/replay, Integration Marketplace OAuth apps (`INTEG`), SDK downloads & MCP schema inspection.
* **Devices & Environment**: Desktop developer workstation (IDE + browser DevPortal + CLI/Postman).
* **Key Success Metrics**: Time-to-first-200-API-call (`<10 min`), webhook delivery success rate, zero leaked secrets or unverified signatures.
* **Mapped Journeys**: `UJ-02` (Login), `UJ-04` (receiving Dev role invite), `UJ-14` (API/Webhook-triggered workflow integration), `UJ-17` (reading analytics/webhook telemetry APIs). *(Developer-specific API/webhook key lifecycle documented cleanly across `UJ-14`, `UJ-17`, and Edge Cases `EC-043`–`EC-046`.)*

---

## 1.3 Complete Persona-to-Journey Coverage Matrix (16/16 Proof)

Legend: **P** = Primary Actor · **S** = Secondary / Supporting / Approving / Consuming Actor · **G** = Governance / Oversight Actor · `—` = Not Applicable

| Persona | `UJ-01` Reg | `UJ-02` Login | `UJ-03` Org | `UJ-04` Invite | `UJ-05` WS | `UJ-06` Evt Create | `UJ-07` Evt Pub | `UJ-08` Form Create | `UJ-09` Form Pub | `UJ-10` Register | `UJ-11` Ticket Buy | `UJ-12` Pay Conf | `UJ-13` Check-In | `UJ-14` Workflow | `UJ-15` Approval | `UJ-16` AI Assist | `UJ-17` Reports | `UJ-18` Upgrade | `UJ-19` Cancel |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`PER-01` Platform Owner** | — | **P** | G | — | — | — | — | — | — | — | — | G | — | — | G | G | **P** | G | G |
| **`PER-02` SaaS Super Admin** | — | **P** | G | — | — | — | G | — | G | — | — | G | — | G | **P** | G | **P** | G | **S** |
| **`PER-03` Organization Owner** | **P** | **P** | **P** | **P** | **P** | **S** | **P** | **S** | **S** | — | — | **S** | — | **S** | **P** | **P** | **P** | **P** | **P** |
| **`PER-04` Org Administrator** | **P** | **P** | **S** | **P** | **P** | **S** | **S** | **S** | **S** | — | — | — | — | **P** | **P** | **P** | **P** | **S** | **S** |
| **`PER-05` Workspace Admin** | **S** | **P** | — | **P** | **P** | **P** | **P** | **P** | **P** | — | — | — | **S** | **P** | **P** | **P** | **P** | — | — |
| **`PER-06` Dept Manager** | **S** | **P** | — | **S** | **P** | **S** | **P** | **S** | **S** | — | — | — | — | **S** | **P** | **P** | **P** | — | — |
| **`PER-07` Event Manager** | **S** | **P** | — | **S** | — | **P** | **P** | **P** | **P** | — | — | **S** | **P** | **S** | **S** | **P** | **P** | — | — |
| **`PER-08` Event Staff** | **S** | **P** | — | — | — | — | — | — | — | — | — | — | **P** | — | — | — | — | — | — |
| **`PER-09` Form Creator** | **S** | **P** | — | — | — | — | — | **P** | **P** | — | — | — | — | **S** | **S** | **P** | **S** | — | — |
| **`PER-10` Workflow Admin** | **S** | **P** | — | — | — | — | — | **S** | **S** | — | — | — | — | **P** | **P** | **P** | **P** | — | — |
| **`PER-11` Finance User** | **S** | **P** | — | — | — | — | — | — | — | — | — | **P** | — | — | **P** | **S** | **P** | **P** | **S** |
| **`PER-12` Analyst** | **S** | **P** | — | — | — | — | — | — | — | — | — | — | — | — | — | **P** | **P** | — | — |
| **`PER-13` Attendee** | **P** | **P** | — | — | — | — | — | — | — | **P** | **P** | **P** | **P** | — | — | **P** | — | — | — |
| **`PER-14` External Collab** | **S** | **P** | — | **S** | — | **S** | — | **S** | — | — | — | — | — | — | **P** | — | **S** | — | — |
| **`PER-15` Custom-Role User** | **S** | **P** | — | — | — | **S** | **S** | **S** | **S** | — | — | — | **S** | **S** | **S** | **S** | **S** | — | — |
| **`PER-16` Developer / API** | **S** | **P** | — | **S** | — | — | — | — | — | — | — | **S** | — | **P** | — | **S** | **S** | — | — |

---

# PART II — DELIVERABLE 2: END-TO-END USER JOURNEY MAPS (`UJ-01`–`UJ-19`)

Every journey below documents all **10 required dimensions**: Starting Condition, User Goal, Actions, Screens Required, System Responses, API Interactions, Data Created, Permissions Required, Failure Scenarios (with `ERR-###`), and Successful Completion.

---

## `UJ-01` — Account Registration & Email Verification *(Primary: `PER-03`, `PER-04`, `PER-13`; Invited: All)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Unauthenticated visitor arrives at Sign-Up page (`/signup`), clicks Google Sign-In, or opens a signed Team/Collaborator invitation URL (`/invite/:token`). No existing verified session. |
| **User Goal** | Create a verified platform user identity securely (with optional MFA enrollment prompt) so they can provision an Organization (`UJ-03`), accept an invite (`UJ-04`), or access their Attendee Portal. |
| **Actions** | 1. Enter `fullName`, `email`, and strong `password` (≥12 chars) — OR select **Continue with Google** (OAuth 2.0/PKCE). 2. Accept Terms of Service & Privacy Notice. 3. Submit registration. 4. Open verification email and click cryptographic link (`/verify-email?token=...`). 5. Optionally enroll TOTP/WebAuthn MFA. |
| **Screens Required** | `SCR-AUTH-01` Sign-Up Page (Email/Password + Google OAuth + ToS), `SCR-AUTH-02` Check-Your-Email Verification Screen (with Resend timer), `SCR-AUTH-03` Verification Result Banner, `SCR-AUTH-04` Optional MFA Quick-Setup Wizard. |
| **System Responses** | Normalizes email (`trim().toLowerCase()`); validates password entropy & breached-password list (`VAL-002`); hashes password with Argon2id; persists unverified user; issues single-use 24h SHA-256-hashed verification token; dispatches verification email via ESP (`DEP-03`); emits `user.registered`; on token click marks `email_verified_at = NOW()` and transitions to Organization Onboarding (`UJ-03`) or Invite Acceptance (`UJ-04`). |
| **API Interactions** | `POST /api/v1/auth/register` · `GET /api/v1/auth/oauth/google` · `GET /api/v1/auth/oauth/google/callback` · `POST /api/v1/auth/verify-email` · `POST /api/v1/auth/resend-verification` · `POST /api/v1/auth/mfa/enroll` |
| **Data Created** | `users` (unverified → verified), `user_identities` (if Google OAuth), `email_verification_tokens` (hashed), `auth_audit_logs` (`REGISTER`, `EMAIL_VERIFIED`), optional `user_mfa_factors` + `user_recovery_codes`. Domain events: `user.registered`, `user.email_verified`. |
| **Permissions Required** | Public endpoint (rate-limited per IP + CAPTCHA challenge). Authenticated self for MFA setup (`auth:mfa:manage_own`). |
| **Failure Scenarios** | • **Duplicate email**: Returns safe anti-enumeration response + sends "already registered / sign in" email (no account leakage).<br>• **Weak/breached password (`VAL-002`)**: `422` inline feedback before account creation.<br>• **Expired/used verification token**: `410` screen with one-click Resend Verification action.<br>• **OAuth CSRF state mismatch (`ERR-089`)**: `400 OAUTH_STATE_INVALID_OR_EXPIRED`; prompts restart.<br>• **Unverified email attempting Google link**: Blocks auto-merge until email ownership verified.<br>• **Abusive signup burst / ESP outage**: Rate limit `429`; verification email queued for retry with exponential backoff. |
| **Successful Completion** | User email is cryptographically verified (`users.email_verified_at IS NOT NULL`), immutable audit entry written, and user lands on `/onboarding/organization` (`UJ-03`), `/invites/accept` (`UJ-04`), or `/attendee` (`PER-13`) with zero unverified privileged write access. |

---

## `UJ-02` — Login (Password, Google OAuth, Enterprise SSO & MFA) *(Primary: All `PER-01`–`PER-16`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Registered user navigates to `/login`, a custom-domain portal URL, or a protected deep link (`/w/:workspaceId/...`). May belong to multiple tenants (some SSO-enforced, some password/MFA). |
| **User Goal** | Authenticate quickly and securely into the right tenant/workspace context and resume their target task. |
| **Actions** | 1. Enter email (system checks verified SSO domain discovery). 2a. Standard: enter password → submit. 2b. OAuth: click Google Sign-In. 2c. Enterprise SSO: auto-redirected to Okta/Entra/Google IdP. 3. If MFA required (or mandatory for `PER-01`/`PER-02`/SSO policy), enter TOTP 6-digit code, passkey, or backup recovery code. 4. If user belongs to multiple orgs, pick active tenant context. |
| **Screens Required** | `SCR-AUTH-10` Unified Sign-In Screen (Email-first discovery), `SCR-AUTH-11` MFA Challenge Screen (TOTP / WebAuthn / Recovery Code), `SCR-AUTH-12` Tenant / Workspace Switcher Screen, `SCR-AUTH-13` Forgot / Reset Password Modal. |
| **System Responses** | Checks lockout counters in Redis; validates Argon2id password or SAML 2.0/OIDC assertion + JIT provisioning/group-to-role mapping; enforces MFA policy (`BR-004` for Super Admins); issues short-lived signed JWT access token (`≤15 min`) + rotating `HttpOnly; Secure; SameSite=Lax` refresh cookie stored as SHA-256 hash in PostgreSQL; logs `auth_audit_logs`; triggers new-device email alert; redirects to original deep link scoped by RBAC role. |
| **API Interactions** | `POST /api/v1/auth/discover` · `POST /api/v1/auth/login` · `POST /api/v1/auth/mfa/verify` · `GET /api/v1/auth/sso/:tenantSlug/initiate` · `POST /api/v1/auth/sso/acs` · `POST /api/v1/auth/refresh` · `POST /api/v1/auth/switch-tenant` |
| **Data Created** | `auth_sessions` (new token family ID, hashed refresh token, IP, UA, expiry), `auth_audit_logs` (`LOGIN_SUCCESS`, `LOGIN_FAILED`, `MFA_CHALLENGE`, `SSO_ASSERTION`), JIT `users` / `org_memberships` if first SSO login. |
| **Permissions Required** | Public login/SSO/refresh endpoints; tenant switch verifies active `org_memberships` row for target `tenant_id` (never trusts client `X-Tenant-Id` blindly). |
| **Failure Scenarios** | • **Invalid password/email (`ERR-001`)**: `401 AUTH_INVALID_CREDENTIALS` (generic message, prevents enumeration).<br>• **5 failed attempts in 15 min (`ERR-002`)**: `423 AUTH_ACCOUNT_LOCKED` with `Retry-After` countdown & security alert email.<br>• **MFA missing (`ERR-003`)**: `403 AUTH_MFA_REQUIRED` (partial token cannot access any domain endpoint).<br>• **SSO-enforced org password attempt (`ERR-005`)**: `403 AUTH_SSO_REQUIRED`; redirects to IdP initiation.<br>• **Refresh token replay (`ERR-004`)**: `401 AUTH_TOKEN_REUSE_DETECTED`; revokes entire token family immediately & alerts user/security.<br>• **Super Admin missing MFA/IP allowlist (`ERR-111`)**: `403 SUPER_ADMIN_MFA_OR_IP_REQUIRED`.<br>• **Suspended tenant (`ERR-008`)**: `403 TENANT_SUSPENDED` with support/billing contact. |
| **Successful Completion** | Active `auth_sessions` row persisted, valid JWT + rotating refresh cookie issued, `app.current_tenant_id` bound cleanly, and user lands on their role-appropriate surface (Admin Portal, Organizer Portal, Developer Portal, Staff Check-In PWA, or Attendee PWA). |

---

## `UJ-03` — Organization Creation & Tenant Provisioning *(Primary: `PER-03`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Newly verified user (`UJ-01`) or existing user clicking **Create New Organization** from Tenant Switcher. User has verified email (`users.email_verified_at IS NOT NULL`). |
| **User Goal** | Provision a completely isolated multi-tenant Organization with default workspace, branding/timezone/currency settings, and starter plan entitlements so teams can start building immediately. |
| **Actions** | 1. Enter `organizationName`, unique URL `slug`, primary `timezone` (IANA), `currency` (ISO-4217), and customer segment profile (Solo / Agency / SMB / Event Organizer / Education / Enterprise). 2. Choose initial plan (Free Starter, Trial Pro/Business/Team). 3. Submit onboarding wizard. 4. Optional: upload brand logo and skip/complete quick-start prompt to invite team (`UJ-04`) or scaffold first event (`UJ-06`). |
| **Screens Required** | `SCR-ONB-01` Organization Setup Wizard (Name, Slug live-check, TZ, Currency, Segment), `SCR-ONB-02` Initial Plan & Trial Selection, `SCR-ONB-03` Provisioning Progress View → Redirect to Organizer Home (`SCR-ORG-HOME`). |
| **System Responses** | Validates slug (`VAL-006`, reserved-word denylist); executes single atomic PostgreSQL transaction (`TENANT-FR-001`) creating tenant, root org, default workspace, Owner role binding, initial plan entitlement snapshot, S3 prefix placeholder, and audit event; switches user's active JWT context to new `tenant_id`; emits `tenant.provisioned` onto Event Bus; sends Welcome email. |
| **API Interactions** | `GET /api/v1/tenants/check-slug?slug=...` · `POST /api/v1/tenants` · `POST /api/v1/auth/switch-tenant` · `POST /api/v1/storage/presign-logo` *(optional logo upload)* |
| **Data Created** | `tenants` (`state=TRIAL|ACTIVE`), `organizations`, `workspaces` (default), `org_memberships` (`role=ORGANIZATION_OWNER`), `workspace_memberships`, `tenant_entitlements`, `tenant_quota_counters`, `tenant_lifecycle_events`, `org_audit_logs`. Event: `tenant.provisioned`. |
| **Permissions Required** | Authenticated verified user (public-to-verified creation; no prior tenant role required). Subsequent settings require `tenant:settings:update`. |
| **Failure Scenarios** | • **Slug conflict / reserved word (`ERR-009`)**: `409 TENANT_SLUG_TAKEN`; UI suggests available alternatives.<br>• **Unverified email**: `403` blocked until email verification completed (`UJ-01`).<br>• **Abuse/velocity limit**: `429` limits bulk free-tenant creation per IP/user.<br>• **DB transaction error midway**: Full atomic rollback (zero orphan org/workspace rows left behind).<br>• **RLS context misconfiguration (`ERR-011`)**: Fail-closed `500` + SRE P0 alert. |
| **Successful Completion** | Complete tenant graph exists in PostgreSQL with active RLS boundary, default workspace, `ORGANIZATION_OWNER` binding, entitlement snapshot, and audit record; user lands on empty-state-guided Organizer Portal ready for `UJ-04`/`UJ-05`/`UJ-06`. |

---

## `UJ-04` — Team Invitation & External Collaborator Onboarding *(Primary: `PER-03`, `PER-04`, `PER-05`; Receiver: All)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authorized admin (`PER-03`/`PER-04`/`PER-05`) is inside an active Organization/Workspace with available seat quota (`org:member:invite`). Invitee may be a new user, an existing user in another org, or a scoped External Collaborator (`PER-14`). |
| **User Goal** | Securely invite colleagues or external collaborators into exact workspaces/resources with least-privilege roles (system or custom) without over-sharing or creating duplicate accounts. |
| **Actions** | **Inviter**: 1. Navigate to **Settings → Team & Access** (or Resource **Share** modal). 2. Enter email(s) (single or CSV bulk ≤500). 3. Select System Role, Custom Role (`PER-15`), or Resource ACL (`VIEW`/`COMMENT`/`EDIT`/`APPROVE` + optional `expires_at` for `PER-14`). 4. Choose Workspace(s) scope. 5. Send invitation.<br>**Invitee**: 6. Open invitation email → click `/invite/:token`. 7. Sign up (`UJ-01`) or log in (`UJ-02`). 8. Confirm join. |
| **Screens Required** | `SCR-ORG-TEAM` Team Directory & Pending Invites Table, `SCR-ORG-INV-MODAL` Invite Member / Bulk CSV Import Modal, `SCR-RES-SHARE` Per-Resource ACL Share Drawer, `SCR-INV-ACCEPT` Invitation Acceptance Screen. |
| **System Responses** | Checks seat quota against plan entitlements; enforces anti-privilege-escalation rule (`BR-009` — cannot assign permissions exceeding inviter's own ceiling); hashes token & sets 7-day TTL; dispatches invitation email (`DEP-03`); on accept, creates membership/ACL atomically, invalidates Redis permission cache, sends "accepted" email to inviter, and writes `org_audit_logs` diff. |
| **API Interactions** | `GET /api/v1/orgs/members` · `POST /api/v1/orgs/invitations` · `POST /api/v1/orgs/invitations/bulk` · `POST /api/v1/resources/:type/:id/acls` · `POST /api/v1/orgs/invitations/:id/resend` · `DELETE /api/v1/orgs/invitations/:id` · `POST /api/v1/invitations/accept` |
| **Data Created** | `invitations` (hashed token, `expires_at`), upon accept: `org_memberships`, `workspace_memberships`, or `resource_acls` (polymorphic with optional `expires_at`), `org_audit_logs` (`MEMBER_INVITED`, `MEMBER_JOINED`, `ACL_SHARED`). Event: `org.member_joined`. |
| **Permissions Required** | `org:member:invite`, `org:member:manage` (for org/workspace roles), `org:acl:share` (for resource sharing). Enforces anti-escalation (`BR-009`). |
| **Failure Scenarios** | • **Seat quota exceeded (`ERR-015`)**: `409 SEAT_QUOTA_EXCEEDED`; displays CTA to upgrade seats (`UJ-18`).<br>• **Privilege escalation attempt (`ERR-013`)**: `403 PRIVILEGE_ESCALATION_DENIED` + `security_audit_logs` entry.<br>• **Expired or revoked invite (`ERR-014`)**: `410 INVITATION_EXPIRED_OR_REVOKED`; prompts requesting fresh invite.<br>• **Invalid CSV bulk rows (`VAL-009`)**: `422` returns downloadable row-level error report without aborting valid preview.<br>• **Email mismatch on accept**: Blocks accepting invite intended for `alice@x.com` while logged in as `bob@y.com`.<br>• **External Collaborator ACL expires**: Next API call immediately returns `403 RBAC_FORBIDDEN` (`ERR-006`). |
| **Successful Completion** | Invitee has verified membership or scoped `resource_acls` row in PostgreSQL, sees **only** authorized workspaces/resources via Tenant Switcher, Redis permission cache is refreshed, and immutable audit trail records who granted what to whom. |

---

## `UJ-05` — Workspace & Department Creation *(Primary: `PER-03`, `PER-04`, `PER-05`, `PER-06`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authorized admin (`PER-03`/`PER-04`/`PER-06`) operates inside an Organization needing brand/client isolation (Agency `SEG-05`), departmental structure (University/Enterprise `SEG-06`/`SEG-07`), or project separation. |
| **User Goal** | Create an isolated Workspace (optionally nested under a Department, `depth ≤ 3`) with dedicated brand theme, budget/AI caps, and team members so sibling units cannot see each other's assets. |
| **Actions** | 1. Open **Organization → Workspaces & Departments**. 2. Optionally create/select parent Department. 3. Click **New Workspace**. 4. Define `name`, `slug`, optional `departmentId`, `brandThemeId`, default `timezone`/`currency`, optional AI token cap / budget cap, and initial workspace admins. 5. Submit. |
| **Screens Required** | `SCR-ORG-HIER` Hierarchy Tree View (Org → Dept → Workspace), `SCR-ORG-WS-CREATE` Workspace Creation Modal/Page, `SCR-WS-SETTINGS` Workspace Branding, Budget & Defaults Panel. |
| **System Responses** | Checks workspace quota entitlement; validates department nesting depth (`≤3`) and cycle prevention (`VAL-008`); creates workspace + initial membership(s) transactionally; optionally copies starter org templates; updates navigation Workspace Switcher immediately; logs `org_audit_logs` before/after snapshot; emits `workspace.created`. |
| **API Interactions** | `GET /api/v1/orgs/hierarchy` · `POST /api/v1/orgs/departments` · `POST /api/v1/orgs/workspaces` · `PATCH /api/v1/orgs/workspaces/:id` · `POST /api/v1/orgs/workspaces/:id/members` |
| **Data Created** | `departments` *(if created)*, `workspaces`, `workspace_memberships`, optional workspace `brand_themes` reference, `org_audit_logs` (`WORKSPACE_CREATED`). Event: `workspace.created`. |
| **Permissions Required** | `org:hierarchy:manage` (Org Owner/Admin, or Dept Manager for authorized subtree). Workspace-level settings edits require workspace admin scope. |
| **Failure Scenarios** | • **Workspace quota exceeded (`ERR-010`)**: `402 QUOTA_HARD_LIMIT_EXCEEDED` with upgrade CTA (`UJ-18`).<br>• **Department nesting >3 or cycle (`ERR-016`)**: `400 HIERARCHY_CYCLE_DETECTED`.<br>• **Duplicate workspace slug in org**: `409` inline conflict with suggestion.<br>• **Unauthorized cross-department parent**: `403 RBAC_FORBIDDEN` (`ERR-006`).<br>• **Archive workspace with live events**: Warns admin (`BR-010`: archiving pauses scheduled workflows and blocks new publishes). |
| **Successful Completion** | New isolated workspace appears in Hierarchy Tree and Workspace Switcher, enforces strict `tenant_id + workspace_id` scoping on all child resources, inherits brand/quota defaults, and is ready to host events (`UJ-06`), forms (`UJ-08`), and workflows (`UJ-14`). |

---

## `UJ-06` — Event Creation (Manual, Template, or AI Event Planner) *(Primary: `PER-07`, `PER-05`; Supporting: `PER-03`, `PER-04`, `PER-06`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authenticated user with `event:core:create` is inside an active Workspace (`UJ-05`). Event quota has available capacity. |
| **User Goal** | Create a fully structured `DRAFT` event (`IN_PERSON`, `VIRTUAL`, or `HYBRID`) including agenda tracks/sessions, speakers, venue/virtual link, ticket tier definitions, capacities, and linked registration form in minutes. |
| **Actions** | 1. Click **Events → New Event**. 2. Select path: **Blank**, **From Template**, or **Generate with AI Event Planning Assistant** (`UJ-16`). 3. Set title, URL slug, format, start/end dates & IANA timezone, venue address / virtual URL, overall capacity, and categories. 4. Build tracks, sessions (with room capacity/waitlist), and speaker profiles. 5. Configure ticket tiers, pricing windows, inventory caps, taxes, and promo codes. 6. Link existing/new registration form (`UJ-08`) and assign event team collaborators (`PER-08` staff, `PER-14` speakers/sponsors). 7. Save as `DRAFT`. |
| **Screens Required** | `SCR-EVT-LIST` Events Hub, `SCR-EVT-NEW` Creation Mode Picker (Blank / Template / AI Brief), `SCR-EVT-STUDIO` Event Configuration Studio (Overview, Agenda/Sessions, Speakers, Tickets & Pricing, Team, Site Link tabs). |
| **System Responses** | Validates `end_at > start_at` (`BR-011`), valid IANA timezone (`VAL-011`), unique tenant slug (`VAL-012`), and session capacity rules (`BR-013`); converts display times to UTC + stored IANA TZ (DST-safe); atomically creates event tree in PostgreSQL (`status=DRAFT`); notifies assigned collaborators; emits `event.created`. |
| **API Interactions** | `GET /api/v1/events/templates` · `POST /api/v1/ai/event-planner/generate` *(optional)* · `POST /api/v1/events` · `POST /api/v1/events/:id/tracks` · `POST /api/v1/events/:id/sessions` · `POST /api/v1/events/:id/speakers` · `POST /api/v1/events/:id/ticket-types` · `POST /api/v1/events/:id/collaborators` |
| **Data Created** | `events` (`status=DRAFT`), `event_tracks`, `event_sessions`, `event_speakers`, `event_session_speakers`, `event_categories` links, `event_collaborators`, `ticket_types`, `promo_codes`, `event_status_history`, `org_audit_logs`. Event: `event.created`. |
| **Permissions Required** | `event:core:create`, `event:core:update`, `event:team:manage`, `ticket:catalog:manage`. AI brief path also requires `ai:assistant:event_planner`. |
| **Failure Scenarios** | • **Invalid date range (`ERR-017`)**: `400 EVENT_INVALID_DATE_RANGE` highlights conflicting session/event timestamps.<br>• **Duplicate slug (`ERR-020`)**: `409 EVENT_SLUG_CONFLICT`.<br>• **Active event quota reached (`ERR-010`)**: `402 QUOTA_HARD_LIMIT_EXCEEDED` with upgrade option.<br>• **Invalid timezone / capacity < 0**: `422` validation error.<br>• **AI planner timeout/budget cap (`ERR-055`/`ERR-058`)**: Gracefully falls back to blank/template creation without blocking user.<br>• **DST boundary session**: Handled via explicit UTC + IANA TZ wall-clock conversion. |
| **Successful Completion** | Complete `DRAFT` event with agenda, ticket tiers, linked form, and team exists in PostgreSQL, ready for microsite design (`SITE`) and pre-publish check (`UJ-07`). |

---

## `UJ-07` — Event Publishing (Including Optional Approval Gate & Custom Domain) *(Primary: `PER-07`, `PER-05`, `PER-03`; Approver: `PER-06`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Event exists in `DRAFT` (or `APPROVED`) state (`UJ-06`) with configured dates, venue/virtual link, and (if registration enabled) at least one active ticket tier or linked registration form. Optional Event Website (`SITE`) designed. |
| **User Goal** | Validate completeness, pass any workspace governance approval, bind SEO/custom domain settings, and make the event publicly live for registration, ticketing, and API access. |
| **Actions** | 1. Open **Event Website & Publish** tab. 2. Configure brand theme, SEO/OpenGraph metadata, and optional Custom Domain (verify DNS TXT/CNAME). 3. Run multi-viewport **Live Preview** (desktop/tablet/mobile) + Accessibility Warning review. 4. Click **Publish Event** (or **Submit for Approval** if workspace policy gates publishing). 5. If gated, wait for `PER-06`/`PER-03` approval (`UJ-15`). 6. Copy live Event URL, QR code, and `.ics` feed. |
| **Screens Required** | `SCR-SITE-EDITOR` Event Website Builder & Preview, `SCR-SITE-DOMAIN` Custom Domain & SSL Verification Panel, `SCR-EVT-PUBLISH` Pre-Publish Readiness Checklist Modal, `SCR-EVT-LIVE` Published Event Summary & Share Dialog. |
| **System Responses** | Executes deterministic pre-publish checklist (`EVENT-FR-005`: dates, TZ, venue/link, ≥1 ticket or form, verified domain if bound, safe HTML check); if approval policy active, transitions `DRAFT → PENDING_APPROVAL` and starts Approval workflow (`UJ-15`); otherwise transitions `DRAFT → PUBLISHED`, purges/primes CDN/Redis page cache, provisions/verifies ACME TLS if custom domain bound, generates sitemap/OpenGraph tags, writes `event_status_history`, and emits `event.published`. |
| **API Interactions** | `GET /api/v1/events/:id/publish-readiness` · `POST /api/v1/sites/:id/domains` · `POST /api/v1/sites/:id/domains/:domainId/verify` · `POST /api/v1/sites/:id/publish` · `POST /api/v1/events/:id/publish` · `GET /api/v1/public/events/:slug` |
| **Data Created** | `event_status_history` (`DRAFT → [PENDING_APPROVAL →] PUBLISHED`), updated `events.published_at`, `event_sites` published snapshot, `custom_domains` TLS status, `org_audit_logs`. Event: `event.published`. |
| **Permissions Required** | `event:core:publish`, `site:builder:publish`. Custom domain binding requires `site:domain:manage` + plan entitlement. |
| **Failure Scenarios** | • **Missing prerequisites (`ERR-018`)**: `422 EVENT_PUBLISH_PRECONDITION_FAILED` returns actionable checklist of missing items (e.g., no ticket tier or meeting link).<br>• **Custom domain already claimed (`ERR-044`)**: `409 CUSTOM_DOMAIN_ALREADY_CLAIMED`.<br>• **DNS TXT/CNAME pending (`ERR-045`)**: `422 DNS_VERIFICATION_PENDING_OR_FAILED` showing expected vs. actual DNS records.<br>• **Plan lacks custom domain (`ERR-047`)**: `402 CUSTOM_DOMAIN_ENTITLEMENT_REQUIRED`.<br>• **Unsafe custom HTML/JS (`ERR-046`)**: `422 SITE_UNSAFE_HTML_REJECTED`.<br>• **Approval rejected**: Event returns to `DRAFT` with reviewer comments (`UJ-15`). |
| **Successful Completion** | Event status is `PUBLISHED`, public Event Website renders SSR/edge-cached (`LCP ≤ 1.8s`, `TTFB ≤ 200ms`), embedded registration/tickets are live, public API serves event JSON, and `event.published` triggers any attached Workflows (`UJ-14`). |

---

## `UJ-08` — Form Creation (Classic/Conversational, Logic, Calculations & AI) *(Primary: `PER-09`, `PER-07`, `PER-05`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authenticated user with `form:builder:create` enters an active Workspace to build a standalone intake form, event registration form, survey, live poll, or graded quiz. |
| **User Goal** | Author a validated, accessible, multi-page or conversational form with rich fields, repeating sections, file uploads, conditional visibility, calculations, and CRM contact mappings. |
| **Actions** | 1. Click **Forms → New Form** (choose Blank, Template, or **AI Form Generation Assistant** `UJ-16`). 2. Select **Classic** or **Conversational** layout. 3. Drag/drop (or keyboard-reorder) fields from the 35+ field library (including repeating tables, matrix, file upload, signature pad, payment line, quiz scoring). 4. Configure field properties, regex/masks, PII classification, and CRM field mappings. 5. Author IF/AND/OR conditional logic rules & sandboxed arithmetic formulas. 6. Run live preview + built-in WCAG 2.2 AA accessibility checker. 7. Auto-save `DRAFT`. |
| **Screens Required** | `SCR-FRM-LIST` Forms & Surveys Hub, `SCR-FRM-NEW` Creation Picker (Blank / Template / AI Prompt), `SCR-FRM-STUDIO` Visual Drag-and-Drop Form Studio (Field Palette, Canvas, Inspector, Logic Builder, Formula Editor, Accessibility Panel, Responsive Preview). |
| **System Responses** | Auto-saves draft schema JSON AST with optimistic concurrency (`version_etag`); compiles logic & formula rules into safe non-`eval` AST (`BR-015`); runs topological dependency cycle check (`VAL-016`); enforces unique `field_key` (`VAL-014`) and size limits (`VAL-015`: ≤500 fields, ≤50 pages, ≤200 rules); outputs non-blocking WCAG warnings (missing labels/contrast/alt text). |
| **API Interactions** | `POST /api/v1/ai/form-generator/generate` *(optional)* · `POST /api/v1/forms` · `PATCH /api/v1/forms/:id/draft` *(with `If-Match: etag`)* · `POST /api/v1/forms/:id/validate-schema` · `POST /api/v1/forms/:id/mappings/crm` |
| **Data Created** | `forms` (`status=DRAFT`, `current_draft_schema_jsonb`, `etag`), `form_field_crm_mappings`, optional `quiz_rubrics` / `survey_config`, `org_audit_logs`. Event: `form.draft_saved`. |
| **Permissions Required** | `form:builder:create`, `form:builder:read`, `form:builder:update`. AI generation path requires `ai:assistant:form_generator`. |
| **Failure Scenarios** | • **Circular formula/logic (`ERR-021`)**: `422 FORM_CIRCULAR_DEPENDENCY` highlights exact loop path (`a → b → a`).<br>• **Concurrent editor conflict (`ERR-022`)**: `409 FORM_OPTIMISTIC_LOCK_CONFLICT` prompts reload/merge without clobbering peer changes.<br>• **Invalid formula syntax (`ERR-023`)**: `422 FORM_INVALID_FORMULA_SYNTAX` shows token offset & hint.<br>• **Duplicate `field_key` (`ERR-024`)**: `422 FORM_DUPLICATE_FIELD_KEY`.<br>• **Exceeds field/rule limits (`VAL-015`)**: `422` rejects save with count.<br>• **Survey/quiz missing answer key**: Blocks marking quiz active until scoring rubric valid. |
| **Successful Completion** | Acyclic, validated `DRAFT` Form Schema AST is persisted in PostgreSQL with CRM mappings and WCAG review complete, ready for versioned publishing (`UJ-09`). |

---

## `UJ-09` — Form Publishing, Versioning & Multi-Channel Distribution *(Primary: `PER-09`, `PER-07`, `PER-05`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Validated `DRAFT` form (`UJ-08`) exists with zero blocking schema errors (`ERR-021`–`ERR-024`). User may also be publishing `v2+` of an already-live form that has historical submissions. |
| **User Goal** | Freeze an immutable version snapshot, publish it safely without corrupting past submissions, and distribute it via Direct URL, QR code, iframe/JS embed, or Event Website block. |
| **Actions** | 1. Click **Publish** → enter optional `changeNotes`. 2. Configure submission settings (open/close dates, total submission limit, Save-and-Continue toggle, CAPTCHA, dedupe rule, thank-you redirect, optional login gate). 3. Confirm publish (or submit for workspace approval if gated). 4. Copy **Direct URL**, download **QR Code (SVG/PNG)**, copy **Embed Snippet**, or link inside Event Website Builder. 5. Later: compare diffs or one-click **Rollback** to prior version (`vN-1`). |
| **Screens Required** | `SCR-FRM-PUB-MODAL` Publish & Release Notes Modal, `SCR-FRM-SHARE` Distribution Panel (URL, QR, Embed, Event Link, Prefill Params), `SCR-FRM-VERSIONS` Immutable Version History & Diff / Rollback Drawer. |
| **System Responses** | Validates AST & limits; snapshots immutable row in `form_versions` (`v1, v2, ...` — `BR-014`); updates `forms.active_version_id`; caches published schema at Redis/CDN edge for sub-1.2s load (`PERF-02`); generates SVG/PNG QR asset; emits `form.published`. Historical submissions remain pinned to their original `form_version_id`. |
| **API Interactions** | `POST /api/v1/forms/:id/publish` · `PATCH /api/v1/forms/:id/settings` · `GET /api/v1/forms/:id/versions` · `POST /api/v1/forms/:id/versions/:versionId/rollback` · `GET /api/v1/forms/:id/qr` · `GET /api/v1/public/forms/:slug` |
| **Data Created** | `form_versions` (immutable `schema_jsonb`, `version_number`, `published_at`, `published_by`, `change_notes`), updated `forms.active_version_id` & `status=PUBLISHED`, `org_audit_logs`. Event: `form.published`. |
| **Permissions Required** | `form:builder:publish`; rollback requires `form:version:rollback`. |
| **Failure Scenarios** | • **Schema errors still present (`ERR-021`/`ERR-023`/`ERR-024`)**: Publish blocked with jump-to-field links.<br>• **Missing RBAC publish permission (`ERR-006`)**: `403 RBAC_FORBIDDEN`; offers **Request Approval** button.<br>• **Abuse/phishing heuristic flagged**: Temporarily holds form or suspends via `ERR-113` (`451`) pending review.<br>• **Archived workspace (`BR-010`)**: Blocks publishing until workspace restored.<br>• **Rollback while user filling old draft**: Server gracefully handles both versions cleanly because `form_version_id` is pinned on submission. |
| **Successful Completion** | Immutable `form_versions` row exists in PostgreSQL, public renderer URL/QR/embed serves the published schema (`PERF-02 ≤ 1.2s`), historical submissions remain uncorrupted, and `form.published` event is emitted. |

---

## `UJ-10` — Public Form Submission & Event Registration *(Primary: `PER-13` Attendee / Respondent)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Published form (`UJ-09`) or free/RSVP event registration (`UJ-07`) is open within its window and below submission/capacity cap. Respondent accesses via Public Form URL, embedded Event Website, QR code, or Mobile PWA. |
| **User Goal** | Complete and submit accurate registration or intake information (including file attachments and conditional steps) quickly on mobile or desktop with instant confirmation. |
| **Actions** | 1. Open form (optionally guided by **AI Registration Assistant** `UJ-16`). 2. Fill visible fields; conditional rules show/hide/skip steps and auto-calculate derived fields in real time. 3. Upload supporting file(s) via direct-to-S3 pre-signed upload. 4. Optional: click **Save & Continue Later**. 5. Sign inline signature pad / accept explicit privacy/consent checkbox. 6. Complete CAPTCHA if enabled and click **Submit**. |
| **Screens Required** | `SCR-PUB-FORM` Public Form Renderer (Classic multi-step or Conversational), `SCR-PUB-SAVED` Save-and-Continue Resume Confirmation, `SCR-PUB-THANKYOU` Dynamic Thank-You / Confirmation Screen (with calendar `.ics` / download receipt / redirect). |
| **System Responses** | Validates files by MIME/magic-bytes & size limits (`SEC-08`); on submit, **re-executes all conditional logic, formulas, and required validations server-side** (`P054` — preventing client tampering); excludes conditionally hidden fields from required validation (`BR-016`); persists submission transactionally pinned to exact `form_version_id` with idempotency key; updates search index asynchronously; auto-upserts deduplicated CRM Contact + Consent Ledger (`P110–111`); emits `form.submitted` triggering Workflows (`UJ-14`), confirmation emails, and optional e-sign docs. |
| **API Interactions** | `GET /api/v1/public/forms/:slug` · `POST /api/v1/public/forms/:slug/uploads/presign` · `POST /api/v1/public/forms/:slug/drafts` · `POST /api/v1/public/forms/:slug/submissions` *(with `Idempotency-Key`)* |
| **Data Created** | `form_submissions` (pinned to `form_version_id`, JSONB answers, computed values, `idempotency_key`), `file_attachments`, `contacts` (upsert) + `contact_consents` (append-only), `attendees` (if event registration), `analytics_events`. Events: `form.submitted`, `contact.upserted`, `attendee.registered`. |
| **Permissions Required** | Public anonymous (or authenticated Attendee if form requires login); rate-limited per IP/form (`ERR-029`). |
| **Failure Scenarios** | • **Server validation error (`ERR-025`)**: `422 SUBMISSION_VALIDATION_FAILED` returns per-field map with accessible `aria-live` error focus.<br>• **Form closed / limit hit (`ERR-026`)**: `410 FORM_CLOSED_OR_LIMIT_REACHED` displays custom closed message.<br>• **Duplicate submission (`ERR-027`)**: Matching `Idempotency-Key` returns cached `200`; duplicate unique-field rule returns `409`.<br>• **Disallowed file / spoofed magic bytes (`ERR-028`)**: `415 FILE_TYPE_OR_SIZE_REJECTED` (quarantined & audited).<br>• **Rate limit / bot surge (`ERR-029`)**: `429 SUBMISSION_RATE_LIMITED` + CAPTCHA.<br>• **Tenant soft-grace quota hit (`BR-006`)**: Live submission **still succeeds** while alerting Org Admin (`CON-04`). |
| **Successful Completion** | Submission committed transactionally in PostgreSQL (`PERF-04 ≤ 400ms`), files securely stored in tenant-isolated S3 (`tenants/{tenant_id}/...`), CRM contact & consent ledger updated, confirmation screen/email delivered, and `form.submitted` published to Event Bus. |

---

## `UJ-11` — Ticket Purchase & Checkout (Including Promo Codes, Holds & Waitlists) *(Primary: `PER-13` Attendee)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Published event (`UJ-07`) has active paid or free ticket tiers (`status=PUBLISHED`). Attendee visits Event Website checkout or interacts with AI Registration Assistant (`UJ-16`). |
| **User Goal** | Select desired ticket tier(s) and optional breakout sessions, apply eligible promo/discount codes, lock inventory fairly during checkout, and submit payment securely without double charges or overselling. |
| **Actions** | 1. Select ticket tier(s) & quantities (plus optional sessions/add-ons). 2. If tier sold out, click **Join Waitlist** (`P065`). 3. Click **Continue to Checkout** (acquires timed atomic inventory hold, e.g., 10–15 min countdown). 4. Complete attendee details / conditional registration form (`UJ-10`). 5. Enter promo/discount code (optional). 6. Review server-calculated subtotal, discount, tax, and total. 7. Accept refund/terms policy + enter payment details inside PCI-isolated Payment Provider Elements SDK (never touches our servers). 8. Click **Complete Order**. |
| **Screens Required** | `SCR-PUB-EVT-SITE` Public Event Website & Ticket Picker, `SCR-CHK-WAITLIST` Waitlist Join Dialog, `SCR-CHK-FLOW` Checkout Stepper (Hold Timer Banner, Attendee Form, Promo Code, Tax Summary, Embedded Payment Element), `SCR-CHK-PROCESSING` Payment Processing / 3DS Challenge Screen. |
| **System Responses** | Acquires atomic PostgreSQL/Redis reservation hold (`R-04` — prevents flash-sale overselling at ≥1,000 req/sec); validates promo eligibility/window/limits; recalculates **all totals and taxes strictly server-side** in integer minor units (`SEC-07`, `NFR-07`); creates idempotent `PaymentIntent` via Payment Provider Abstraction (`P100–101`); surfaces 3DS/SCA challenge if issuer requires. |
| **API Interactions** | `GET /api/v1/public/events/:slug/tickets` · `POST /api/v1/public/events/:slug/waitlist` · `POST /api/v1/public/checkouts/holds` · `POST /api/v1/public/checkouts/:holdId/apply-promo` · `POST /api/v1/public/checkouts/:holdId/attendees` · `POST /api/v1/public/checkouts/:holdId/payment-intent` *(with `Idempotency-Key`)* |
| **Data Created** | `inventory_holds` (`expires_at`), `orders` (`status=PENDING_PAYMENT`, integer minor-unit totals & tax breakdown), `order_items`, `payment_intents` (`idempotency_key`), `waitlist_entries` *(if sold out)*, `promo_redemptions` (reserved). Event: `checkout.initiated`. |
| **Permissions Required** | Public anonymous (or authenticated Attendee). Rate-limited + bot-protected (`SEC-11`). Zero raw PAN/CVV accepted. |
| **Failure Scenarios** | • **Inventory exhausted (`ERR-034`)**: `409 TICKET_INVENTORY_EXHAUSTED` displays exact remaining qty + Waitlist CTA.<br>• **Hold timer expired (`ERR-035`)**: `410 CHECKOUT_HOLD_EXPIRED` releases reservation atomically & restarts selection.<br>• **Invalid/expired promo (`ERR-036`)**: `422 PROMO_CODE_INVALID_OR_EXHAUSTED` clears promo & explains reason.<br>• **Card declined (`ERR-065`)**: `402 PAYMENT_DECLINED_BY_GATEWAY` **preserves active hold** so attendee can try another card.<br>• **Gateway outage (`ERR-067`)**: `502 PAYMENT_PROVIDER_UNAVAILABLE` preserves idempotency key for safe retry.<br>• **Event cancelled mid-checkout**: Commit re-checks `event.status === 'PUBLISHED'` under lock and aborts cleanly with zero charge.<br>• **Idempotency payload mismatch (`ERR-109`)**: `409`. |
| **Successful Completion** | Order sits safely in `PENDING_PAYMENT` (or transitions immediately to `PAID` for $0 free/100%-discounted orders) with atomically reserved inventory and confirmed client submission awaiting authoritative webhook settlement (`UJ-12`). |

---

## `UJ-12` — Payment Confirmation, Ledger Posting, Invoice & QR Issuance *(Primary: `PER-13` Attendee, `PER-11` Finance User)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Attendee completes checkout payment submission (`UJ-11`), or payment gateway sends asynchronous confirmation/failure webhook (`payment_intent.succeeded` / `failed` / `charge.refunded`). |
| **User Goal** | Guarantee authoritative, tamper-proof settlement confirmation, balanced double-entry accounting, sequential tax invoice delivery, cryptographic QR ticket issuance, and clear reconciliation for Finance. |
| **Actions** | **System/Gateway**: Deliver signed webhook → verify HMAC → settle transaction idempotently.<br>**Attendee (`PER-13`)**: 1. View Order Confirmation screen with instant QR tickets & invoice download link. 2. Receive email/WhatsApp confirmation + calendar `.ics` + optional waiver e-sign request.<br>**Finance (`PER-11`)**: 3. Open **Finance → Transactions & Ledger** to verify balanced debit/credit entries, taxes, gateway fees, and payout reconciliation (or initiate refund if needed). |
| **Screens Required** | `SCR-CHK-CONFIRM` Order Confirmation & QR Preview Screen, `SCR-ATT-ORDER` Attendee Portal Order/Invoice/QR Wallet, `SCR-FIN-TXNS` Finance Transactions & Reconciliation Console, `SCR-FIN-LEDGER` Double-Entry Journal & Tax Report Screen. |
| **System Responses** | Verifies cryptographic gateway webhook signature (`SEC-07`); deduplicates event ID idempotently (`P102`); inside one ACID transaction: marks `orders.status = PAID`, converts `inventory_holds` → committed sold count, writes **balanced double-entry journal** (`SUM(debits) === SUM(credits)` — `P105`), generates sequential immutable tax invoice (`P103`), mints HMAC-signed unique **QR Ticket tokens** (`P066`), upserts Attendee & CRM Contact (`P068`/`P110`), queues async PDF invoice/ticket generation (`PERF-08 ≤ 2.5s`), and emits `order.paid` + `ticket.issued` onto Event Bus. |
| **API Interactions** | `POST /api/v1/webhooks/payments/:provider` *(signed)* · `GET /api/v1/public/orders/:orderRef/status` · `GET /api/v1/attendee/orders/:id` · `GET /api/v1/attendee/invoices/:id/pdf` · `GET /api/v1/finance/transactions` · `GET /api/v1/finance/ledger/journals` · `POST /api/v1/finance/orders/:id/refunds` |
| **Data Created** | `webhook_events` (dedup log), `payment_transactions` (`SUCCEEDED`), `ledger_journals` + `ledger_entries` (balanced debit/credit), `invoices` (sequential immutable number), `tickets` (cryptographic HMAC QR payload), `attendees`, `doc_instances` (invoice/ticket PDFs in S3). Events: `order.paid`, `ticket.issued`, `invoice.finalized`. |
| **Permissions Required** | Payment webhook: cryptographic provider signature (no JWT). Attendee: `ticket:own:read`, `ledger:invoice:read_own`. Finance: `payment:transaction:read`, `payment:reconciliation:read`, `ledger:journal:read`, `ledger:invoice:read`, `payment:refund:issue`. |
| **Failure Scenarios** | • **Invalid webhook signature (`ERR-064`)**: `400 PAYMENT_WEBHOOK_SIGNATURE_INVALID` rejected immediately with zero DB mutation + security warning.<br>• **Duplicate webhook delivery**: Idempotently returns `200 OK` with zero double-issuance or duplicate ledger posting.<br>• **Unbalanced ledger journal (`ERR-068`)**: `500 LEDGER_UNBALANCED_JOURNAL_REJECTED` aborts DB transaction immediately + pages P0 SRE.<br>• **Attempt to edit finalized invoice (`ERR-069`)**: `409 INVOICE_IMMUTABLE_USE_CREDIT_NOTE`.<br>• **PDF render timeout (`ERR-072`)**: Retries 3× in worker pool → DLQ; QR still visible live in web/PWA immediately.<br>• **Refund exceeds captured amount (`ERR-066`)**: `409 REFUND_EXCEEDS_CAPTURED_AMOUNT`.<br>• **Browser closed before redirect**: Webhook still completes 100% of fulfillment independently of browser session. |
| **Successful Completion** | Order is `PAID`, inventory committed, double-entry journal balanced, immutable invoice PDF issued, cryptographic QR tickets accessible in Email + Attendee Portal, and `order.paid`/`ticket.issued` trigger downstream workflows (`UJ-14`). |

---

## `UJ-13` — Attendee Check-In (Online & Offline Staff PWA + Badge + Session Tracking) *(Primary: `PER-08` Event Staff, `PER-07` Event Manager, `PER-13` Attendee)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Event is `PUBLISHED`/`LIVE` (`UJ-07`). Staff (`PER-08`) is assigned to the event (`attendee:checkin:scan`) and opens the **Staff Mobile Check-In PWA** (`P128`). Attendee (`PER-13`) arrives with digital QR pass (Attendee PWA/Email/Apple-Google wallet export) or printed ticket. |
| **User Goal** | Validate ticket authenticity rapidly, prevent duplicate/fraudulent/wrong-session entry, print attendee badge on demand, and record attendance accurately **even during venue Wi-Fi outages**. |
| **Actions** | **Pre-Doors (`PER-08`)**: 1. Sign in to Staff PWA → select assigned event & gate/session → download encrypted offline manifest.<br>**At Door (`PER-08` + `PER-13`)**: 2. Attendee presents QR code. 3. Staff scans via camera/kiosk (or searches name/email fallback). 4. PWA flashes instant `GREEN` (Valid) / `AMBER` (Duplicate) / `RED` (Invalid/Revoked/Wrong Session) feedback. 5. Tap **Print Badge** (if enabled). 6. Scan breakout session QR at room doors. 7. When offline → scans queue locally → auto-delta-sync upon reconnect. |
| **Screens Required** | `SCR-CHK-PWA-EVENTS` Assigned Events & Sync Readiness Screen, `SCR-CHK-PWA-SCAN` Full-Viewport QR Scanner & Result Overlay (`GREEN`/`AMBER`/`RED` high-contrast), `SCR-CHK-PWA-SEARCH` Attendee Lookup & Manual Check-In Sheet, `SCR-CHK-PWA-SYNC` Offline Queue & Conflict Monitor. |
| **System Responses** | Verifies cryptographic QR HMAC signature + event/session entitlement + revocation/transfer state + prior scan status (`<200ms` online `PERF-05`; `<50ms` offline via encrypted IndexedDB + local public key); logs check-in record with gate, device ID, staff ID, UTC timestamp; emits `attendee.checked_in` (online or on sync); triggers optional badge PDF/ZPL job & real-time live attendance counter updates. |
| **API Interactions** | `GET /api/v1/checkin/events/:eventId/manifest?since=...` · `POST /api/v1/checkin/events/:eventId/scan` · `POST /api/v1/checkin/events/:eventId/sessions/:sessionId/scan` · `POST /api/v1/checkin/events/:eventId/sync-batch` · `DELETE /api/v1/checkin/:checkinId` *(undo)* · `POST /api/v1/checkin/:checkinId/badge` |
| **Data Created** | `checkin_logs` (event/session, ticket ID, staff ID, gate, `offline_device_ts`, `synced_at`), updated `tickets.checked_in_at`, `session_attendances`, `badge_print_jobs`. Event: `attendee.checked_in`. |
| **Permissions Required** | `attendee:checkin:scan`, `attendee:checkin:manifest_sync`, `attendee:session:scan`. Undo/override requires `attendee:checkin:undo` (Supervisor / `PER-07`). |
| **Failure Scenarios** | • **Forged/corrupt QR (`ERR-039`)**: `RED` alert + `400 QR_SIGNATURE_INVALID` + security log.<br>• **Duplicate scan (`ERR-040`)**: `AMBER` alert displaying exact prior check-in timestamp, gate, and staff name.<br>• **Transferred/refunded/cancelled ticket (`ERR-041`)**: `RED` alert explaining revocation (`TICKET_REVOKED_OR_TRANSFERRED`).<br>• **Session tier ineligible (`ERR-042`)**: `RED/AMBER` `SESSION_ACCESS_DENIED`.<br>• **Room capacity full (`ERR-043`)**: `409 SESSION_CAPACITY_FULL` (supervisor override optional).<br>• **Staff assignment revoked mid-event (`ERR-098`)**: PWA immediately wipes local encrypted IndexedDB cache & signs out.<br>• **Offline dual-gate duplicate sync (`ERR-099`)**: Acknowledges idempotently, retains both logs, alerts `PER-07` supervisor.<br>• **Excessive device clock skew (`ERR-100`)**: Warns staff to enable network time. |
| **Successful Completion** | Valid attendee checked in (badge printed if enabled), attendance recorded in PostgreSQL (immediately or via reconciled delta sync with zero lost scans), dashboard live counts updated, and `attendee.checked_in` emitted for downstream workflows/surveys. |

---

## `UJ-14` — Workflow Creation, Validation & Activation *(Primary: `PER-10` Workflow Admin, `PER-04`, `PER-05`, `PER-16`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authorized user (`workflow:builder:create`) opens the **Automation** section in an active Workspace. Target events, forms, CRM fields, templates, or approval roles exist. |
| **User Goal** | Design, validate, dry-run, and activate a reliable multi-step visual DAG workflow (or AI-generated workflow) that automates cross-domain actions without brittle external glue code. |
| **Actions** | 1. Click **Workflows → New Workflow** (Blank, Template, or **AI Workflow Generation Assistant** `UJ-16`). 2. Choose **Trigger Node** (Domain event e.g. `form.submitted`, `order.paid`, `attendee.checked_in`, Inbound Webhook, or Cron schedule). 3. Add **Conditional Branches / Split-Merge**, **Delay/Wait**, **Human Approval Node** (`UJ-15`), and **Action Nodes** (Email/SMS/WhatsApp, Generate/E-Sign Doc, Update CRM, Outbound Webhook/HTTP, Invoke AI tool). 4. Map dynamic upstream variables & error/retry policy. 5. Run **Validate Graph & Dry-Run Test**. 6. Toggle **Publish / Activate**. |
| **Screens Required** | `SCR-WF-LIST` Workflows & Execution Health Hub, `SCR-WF-DESIGNER` Visual Node-Based DAG Designer (Canvas, Node Palette, Config Drawer, Expression Picker, Cycle Validator, Keyboard Navigation Mode), `SCR-WF-RUNS` Run Trace Inspector & DLQ Replay Console. |
| **System Responses** | Validates DAG acyclicity (`ERR-048`), blocks SSRF private/internal IP targets (`ERR-049`), enforces tenant permission scope on action nodes, detects max execution depth (`ERR-050`), saves immutable published workflow version, registers Event-Bus trigger subscription (or signed inbound webhook endpoint), and begins enqueueing durable BullMQ jobs (`PERF-06 ≤ 1.5s` trigger-to-first-step) with exponential backoff (5×) and DLQ visibility. |
| **API Interactions** | `POST /api/v1/ai/workflow-generator/generate` *(optional)* · `POST /api/v1/workflows` · `PATCH /api/v1/workflows/:id/draft` · `POST /api/v1/workflows/:id/validate` · `POST /api/v1/workflows/:id/dry-run` · `POST /api/v1/workflows/:id/publish` · `GET /api/v1/workflows/:id/runs` · `POST /api/v1/workflows/runs/:runId/replay` |
| **Data Created** | `workflows`, `workflow_versions` (immutable DAG JSON), `workflow_triggers`, upon trigger: `workflow_runs`, `workflow_step_logs`, `dead_letter_jobs` *(if exhausted)*, `org_audit_logs`. Events: `workflow.published`, `workflow.run_completed`, `workflow.run_failed`. |
| **Permissions Required** | `workflow:builder:create`, `workflow:builder:read`, `workflow:builder:update`, `workflow:builder:publish`; replay/cancel require `workflow:run:replay` / `workflow:run:cancel`. |
| **Failure Scenarios** | • **Cyclic DAG (`ERR-048`)**: `422 WORKFLOW_CYCLE_DETECTED` highlights offending edge(s) on canvas.<br>• **SSRF URL blocked (`ERR-049`)**: `422 WORKFLOW_SSRF_URL_BLOCKED` + `security_audit_logs` entry.<br>• **Cascading infinite loop / max depth (`ERR-050`)**: `429 WORKFLOW_DEPTH_OR_QUOTA_EXCEEDED` halts run cleanly & alerts Ops.<br>• **External action failure (`ERR-051`)**: Retries 5× with exponential backoff + jitter → routes to visible DLQ with one-click Replay.<br>• **Missing required variable binding**: Dry-run/validate highlights offending node before publish.<br>• **Workspace archived (`BR-010`)**: Auto-pauses active workflow triggers. |
| **Successful Completion** | Active immutable workflow version is registered on the Event Bus, dry-run passes, matching domain events execute deterministically across queued workers with full step-by-step audit traces and zero silent job drops (`NFR-05`). |

---

## `UJ-15` — Human-in-the-Loop Approval Flow *(Primary: `PER-06`, `PER-03`, `PER-04`, `PER-11`, `PER-14`; Requester: `PER-07`, `PER-09`, `PER-10`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Active workflow (`UJ-14`) reaches an **Approval Node** — OR a gated action (Event Publish, Form Publish, High-Value Refund, VIP Comp Ticket, Vendor Contract) creates a pending approval task assigned to user(s), role, or quorum group. |
| **User Goal** | Review complete contextual evidence quickly, record an auditable Approve/Reject/Request-Changes decision (with mandatory justification if configured), respect SLA deadlines/delegations, and resume or terminate the downstream process cleanly. |
| **Actions** | **Approver**: 1. Receive Email/Push/In-App notification (or Slack/Teams deep link). 2. Open **Approvals Inbox** (or click tokenized email link). 3. Inspect attached payload (event details, refund ledger impact, form diff, PDF draft). 4. Enter justification comment. 5. Click **Approve**, **Reject**, or **Request Changes**. *(Optional: configure Out-of-Office Delegation prior to absence.)* |
| **Screens Required** | `SCR-APP-INBOX` Unified Approvals Inbox (Pending / Completed / Delegated / Escalated tabs), `SCR-APP-DETAIL` Approval Decision Detail View (Context Payload, Quorum Progress Bar, History Timeline, Decision Buttons + Justification Box), `SCR-APP-DELEGATE` Out-of-Office Delegation Settings. |
| **System Responses** | Verifies approver assignment & anti-self-approval rule (`ERR-052`); enforces comment requirement if policy set (`ERR-054`); atomically records decision in PostgreSQL; evaluates group quorum rule (First-Response / Majority / Unanimous); once resolved, **resumes paused Workflow DAG branch** (`APPROVED` vs `REJECTED`), notifies requester, writes tamper-evident records to both `workflow_audit_logs` and `org_audit_logs`; if SLA expires without decision, fires automated reminder & escalation to fallback approver. |
| **API Interactions** | `GET /api/v1/approvals/tasks?status=PENDING` · `GET /api/v1/approvals/tasks/:id` · `POST /api/v1/approvals/tasks/:id/decide` · `POST /api/v1/approvals/tasks/:id/override` *(emergency Org Admin)* · `PUT /api/v1/approvals/delegation` |
| **Data Created** | `approval_tasks`, `approval_decisions` (immutable actor, outcome, comment, IP, UTC timestamp), `approval_delegations`, `workflow_audit_logs`, `org_audit_logs`. Events: `approval.requested`, `approval.decided`, `approval.escalated`. |
| **Permissions Required** | `approval:task:read_own`, `approval:task:decide`, `approval:delegation:manage`. Emergency override requires `approval:task:override` (heavily audited). Audit read: `approval:audit:read`. |
| **Failure Scenarios** | • **Unauthorized or self-approval (`ERR-052`)**: `403 APPROVAL_NOT_ASSIGNED_OR_SELF_BLOCKED` + audit log.<br>• **Task already resolved by peer in first-response quorum (`ERR-053`)**: `409 APPROVAL_ALREADY_RESOLVED` showing resolver & outcome.<br>• **Missing required comment (`ERR-054`)**: `422 APPROVAL_COMMENT_REQUIRED` focuses textarea.<br>• **Approver OOO without delegation**: SLA timer triggers escalation email & reassigns to escalation role.<br>• **External Collaborator ACL revoked mid-review**: `403 RBAC_FORBIDDEN`; workflow notifies `PER-10` to reassign approver. |
| **Successful Completion** | Quorum/single decision is immutably persisted with timestamp and justification, requester is notified, and the suspended business process (workflow, publish, refund, or contract) resumes deterministically down its `APPROVED` or `REJECTED` path. |

---

## `UJ-16` — AI Assistant Usage (All 8 Specialized Assistants via Centralized Gateway) *(Primary: `PER-03`–`PER-07`, `PER-09`–`PER-13`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Tenant has AI assistant(s) enabled under Org Security Policy (`P091`) and available monthly token/budget quota (`P089`). User opens any of the **8 specialized assistants**: (1) Event Planner, (2) Form Generator, (3) Form Optimizer, (4) Workflow Generator, (5) Registration Copilot, (6) Attendee Support Agent, (7) Business Analytics BI, or (8) Reports/Docs/Marketing Assistant. |
| **User Goal** | Accomplish complex creation, optimization, Q&A, or BI synthesis dramatically faster (`≥60%` target) via grounded, safe, deterministic AI assistance with **human preview/confirmation** before mutating critical data. |
| **Actions** | 1. Invoke contextual AI drawer/inline copilot inside the active module (or public Event Site/PWA for `PER-13`). 2. Enter natural-language prompt (e.g., *"Build a 2-day FinTech summit with VIP/General tiers"*, *"Add conditional dietary logic"*, *"What was our Q3 VIP conversion?"*, or *"Can I transfer my ticket?"*). 3. Review streamed response with inline RAG source citations / structured draft preview. 4. Inspect diffs & click **Apply / Create Draft / Insert** (never auto-charges or auto-publishes). 5. Optional: rate response quality (thumbs up/down) or escalate Attendee Support chat to a human organizer. |
| **Screens Required** | `SCR-AI-DRAWER` Contextual Streaming AI Copilot Drawer (structured preview cards, Apply/Discard buttons, source citations, token usage badge for admins), `SCR-PUB-AI-CHAT` Public Registration & Support Widget (with Human Handoff CTA), `SCR-AI-GOV` Org Admin AI Governance, RAG KB Upload & Token Budget Console. |
| **System Responses** | Routes 100% of calls through Centralized AI Model Gateway (`P086–087`); checks tenant policy, budget cap, and rate limit; runs PII/prompt-injection guardrails (`P091`); resolves versioned prompt template (`P088`); retrieves **strictly `tenant_id`+`workspace_id`-filtered RAG chunks** (`P090` RLS); invokes typed Tool Registry schemas for live prices/inventory/analytics (zero hallucinated numbers); streams tokens (`PERF-09 ≤ 1.5s` Flash / `≤ 3.5s` Reasoning); validates structured JSON outputs (up to 2 auto-repairs); meters exact input/output tokens to `ai_usage_ledger` (`P089`). |
| **API Interactions** | `POST /api/v1/ai/gateway/chat` *(SSE stream)* · `POST /api/v1/ai/event-planner/generate` · `POST /api/v1/ai/form-generator/generate` · `POST /api/v1/ai/form-optimizer/analyze` · `POST /api/v1/ai/workflow-generator/generate` · `POST /api/v1/ai/registration/assist` · `POST /api/v1/ai/support/ask` · `POST /api/v1/ai/analytics/query` · `POST /api/v1/ai/marketing-docs/draft` · `POST /api/v1/ai/feedback` |
| **Data Created** | `ai_conversations`, `ai_messages` (with citation refs & tool calls), `ai_usage_ledger` (tokens, model, cost micro-cents), `ai_invocation_audits` (guardrail flags), plus target domain `DRAFT` record **only after explicit user confirmation**. Event: `ai.invocation_completed`. |
| **Permissions Required** | `ai:gateway:invoke` + assistant-specific key (`ai:assistant:event_planner`, `form_generator`, `form_optimizer`, `workflow_generator`, `analytics`, `marketing_docs`) + target domain RBAC permission. Public `AIATT` scoped to `PUBLIC_EVENT` only; private order lookup requires verified Attendee (`attendee:own:read`). |
| **Failure Scenarios** | • **Budget/token cap reached (`ERR-055`)**: `402 AI_BUDGET_OR_TOKEN_QUOTA_EXCEEDED`; attendee bots degrade gracefully to static FAQ/Contact form.<br>• **Assistant disabled by Security Officer (`ERR-056`)**: `403 AI_ASSISTANT_DISABLED_BY_POLICY`.<br>• **Prompt injection / unsafe content (`ERR-057`)**: `422 AI_GUARDRAIL_VIOLATION_BLOCKED` + audit flag.<br>• **Primary LLM provider outage (`ERR-058`)**: Auto-failover to secondary provider; if all unavailable, `503` graceful retry notice.<br>• **Invalid structured JSON output (`ERR-059`)**: Auto-runs 2 repair retries before clean retry prompt.<br>• **Too few form starts for optimizer (`ERR-060`)**: `422` explains minimum `≥30` starts needed.<br>• **Chat burst spam (`ERR-061`)**: `429 CHAT_RATE_LIMITED`. |
| **Successful Completion** | Accurate, cited, policy-compliant AI response or validated `DRAFT` artifact delivered within SLO, exact tokens metered against tenant budget, zero unapproved destructive mutations, and user completes Apply/Insert or receives resolved answer (or clean human handoff). |

---

## `UJ-17` — Reporting, Custom Reports, Exports & Scheduled Digests *(Primary: `PER-12`, `PER-01`–`PER-07`, `PER-10`, `PER-11`)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authorized user holds `analytics:dashboard:read` (or domain-specific read scopes such as `ledger:report:export`, `platform:dashboard:read`) inside an active Workspace/Org/Admin scope with recorded operational telemetry. |
| **User Goal** | Monitor live KPIs (registration funnel, ticket velocity, revenue, check-in rates, survey/quiz scores, workflow reliability, AI costs), build custom cross-domain reports, export datasets securely (respecting PII masking), and automate recurring stakeholder digests. |
| **Actions** | 1. Open **Analytics & Reports** (or **Platform KPIs** for `PER-01`/`PER-02`). 2. Filter by date range, workspace, event, campaign, or ticket tier. 3. Optionally ask **AI Business Analytics Assistant** (`UJ-16`) to generate a chart + executive narrative. 4. Open **Custom Report Builder** → select dataset(s), dimensions, metrics, aggregations, visualizations. 5. Run live preview (`PERF-07`). 6. Click **Export (CSV/XLSX/PDF)** or **Schedule Digest** (daily/weekly/monthly email recipients + format). |
| **Screens Required** | `SCR-ANA-HOME` Pre-Built Dashboards (Events, Forms, Surveys/Quizzes, Revenue, Workflows, AI Spend), `SCR-ANA-BUILDER` Drag-and-Drop Custom Report Builder, `SCR-ANA-EXPORTS` Async Export Jobs & Download Drawer, `SCR-ANA-SCHED` Scheduled Report Digest Manager. |
| **System Responses** | Executes indexed read-replica / rollup queries strictly scoped by `tenant_id` + RBAC workspace boundary (`PERF-07 ≤ 800ms` on 100K rows); masks PII columns automatically if actor lacks `form:submission:read_unmasked_pii` (`PER-12`, `PER-15`); streams large exports asynchronously via S3 pre-signed expiring download links; saves scheduled cron jobs dispatching PDF/CSV digests via ESP (`DEP-03`); logs export access to `org_audit_logs` / `security_audit_logs`. |
| **API Interactions** | `GET /api/v1/analytics/dashboards/:type` · `POST /api/v1/analytics/reports` · `POST /api/v1/analytics/reports/:id/query` · `POST /api/v1/analytics/exports` · `GET /api/v1/analytics/exports/:jobId` · `POST /api/v1/analytics/schedules` |
| **Data Created** | `saved_reports`, `report_schedules`, `export_jobs` (S3 key, expiring signed URL, PII-masked flag), `org_audit_logs` (`DATA_EXPORTED`). Event: `analytics.export_completed`. |
| **Permissions Required** | `analytics:dashboard:read`, `analytics:report:create`, `analytics:report:share`, `analytics:export:run`, `analytics:schedule:manage`. Unmasked PII requires `form:submission:read_unmasked_pii`. Finance ledger exports require `ledger:report:export`. |
| **Failure Scenarios** | • **Cross-workspace/finance RBAC violation (`ERR-062`)**: `403 ANALYTICS_SCOPE_DENIED`.<br>• **Heavy query >10s (`ERR-063`)**: `504 ANALYTICS_QUERY_TIMEOUT` cancels query safely and offers one-click async background export.<br>• **Invalid cross-dataset join (`ERR-095`)**: `422 REPORT_INVALID_DIMENSION_COMBINATION` explains incompatible fields.<br>• **Unverified recipient email or unsubscribed scheduled digest**: Skipped cleanly without breaking other recipients (`ERR-085`).<br>• **AI BI request exceeding scope**: AI tool layer enforces the exact same RBAC filter before executing any semantic query. |
| **Successful Completion** | Accurate, tenant-isolated, PII-compliant dashboard renders within SLO, custom report saved/shared, downloadable CSV/XLSX/PDF generated asynchronously with audit trail, or recurring schedule active. |

---

## `UJ-18` — Subscription Upgrade & Add-On Purchase *(Primary: `PER-03` Org Owner, `PER-11` Finance User)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Tenant is on Free/Starter/Trial or lower paid tier (`ACTIVE` or `PAST_DUE_GRACE`), approaching/hitting a soft-grace quota (80%/95%/100% alert — `TENANT-FR-006`) or clicking **Upgrade Plan** to unlock features (Custom Domains, Multi-Workspace, SSO, AI Token Pack, extra seats). |
| **User Goal** | Compare plans transparently, add required seats or metered add-ons, preview exact prorated charges, complete secure payment, and unlock new entitlements immediately with zero downtime. |
| **Actions** | 1. Open **Settings → Billing & Subscription** (or click Upgrade banner from `ERR-010`/`ERR-015`/`ERR-047`). 2. Compare current usage vs. plan tiers (monthly/annual toggle + Education discount if eligible). 3. Select target plan + optional seat/AI/SMS add-ons. 4. Review exact prorated line-item invoice preview & tax calculation. 5. Confirm existing payment method or add new card via Payment Elements SDK. 6. Click **Confirm Upgrade**. |
| **Screens Required** | `SCR-BIL-OVERVIEW` Billing Portal (Current Plan, Real-Time Quota Meters, Payment Method, Invoices), `SCR-BIL-PLANS` Plan Comparison & Add-On Configurator, `SCR-BIL-CHECKOUT` Proration Preview & Checkout Confirmation Modal. |
| **System Responses** | Computes server-authoritative proration & tax via billing processor (`DEP-01`); creates/updates subscription with idempotency key; on verified webhook settlement, atomically updates `tenant_entitlements`, raises quota ceilings (`seats`, `workspaces`, `AI tokens`, `custom_domains`), clears any active soft-grace warnings, issues sequential SaaS billing invoice PDF, notifies `PER-03`/`PER-11`, and emits `subscription.upgraded`. |
| **API Interactions** | `GET /api/v1/billing/plans` · `GET /api/v1/billing/subscription` · `GET /api/v1/billing/usage` · `POST /api/v1/billing/subscription/preview-change` · `POST /api/v1/billing/subscription/upgrade` *(with `Idempotency-Key`)* · `GET /api/v1/billing/invoices` |
| **Data Created** | Updated `subscriptions` & `tenant_entitlements`, `billing_invoices`, `billing_events`, `org_audit_logs` (`SUBSCRIPTION_UPGRADED`). Event: `subscription.upgraded`. |
| **Permissions Required** | Strictly restricted to `billing:subscription:read`, `billing:subscription:manage`, `billing:invoice:read`, `billing:usage:read` (`PER-03` Organization Owner & `PER-11` Billing/Finance Manager). |
| **Failure Scenarios** | • **Unauthorized role (`ERR-103`)**: `403 BILLING_PORTAL_ACCESS_DENIED` (e.g., Event Staff or Analyst).<br>• **Card declined / 3DS required (`ERR-065`/`ERR-101`)**: `402 SUBSCRIPTION_PAYMENT_FAILED` keeps current plan intact until verified payment clears (or enters `PAST_DUE_GRACE` on renewal failure — Day 0/3/7/14 smart dunning).<br>• **Downgrade requested exceeding limits (`ERR-102`)**: `409 DOWNGRADE_EXCEEDS_TARGET_LIMITS` lists exact seats/workspaces/domains to trim before downgrading.<br>• **Payment provider outage (`ERR-067`)**: `502` preserves idempotency key for safe retry.<br>• **Suspended tenant paying overdue balance**: Automatically restores tenant `SUSPENDED → ACTIVE` upon settled invoice webhook. |
| **Successful Completion** | Subscription is upgraded, new quotas/entitlements apply immediately across API Gateway & UI (no re-login required), invoice PDF is stored in Billing Portal, and audit trail records change + actor. |

---

## `UJ-19` — Account Cancellation, Offboarding & Verifiable Data Purge *(Primary: `PER-03` Org Owner; Secondary: `PER-11` Finance, `PER-02` Super Admin)*

| Dimension | Authoritative Specification |
| :--- | :--- |
| **Starting Condition** | Authenticated `PER-03` Organization Owner decides to cancel their paid subscription and/or permanently close & delete the tenant organization. *(No active ownership blocker.)* |
| **User Goal** | Cancel renewals cleanly with zero surprise charges, export business/financial/compliance records before losing access, and execute reversible grace-period cancellation followed by GDPR-compliant verifiable cryptographic erasure if deleting the tenant. |
| **Actions** | 1. Open **Settings → Billing & Subscription → Cancel Plan** (or **Organization → Danger Zone → Delete Organization**). 2. Complete optional exit reason survey & view retention/downgrade alternative (e.g., pause/downgrade to Free). 3. Run **Pre-Cancellation Export** (submissions, contacts, event history, immutable invoices/ledger, audit logs). 4. Acknowledge end-of-period access date & 30-day cooling-off retention window (before irreversible purge). 5. Re-authenticate with **Password + MFA** + type exact organization slug to confirm. 6. Submit. *(Can restore anytime during 30-day cooling-off period.)* |
| **Screens Required** | `SCR-BIL-CANCEL` Cancellation Flow (Impact Summary, Export CTA, Downgrade Option, Exit Reason), `SCR-ORG-DELETE` Danger Zone Tenant Deletion Confirmation (Step-Up MFA + Slug Type-In + Legal Hold Notice), `SCR-ORG-GRACE` Scheduled-Deletion Read-Only Banner (with One-Click Cancel Deletion). |
| **System Responses** | Verifies sole-authority Owner + step-up MFA; checks outstanding unsettled balances / live published paid events (warns & forces refund/cancellation confirmation if active events exist); cancels recurring renewal at period end (`cancel_at_period_end=true`); if Org Delete requested, transitions tenant `ACTIVE → SCHEDULED_DELETION` (30-day cooling-off, read-only mode), pauses active workflows/campaigns, revokes public API keys/webhooks/check-in manifests; dispatches countdown notices (`30d`, `7d`, `24h`); **honors statutory/legal holds** (`ERR-105` — retaining anonymized financial totals per law); upon cooling-off expiry, runs verifiable purge job (`SCHEDULED_DELETION → PURGED`) deleting S3 objects, vector embeddings, Redis keys, and anonymizing/erasing tenant rows with completion certificate. |
| **API Interactions** | `GET /api/v1/billing/cancellation-impact` · `POST /api/v1/billing/subscription/cancel` · `POST /api/v1/analytics/exports/full-tenant-archive` · `POST /api/v1/tenants/:id/schedule-deletion` · `POST /api/v1/tenants/:id/cancel-deletion` *(within 30d)* |
| **Data Created** | `tenant_lifecycle_events` (`CANCEL_REQUESTED`, `SCHEDULED_DELETION`, `PURGED`), updated `subscriptions.cancel_at_period_end`, `export_jobs` (archive), `security_audit_logs` + immutable deletion certificate (upon purge). Events: `subscription.cancelled`, `tenant.state_changed`. |
| **Permissions Required** | `billing:subscription:manage` (cancel subscription). Permanent tenant deletion strictly requires `tenant:lifecycle:delete` (**`PER-03` Organization Owner only** — never `PER-04` Org Admin or `PER-11`). |
| **Failure Scenarios** | • **Non-Owner attempt (`ERR-006`)**: `403 RBAC_FORBIDDEN`.<br>• **Step-up MFA missing (`ERR-003`)**: Blocks confirmation until fresh MFA verified.<br>• **Active legal hold (`ERR-105`)**: `409 RECORD_UNDER_LEGAL_HOLD` skips erasure on held records & documents statutory exemption.<br>• **Live published event with unrefunded tickets**: Blocks hard deletion until events are cancelled/refunded/archived.<br>• **Slug mismatch confirmation**: Submit button remains disabled.<br>• **Owner changes mind within 30 days**: One-click restore returns `SCHEDULED_DELETION → ACTIVE` cleanly without data loss.<br>• **Abuse/billing suspension override by `PER-02`**: Super Admin can pause purge pending dispute resolution. |
| **Successful Completion** | Recurring billing stops cleanly, archive exported safely, active API keys/campaigns/workflows halted, and either tenant sits in read-only recoverable `SCHEDULED_DELETION` (with countdown notifications) or completes verifiable `PURGED` erasure honoring legal/tax retention mandates. |

---

# PART III — DELIVERABLE 3: ROLE-TO-FEATURE MATRIX (16 PERSONAS × 38 DOMAINS)

**Access Key**:
* **`F`** = Full Control (Create, Read, Update, Delete, Publish, Administer within scope)
* **`C`** = Create / Edit / Operate (may require approval for publish/delete or exclude admin config)
* **`R`** = Read / View / Export (read-only; PII masked unless explicit grant)
* **`O`** = Own / Self-Only Records (or Public anonymous read where noted)
* **`A`** = Assigned / Resource-ACL Scoped Only (`resource_acls` / assigned events)
* **`K`** = Configurable (determined dynamically by Custom Role composition, `P038`)
* **`—`** = Explicitly Denied (`403 RBAC_FORBIDDEN`, `ERR-006`)

| # | Functional Domain (`DOC-007` Prefix) | `PER-01` Plat Own | `PER-02` Sup Adm | `PER-03` Org Own | `PER-04` Org Adm | `PER-05` WS Adm | `PER-06` Dept Mgr | `PER-07` Evt Mgr | `PER-08` Evt Staff | `PER-09` Form Cr | `PER-10` WF Adm | `PER-11` Finance | `PER-12` Analyst | `PER-13` Attendee | `PER-14` Ext Col | `PER-15` Custom | `PER-16` Dev/API |
| :-: | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| A | `AUTH` Identity, MFA, SSO & Sessions | O/R | O/R | F | F* | O | O | O | O | O | O | O | O | O | O | O | O |
| B | `TENANT` Provisioning, RLS & Lifecycle | R | F† | F | R | — | — | — | — | — | — | R | — | — | — | — | — |
| C | `ORG` Hierarchy, Invites, Custom Roles, ACL | — | R† | F | F | C | C | A | — | — | — | R | — | — | — | K | — |
| D | `EVENT` Lifecycle, Tracks, Sessions, Teams | — | R† | F | F | F | F | F/A | R(A) | R | R | R | R | R(Pub) | A | K | R(API) |
| E | `FORM` Builder, Logic, Formulas, Versions | — | R† | F | F | F | C | C | — | F | R | — | R | — | A | K | R(API) |
| F | `SUBM` Public Render, Submissions & Files | — | — | F | F | F | R | C | — | F | R | R | R‡ | O/Pub | A | K | R(API) |
| G | `SURVEY` Surveys, Live Polls & Quizzes | — | — | F | F | F | C | C | — | F | R | — | R | O/Pub | A | K | — |
| H | `TICKET` Tiers, Inventory, Promos, Refunds | — | R† | F | F | F | R | F | R(A) | — | R | C/Ref | R | O/Pub | A | K | R(API) |
| I | `ATTEND` Profiles, QR Scan, Check-In, Badges | — | — | F | F | F | R | F | C(A) | — | R | R | R | O | A | K | — |
| J | `SITE` Event Website Builder & Domains | — | R† | F | F | F | C | C | — | R | — | — | — | R(Pub) | A | K | — |
| K | `WORKFLOW` Visual DAG, Triggers & DLQ | — | R† | F | F | F | R | C | — | C | F | — | R | — | — | K | C(Hook) |
| L | `APPROVAL` Tasks, Quorums & Delegations | R | R | F | F | C | C | C | — | C | F | C(Fin) | — | — | A | K | — |
| M | `AI` Gateway, RAG KB, Budgets & Guardrails | F(Glob) | F(Ops) | F | F | C(KB) | R | — | — | — | — | R(Cost) | — | — | — | K | — |
| N | `AIEVENT` AI Event Planning Assistant | — | — | F | F | F | C | F | — | — | — | — | — | — | — | K | — |
| O | `AIFORM` AI Form Gen & Optimizer | — | — | F | F | F | C | C | — | F | — | — | R | — | — | K | — |
| P | `AIWF` AI Workflow Generator | — | — | F | F | F | R | — | — | — | F | — | — | — | — | K | — |
| Q | `AIATT` AI Reg & Attendee Support Bots | — | — | F | F | F | R | C | — | — | — | — | R | O(Use) | — | K | — |
| R | `AIBIZ` AI BI, Docs & Marketing Copilots | R(Plat) | — | F | F | F | C | C | — | C | — | R(BI) | F(BI) | — | — | K | — |
| S | `PAYMENT` Gateways, Txns, Refunds, Recon | — | R† | F | R | R | — | R(Evt) | — | — | — | F | R | O | — | K | R(API) |
| T | `LEDGER` Taxes, Invoices & Double-Entry | — | — | F | R | — | — | — | — | — | — | F | R | O | — | K | — |
| U | `DOC` Document Templates & PDF Gen | — | — | F | F | F | C | C | — | C | C | C(Inv) | R | O | A | K | — |
| V | `ESIGN` E-Signatures & Audit Vault | — | — | F | F | F | C | C | — | C | C | C | R | O(Sign) | A | K | — |
| W | `CRM` Contacts, Companies & Consent | — | — | F | F | F | R | C | — | R | C | R | R‡ | O(Pref) | — | K | C(API) |
| X | `EMAIL` Templates, Campaigns & ESP | — | R† | F | F | F | C | C | — | — | C | — | R | O(Opt) | — | K | — |
| Y | `MSG` SMS, WhatsApp & Preferences | — | R† | F | F | F | C | C | — | — | C | R(Cost) | R | O(Pref) | — | K | — |
| Z | `INTEG` Marketplace & OAuth Vault | — | R† | F | F | C | — | — | — | — | C | — | — | — | — | K | F |
| AA | `WEBHOOK` Webhooks & Public API Keys | — | — | F | F | C | — | — | — | — | C | — | — | — | — | K | F |
| AB | `ANALYTICS` Dashboards, Reports & Exports | F(Plat) | R(Ops) | F | F | F | R/C | R/C | — | R | R(WF) | R(Fin) | F | — | A | K | R(API) |
| AC | `MOBILE` Attendee Mobile PWA & Push | — | — | C(Cfg) | C(Cfg) | C(Cfg) | R | C(Cfg) | — | — | — | — | — | O | — | — | — |
| AD | `CHECKINPWA` Offline Staff Check-In PWA | — | — | F | F | F | R | F | C(A) | — | — | — | — | — | — | K | — |
| AE | `BILLING` SaaS Plans, Metering & Portal | F(Cat) | C(Ovr) | F | R | — | — | — | — | — | — | F | — | — | — | — | — |
| AF | `SEC` Secrets, Encryption, Retention, Audits | R | R(SIEM) | F | F | — | — | — | — | — | — | R | — | — | — | K | — |
| AG | `PRIVACY` GDPR/CCPA DSR & Evidence | R(Plat) | C(Ops) | F | F | — | — | — | — | — | — | — | — | O(Req) | — | — | — |
| AH | `DEVPORTAL` OpenAPI Sandbox, SDKs, MCP | — | R | F | F | C | — | — | — | — | C | — | — | — | — | K | F |
| AI | `ADMIN` Super Admin, Flags & Incidents | F | F | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| AJ | `PERF` Observability, Scaling & DR | R | F(SRE) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |
| AK | `QA` / `AL` Release Gates & Audit *(Internal)* | G | C(Ops) | — | — | — | — | — | — | — | — | — | — | — | — | — | — |

*Matrix Footnotes*:
* `*` `PER-04` Org Admin manages org SSO/MFA/policies but **cannot** remove/demote the last `PER-03` Organization Owner (`ERR-012`) or delete the tenant (`tenant:lifecycle:delete`).
* `†` `PER-02` Super Admin accesses tenant metadata strictly via **ticket-referenced, time-limited, audited support elevation** (`ERR-112`) — zero unlogged standing PII access.
* `‡` `PER-12` Analyst views submissions/contacts with **PII masked by default** unless explicitly granted `form:submission:read_unmasked_pii`.
* `PER-15` Custom-Role User permissions are strictly bounded by the creator's privilege ceiling (`BR-009` / `ERR-013`).

---

# PART IV — DELIVERABLE 4: USER WORKFLOW DIAGRAMS (SUCCESS & FAILURE PATHS)

## 4.1 Diagram 1 — Identity, Registration, Login, Org & Workspace Onboarding (`UJ-01`–`UJ-05`)

```text
[Visitor] ──▶ Sign Up (/signup) OR Google OAuth OR /invite/:token
                  │
                  ├─[Weak pw / OAuth CSRF]──▶ 422 / ERR-089 (Inline Error / Restart)
                  ▼
       [Unverified User Created] ──▶ Verification Email Sent (24h TTL)
                  │
                  ├─[Token expired/used]──▶ 410 Resend Link Loop
                  ▼
          [Email Verified] ──▶ Unified Login (Password / OAuth / SAML-OIDC SSO)
                  │
                  ├─[Bad creds / Lockout]──▶ ERR-001 (401) / ERR-002 (423, 15m TTL)
                  ├─[SSO required]─────────▶ ERR-005 ──▶ IdP Redirect + JIT Mapping
                  ├─[MFA policy]───────────▶ ERR-003 ──▶ TOTP / Passkey / Backup Code
                  ├─[Token replay]─────────▶ ERR-004 ──▶ Revoke Entire Token Family
                  ▼
          ┌─────────────────────────────────────────────────────┐
          │   Active JWT (≤15m) + Rotating Refresh Cookie       │
          └──────┬──────────────────────┬───────────────────────┘
                 │                      │
         [New Tenant Owner]      [Invited User]
                 │                      │
                 ▼                      ▼
     Create Organization (UJ-03)   Accept Invite (UJ-04)
      • Atomic RLS Tenant Txn       • Seat check (ERR-015)
      • Default Workspace           • Anti-escalation (BR-009)
      • Slug check (ERR-009)        • Expired? ──▶ ERR-014
                 │                      │
                 ▼                      ▼
     Create Dept / Workspaces      Scoped Workspace / ACL View
      (Depth ≤3; ERR-016)          (PER-14 expires automatically)
```

## 4.2 Diagram 2 — Event Lifecycle: Create → Website/Form → Approve → Publish (`UJ-06`–`UJ-09`, `UJ-15`)

```text
[PER-07 Event Mgr / PER-09 Form Creator]
       │
       ├──▶ Create Event (Blank / Template / AI Event Planner)   ──▶ [ERR-017/020] Fix Dates/Slug
       ├──▶ Build Form   (DnD / Logic / Formula / AI Form Gen)   ──▶ [ERR-021..024] Fix Cycle/Key
       └──▶ Design Site  (Blocks / Brand Theme / Custom Domain)  ──▶ [ERR-044..047] Verify DNS/Plan
                  │
                  ▼
      [Pre-Publish Readiness Check]
       ├─[Missing dates, link, ticket/form]──▶ ERR-018 (Actionable Checklist)
       │
       ▼
  {Workspace Approval Policy Enabled?}
       ├── NO ─────────────────────────────────────────────────┐
       └── YES ──▶ Approval Task (PER-06 / PER-03 / Quorum)    │
                     ├─[Reject / Req Changes]──▶ Return DRAFT  │
                     ├─[No decision / SLA]────▶ Escalate       │
                     └─[Approved + Comment]────────────────────┤
                                                               ▼
                                          [PUBLISHED: Event + Immutable Form vN + Site]
                                           • CDN/Redis edge primed
                                           • event.published / form.published emitted
                                           • Live URL, QR, Embed & Public API active
```

## 4.3 Diagram 3 — Attendee Registration, Ticket Purchase, Webhook Settlement & Ledger (`UJ-10`–`UJ-12`)

```text
[PER-13 Attendee] ──▶ Public Event Site / Form Renderer (optional AI Registration Copilot)
                          │
              ┌───────────┴────────────┐
         [Free / Form]            [Paid Tickets]
              │                        │
              │              {Inventory Available?}
              │               ├─ NO  ──▶ Join Waitlist (ERR-034) ──▶ Backfill Claim Link
              │               └─ YES ──▶ Acquire Atomic Hold (10-15m timer)
              │                            │
              │                            ├─[Hold Expired]──▶ ERR-035 (Restart)
              │                            ├─[Bad Promo]─────▶ ERR-036 (Clear Promo)
              │                            ▼
              │                   Server-Calc Totals + Tax + PaymentIntent
              │                            │
              │                   PCI Payment Elements SDK + 3DS
              │                            │
              │                            ├─[Card Declined]─▶ ERR-065 (Hold Preserved!)
              │                            ├─[Gateway Down]──▶ ERR-067 (Idempotent Retry)
              │                            ▼
              │                   Signed Gateway Webhook (POST /webhooks/payments)
              │                            │
              │                            ├─[Bad Signature]─▶ ERR-064 (Reject + Sec Log)
              │                            ├─[Duplicate ID]──▶ 200 OK (Idempotent No-Op)
              │                            ▼
              │                   ACID Settlement Txn:
              │                     • Commit inventory & order=PAID
              │                     • Balanced Double-Entry Ledger (ERR-068 guard)
              │                     • Sequential Immutable Tax Invoice
              │                     • Mint HMAC-Signed QR Ticket(s)
              ▼                            ▼
    [Transactional Commit] ◀───────────────┘
     • CRM Contact + Consent Ledger upserted
     • Async PDF Ticket / Invoice / Waiver E-Sign (retry 3x -> DLQ)
     • Email / WhatsApp Confirmation + Attendee PWA Wallet updated
     • Emit: form.submitted / order.paid / ticket.issued
```

## 4.4 Diagram 4 — On-Site Check-In PWA: Online & Offline Reconciliation (`UJ-13`)

```text
[PER-08 Staff Opens PWA] ──▶ Auth + Event Assignment Check
                                  ├─[Revoked]──▶ ERR-098 (Wipe Cache & Logout!)
                                  ▼
                    Download Encrypted Attendee Manifest + QR Keys
                                  │
                     ┌────────────┴────────────┐
              [Online Mode]             [Offline Venue Mode]
              (<200ms API)              (<50ms IndexedDB)
                     └────────────┬────────────┘
                                  ▼
                    Scan Attendee QR Pass / Session QR
                                  │
       ┌──────────────────────────┼──────────────────────────┐
       ▼                          ▼                          ▼
   [VALID QR]              [DUPLICATE SCAN]           [INVALID / REVOKED]
   GREEN Overlay           AMBER Overlay              RED Overlay
   • Mark Checked-In       • Show prior time, gate    • ERR-039 Forged
   • Trigger Badge Print   • Supervisor Undo option   • ERR-041 Transferred/Refund
   • Log Session Entry                                • ERR-042/043 Session Block
       │
       ▼
{Offline?}── YES ──▶ Queue Encrypted Delta Packet ──▶ Auto-Sync on Reconnect
   │                                                    │
   NO                                     [Dual-Gate Conflict?]──▶ ERR-099 (Log both + Alert PER-07)
   ▼                                                    │
[Persist checkin_logs + emit attendee.checked_in] ◀─────┘
```

## 4.5 Diagram 5 — Visual Workflow Automation, Retries, DLQ & Human Approvals (`UJ-14`–`UJ-15`)

```text
[PER-10 Workflow Admin / AI Workflow Gen] ──▶ Build DAG (Trigger → Branch → Approval → Actions)
                                                    │
                                      [Validate] ───┼─[Cycle]──▶ ERR-048 Highlight Edge
                                                    ├─[SSRF]───▶ ERR-049 Block + Audit
                                                    ▼
                                          [Publish Workflow vN]
                                                    │
                                  Event Bus / Cron / Inbound Webhook
                                                    │
                                        {Loop Depth / Quota OK?}
                                          ├─ NO ──▶ ERR-050 (Halt + Alert Ops)
                                          ▼
                                 Enqueue Fair BullMQ Job (per tenant)
                                                    │
                    ┌───────────────────────────────┴───────────────────────────────┐
                    ▼                                                               ▼
          [Approval Node (UJ-15)]                                            [Action Node]
          • Notify Approver(s)                                               • Email/SMS/WA/Doc/CRM/HTTP
          • Anti-self / Comment check (ERR-052/054)                          ├─[Fail]──▶ 5x Exp. Backoff
          • SLA Expired? ──▶ Escalate                                        └─[Exhausted]──▶ Visible DLQ
          • Quorum Met (First/Maj/Unan)                                             (One-Click Replay)
                    │                                                               │
                    └───────────────┬───────────────────────────────────────────────┘
                                    ▼
                 [Immutable Step Audit Trace + workflow.run_completed]
```

## 4.6 Diagram 6 — Centralized AI Gateway, RAG Isolation & Safety Flow (`UJ-16`)

```text
[Any User / Attendee] ──▶ Invoke Specialized Assistant (1 of 8)
                                 │
                    [Centralized AI Model Gateway]
                     ├─[Disabled Policy]──▶ ERR-056 (403)
                     ├─[Budget Exhausted]─▶ ERR-055 (402; Bot falls back to FAQ)
                     ├─[PII / Injection]──▶ ERR-057 (422 Blocked + Audit Flag)
                     ├─[Rate Burst]───────▶ ERR-061 (429)
                     ▼
        Resolve Versioned Prompt + Tenant-RLS Vector RAG Lookup
        + Deterministic Tool Registry Call (Live Prices / Inventory / BI)
                     │
                     ▼
        Multi-Provider Router (Gemini / OpenAI / Anthropic / ZDR)
                     ├─[Primary Outage]──▶ Automatic Circuit-Breaker Failover
                     └─[All Down]────────▶ ERR-058 (503 Graceful Fallback)
                     │
                     ▼
        Validate JSON Schema (2x auto-repair; else ERR-059)
        + Stream Tokens + Meter Usage to ai_usage_ledger
                     │
                     ▼
        {Is Write/Mutation?}
         ├─ YES ──▶ Show Structured Preview ──▶ Explicit User Confirm ──▶ Create DRAFT
         └─ NO  ──▶ Display Cited Answer / Chart (or Escalate to Human Support)
```

## 4.7 Diagram 7 — Reporting, Subscription Upgrade & Account Cancellation (`UJ-17`–`UJ-19`)

```text
[REPORTING (UJ-17)]
  Request Dashboard / Custom Report / Export
    ├─[Scope Denied]────▶ ERR-062 (403)
    ├─[Invalid Join]────▶ ERR-095 (422)
    ├─[>10s Timeout]────▶ ERR-063 ──▶ Async S3 Export Job
    └─[OK]──────────────▶ Read-Replica Query + PII Masking (PER-12/15) ──▶ View / Scheduled Digest

[SUBSCRIPTION UPGRADE (UJ-18)]
  PER-03 / PER-11 ──▶ Compare Plan & Proration Preview
    ├─[Wrong Role]──────▶ ERR-103 (403)
    ├─[Downgrade Over]──▶ ERR-102 (409 Trim List)
    ├─[Card Failed]─────▶ ERR-101 / ERR-065 (Keep Plan or PAST_DUE_GRACE Dunning Day 0/3/7/14)
    └─[Webhook Settled]─▶ Update tenant_entitlements + Issue Invoice + Raise Quotas Live

[ACCOUNT CANCELLATION & DELETE (UJ-19)]
  PER-03 Owner Only ──▶ Pre-Cancel Export + Step-Up MFA + Type Org Slug
    ├─[Non-Owner / No MFA]─▶ ERR-006 / ERR-003 (Block)
    ├─[Live Paid Events]───▶ Force Cancel/Refund First
    ├─[Cancel Sub Only]────▶ cancel_at_period_end = true (No surprise renewal)
    └─[Delete Tenant]──────▶ SCHEDULED_DELETION (30d Read-Only Cooling-Off)
                               ├─[Restored <30d]──▶ Back to ACTIVE
                               └─[30d Expired]────▶ Check Legal Hold (ERR-105)
                                                      ──▶ Verifiable Purge + Certificate
```

---

# PART V — DELIVERABLE 5: NAVIGATION REQUIREMENTS (ALL 6 SURFACES)

All surfaces enforce **WCAG 2.2 AA** keyboard navigation, skip-to-content links, visible focus rings, responsive breakpoints, and **server-validated RBAC filtering** (unauthorized modules are omitted from navigation AND return `403 RBAC_FORBIDDEN` if deep-linked).

## 5.1 Surface A — Organizer & Enterprise Workspace Portal (`PER-03`–`PER-07`, `PER-09`–`PER-12`, `PER-14`–`PER-15`)

* **Global Top Bar (`56px` height)**:
  1. **Tenant / Organization Switcher** *(multi-org users only)*
  2. **Workspace / Department Breadcrumb Switcher** *(shows active workspace badge; color-coded for Agency client safety)*
  3. **Global Command Palette (`⌘K` / `Ctrl+K`)**: Jump to any Event, Form, Submission, Contact, Workflow, Report, or Create action (permission-filtered)
  4. **Contextual AI Copilot Trigger** *(hidden if `ERR-056` policy disabled)*
  5. **Approvals & Notifications Bell** *(live unread badge count)*
  6. **Profile / MFA / Sessions / Switch Surface Menu**
* **Collapsible Primary Left Sidebar (`240px` expanded / `64px` icon-rail)**:

| Navigation Group | Primary Items | Visible To (Default Roles) |
| :--- | :--- | :--- |
| **Overview** | Home Dashboard, Approvals Inbox *(with SLA badge)* | All workspace roles (`Approvals`: assigned/managers) |
| **Events** | Events Hub, Event Templates, Tickets & Promos, Attendees & Check-In, Event Websites | `PER-03`–`07`, `12`(R), `14`(A), `15`(K) |
| **Forms & Surveys** | Forms Studio, Surveys/Polls/Quizzes, Submissions Table, Documents & E-Sign | `PER-03`–`07`, `09`, `10`(R), `12`(R), `14`(A), `15`(K) |
| **Automation & AI** | Visual Workflows, Execution Runs & DLQ, AI Knowledge Base & Governance | `PER-03`–`05`, `10`, `06`(R), `15`(K) *(AI Gov: `03`–`04` only)* |
| **CRM & Messaging** | Contacts & Companies, Segments & Consent, Email Campaigns, SMS / WhatsApp | `PER-03`–`05`, `07`, `10`(C), `12`(R), `15`(K) |
| **Finance & Billing** | Transactions & Refunds, Invoices & Tax, Double-Entry Ledger, Subscription & Usage | `PER-03`, `11` (`04`: R txns; `07`: R event txns; `Billing`: `03`/`11` only) |
| **Analytics** | Dashboards, Custom Report Builder, Exports & Scheduled Digests | `PER-03`–`07`, `09`–`12`, `14`(A), `15`(K) |
| **Developer** | Integrations Marketplace, Webhooks, API Keys *(links to Developer Portal)* | `PER-03`–`05`, `10`, `16` |
| **Settings** | Org/Depts/Workspaces, Team & Invitations, Custom Roles, SSO/Security, Privacy/DSR, Audit Logs | `PER-03`–`04` *(WS Settings: `05`; Dept: `06`)* |

* **Contextual Sub-Navigation**: Selecting an Event or Form switches the secondary header to sticky horizontal tabs (e.g., **Event**: *Overview · Agenda & Sessions · Speakers · Tickets & Waitlist · Registration Form · Website & Domain · Attendees · Check-In · Analytics · Team & Settings*).
* **Soft-Grace / Lifecycle Banners**: Persistent non-blocking top banner when quota ≥80%, `PAST_DUE_GRACE`, or `SCHEDULED_DELETION` (with countdown + quick action).
* **Empty / External Collaborator Mode (`PER-14`)**: Hides entire Workspace Sidebar; renders clean **Shared-With-Me Header** listing only explicit ACL-shared assets + Back to Profile.

## 5.2 Surface B — SaaS Super Admin Portal (`PER-01` Platform Owner, `PER-02` Super Admin)

* **Isolated Route & Theme Distinction**: Served on dedicated host/path with distinct dark-slate administrative rail header ("PLATFORM ADMIN MODE") so operators never confuse global admin with a customer tenant.
* **Sidebar**: Global Overview & KPIs · Tenants Directory & Health · Abuse / Policy Moderation · Feature Flags & Global Config · AI Prompt Registry & Provider Health · Pricing Plans & Entitlements · Incident Operations & Queues/DLQ · Security SIEM & Platform Audit · Backup/DR & Observability · Compliance Evidence.
* **Impersonation Guard Bar**: When `PER-02` initiates ticket-referenced tenant support (`ERR-112`), renders a sticky crimson banner showing `Tenant Name · Ticket # · Remaining TTL · [Exit Support Session]`.

## 5.3 Surface C — Staff Mobile Check-In PWA (`PER-08` Event Staff, `PER-07` Event Manager)

* **Minimal High-Speed Navigation** *(designed for one-handed thumb use in dim/loud venues)*:
  * **Bottom Tab Bar (4 tabs max)**: `Scan` (default full-screen camera) · `Attendees` (instant offline search/manual check-in) · `Sessions` (switch room/track) · `Sync` (connectivity badge + queued scans + gate switch).
  * **Persistent Top Status Pill**: Event Name · Gate · Online/Offline indicator + Cached Count (`e.g. 2,418 cached`).
  * **Zero Distraction Rule**: No billing, CRM, form builder, or org menus ever appear on this surface.

## 5.4 Surface D — Attendee Mobile Portal & PWA (`PER-13` Attendee)

* **Bottom Tab Bar (Mobile) / Top Clean Nav (Desktop)**: `My Tickets` (QR Wallet default) · `Agenda` (live schedule & bookmarked sessions) · `Orders & Docs` (invoices, signed waivers, transfers) · `Support` (RAG AI Support Agent + human help) · `Profile` (preferences, consent/DSR requests, push toggles).
* **Public Entry Support**: Magic-link deep access straight to a single QR pass or transfer link without mandatory app-store install.

## 5.5 Surface E — Public Event Websites & Public Form Renderer (`PER-13` & Anonymous)

* **Event Websites (`SITE`)**: Organizer-defined top header nav (max 6 links: Home, Agenda, Speakers, Venue, FAQ, Register CTA sticky button) + Footer (Organizer contact, Refund policy, Accessibility, Privacy/DSR link, optional Powered-By badge per plan).
* **Form Renderer (`SUBM`)**: Distraction-free chrome; Classic mode shows page progress bar + Back/Next/Save-Later/Submit; Conversational mode shows single-question vertical flow with Enter-to-advance + `aria-live` step indicator.

## 5.6 Surface F — Developer Portal (`PER-16` Developer/API User)

* **Sidebar**: Overview & Quickstart · API Reference (OpenAPI 3.1 Interactive Try-It) · Sandbox Environment Switch (`Sandbox` vs `Production`) · API Keys & OAuth Apps · Inbound/Outbound Webhooks & Delivery Replay · Official SDKs (TS/Python) · MCP Tool Schemas · Rate Limits & Changelog.

---

# PART VI — DELIVERABLE 6: EDGE CASE REGISTER (`EC-001`–`EC-048`)

| ID | Domain / Journey | Edge Case Scenario | Primary Persona | Expected System Behavior & Safeguard | Ref / Error Code |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`EC-001`** | Auth (`UJ-02`) | Concurrent refresh-token requests fired by two open browser tabs | All | Apply 5-second rotation grace window so legitimate multi-tab refresh succeeds without triggering false replay revocation. | `ERR-004`, `AUTH-FR-007` |
| **`EC-002`** | Auth (`UJ-02`) | User belongs to Org A (SSO-enforced) and Org B (Password + MFA) | `PER-03`/`04` | Email discovery enforces SSO **only** when entering Org A context; Org B continues permitting password + MFA. | `ERR-005`, `BR-003` |
| **`EC-003`** | Auth (`UJ-02`) | Enterprise SAML IdP signing certificate rotates mid-day | `PER-04` | `sso_providers` supports dual active X.509 certificates for zero-downtime rollover. | `VAL-004`, `AUTH-FR-005` |
| **`EC-004`** | Auth (`UJ-01`) | Unverified local password account later tries Google Sign-In with same email | `PER-13`/`03` | Reject silent auto-link (prevents pre-account takeover); require email ownership confirmation before merging identities. | `AUTH-FR-004` |
| **`EC-005`** | Auth (`UJ-02`) | Admin disables SSO-only user at IdP while they hold an active JWT | `PER-04` | Token expires in ≤15 min; SCIM/revocation endpoint terminates `auth_sessions` immediately & clears Redis cache. | `AUTH-FR-007` |
| **`EC-006`** | Tenant (`UJ-03`) | PostgreSQL connection pool reuses connection across Tenant A and Tenant B | All | Strictly enforce `SET LOCAL app.current_tenant_id` inside every transaction (never session-level `SET`). | `ERR-011`, `SEC-01` |
| **`EC-007`** | Tenant (`UJ-14`) | Background BullMQ worker dequeues a job missing `tenant_id` | `PER-10`/`02` | Worker middleware fails fast immediately, logs critical alert, and moves payload to DLQ (never runs unscoped query). | `TENANT-FR-004` |
| **`EC-008`** | Tenant (`UJ-03`) | Simultaneous tenant deletion and incoming public checkout | `PER-03`/`13` | Checkout commit re-checks `tenant.state === 'ACTIVE'|'TRIAL'|'PAST_DUE_GRACE'` under lock; blocks cleanly if `SCHEDULED_DELETION`. | `ERR-008` |
| **`EC-009`** | Tenant (`UJ-10`) | Tenant hits 100% monthly submission/order quota mid-flash-sale | `PER-03`/`13` | Soft-grace overage buffer keeps live public checkouts/forms running (`BR-006`), while blocking unauthorized admin expansion. | `CON-04`, `MG-08` |
| **`EC-010`** | Tenant (`UJ-03`) | Reserved word or homoglyph attempted in org slug (`admin`, `api`, `app`) | `PER-03` | Normalized lowercase ASCII check + denylist rejects reserved slugs cleanly. | `VAL-006`, `ERR-009` |
| **`EC-011`** | Org/RBAC (`UJ-04`) | Organization Owner tries to demote or remove themselves when they are the last Owner | `PER-03` | Block operation; require dual-confirmed Ownership Transfer to another active member first. | `ERR-012`, `BR-008` |
| **`EC-012`** | Org/RBAC (`UJ-04`) | Custom-role creator tries to add a permission they do not personally hold | `PER-04`/`15` | Anti-privilege-escalation guard denies mutation and logs security event. | `ERR-013`, `BR-009` |
| **`EC-013`** | Org/RBAC (`UJ-04`) | Invited External Collaborator's `resource_acls.expires_at` passes mid-session | `PER-14` | Next API call evaluates live TTL and immediately returns `403 RBAC_FORBIDDEN`. | `ERR-006`, `ORG-FR-005` |
| **`EC-014`** | Org/RBAC (`UJ-04`) | Admin attempts to delete a Custom Role currently assigned to 12 active users | `PER-04` | Reject delete until users are reassigned (or atomic `reassignToRoleId` parameter supplied). | `ORG-FR-004` |
| **`EC-015`** | Org/RBAC (`UJ-05`) | Agency reparents Department C under its own descendant Department E | `PER-04`/`06` | Cycle detection & max-depth (`≤3`) validator rejects update atomically. | `ERR-016`, `VAL-008` |
| **`EC-016`** | Org/RBAC (`UJ-04`) | User invited to Org B when already holding account in Org A | Any | No duplicate user created; user gains Org B switcher entry immediately after accepting invite. | `ORG-FR-003` |
| **`EC-017`** | Event (`UJ-06`) | Multi-day conference spans Daylight Saving Time (DST) clock jump | `PER-07`/`13` | Store all timestamps in UTC + explicit IANA timezone; render accurate local wall-clock start/end times and `.ics`. | `NFR-07`, `EVENT-FR-001` |
| **`EC-018`** | Event (`UJ-06`) | Cloning last year's event with 20 sessions and 5 ticket tiers | `PER-07` | Relative date-offset shifting automatically updates session, registration, and promo windows safely in `DRAFT`. | `EVENT-FR-003` |
| **`EC-019`** | Event (`UJ-07`) | Organizer tries to hard-delete a published event that has ≥1 paid order | `PER-07`/`03` | Block hard delete; instruct organizer to `CANCEL` (with bulk refund option) or `ARCHIVE` instead. | `ERR-019`, `BR-012` |
| **`EC-020`** | Event (`UJ-07`) | Event cancelled while 50 attendees hold active checkouts | `PER-07`/`13` | Commit transaction re-verifies `event.status === 'PUBLISHED'`; aborts pending intents with zero charge and releases holds. | `ERR-018` |
| **`EC-021`** | Site (`UJ-07`) | Custom domain DNS points to CNAME but TXT ownership record deleted later | `PER-05`/`07` | Periodic verification flags domain drift without immediately dropping live TLS mid-event; alerts admin. | `ERR-045` |
| **`EC-022`** | Form (`UJ-08`) | Conditional rule hides a field marked `required=true` | `PER-09`/`13` | Server + client both exclude conditionally hidden fields from required validation and clear stale values on submit. | `BR-016` |
| **`EC-023`** | Form (`UJ-08`) | Two Form Creators edit same draft simultaneously | `PER-09` | Optimistic concurrency (`etag`) rejects stale overwrite and prompts diff reload. | `ERR-022` |
| **`EC-024`** | Form (`UJ-09`) | Respondent opens Form `v1`, organizer publishes `v2` before respondent submits | `PER-09`/`13` | Submission remains pinned to `form_version_id=v1` (`BR-014`) so validation matches rendered UI cleanly. | `FORM-FR-007` |
| **`EC-025`** | Form (`UJ-10`) | Malicious user renames `.exe` to `.pdf` and uploads via pre-signed URL | `PER-13` | Post-upload server magic-byte inspection quarantines object, flags security log, rejects attachment. | `ERR-028`, `SEC-08` |
| **`EC-026`** | Form (`UJ-10`) | User double-clicks Submit on slow mobile network | `PER-13` | Client-generated `Idempotency-Key` returns cached `200` with identical submission ID (zero duplicate rows). | `ERR-027` |
| **`EC-027`** | Form (`UJ-10`) | Respondent tampers with hidden calculated subtotal in DevTools before POST | `PER-13` | Server completely ignores client-computed total and recalculates deterministically from AST formula. | `SEC-07`, `SUBM` |
| **`EC-028`** | Ticket (`UJ-11`) | 1,000 attendees simultaneously click buy on final 5 VIP tickets | `PER-13` | Atomic PostgreSQL/Redis reservation grants exactly 5 holds; remaining 995 see Waitlist CTA with zero overselling. | `ERR-034`, `R-04` |
| **`EC-029`** | Ticket (`UJ-11`) | Attendee transfers ticket after it was already scanned at gate | `PER-13` | Block transfer once `checked_in_at IS NOT NULL` to prevent ticket reuse fraud. | `ERR-037` |
| **`EC-030`** | Ticket (`UJ-11`) | Attendee claims waitlist link 1 minute after claim window expires | `PER-13` | Atomically expire old claim, advance inventory offer to next waitlisted person, explain clearly to late clicker. | `ERR-035` |
| **`EC-031`** | Payment (`UJ-12`) | Payment gateway delivers `payment_intent.succeeded` webhook 3× out of order | `PER-11`/`13` | Event-ID deduplication + state-machine guard ensure single ledger entry, single invoice, and single QR ticket set. | `P102` |
| **`EC-032`** | Payment (`UJ-12`) | Attendee completes 3DS on phone then loses battery before redirect | `PER-13` | Asynchronous signed webhook completes full settlement, PDF invoice, QR email, and CRM sync independently. | `UJ-12` |
| **`EC-033`** | Payment (`UJ-12`) | Multi-currency event accepts EUR while tenant reporting defaults to USD | `PER-11` | Store transaction in ISO-4217 integer minor units + FX rate snapshot at settlement; never float-round. | `NFR-07`, `ERR-068` |
| **`EC-034`** | Check-In (`UJ-13`) | Venue loses Wi-Fi for 4 hours; 2 gates check in same attendee offline | `PER-08`/`07` | Both scans succeed locally (`<50ms`); on reconnect, server retains both logs, reconciles idempotently, alerts supervisor. | `ERR-099`, `R-06` |
| **`EC-035`** | Check-In (`UJ-13`) | Event Manager removes temp staff mid-event for misconduct | `PER-07`/`08` | Next sync/heartbeat returns `ERR-098`; Staff PWA immediately wipes encrypted IndexedDB manifest & signs out. | `ERR-098` |
| **`EC-036`** | Check-In (`UJ-13`) | Staff scans screenshot of a refunded or transferred ticket offline | `PER-08` | Delta manifest sync propagates revocation list; online check immediately flashes `RED` alert (`ERR-041`). | `ERR-041` |
| **`EC-037`** | Workflow (`UJ-14`) | Workflow A triggers `contact.updated` which re-triggers Workflow A infinitely | `PER-10` | Causation/execution-depth counter halts cascade cleanly at threshold and alerts workspace Ops owner. | `ERR-050`, `R-08` |
| **`EC-038`** | Workflow (`UJ-14`) | HTTP action node configured with `http://169.254.169.254/latest/meta-data` | `PER-10` | DNS-resolved SSRF egress guard blocks private/link-local IPs both at validation AND runtime; logs security event. | `ERR-049` |
| **`EC-039`** | Approval (`UJ-15`) | Two managers click Approve/Reject on First-Response quorum at exact same ms | `PER-06`/`03` | Conditional row-level lock grants first commit `200`; second receives `409` displaying winning decision. | `ERR-053` |
| **`EC-040`** | AI (`UJ-16`) | Prompt injection inside attendee message attempts to reveal other tenants' RAG data | `PER-13` | RLS `tenant_id` vector filter prevents cross-tenant retrieval physically + guardrail classifier blocks & audits attempt. | `ERR-057`, `R-02` |
| **`EC-041`** | AI (`UJ-16`) | Attendee asks AI Registration Copilot to "give me a 90% discount" | `PER-13` | AI Tool Registry has zero price-mutation capability; server always resolves canonical pricing/promo rules. | `AI-INF-06` |
| **`EC-042`** | AI (`UJ-16`) | Primary LLM provider suffers regional outage during live conference | All | AI Gateway circuit breaker fails over automatically to secondary configured provider (`P087`). | `ERR-058`, `R-16` |
| **`EC-043`** | Reports (`UJ-17`) | Analyst (`PER-12`) asks AI BI Assistant to "export all attendee emails and phone numbers" | `PER-12` | Semantic layer inherits actor's RBAC & PII-masking policy; returns masked values unless unmasked permission granted. | `ERR-062` |
| **`EC-044`** | Billing (`UJ-18`) | Auto-renewal card fails on peak conference week | `PER-03`/`11` | Tenant enters `PAST_DUE_GRACE` with Day 0/3/7/14 smart dunning — live checkouts stay **100% online** during grace. | `ERR-101`, `MG-08` |
| **`EC-045`** | Cancel (`UJ-19`) | GDPR Erasure DSR / Tenant Delete requested while tax ledger records must be kept 7 yrs | `PER-03`/`04` | Anonymize attendee PII across CRM/Forms/Events while retaining statutory anonymized ledger totals under Legal Hold. | `ERR-105`, `PRIVACY` |
| **`EC-046`** | Dev/API (`UJ-14`) | Developer accidentally reuses old `Idempotency-Key` with different order body | `PER-16` | Request hash mismatch returns `409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH` preventing silent corruption. | `ERR-109` |
| **`EC-047`** | Dev/API (`UJ-14`) | Compromised API key used from unexpected IP address | `PER-16` | CIDR IP allowlist rejects call with `403`, logs key prefix + source IP, supports instant one-click key rotation. | `ERR-092`/`093` |
| **`EC-048`** | Admin (`UJ-02`) | Super Admin opens tenant impersonation without entering support ticket reference | `PER-02` | Hard backend validation blocks token issuance until valid ticket ref + justification supplied; logs immutable audit. | `ERR-112` |

---

# PART VII — ACCEPTANCE CRITERIA VERIFICATION CHECKLIST

* [x] **All 16 required personas cataloged** (`PER-01` Platform Owner through `PER-16` Developer/API User), mapped cleanly to upstream archetypes (`P-01`–`P-10`), RBAC tiers, segments, devices, goals, pain points, KPIs, and mapped journeys.
* [x] **All 19 required end-to-end user journeys mapped** (`UJ-01` Account Registration through `UJ-19` Account Cancellation).
* [x] **Every journey includes all 10 mandated dimensions**: Starting Condition, User Goal, Actions, Screens Required, System Responses, API Interactions, Data Created, Permissions Required, Failure Scenarios (with `ERR-###`), and Successful Completion.
* [x] **Every major role has defined journeys**: Confirmed via 16×19 Persona-to-Journey Coverage Matrix (§1.3) — 16/16 roles have explicit primary/supporting journeys with zero orphan roles.
* [x] **Every major business workflow has BOTH a successful and failure path**: Explicitly documented per journey (`UJ-01`–`UJ-19`) and visually depicted across 7 end-to-end workflow diagrams (Part IV).
* [x] **Role-to-Feature Matrix covers all 16 personas × 38 domains (`A`–`AL`)** using exact `DOC-007` prefixes and access codes (`F`, `C`, `R`, `O`, `A`, `K`, `—`).
* [x] **Navigation Requirements defined across all 6 surfaces** (Organizer Portal, Admin Portal, Staff Check-In PWA, Attendee Mobile PWA, Public Event Sites & Form Renderer, Developer Portal).
* [x] **Comprehensive Edge Case Register** (`EC-001`–`EC-048`) cross-referenced to `ERR-001`–`ERR-118`, `BR-###`, and `VAL-###`.
* [x] **Zero prototype/MVP shortcuts & zero mock-data substitutions**: All journeys rely on real PostgreSQL/Prisma persistence, RLS isolation, Event-Bus orchestration, idempotent payment webhooks, and server-side RBAC.
