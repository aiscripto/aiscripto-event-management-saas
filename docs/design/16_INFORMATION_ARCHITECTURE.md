# PROMPT 016 — UI/UX Information Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-016-INFORMATION-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 016` |
| **Prompt Title** | UI/UX Information Architecture |
| **Phase** | Phase 04 — UI/UX (Batch 02: Prompts 011–020) |
| **Authoring Role** | Senior Product Designer, UX Architect, Information Architect & Enterprise SaaS Experience Designer |
| **Document Version** | `1.0.0` (Authoritative IA & UX Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 001` (`docs/product/01_PRODUCT_VISION.md`), `PROMPT 006` (`docs/product/06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 008` (`docs/product/08_PERSONAS_AND_USER_JOURNEYS.md`), `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md`), `PROMPT 012` (`docs/architecture/12_SYSTEM_MODULE_DECOMPOSITION.md`), `PROMPT 014` (`docs/architecture/14_API_ARCHITECTURE.md`), `PROMPT 015` (`docs/security/15_SECURITY_ARCHITECTURE.md`) |
| **Companion Deliverables** | [`docs/design/16_SCREEN_INVENTORY.md`](./16_SCREEN_INVENTORY.md), [`docs/design/16_NAVIGATION_MAP.md`](./16_NAVIGATION_MAP.md) |
| **Downstream Consumers** | `PROMPT 017` (Wireframes), `PROMPT 018` (Reusable Components), `PROMPT 019–022` (Frontend App Router Layout & Design Tokens), `PROMPT 026–148` (All UI/Portal Implementations), `PROMPT 158` (E2E UX & Accessibility Tests) |
| **Functional Benchmark** | Jotform (functional capability benchmark **only** — zero visual, layout, color, branding, or page-structure copying) |
| **Implementation Status** | **UI/UX SPECIFICATION ONLY — `0` UI components coded; zero starter application files modified** |
| **Status** | Completed — Awaiting User Approval |

> **Originality & Design Philosophy Disclosure**:
> This platform's experience is built around an **original *"Operational Command Canvas"* spatial paradigm** designed for multi-tenant enterprise operations (Events + Forms + Workflows + AI + Commerce + CRM + Governance). It explicitly rejects legacy single-purpose form-builder layouts (no bright promotional top strips, no orange/yellow tab ribbons, no cluttered "My Forms" hero tables, no boxed step-by-step Jotform card-clones). Every interactive studio (Form, Website, Workflow, Document, Badge) shares a calm, keyboard-first, **three-zone precision workbench** with unified versioning, command palette (`⌘K`), and role-filtered progressive disclosure.

> **Roadmap & Baseline Alignment Note**:
> * `docs/PROJECT_STATUS.md` lists `PROMPT 016` under Phase 04 (UI/UX, Batch 02). Per the authoritative prompt, no application code is created or modified in this turn.
> * Target frontend runtime surfaces follow `DOC-011` (`apps/web-public`, `apps/web-portal`, `apps/web-pwa`, isolated `apps/web-admin` build target) and `DOC-014` API namespaces (`/api/v1/*`, `/public/v1/*`, `/ext/v1/*`, `/mcp/v1/*`, `/hooks/v1/*`, `/admin/v1/*`). Starter workspace files remain untouched pending `R-09` ratification and Phase 05 (`P019–022`).

---

## Executive Summary & Architectural Pillars

1. **Multi-Surface, Role-Isolated Topology**: Six distinct frontend surfaces eliminate cognitive overload—each persona sees *only* the shell, density, and chrome matched to their operating environment (desktop studio vs. thumb-first offline venue scanner vs. zero-distraction public form vs. obsidian Super Admin control plane).
2. **Server-Validated Permission-Driven UI**: Navigation nodes, tab strips, command palette results, and destructive buttons render strictly from effective `<domain>:<resource>:<action>` permissions resolved server-side (`MOD-01`/`MOD-06`). Unauthorized deep links resolve to an explicit `403` / `404` anti-enumeration boundary—never leaking foreign tenant data.
3. **One Unified Studio Grammar**: Event Website Builder, Form Builder, Survey/Quiz Studio, Workflow DAG Designer, Document Template Editor, and Badge Designer share an identical **Top Studio Bar + Collapsible Left Library Rail + Fluid Interactive Canvas + Right Contextual Inspector Drawer**, minimizing learning time across modules.
4. **AI as a Governed, Contextual Layer (Not a Floating Gimmick)**: All 8 specialized AI Assistants live in a dedicated **AI Workspace** AND open contextually via a slide-over sidecar (`⌘J`). Every write-capable AI proposal enters a structured **Preview & Diff Review Card** requiring explicit human commit into `DRAFT` state (`BR-040`).
5. **Resilient Operational States by Design**: Every screen specifies dedicated empty, skeleton/loading, partial-degradation, soft-grace quota, offline, and RFC 7807 (`ERR-###` + `correlationId`) error states—eliminating blank screens and cryptic failures.

### Frontend Surface Topology (`DOC-011` & `DOC-008` Alignment)

| Surface ID | Surface Name | Origin / App Package | Primary Audience | Shell Character |
| :--- | :--- | :--- | :--- | :--- |
| **`SRF-PUB`** | **Public Website & Form/Checkout Runtime** | `www.<platform>`, `*.events.<domain>`, `forms.<domain>`, custom domains (`apps/web-public`) | Visitors, Anonymous Respondents, Attendees | Light editorial marketing site; white-label tenant microsite; zero-chrome form & checkout flow |
| **`SRF-AUTH`** | **Authentication & Onboarding Flow** | `auth.<domain>` or `/auth/*`, `/onboarding/*` (`apps/web-portal` isolated layout) | Unauthenticated Visitors, New/Invited Users | Focused split-card / centered clean canvas; zero sidebar distraction |
| **`SRF-ORG`** | **Organizer & Enterprise Workspace Portal** | `app.<domain>` (`apps/web-portal`) | Owners, Admins, Event/Form/Workflow/Finance/Analyst/Collaborators | Operational Command Canvas: `52px` Context Bar + `236px/60px` Domain Rail + Fluid Content/Studio |
| **`SRF-PWA-ATT`** | **Attendee Mobile Portal & PWA** | `m.<domain>` (`apps/web-pwa` attendee route group) | Attendees (`PER-13`) | Mobile-first clean light shell; 5-tab bottom bar (`Passes · Agenda · Docs · Support · Profile`) |
| **`SRF-PWA-STF`** | **Staff Offline Check-In PWA** | `checkin.<domain>` (`apps/web-pwa` staff route group) | Event Staff (`PER-08`), Event Managers (`PER-07`) | High-contrast venue-tuned dark HUD; 4-tab thumb bar (`Scan · Lookup · Sessions · Sync`) |
| **`SRF-DEV`** | **Developer Platform Portal** | `developers.<domain>` (`apps/web-portal` dev route group) | Developers / API Users (`PER-16`) | Clean dual-pane documentation + sandbox console with persistent `Sandbox / Live` badge |
| **`SRF-ADM`** | **SaaS Platform Super Admin Console** | `admin.<domain>` (`apps/web-admin` isolated build target) | Platform Owner (`PER-01`), Super Admin (`PER-02`) | Distinct obsidian control-plane rail + mandatory crimson Impersonation Guard bar |

---

# 1. User Experience Structure (All 11 User Types + Extended Personas)

All 11 required user types are explicitly designed and mapped back to `DOC-008` formal personas (`PER-01`–`PER-16`) so zero enterprise personas are orphaned.

| # | User Type | `DOC-008` Persona(s) | Primary Surface(s) | Mental Model & Primary Goal | Experience Principles & Guardrails | First Landing Route |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Visitors** *(Anonymous)* | Public / Pre-`PER-13` | `SRF-PUB` | Discover the platform, evaluate enterprise security/pricing, browse a public event microsite, fill a public form, or answer a live poll—fast, trustworthy, zero sign-up walls. | Speed-first SSR/ISR (`LCP ≤1.8s`), crystal-clear value hierarchy, instant mobile legibility, accessible keyboard forms, transparent privacy/consent controls. | `/` (Marketing) or `/e/:slug` / `/f/:slug` |
| **2** | **Registered Users** *(Verified, No Active Org or Switching)* | Verified pre-`PER-03` / Multi-Org | `SRF-AUTH`, `SRF-ORG` (Lite) | Finish onboarding, create an organization, accept a pending team/collaborator invite, or manage personal identity/MFA/sessions cleanly. | Zero dead-ends: guides directly to *Create Organization*, *Pending Invitations*, or *My Attendee Passes*. Clear account security center. | `/onboarding` or `/select-workspace` |
| **3** | **Organization Owners** | `PER-03` | `SRF-ORG` (Full) | Command entire tenant lifecycle, strategic event/revenue ROI, governance, enterprise SSO, billing/subscriptions, ownership transfer, and compliance/DSR posture. | Executive clarity at Home; one-click drill-down into any department/workspace; explicit dual-confirm safeguards on ownership transfer & tenant deletion (`ERR-012`, `30d` cooling-off). | `/o/:orgSlug/home` |
| **4** | **Administrators** *(Org, Workspace & Dept)* | `PER-04` Org Admin, `PER-05` Workspace Admin, `PER-06` Dept Manager | `SRF-ORG` (Scoped) | Structure departments/workspaces, manage teams/custom roles, approve high-risk actions, govern AI policies & integrations, enforce brand/domain consistency across client or unit spaces. | Color-coded active Workspace indicator (prevents Agency cross-client mistakes); explicit scope badge (`Org` / `Dept` / `Workspace`); fast bulk invitations & approval queue triage. | `/w/:wsId/home` (or `/o/:orgSlug/admin`) |
| **5** | **Event Managers** | `PER-07` | `SRF-ORG`, `SRF-PWA-STF` *(event-day)* | Plan multi-track agendas, launch ticket tiers/promos/waitlists, link registration forms, publish branded SEO event websites, manage attendees, and oversee live check-in & post-event NPS. | Event-centric sticky workspace header keeping every event asset (`Agenda · Tickets · Form · Site · Attendees · Check-In · Analytics`) one click away; pre-publish checklist prevents launch mistakes. | `/w/:wsId/events` |
| **6** | **Form Builders** *(Form, Survey & Quiz Authors)* | `PER-09` Form Creator | `SRF-ORG` (Studio) | Rapidly compose complex Classic or Conversational forms, repeating sections, uploads, conditional logic, formulas, surveys, live polls, and auto-graded quizzes with zero broken rules. | Calm canvas focus mode (rails collapse on demand), real-time WCAG contrast & cycle validator, inline draft autosave indicator, immutable version comparison before publish, instant logic simulator. | `/w/:wsId/forms` |
| **7** | **Event Staff** *(On-Site Ops & Volunteers)* | `PER-08` | `SRF-PWA-STF` | Scan QR codes rapidly under dim lighting and spotty Wi-Fi, instantly recognize Valid / Duplicate / Revoked / Wrong-Session passes, print badges, and check in walk-ups manually. | Zero desktop clutter; full-screen camera viewfinder; distinct color + icon + haptic + audio feedback (`GREEN`/`AMBER`/`RED`); persistent offline/cached-count pill; remote wipe on revocation (`ERR-098`). | `/checkin/:eventId/scan` |
| **8** | **Finance Users** | `PER-11` | `SRF-ORG` (Finance & Billing) | Reconcile ticket revenue, taxes, gateway fees, payouts, refunds, and immutable double-entry journals; issue compliant invoices/credit notes; control SaaS billing & spend approvals. | Spreadsheet-grade tabular precision (fixed-width tabular numerals, ISO-4217 codes, exact minor-unit sums); Separation-of-Duties clarity (no form/event schema clutter); audit-stamped refund drawer. | `/o/:orgSlug/finance/overview` |
| **9** | **Attendees** | `PER-13` | `SRF-PUB`, `SRF-PWA-ATT` | Register/pay/sign waivers smoothly on phone, pull up QR ticket in `<5s`, browse personalized agenda, transfer tickets, download invoices, and get instant grounded AI help. | Mobile-first, magic-link accessible (no forced app store), wallet-ready QR pass with auto-brightness boost prompt, transparent refund/transfer windows, one-tap RAG support + human escalation. | `/m/tickets` (PWA) or `/e/:slug` |
| **10** | **Developers** | `PER-16` | `SRF-DEV` (+ `SRF-ORG` Integrations link) | Generate scoped API keys, register HMAC-signed webhooks, inspect/replay failed deliveries, test endpoints in OpenAPI 3.1 sandbox, download SDKs, and inspect MCP tool schemas. | High-signal technical clarity; monospaced payloads with copy buttons; explicit `Sandbox` (amber) vs. `Live` (slate/emerald) mode banner; instant curl/TS/Python snippet generation; zero secrets re-displayed post-creation. | `/developers` |
| **11** | **Platform Administrators** | `PER-01` Platform Owner, `PER-02` SaaS Super Admin | `SRF-ADM` | Monitor cross-tenant health/SLAs, mitigate phishing/abuse, manage feature flags, pricing plans, AI prompt registry & provider failover, incidents/DLQs, and audited support impersonation. | Visually unmistakable dark-slate "Control Plane" shell; hardware WebAuthn MFA gate; mandatory ticket `#` & justification before impersonation (`ERR-112`); immutable audit confirmation banners. | `/admin/overview` |

### Extended Enterprise Personas Covered (`DOC-008` Completeness)
* **`PER-10` Workflow Administrator**: Primary owner of `/w/:wsId/workflows/*`, execution traces, DLQ replay, and `/approvals` topology inside `SRF-ORG`.
* **`PER-12` Analyst**: Read-only `SRF-ORG` view focused on Analytics, Custom Reports, Submissions, and grounded AI BI; PII fields visibly masked (`••••@••••`) unless `pii:read_unmasked` is granted.
* **`PER-14` External Collaborator** *(Client / Sponsor / Speaker / Counsel)*: Stripped **"Shared With Me" Portal** hiding the entire organization sidebar and showing strictly explicit `resource_acls`-shared items with TTL expiry badge.
* **`PER-15` Custom-Role User**: Uses `SRF-ORG` with dynamic permission-filtered sidebar, tabs, and `⌘K` results matching their exact tenant-composed permission subset.

---

# 2. Global Navigation Architecture (All 13 Required Areas)

Every navigation structure enforces **max 2 visible hierarchy levels** in persistent chrome, keyboard arrow/tab traversal (WCAG 2.2 AA), skip-to-main-content links, and collapsible mobile drawers below `1024px`.

### 2.1 Public Website Navigation (`SRF-PUB`)
* **Platform Marketing Header (`64px`, sticky glass/solid on scroll)**:
  * Left: Brand Mark (`wordmark + symbol`)
  * Center (max 5 concise links, mega-menus for structured discovery): **Product** *(Events, Forms & Surveys, Workflows, AI Studio, Ticketing, Website Builder, Payments & Docs, CRM & Messaging)* · **Solutions** *(Enterprises, Event Organizers, Agencies, Education, SMBs & Freelancers)* · **Enterprise** *(Security & RLS, Compliance, SSO, Custom Domains)* · **Developers** *(links to `SRF-DEV`)* · **Pricing**
  * Right: **Sign In** (text link) · **Start Free** (primary button) · **Book Demo** (secondary outline on desktop)
* **Tenant Event Microsite Header (`SITE`, organizer-configurable, max 6 links)**:
  * Brand Logo · `Overview` · `Agenda` · `Speakers` · `Venue / Info` · `FAQ` · Sticky **`Register / Get Tickets`** CTA (switches cleanly to **`Join Waitlist`** when sold out)
* **Public Footer**:
  * Marketing: 4 balanced columns (*Product · Platform & API · Resources & Security · Company & Legal*) + Status link + Region/Locale switcher + Privacy/Cookie Preferences.
  * Microsite: Organizer contact · Refund/Transfer policy · Accessibility statement · Privacy/DSR link · White-label toggle (Powered-By suppressed on paid white-label tiers per `BR-032`).

### 2.2 Authentication Navigation (`SRF-AUTH`)
* **Minimal Brand Header**: Logo (links back to Marketing or Event Microsite when in attendee flow) + Language/Locale picker + Need Help link.
* **Cross-Flow Links (Bottom of Auth Card)**:
  * Sign In ↔ Create Account
  * Email-First Discovery auto-routes Enterprise domains to **SSO IdP Sign-In** (with *"Back to email"* escape hatch)
  * Sign In → Forgot Password → Reset Confirmation → Sign In
  * Sign In → MFA Challenge *(TOTP · Passkey/WebAuthn · Use Recovery Code)*
  * Invitation Token Landing (`/invite/:token`) → Sign Up or Sign In (preserving exact invite target)

### 2.3 Onboarding Navigation (`SRF-AUTH` → `SRF-ORG`)
* **Linear Stepper Header (`56px`, distraction-free)**: Logo · Compact 4-step progress indicator (`1. Verify Email` → `2. Organization Profile` → `3. Workspace & Goal` → `4. Plan / Launch`) · `Save & Sign Out`.
* **Post-Verification Branching**:
  * *New Owner*: Organization Setup → Segment/Use-Case Selector (tailors starter templates & quick actions) → Plan/Trial Selection → Provisioning Status → Organizer Home (`first-run checklist`).
  * *Invited User*: Skips org creation → Shows Invitation Summary (Org Name, Role, Inviter) → `Accept & Enter Workspace` → Role Landing Screen.
  * *Attendee Only*: Straight to Attendee PWA (`/m/tickets`) with zero org-creation friction.

### 2.4 Organization Dashboard Navigation (`SRF-ORG`)
* **Global Context Bar (`52px`, fixed top)**:
  1. **Brand Home Mark** (returns to active Home Dashboard)
  2. **Organization & Workspace Breadcrumb Switcher** (`Org ▾ / Workspace ▾`) — displays **Agency Color Strip** on workspace badge so operators never confuse Client A vs. Client B
  3. **Global Command Palette Trigger (`⌘K` / `Ctrl+K`)** — instant jump across Events, Forms, Submissions, Tickets, Contacts, Workflows, Reports, Docs, and Quick Create actions
  4. **Contextual AI Sidecar Button (`⌘J`)** — opens active domain assistant drawer (omitted cleanly if `ERR-056` policy disabled)
  5. **Approvals & Notifications Bell** — live unread counter + SLA urgent dot
  6. **User Account Menu** — Profile, Active Sessions, Security/MFA, Appearance (Light/Dark/System), Language, Help/Docs, *Switch to Attendee / Developer / Admin Surface*, Sign Out
* **Primary Left Domain Rail (`236px` expanded / `60px` collapsed icon rail)**:

| Section Group | Nav Item | Route Pattern | Default Visibility (`DOC-008`) |
| :--- | :--- | :--- | :--- |
| *(Core)* | **Home** | `/w/:wsId/home` | All workspace roles (except `PER-14`) |
| *(Core)* | **Approvals** *(badge count)* | `/w/:wsId/approvals` | Roles with pending/assigned tasks or `approval:*` |
| **Events** | **Events** | `/w/:wsId/events` | `PER-03`–`07`, `12`(R), `15`(K) |
| **Events** | **Tickets & Orders** | `/w/:wsId/tickets` | `PER-03`–`05`, `07`, `11`(R), `12`(R) |
| **Events** | **Attendees** | `/w/:wsId/attendees` | `PER-03`–`05`, `07`, `12`(R) |
| **Events** | **Event Websites** | `/w/:wsId/sites` | `PER-03`–`05`, `07`, `15`(K) |
| **Forms** | **Forms** | `/w/:wsId/forms` | `PER-03`–`07`, `09`, `10`(R), `12`(R), `15`(K) |
| **Forms** | **Surveys & Quizzes** | `/w/:wsId/surveys` | `PER-03`–`07`, `09`, `12`(R), `15`(K) |
| **Forms** | **Submissions** | `/w/:wsId/submissions` | `PER-03`–`07`, `09`, `12`(R), `15`(K) |
| **Forms** | **Documents & E-Sign** | `/w/:wsId/documents` | `PER-03`–`07`, `09`, `11`(R), `15`(K) |
| **Automation** | **Workflows** | `/w/:wsId/workflows` | `PER-03`–`05`, `10`, `06`(R), `15`(K) |
| **Automation** | **AI Workspace** | `/w/:wsId/ai` | `PER-03`–`07`, `09`–`12` *(if AI enabled)* |
| **Audience** | **CRM Contacts** | `/w/:wsId/crm/contacts` | `PER-03`–`05`, `07`, `12`(R), `15`(K) |
| **Audience** | **Campaigns** *(Email/SMS/WA)* | `/w/:wsId/campaigns` | `PER-03`–`05`, `07`, `15`(K) |
| **Insights** | **Analytics & Reports** | `/w/:wsId/analytics` | `PER-03`–`07`, `09`–`12`, `15`(K) |
| **Operations** | **Finance** *(Txns/Invoices/Ledger)* | `/o/:orgSlug/finance` | `PER-03`, `11`, `04`(R txns) |
| **Operations** | **Integrations** | `/o/:orgSlug/integrations` | `PER-03`–`05`, `10`, `16` |
| **Bottom Rail** | **Billing & Usage** | `/o/:orgSlug/billing` | `PER-03`, `11` |
| **Bottom Rail** | **Settings** | `/o/:orgSlug/settings` | `PER-03`–`06` (`05`: WS only) |

* **Persistent System Banner Slot** *(directly beneath Context Bar, only when active)*: Quota Warning (`≥80%`/`95%`/`100%`), `PAST_DUE_GRACE` Dunning Notice, `SCHEDULED_DELETION` Countdown, or Scheduled Maintenance Notice.

### 2.5 Event Management Navigation
Inside `/w/:wsId/events/:eventId/*`, the main content displays a **Sticky Event Context Header** (`Event Title · Status Pill · Date/TZ · Live URL Copy · Quick Actions [Preview / Publish / Check-In]`) and a **Horizontal Secondary Tab Strip** (collapses cleanly into *"More ▾"* overflow on narrow viewports):
* `Overview` · `Agenda & Sessions` · `Speakers & Venue` · `Tickets & Waitlist` · `Registration Form` · `Website & Domain` · `Attendees` · `Check-In & Badges` · `Analytics` · `Team & Settings`

### 2.6 Form Builder Navigation
Full-viewport **Studio Chrome** (`/w/:wsId/forms/:formId/*`) — Organization left rail collapses to icon-only or hides completely so the builder owns `100%` viewport space:
* **Top Studio Bar (`52px`)**: `← Forms` · Inline Form Title + `Classic | Conversational` badge · **Studio Mode Segmented Switcher** (`Build` · `Logic & Math` · `Design` · `Settings` · `Publish`) + sibling tab `Submissions (count)` + `Analytics` · Right cluster: `Undo/Redo` · `Autosave Status` · `WCAG / Error Pill` · `Preview` · **`Publish vN`**.
* **Secondary Studio Drawers**: `Field Library` (left collapsible) · `Property Inspector` (right collapsible) · `Version History Drawer` · `AI Form Copilot Sidecar (⌘J)`.

### 2.7 Workflow Builder Navigation
Full-viewport **DAG Studio Chrome** (`/w/:wsId/workflows/:workflowId/*`):
* **Top Studio Bar (`52px`)**: `← Workflows` · Inline Workflow Title + `Active / Paused / Draft` toggle · **Segmented Switcher** (`Canvas` · `Runs & Logs` · `DLQ (count)` · `Versions` · `Settings`) · Right cluster: `Undo/Redo` · `Graph Check Pill (Cycle / SSRF)` · `Dry-Run Test` · **`Publish`**.
* **Workspace Panes**: Collapsible Left `Node Catalog` (*Triggers · Logic · Approvals · Actions · AI*) · Infinite Pan/Zoom DAG Canvas w/ Mini-map · Right `Node Inspector Drawer` · Bottom expandable `Dry-Run Trace Console`.

### 2.8 AI Workspace Navigation
Dedicated hub at `/w/:wsId/ai/*` **plus** universal slide-over sidecar (`⌘J`) accessible across every module:
* **Left Sub-Nav (inside AI Workspace)**:
  * `Assistants Hub` *(All 8 Specialized Assistants launched with rich workspace context)*
  * `History & Drafts` *(Saved threads, pending human-reviewed drafts, materialized outputs)*
  * `Knowledge Base (RAG)` *(Collections, uploaded documents, sync status, Public vs. Internal visibility)*
  * `Prompt Registry` *(SemVer templates, Staging vs. Prod, evaluation runs — Admin/AI Governance)*
  * `Usage & Guardrails` *(Token/USD meter, provider routing health, PII/safety blocks, role access toggles — Owner/Admin)*

### 2.9 Analytics Navigation
Inside `/w/:wsId/analytics/*`:
* **Sub-Navigation Tabs**: `Overview` · `Events & Tickets` · `Forms & Surveys` · `Revenue & Conversion` · `Campaigns` · `Workflows` · `Custom Reports` · `Exports & Schedules` · `Ask AI Insights`
* **Global Analytics Filter Bar** (sticky, URL-synced): `Date Range Picker` · `Compare Period` · `Workspace / Event Filter` · `Segment` · `Timezone` · `Refresh / Export`.

### 2.10 Integrations Navigation
Inside `/o/:orgSlug/integrations/*` (with seamless deep links to `SRF-DEV`):
* **Sub-Navigation Tabs**: `Marketplace` *(curated directory by category)* · `Connected Apps` *(OAuth health, token expiry, scopes)* · `Webhooks` *(inbound/outbound logs & replay)* · `API Keys` *(links to Dev Portal)* · `Credential Vault` *(encrypted secrets — Owner/Admin only)* · `Developer Portal ↗`.

### 2.11 Billing Navigation
Inside `/o/:orgSlug/billing/*` (strictly `PER-03` Owner & `PER-11` Finance User):
* **Sub-Navigation Tabs**: `Plan & Subscription` · `Usage & Quotas` *(real-time meters + soft-grace buffer visual)* · `Invoices & Receipts` · `Payment Methods` · `Billing Profile & Tax IDs`.
* Separate **Event Commerce Finance** sits under `/o/:orgSlug/finance/*`: `Overview` · `Transactions & Orders` · `Refunds & Disputes` · `Invoices & Tax Rules` · `Double-Entry Ledger` · `Payout Reconciliation` · `Payment Gateways`.

### 2.12 Account Settings Navigation
Two cleanly separated settings contexts so users never confuse *personal* vs. *organizational* configuration:
1. **Personal Account Settings (`/account/*`, accessible from Top-Bar User Menu)**: `Profile` · `Security & MFA` *(password, passkeys, TOTP, recovery codes)* · `Active Sessions` · `Notification Preferences` · `My Organizations & Invites` · `Privacy & My Data` *(DSR self-service)*.
2. **Organization & Workspace Settings (`/o/:orgSlug/settings/*`, role-gated)**:
   * *General*: `Organization Profile` · `Branding & Domains` · `Departments & Workspaces`
   * *Access*: `Members & Seats` · `Invitations` · `Roles & Permissions` *(system + custom)* · `Resource Sharing Rules`
   * *Security & Compliance*: `Authentication & SSO` *(SAML/OIDC, JIT, MFA mandate)* · `API & IP Policies` · `Data Retention & Legal Holds` · `Privacy & DSR Queue` · `Audit Logs` *(Auth, Org, Security)*
   * *Danger Zone (Owner Only)*: `Ownership Transfer` · `Cancel / Delete Organization`.

### 2.13 Platform Administration Navigation (`SRF-ADM`)
Served on isolated `admin.<domain>` origin with distinct obsidian rail header (**`PLATFORM CONTROL PLANE`**) + mandatory WebAuthn MFA badge:
* **Sidebar**: `Global Overview` · `Tenants & Health` · `Abuse & Moderation` · `Plans & Entitlements` · `Feature Flags` · `AI Gateway & Prompts` · `Queues, DLQ & Incidents` · `Security & SIEM Audit` · `Platform Observability` · `Backups & DR` · `Compliance Evidence` · `Global Config`
* **Sticky Impersonation Guard Bar** *(appears ONLY during audited support session `ERR-112`)*: Crimson bar displaying `SUPPORT IMPERSONATION ACTIVE · Tenant: <Name> · Ticket: <ID> · Expires in MM:SS · [Exit & Revoke Session]`.

---

# 3. Dashboard Information Architecture

The Home Dashboard (`/w/:wsId/home`) uses a **modular, role-adaptive 12-column grid** (`max-width: 1440px` centered; collapses gracefully to 2-column tablet and 1-column mobile). It avoids vanity clutter—every card links straight to a filtered action view.

### 3.1 Spatial Layout Blueprint (Organizer / Admin Default)
```text
┌────────────────────────────────────────────────────────────────────────────┐
│ [Header] Greeting · Active Workspace Scope · Date Range [30d ▾] · [+ Create ▾] │
├────────────────────────────────────────────────────────────────────────────┤
│ [Zone 1: Conditional Alert Strip — Quota ≥80% / Past Due / Urgent SLA]     │
├──────────────────┬──────────────────┬──────────────────┬───────────────────┤
│ KPI 1: Revenue / │ KPI 2: Total     │ KPI 3: Active    │ KPI 4: Form /     │
│ Ticket Sales     │ Registrations    │ Events / CheckIn │ Survey Conversion │
├──────────────────┴──────────────────┴──────────────────┴───────────────────┤
│ [Zone 2: Quick Actions Bar — Role-Filtered Launchpad + "Plan w/ AI"]       │
├──────────────────────────────────────────────┬─────────────────────────────┤
│ [Zone 3: Upcoming & Live Events Summary]     │ [Zone 4: Tasks & Approvals] │
│ (Cards/Compact Table: capacity, sold, status)│ (Pending decisions + SLA)   │
├──────────────────────────────────────────────┼─────────────────────────────┤
│ [Zone 5: Registration & Submission Pulse]    │ [Zone 6: AI Recommendations]│
│ (Spark/Area chart + channel & form velocity) │ (Grounded actionable cards) │
├──────────────────────────────────────────────┼─────────────────────────────┤
│ [Zone 7: Recent Activity Stream]             │ [Zone 8: Notifications]     │
│ (Real-time cross-domain audit-friendly feed) │ (Actionable alerts + prefs) │
└──────────────────────────────────────────────┴─────────────────────────────┘
```

### 3.2 Detailed Zone Specifications

| Zone | Component | Content & Data Source | Role Adaptation | Interaction & Drill-Down |
| :--- | :--- | :--- | :--- | :--- |
| **Overview Header** | Contextual Greeting & Controls | Time-of-day greeting, Workspace badge, Date Range selector (`7d / 30d / 90d / YTD / Custom`), **`+ Create ▾`** split CTA (`Event`, `Form`, `Survey`, `Workflow`, `Campaign`, `Document`). | Filtered strictly by user's `create` permissions; Finance sees `Export Financial Summary`. | Range updates all KPIs & charts via URL query params (`?range=30d`). |
| **Metrics (KPI Strip)** | 4–5 Single-Value KPI Cards | Value (tabular numerals), `% delta vs prior period`, tiny sparkline, subtle semantic tint. *No decorative gauges.* | • **Owner/Event**: Gross Revenue, Paid Tickets, Upcoming Attendees, Conversion %.<br>• **Form Creator**: Submissions, Completion %, Avg Time, Quiz Pass %.<br>• **Workflow Admin**: Runs Completed, Success %, DLQ Count, Pending Approvals.<br>• **Finance**: Net Settled, Pending Payouts, Refunds, Tax Collected. | Click drills into matching Analytics view or filtered list with identical date range. |
| **Quick Actions** | Compact Action Dock | 4–6 single-click pills/buttons (zero clutter): `Create Event`, `Build Form`, `Launch AI Planner`, `Open Check-In`, `New Workflow`, `Invite Team`, `Send Campaign`. | Dynamically ordered by role + recent usage; hidden if lacking permission or feature flag. | Opens creation wizard, studio, or `⌘J` AI sidecar directly. |
| **Event Summaries** | Live & Upcoming Events Panel | Top 5 active/upcoming events: Thumbnail/color dot, Title, Date+TZ, Status pill, Sold/Capacity progress bar, Waitlist count, Check-in % (when `LIVE`). | Hidden for pure Form-only or Finance users lacking `event:core:read`; replaced by *Active Forms* or *Settlement Batches*. | Inline quick menu (`Manage`, `Copy Reg URL`, `Open Check-In`, `Analytics`). |
| **Registration Summaries** | Velocity & Channel Chart | Combined daily Registrations & Form Submissions chart (toggleable series), Top 3 Ticket Tiers / Forms, Promo redemption share, Abandoned Checkout count. | Powered by Read-Replica `analytics_rollups` (`PERF-07`). PII never rendered on overview cards. | Hover tooltips with exact counts; click segment filters `/submissions` or `/attendees`. |
| **Tasks & Approvals** | Actionable Inbox Card | Two tabs: **`Approvals (n)`** *(publishing gates, refund requests, workflow human gates w/ SLA countdown)* and **`Setup Tasks (n)`** *(checklist: verify custom domain, connect Stripe, finish onboarding)*. | Owners/Dept Mgrs/Finance prioritize Approvals; New Tenants prioritize Setup Checklist. | Approve/Reject quick drawer with mandatory comment (`ERR-054`) or jump to full review. |
| **AI Recommendations** | Grounded Insights Strip *(max 3 cards)* | Concrete, cited recommendations generated by `AI Form Optimization` & `AI Business Insights` (e.g., *"Step 3 drops 34% on mobile — preview simplified layout"*, *"VIP tier projected to sell out in 3 days"*). | Hidden cleanly when tenant AI policy is disabled (`ERR-056`) or budget exhausted (`ERR-055` replaced w/ subtle admin link). | Actions: **`Preview Fix`** (opens draft diff), **`Ask AI`**, **`Dismiss`** (stores feedback so it won't nag). |
| **Recent Activity** | Cross-Domain Timeline | Chronological real-time feed (Socket.IO push): event published, order settled, form version published, workflow DLQ alert, member joined, e-sign completed. | Scoped strictly to active workspace + actor permissions; sensitive PII redacted. | Clicking an item deep-links to exact entity or execution trace; `"View full audit log"` link for admins. |
| **Notifications** | Global Bell Drawer + Overview Widget | Categorized (`Action Required`, `Mentions`, `System & Billing`, `AI & Insights`), unread dot, mark-all-read, mute-per-category shortcut. | Driven by `MOD-33` in-app notification stream + `MOD-02` personal notification preferences. | Inline action buttons (`Review`, `Retry`, `View Invoice`) without forced page hopping. |

---

# 4. Event Management Experience

Designed around **continuous lifecycle momentum**—moving seamlessly from AI-assisted planning to live gate check-in and post-event attribution inside one coherent Event Workspace (`/w/:wsId/events/:eventId/*`).

### 4.1 Core Event Journeys & Screen Structure

| Stage | Primary Journey & UX Flow | Key Screen Layout & Components | Critical Safeguards & Edge Cases |
| :--- | :--- | :--- | :--- |
| **1. Creating an Event** | **3 Entry Paths** (unified modal/launcher): *(a)* **Blank Event** (3-step wizard: Basics & TZ → Format/Venue/Virtual → Initial Capacity), *(b)* **From Template** (org/system gallery with preview & relative date-offset shifter), *(c)* **AI Event Planner** (prompt → structured editable draft: tracks, sessions, ticket tiers, checklist → explicit **`Create Draft`**). | Clean progressive stepper or single-page compact drawer (`≤6` required fields to save Draft); live URL slug availability check; IANA timezone selector defaulting to workspace TZ with DST notice badge. | Never blocks draft save on Stripe/domain setup; rejects reserved/duplicate slugs (`ERR-009`); DST-accurate UTC conversion (`EC-017`). |
| **2. Editing an Event** | Tabbed Event Workspace: **`Overview`** (health score, readiness bar, key metrics), **`Agenda & Sessions`** (track grid / calendar timeline drag-reorder, capacity caps, room links), **`Speakers & Venue`** (speaker bios, session mapping, virtual meeting links, map coordinates). | Inline click-to-edit fields with optimistic save; slide-over Session/Speaker drawers so users never lose agenda scroll position; `.ics` preview download; undo toast on deletes. | Optimistic concurrency warns on dual edits; changing event dates displays affected session/ticket-window shift preview before committing. |
| **3. Publishing an Event** | Clicking **`Publish`** launches a structured **Pre-Publish Readiness Drawer** checking: Title/Date/TZ valid · At least 1 ticket or RSVP form active · Payment gateway linked (if paid) · Refund/Privacy policy attached · SEO title/OG image · Domain/URL ready. If workspace requires approval → transitions to `PENDING_APPROVAL` and routes to Approvers. | Split checklist (`Required ✅/❌` vs `Recommended`); multi-viewport preview toggle (Desktop/Mobile Microsite + Reg Flow); visibility selector (`Public`, `Unlisted Link`, `Invite-Only / Password`). | Hard delete blocked if `≥1` paid order (`ERR-019`, `BR-012`); Cancel action opens dedicated **Cancellation & Bulk Refund Impact Modal** showing exact order/attendee counts (`EC-020`). |
| **4. Managing Registration** | **`Registration Form`** tab links an existing Workspace Form OR scaffolds a tailored registration form (Buyer fields vs. Per-Attendee fields, dietary/badge custom questions, waiver/e-sign step toggle, group reg toggle, Save-and-Continue). | Embedded mini-summary showing linked form version (`vN`), field count, conditional logic indicator, required waiver badge, and one-click **`Edit in Form Studio`** / **`Preview Checkout`** actions. | Publishing a new form version keeps in-flight checkouts pinned safely (`EC-024`); checkout enforces `15m` atomic hold countdown timer. |
| **5. Managing Tickets** | **`Tickets & Waitlist`** tab manages: **Ticket Tiers** (Free, Paid, Donation, VIP/Group, Hidden Access-Code tier), **Sales Windows & Inventory Caps** (sold/held/available bars), **Promo Codes & Discounts** (%, fixed, Early-Bird, stackable toggle, usage caps), **Waitlist Rules** (auto/manual FIFO offer, claim window TTL). | High-clarity tier cards or compact sortable table with drag-order; real-time sold/held/waitlist meters; slide-over Ticket/Promo Editor drawer with server-calculated preview (`integer minor units`); **`Add-Ons`** sub-section. | Atomic `sold + held <= capacity` notice (`R-04`); lowering cap below `sold + held` blocked cleanly; shows `0% platform surcharge` clarity badge on paid plans. |
| **6. Managing Attendees** | **`Attendees`** tab presents a unified searchable/filterable roster connected to CRM: **Buyer vs. Attendee** linkage, Ticket Tier, Order/Payment Status, Check-In Status, Waiver Signed Status, Tags, and Dynamic **Saved Segments** (e.g., *VIP Checked-In*, *Unsigned Waivers*). | Sticky filter chips + bulk action bar (`Send Message`, `Assign Tag`, `Export CSV/XLSX`, `Print Badges`, `Resend QR Ticket`); clicking any row opens **360° Attendee Profile Drawer** (Order, Answers, Waiver PDF, Check-In History, Emails, Transfer/Cancel/Refund actions). | PII masking applied automatically for Analysts/restricted Custom Roles (`ERR-062`); Ticket Transfer blocks if already checked in (`EC-029`); Refunds route through approval if threshold met. |
| **7. Check-In** *(Admin Prep + On-Site Staff)* | **Prep (`SRF-ORG`)**: `Check-In & Badges` tab configures **Gates/Checkpoints**, **Session-Level Check-In Rules**, **300 DPI Badge Template Designer**, **Batch Print Queue**, and **Staff Device Pairing / Access PINs** (scoped temporary Event Staff).<br>**Execution (`SRF-PWA-STF`)**: Full-screen camera QR scanner + instant offline search + manual lookup + badge print trigger + session switcher + sync status console. | Prep: visual mm/in badge canvas with dynamic merge tokens (`{{fullName}}`, `{{qrCode}}`, `{{ticketTier}}`). Staff HUD: massive high-contrast scan result overlay (**GREEN** Checked-In · **AMBER** Duplicate + prior time/gate + Supervisor Undo · **RED** Invalid/Revoked/Wrong Session). | Offline-first encrypted IndexedDB (`<50ms` local scan); reconnect reconciles dual-gate conflicts without losing logs (`EC-034`/`ERR-099`); remote staff revocation wipes device cache (`EC-035`/`ERR-098`). |
| **8. Event Analytics** | **`Analytics`** tab shows event-specific real-time performance: **Funnel** (Site Visit → Cart → Hold → Paid/Registered → Checked-In), **Sales Velocity & Revenue by Tier**, **Promo Code ROI**, **Traffic/UTM Attribution**, **Session Attendance Heatmap**, **Post-Event Survey/NPS**, and **No-Show Analysis**. | KPI row + interactive charts (toggle revenue/count, gross/net) + Live Event Day Mode toggle (auto-refreshing check-in pace per gate/hour via Socket.IO) + one-click **`Generate Executive PDF`** or **`Ask AI About This Event`**. | Read-replica queries (`PERF-07`); `>10k` row exports run asynchronously with email + signed download notification. |

---

# 5. Form Builder Experience *(Original Workbench Architecture)*

**Explicit Anti-Jotform Design Mandate**: Do **not** replicate Jotform's top orange/green/blue navigation bands, cluttered floating left/right "+ / roller" pill buttons, or multi-level grey boxed previews. Instead, our **Form Studio** uses a **calm, studio-grade, three-pane precision workbench** sharing exact layout tokens with the Website, Workflow, and Document studios.

### 5.1 Spatial Workbench Layout
```text
┌────────────────────────────────────────────────────────────────────────────┐
│ [← Forms]  Summit 2027 Registration  [Classic|Conv]  Build·Logic·Design·   │
│            Draft (unsaved=false)     Settings·Publish  |  Undo Redo  [👁] [Publish v3] │
├──────────────────┬─────────────────────────────────┬───────────────────────┤
│ FIELD LIBRARY    │ LIVE INTERACTIVE CANVAS         │ PROPERTY INSPECTOR    │
│ (Search 35+...)  │ [Desktop | Tablet | Mobile]     │ Selected: "Meal Pref" │
│ ▸ Layout & Pages │ ─────────────────────────────── │ • General & Label     │
│ ▸ Input Fields   │  Page 1: Personal Details       │ • Validation & Mask   │
│ ▸ Choice/Matrix  │  [ Drop zone / field cards ]    │ • Options & Pricing   │
│ ▸ Files & E-Sign │  • Clean selection ring         │ • CRM Field Map       │
│ ▸ Assessments    │  • Drag handle + Duplicate/Del  │ • Conditional Badge   │
│ ▸ Ticket/Payment │  [+ Add Field / Ask AI (⌘J)]    │ • Accessibility (AA)  │
└──────────────────┴─────────────────────────────────┴───────────────────────┘
```

### 5.2 Module-by-Module Specification

| Capability | UX Design & Core Elements | Key Interaction Details |
| :--- | :--- | :--- |
| **Builder Workspace** | Calm neutral canvas framing a true-to-life live preview paper/frame; top unified Studio Bar; collapsible Left & Right panels (`[` / `]` shortcuts) so ultra-wide or laptop screens remain spacious. | **Autosave** with subtle status (`Saved 2s ago` / `Offline — retrying` / `Conflict detected`); optimistic locking (`ETag`) resolves simultaneous editing gracefully (`EC-023`). |
| **Field Library** | Searchable, keyboard-insertable catalog grouped into **6 clean accordions**: *(1)* Structure & Pages (Section, Page Break, Repeating Group/Table, Divider, Info Block), *(2)* Basic Inputs (Short/Long Text, Email, Phone, Number, Date/Time, Address, URL), *(3)* Selection (Single, Multi, Dropdown, Autocomplete, Rating, NPS, Likert Matrix, Ranking), *(4)* Rich & Legal (File Upload, Image Choice, Signature Pad, Consent Checkbox, Terms), *(5)* Assessments (Graded Quiz Item, Poll Option, Timer), *(6)* Commerce & Dynamic (Hidden Calculated, Payment/Product Line, Event Ticket Sync, Captcha). | Click-to-append OR smooth drag-and-drop with live insertion hairline indicator; `/` slash-command inline insertion directly inside the canvas. |
| **Drag-and-Drop Canvas** | Supports **two native authoring modes** from the exact same AST schema: **Classic Mode** (multi-page vertical/2-column grid canvas with column resize snap handles) and **Conversational Mode** (one-question focused card deck with left thumbnail strip for reordering). | Keyboard reordering (`Alt+↑/↓`); instant multi-select (`Shift+Click`) for grouping/duplicating/moving across pages; shows tiny inline badges (`Req`, `Logic`, `Formula`, `CRM`, `Hidden`) without clutter. |
| **Property Inspector** | Context-sensitive right drawer showing **strictly properties applicable to the selected field** (or Form/Page globals when nothing selected). Organized into clean tabs: `Content` · `Validation` · `Data / CRM` · `Advanced`. | Supports regex helper presets (no raw ReDoS risk), min/max length & file size/MIME chips, prefill URL param key, CRM contact field mapping dropdown, unique field ID (`snake_case` auto-synced), and quiz points/answer-key panel (Survey/Quiz mode). |
| **Logic Settings** | Dedicated **`Logic & Math`** workspace mode featuring **two synchronized views**: *(1)* **Structured Rule Builder** (`IF [Field] [Op] [Value] (AND/OR) THEN [Show/Hide · Require · Jump Page · Set Value · Disqualify · Route Thank-You]`), *(2)* **Visual Dependency Map** (read-only/interactive node graph highlighting field flow and catching loops instantly via Kahn cycle check). | Includes a **safe Formula Editor** with autocomplete chips (`{{qty}} * {{unit_price}}`), live sample calculation evaluator, and zero-`eval` AST error markers. Highlights conflicting rules (e.g., hiding a required field triggers informational badge per `EC-022`). |
| **Theme Settings** | Dedicated **`Design`** workspace mode: Brand Kit selector (inherits Workspace/Event kit automatically), Typography pairing, Color token slots (Accent, Surface, Text, Input Border), Corner Radius & Density (`Compact / Default / Spacious`), Background media/gradient, Custom Logo & Header, White-Label toggle. | **Real-time WCAG 2.2 AA Contrast Checker** flags unreadable text/button pairings inline with one-click accessible auto-adjust suggestion. Safe scoped CSS token overrides (no raw unsanitized `<script>`). |
| **Preview** | Instant full-screen **`Preview`** overlay (no page reload, never writes production submissions): Viewport switcher (`Desktop 1280 · Tablet 768 · Mobile 390`), **Simulate Device / Prefill Params**, **Live Rule Execution Inspector** (shows which conditional rules fired in real time), **Test Submit Dry-Run** displaying computed server formula output & thank-you/quiz result screen. | Clearly labeled amber preview pill (`Preview Mode — Responses are not saved`) so authors never confuse testing with live URLs. |
| **Publishing** | Dedicated **`Publish`** mode + Pre-Publish Check: validates zero formula cycles, zero unreachable pages, valid upload/payment configs, and WCAG status. Displays **Active Version (`v3`) vs. Unsaved Draft Diff**, **One-Click Rollback** in Version History drawer, and **Distribution Hub**: Direct URL, Short Slug Editor, Branded QR Code Generator (PNG/SVG), Responsive Iframe / JS Embed Snippet, Popup/Slider Trigger, API Endpoint Reference, Close-Date & Submission Cap rules. | Immutable snapshot guarantee (`BR-014`, `EC-024`): active respondents always submit against the version they opened. |
| **Submission Management** | Dedicated **`Submissions`** view sharing the Form header with **3 switchable lenses**: *(1)* **Data Table** (spreadsheet-style virtualized grid, pinned ID/Date/Status columns, resize/hide/reorder columns, saved views, inline cell edit if permitted), *(2)* **Inbox Split-View** (left compact list + right clean readable document view with comments, tags, approval state, attachments), *(3)* **Quiz / Poll Summary** (scores, rubrics, grading queue, distribution bars). | Fast server-side search, multi-facet filter chips (`Date`, `Version`, `Status`, `Quiz Pass/Fail`, `Has Attachments`, custom field rules), virus-scan attachment safety badge (`Clean`/`Quarantined`), async export (`CSV/XLSX/PDF`) w/ RBAC PII masking toggle, bulk resend workflow/delete. |

---

# 6. Workflow and AI Experience

### 6.1 Visual Workflow Experience (`/w/:wsId/workflows/:workflowId/*`)

| Element | UX Design & Capabilities | Safety & Operational Feedback |
| :--- | :--- | :--- |
| **Workflow Canvas** | Clean dot-grid infinite SVG/WebGL canvas (React Flow architecture per `DOC-011`) with crisp rounded-rect typed nodes (color-coded by subtle left accent stripe, **not** loud rainbow blocks), orthogonal/smooth bezier edges with `+ Insert Step` mid-edge affordance, pan/zoom controls, auto-layout (`Dagre`), and collapsible mini-map. | Live status pill in Top Bar runs continuous **DAG Health Checks** (disconnected nodes, Kahn cycle detector `ERR-048`, missing required params, SSRF URL check `ERR-049`). Clicking any warning zooms & focuses the exact offending node/edge. |
| **Trigger Selection** | First canvas node opens a searchable **Trigger Catalog Drawer** categorized cleanly: **Events** (`event.published`, `ticket.issued`, `checkin.recorded`), **Forms & Quizzes** (`form.submitted`, `quiz.passed`), **Commerce & Legal** (`payment.succeeded`, `payment.refunded`, `esign.completed`), **Audience** (`crm.contact_upserted`), **Schedule / Cron** (human-friendly recurrence + IANA TZ), **Inbound Webhook** (auto-generates unique signed URL + sample payload catcher), **Manual / API**. | Displays exact live payload schema fields so downstream nodes offer drag-or-type variable chips (`{{trigger.attendee.email}}`). |
| **Action Configuration** | Clicking any Action node opens Right **Node Inspector Drawer**: **Communications** (Send Email/Template, SMS, WhatsApp — checks consent flag!), **CRM** (Upsert Contact, Add Tag, Update Segment), **Events & Ticketing** (Promote Waitlist, Update Status), **Documents & E-Sign** (Generate PDF, Send Envelope), **Integrations & HTTP** (Marketplace Connector Action, Custom HTTP Request w/ headers, auth vault ref, timeout, retry policy), **AI Node** (Summarize, Classify, Draft Reply — bounded token cap), **Flow Utility** (Transform, Delay, Webhook Response). | Custom HTTP node previews exact **SSRF Egress Policy** (`Private/RFC1918/link-local IPs blocked`) and supports **Test Step** using mocked/sample trigger data without firing live customer emails. |
| **Conditions & Approvals** | **Logic Nodes**: `IF / ELSE` (visual condition chips matching Form Builder rule grammar), `SWITCH` (multi-branch cases + Default), `WAIT / DELAY` (duration or date-field offset), `PARALLEL SPLIT / JOIN`.<br>**Approval Node** (`MOD-21`): Assignees (Role, User, Manager, Dynamic Field), Quorum (`First-Response` · `Majority` · `Unanimous`), Anti-self-approval toggle, SLA timer & Escalation target, Required comment on Reject, Notification template. | Branch edges auto-label cleanly (`True`, `False`, `VIP Tier`, `Approved`, `Rejected`, `Timed Out`). Visual preview highlights orphaned terminal branches. |
| **Execution History & DLQ** | **`Runs & Logs`** tab shows filterable execution table (`Run ID · Trigger · Status [Succeeded/Running/Waiting Approval/Failed/DLQ] · Duration · Version · Started At`). Clicking a run opens a **Split Timeline + Frozen Canvas Replay** highlighting the exact path traversed (green/amber/red edges), node-by-node input/output JSON diffs (PII-masked per role), attempt count (`1/5`), latency, and correlation ID. | **`DLQ`** tab surfaces exhausted jobs with clear human-readable root cause (`ERR-050`, upstream `503`, token expired), single-click **`Edit Payload & Replay`** OR **`Bulk Replay Selected`** with idempotency safeguards. |

### 6.2 AI Workspace & Copilot Experience (`/w/:wsId/ai/*` + `⌘J` Sidecar)

Designed to feel **trustworthy, transparent, enterprise-governed, and non-intrusive**—never an untamed floating chatbot.

| Element | UX Design & Capabilities | Governance & Safety Safeguards |
| :--- | :--- | :--- |
| **AI Assistant Workspace** | **1. Dedicated Hub (`/w/:wsId/ai`)**: Clean card-and-launch grid of all **8 Specialized Assistants** (*Event Planner · Form Generator · Form Optimizer · Workflow Generator · Registration Guide [preview] · Attendee Support Agent [kb/preview] · Business Analytics BI · Reports/Docs/Marketing Writer*), plus recent drafts & saved threads.<br>**2. Contextual Sidecar (`⌘J`)**: Slide-over right rail inside Events, Forms, Workflows, Analytics, and Campaigns pre-loaded with active entity context (e.g., open inside Form Studio → auto-selects Form Generator / Optimizer). | Displays active **Monthly AI Budget Meter** chip subtly in footer (`e.g., 42% of plan budget`); if `ERR-055` exhausted or `ERR-056` disabled by policy, displays clear honest status and link to Admin/Billing (zero deceptive silent failures). |
| **AI Prompt Configuration** *(Governance & RAG)* | **Prompt Registry** (`Admin / AI Gov`): Versioned SemVer list (`v1.2 DRAFT → STAGING → PROD`), side-by-side prompt diff viewer, system/safety guardrail blocks, model routing preference (`Primary / Fallback / ZDR-BYOK`), temperature/max-tokens sliders, **Evaluation Harness** scorecards (pass rate vs. golden test set), one-click **Rollback to Previous PROD**. **Knowledge Base (RAG)**: Create Collections explicitly tagged **`PUBLIC_EVENT`** *(safe for Attendee Bot)* vs. **`INTERNAL`** *(staff only — physically isolated in retrieval!)*; upload PDF/DOCX/MD/URLs; live chunking/indexing status & test retrieval debugger. | Strictly prevents mixing `INTERNAL` docs into `PUBLIC_EVENT` attendee bots (`TM-AI-02` / `SC-*`); shows exact per-assistant enable/disable switches per workspace role. |
| **AI-Generated Content Review** *(Human-in-the-Loop)* | Whenever any AI assistant proposes mutating or creating content (Event schedule, Form schema, Workflow DAG, Email campaign, Document template, SQL-free BI insight), it renders a structured **Review & Diff Card** directly in the thread (or side-by-side canvas preview):<br>• **Structured Summary & Diff** (`+ 8 fields`, `+ 2 logic rules`, `+ 1 approval gate`)<br>• **Grounding Citations** (clickable RAG source doc/chunk pills or BI query dataset summary)<br>• **Validation & Guardrail Chips** (JSON Schema Valid ✅ · WCAG Check ✅ · No Unilateral Mutations 🔒)<br>• **Action Bar**: **`Apply as Draft`** *(never auto-publishes!)* · **`Refine with Prompt`** · **`Copy`** · **`Discard`**. | **Zero unilateral payments, refunds, inventory caps, or e-sign dispatches (`BR-040`)**. Attendee Support Agent explicitly displays `"I can escalate this to the organizer team"` button when RAG confidence is low (`ERR-058`/`059` graceful fallback). |

---

# 7. Account and Organization Experience

| Element | Screen / Pattern | Core Features & Enterprise Safeguards |
| :--- | :--- | :--- |
| **Organization Switcher** | Top-Bar Dual Breadcrumb Switcher (`Org ▾ / Workspace ▾`) | Searchable popover listing all organizations the user belongs to (with role badge & state pill: `TRIAL` / `ACTIVE` / `PAST_DUE_GRACE`). Expanding an org reveals nested **Department → Workspace** tree. **Color-Coded Agency Safety Badge** + accent ring on top bar make active client workspace unmistakable. Includes **`+ Create Organization`** (verified users) and **`Pending Invites (n)`**. Switching immediately resets cached TanStack Query state and refreshes scoped context. |
| **Team Management** | `/o/:orgSlug/settings/members` | Sortable/filterable roster table (`Avatar & Name · Email · Org Role · Workspaces · MFA Status · Last Active · Status`). Quick actions: Edit Role, Adjust Workspace Scope, Revoke Active Sessions, Remove Member. Live **Seat Allocation Meter** at top (`18 / 25 seats used`). Protects **last Organization Owner** (`BR-008`, `ERR-012` disables remove button with tooltip linking to *Ownership Transfer*). |
| **Invitations** | `/o/:orgSlug/settings/invitations` | Dual tabs: **`Send Invites`** *(single email entry OR CSV bulk upload `≤500` rows with column preview & validation errors before send)* and **`Pending & History`** (`Pending · Accepted · Expired · Revoked`, `Resend`, `Copy Link`, `Revoke`). Supports **External Collaborator** scoped invite (`VIEW/COMMENT/EDIT/APPROVE` + mandatory `expires_at` TTL picker). |
| **Roles** | `/o/:orgSlug/settings/roles` | Clean two-column layout: Left list separated into **Built-In System Roles** *(read-only, cloneable: Owner, Org Admin, Dept Mgr, Workspace Admin, Event Mgr, Event Staff, Form Creator, Workflow Admin, Finance, Analyst, Developer)* and **Custom Roles**. Right pane: **Interactive Permission Matrix** grouped by module (`Events`, `Forms`, `Tickets`, `Workflows`, `AI`, `Finance`, `CRM`, `Admin`) + **`Unmasked PII Access`** explicit warning toggle. Anti-escalation rule (`BR-009`, `ERR-013`) locks toggles exceeding the editor's own ceiling. Deleting a role assigned to users offers inline atomic **`Reassign X users to...`** selector. |
| **Permissions & Resource Sharing** | Universal **`Share`** Modal/Drawer (on any Event, Form, Survey, Workflow, Doc, Report) | Displays **Inherited Access** (Workspace/Dept roles — clearly read-only) vs. **Direct Grants** (`resource_acls`: user/email/group + level `VIEW · COMMENT · EDIT · APPROVE · MANAGE` + optional expiry date + `Revoke`). Also supports **Copy Link** with explicit visibility scope (`Workspace Members Only` · `Anyone with Link [Public]` · `Password Protected`). |
| **Settings** | Two cleanly isolated hubs (`Personal /account` vs `Org /o/:orgSlug/settings`) | **Org Settings**: Profile/Logo/Default TZ & Currency · Brand Kits & Verified Custom Domains (DNS TXT checker + live TLS badge) · Org Hierarchy Tree (Dept `depth ≤3`, drag/drop w/ cycle check `EC-015`) · **Auth & Enterprise SSO** (SAML 2.0 / OIDC wizard, dual X.509 rollover slots, DNS domain claim, JIT group-to-role map, Org MFA mandate) · **Security & IP Policies** · **Privacy & DSR Queue** (GDPR/CCPA requests, SLA tracker, export/erasure w/ Legal Hold badge) · **Retention Policies** · **Immutable Audit Logs** (searchable filterable Auth / Org / Security streams w/ signed CSV export). |
| **Subscription Management** | `/o/:orgSlug/billing/*` (`PER-03` & `PER-11` only) | **Plan & Subscription**: Current plan card (`Monthly / Annual` toggle), transparent comparison table, **Proration Preview Drawer** before upgrade/downgrade (downgrade exceeding quotas displays exact *Trim List* `ERR-102`). **Usage & Quotas**: Real-time progress bars (Events, Forms, Submissions, Seats, Storage, Emails/SMS, AI USD/Tokens, Custom Domains) with clear **80% / 95% / Soft-Grace Buffer** visual zones. **Invoices & Receipts**: Paginated immutable invoice PDFs. **Payment Methods**: Hosted tokenized card/ACH portal (zero raw PAN/CVV!). **Dunning Banner**: Guides recovery cleanly during `PAST_DUE_GRACE` without stopping live checkouts. **Danger Zone (Owner Only)**: Clear split between *Cancel Subscription (end of period)* and *Delete Organization (Pre-export → Step-Up MFA → Type Org Slug → 30-day Read-Only Cooling-Off)*. |

---

# 8. UX Consistency Rules & Interaction Standards

All frontend surfaces (`@repo/ui`, `PROMPT 018`) must obey these binding interaction rules so the entire 168-prompt platform feels authored by one cohesive design team.

### 8.1 Breadcrumbs
* **Where**: Displayed inside the Top Context Bar (`Org / Workspace`) for tenant scope, and inside the page header sub-row (`Events / Global Summit 2027 / Tickets`) for **≥ 2 levels deep**. Never repeat the page title as a redundant lone breadcrumb on top-level lists.
* **Behavior**: Every ancestor segment is keyboard-focusable and clickable; middle segments truncate cleanly into an ellipsis popover (`…`) on screens `<768px` while always keeping root parent and current level visible.
* **Format**: Subtle slash `/` or chevron `›` separator, `13px`, muted neutral for ancestors, medium weight for current page (`aria-label="Breadcrumb"`).

### 8.2 Page Titles
* **Hierarchy**: Single semantic `<h1>` per screen (`22–24px` semibold, tight tracking `-0.02em`), optional concise 1-line subtitle (`13–14px` muted neutral, max 90 chars). Never use decorative banners or giant marketing hero headings inside operational portal pages.
* **Identity Pills**: Status badge (`DRAFT`, `PUBLISHED`, `LIVE`, `PAUSED`, `ARCHIVED`) and read-only lock / version chip (`v3`) sit cleanly inline immediately after `<h1>`.

### 8.3 Page Actions
* **Placement**: Right-aligned opposite `<h1>` on desktop; collapses cleanly to primary button + `⋮` overflow icon menu on mobile (`<640px`).
* **Hierarchy Limit**: Maximum **1 Primary filled button** per view header + **≤ 2 Secondary outline/ghost buttons** + **`⋮` Overflow menu** for secondary/destructive actions (Export, Duplicate, Archive, Delete).
* **Destructive Safeguard**: Always visually separated inside menus, styled semantic danger on confirmation, never bound to default `Enter` inside destructive modals.

### 8.4 Data Tables
* **Standard Engine**: Virtualized/paginated data grid supporting sticky header row, sticky first identifier column on horizontal scroll, explicit **cursor pagination footer** (`Showing 1–25 · Previous / Next` + page size `25/50/100` — never broken offset counts on 1M+ rows), sortable column indicators (`aria-sort`), optional column chooser & density toggle (`Comfortable / Compact`).
* **Typography**: Text left-aligned; **numerical quantities, currencies, percentages, and timestamps right-aligned with `tabular-nums`** for effortless vertical scanning.
* **Selection & Bulk Actions**: Checkbox column reveals a **floating sticky bottom Bulk Action Bar** (item count, contextual actions, `Clear Selection`) — never clutters header when nothing is selected.
* **PII Discipline**: Masked values render consistently as `m•••@ex••••.com` with subtle lock tooltip (`Masked by role policy`).

### 8.5 Filters
* **Placement**: Single compact horizontal toolbar immediately above tables/grids (max 4 inline dropdown facets visible, remaining inside **`+ Filter`** popover).
* **Persistence**: Active filters render as **dismissible compact chips** below/inside the toolbar (`Status: Published ×`, `Tier: VIP ×`) plus **`Clear all`**. **Every filter, sort, tab, and search term syncs to URL query parameters** so links are shareable, reload-safe, and back-button predictable.
* **Saved Views**: High-volume lists (Events, Forms, Submissions, Attendees, Orders, Contacts, Runs) support saving named filter/column presets (`My Active Events`, `Needs Follow-up`).

### 8.6 Search
* **Global Command Palette (`⌘K` / `Ctrl+K`)**: Instant permission-filtered search across all entities, recent items, and create/navigate commands. Supports arrow keys, `Enter`, `Esc`, and type prefixes (`ev:`, `fm:`, `ct:`, `wf:`).
* **Scoped Inline Search**: Present inside every list toolbar (`240–320px`, clear `×` button, `300ms` debounce, `/` shortcut focuses when no input active). Always shows exact matched count and clear `"No matches for 'query'"` reset button.

### 8.7 Dialogs (Modals)
* **Strict Usage Boundary**: Reserve centered dialogs exclusively for **short, atomic, blocking decisions** (`≤ 4` inputs): confirmations, destructive slug-typing gates, Quick Create launcher, Share/ACL dialog, Ownership Transfer, short Rename. **Never** put multi-tab editors, long forms, or scrollable logs inside centered modals.
* **Accessibility**: Focus-trapped, `Esc` dismisses (except mid-transaction commit), restores focus to trigger element, max widths `440px` (confirm), `560px` (standard), `720px` (share/preview).

### 8.8 Drawers (Slide-Over Panels)
* **Strict Usage Boundary**: Use right-side slide-over drawers (`420px`–`640px`, full-screen below `768px`) for **contextual inspection, editing without losing list scroll position, and progressive wizards**: Attendee 360° profile, Ticket/Promo editor, Session editor, Pre-Publish Readiness checklist, Node Inspector, Approval decision pane, AI Sidecar (`⌘J`), Notifications bell center.
* **Unsaved Changes Guard**: Closing a dirty drawer triggers a lightweight inline prompt (`Discard changes? · Keep editing`) rather than losing work silently.

### 8.9 Notifications & System Messaging (4-Tier Severity Grammar)
1. **Transient Toast** *(bottom-right desktop, top-center mobile)*: Confirmation of low-risk actions (`Saved`, `Link copied`, `Export started`). Auto-dismiss `4s` (`Undo` action extends to `7s`). Max 3 stacked. Never put critical legal/payment errors solely in disappearing toasts!
2. **Inline Section Banner**: Contextual persistent guidance inside a view/form (e.g., *DNS TXT verification pending*, *Draft differs from live v3*, *PII masked*).
3. **Top System Lifecycle Banner**: Sticky workspace-wide strip reserved for `Quota ≥80%/95%/100%`, `PAST_DUE_GRACE`, `SCHEDULED_DELETION`, `Impersonation Guard` (crimson), or `Offline Mode`.
4. **Notification Center Bell Drawer**: Persistent, actionable, categorized alerts (`Action Required`, `Mentions`, `System`, `Exports Ready`) with read/unread state synced across devices via Socket.IO.

### 8.10 Empty States
Every list, table, tab, chart, inbox, and canvas defines **two distinct empty states** (never a blank white box or bare `"No data"`):
1. **First-Run / Zero-Data State**: Crisp monoline geometric spot illustration (or understated icon tile), concise benefit headline (`"Create your first event"`), 1-line explanation, **1 Primary CTA** (`+ Create Event`) + **1 Secondary AI/Template Shortcut** (`Start from Template` or `Plan with AI`).
2. **Filtered / Zero-Results State**: Neutral search icon, exact context (`"No attendees match 'VIP' + 'Unsigned Waiver'"`), and single **`Clear filters`** button.

### 8.11 Error States
Aligned directly with **RFC 7807 Error Standards (`DOC-014`)** (`ERR-001`–`ERR-118`):
* **Field-Level (`422 ERR-025`)**: Red hairline border + accessible `aria-describedby` message directly below field + first invalid field auto-focused on submit.
* **Inline Section Error**: Bounded card with clear cause, **`Retry`** button, and subtle reference (`ref: ERR-063`) — rest of dashboard remains usable!
* **Full-Page Access / Not-Found**:
  * `403 RBAC_FORBIDDEN`: Explains missing permission clearly without leaking restricted data + **`Request Access`** / **`Back to Home`**.
  * `404 NOT_FOUND` *(also returned for foreign-tenant IDs — zero enumeration!)*: Clean navigation recovery back to parent list.
  * `402 QUOTA_EXCEEDED`: Explains current usage vs. limit + **`Upgrade Plan`** CTA (for Owners/Finance) or **`Notify Org Owner`** (for standard members).
  * `500 / 503 Server Failure`: Honest apology + **`Retry`** + expandable **Support Reference (`correlationId`)** with one-click Copy so support engineers trace exact OpenTelemetry spans immediately.
* **Offline Banner (`SRF-PWA-*` & `SRF-ORG`)**: Clear amber indicator noting whether the surface is **fully functional offline** (Staff Check-In PWA: queued count visible) or **read-only / autosave queued** (Form Studio / Portal).

---

# 9. Implementation-Ready UX Work Breakdown & Traceability

This matrix translates `PROMPT 016` directly into downstream wireframe (`P017`), component (`P018`), and frontend implementation tasks (`P019–P168`):

| UX Workstream | Target Deliverable / Phase | Key Outputs Required Downstream | Linked Docs |
| :--- | :--- | :--- | :--- |
| **WS-01: Core Shells & Navigation Chrome** | `P017`, `P018`, `P019–020` | `AppShell`, `TopContextBar`, `OrgWorkspaceSwitcher` (w/ Agency color strip), `DomainRail`, `CommandPalette (⌘K)`, `LifecycleBanner`, `PublicHeader`, `AdminControlPlaneShell`, `StaffHudShell`, `AttendeeBottomTabs` | `16_NAVIGATION_MAP.md` §1–§8 |
| **WS-02: Auth, Onboarding & Tenant Flows** | `P017`, `P027–035` | Email-first Login/Discovery, MFA Challenge, Invite Landing, 4-step Org Onboarding, Pending Invites Picker, Suspended/Deletion Cooling-Off Views | `UJ-01`–`05`, `16_SCREEN_INVENTORY.md` §2–§3 |
| **WS-03: Dashboard & Shared Data Patterns** | `P017`, `P018`, `P122` | KPI Card, Quick Action Dock, `DataTable` (cursor + bulk bar + PII mask), Filter Chip Toolbar, Empty State & Error State (`ERR-###` + `correlationId`) templates, Drawer & Dialog primitives | `16_INFORMATION_ARCHITECTURE.md` §3, §8 |
| **WS-04: Event, Ticketing, Website & Check-In** | `P041–045`, `P062–077`, `P126–129` | Sticky Event Workspace Header, Pre-Publish Readiness Drawer, Ticket/Promo Manager, Attendee 360° Drawer, Website Block Studio, Badge 300 DPI Canvas, Offline Staff QR Scanner HUD, Attendee Wallet PWA | `16_INFORMATION_ARCHITECTURE.md` §4, `16_SCREEN_INVENTORY.md` §5, §8 |
| **WS-05: Form, Survey & Quiz Studio** | `P046–061` | 3-Pane Studio Bar, Field Library, Classic/Conversational Canvas, Property Inspector, Logic & Formula Editor + Graph, Theme/WCAG Checker, Preview Simulator, Publish/Embed Hub, Submissions Table/Inbox | `16_INFORMATION_ARCHITECTURE.md` §5, `16_SCREEN_INVENTORY.md` §6 |
| **WS-06: Workflow DAG, Approvals & AI Workspace** | `P078–099`, `P125` | React Flow DAG Studio, Trigger/Action/Approval Inspectors, Run Trace & DLQ Console, AI 8-Assistant Hub, Contextual `⌘J` Sidecar, Review & Diff Card, RAG Collection Manager (`PUBLIC_EVENT` vs `INTERNAL`), Prompt Registry | `16_INFORMATION_ARCHITECTURE.md` §6, `16_SCREEN_INVENTORY.md` §7 |
| **WS-07: Finance, Billing, CRM, Comms & Settings** | `P036–040`, `P100–120`, `P130–140` | Finance Ledger/Reconciliation/Refund views, Billing Quotas & Proration, CRM 360°, Campaign Builder, Custom Role Matrix (`BR-009`), Share/ACL Modal, SSO/DSR/Audit Consoles | `16_INFORMATION_ARCHITECTURE.md` §7, `16_SCREEN_INVENTORY.md` §9 |
| **WS-08: Developer Portal & Super Admin Ops** | `P141–148` | Sandbox/Live Dev Portal, OpenAPI 3.1 Interactive Reference, Webhook Replay Debugger, Obsidian Admin Console, Ticket-Gated Impersonation Bar, Feature Flags & Incident Ops | `16_SCREEN_INVENTORY.md` §10–§11 |

---

# 10. Acceptance Criteria Verification Checklist

* [x] **All major product modules have a defined user experience** (Public, Auth, Onboarding, Dashboard, Events, Ticketing, Attendees, Websites, Forms, Surveys/Quizzes, Submissions, Documents/E-Sign, Workflows, Approvals, AI Gateway & 8 Assistants, Payments/Ledger, CRM/Comms, Integrations, Analytics, Mobile PWAs, Billing, Settings/Security/DSR, Developer Portal, Platform Admin).
* [x] **Navigation supports different user roles** across all 11 required user types + extended personas `PER-10`, `PER-12`, `PER-14`, `PER-15` (16/16 `DOC-008` personas mapped).
* [x] **The screen inventory is comprehensive** (see companion `docs/design/16_SCREEN_INVENTORY.md`).
* [x] **Core workflows are mapped** with Mermaid diagrams across all 6 required scopes + companion flows (see companion `docs/design/16_NAVIGATION_MAP.md`).
* [x] **Empty, loading, and error states are considered** globally (§8.10–§8.11) and per-screen inside `16_SCREEN_INVENTORY.md`.
* [x] **Design is original and not a Jotform layout copy** (Operational Command Canvas, calm studio grammar, zero legacy form-builder visual borrowing).
* [x] **UX requirements can be translated directly into implementation tasks** (§9 Workstream Matrix + exact route patterns & permission predicates).
* [x] **Zero application code generated** in this prompt.
