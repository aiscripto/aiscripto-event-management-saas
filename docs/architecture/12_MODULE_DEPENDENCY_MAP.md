# PROMPT 012 (Companion) — Module Dependency Map & Implementation Sequence

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-012B-MODULE-DEPENDENCY-MAP` |
| **Prompt Number** | `PROMPT 012` |
| **Prompt Title** | System Module Decomposition — Dependency Map & Build Sequencing |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Primary Companion** | [`docs/architecture/12_SYSTEM_MODULE_DECOMPOSITION.md`](./12_SYSTEM_MODULE_DECOMPOSITION.md) |
| **Upstream Dependencies** | `DOC-006`, `DOC-007`, `DOC-009`, `DOC-010`, `DOC-011` (`ADR-001`–`ADR-013`) |
| **Status** | Completed — Awaiting User Approval *(Specification only; zero code modified)* |

---

## 1. Visual Acyclic Module Dependency Graph (Build Tiers 0–6)

Solid arrows (`-->`) denote **compile-time synchronous facade imports** (must remain **100% acyclic**). Dotted arrows (`-.->`) denote **asynchronous Outbox/BullMQ event subscriptions** or **runtime DIP plugin registries** (never create compile-time cycles).

```mermaid
flowchart TB
    subgraph T0["TIER 0 — Shared Kernel, Pure Packages & Infra (Ph 05–06)"]
        SK["common/ + infrastructure/<br/>(TenantDb · Redis · Outbox · BullMQ · Ports · OTel)"]
        PKGS["@repo/ui · @repo/form-engine<br/>@repo/pricing-math · @repo/qr-crypto"]
    end

    subgraph T1["TIER 1 — Foundation Modules (Ph 07–09)"]
        M03["MOD-03 Tenancy & RLS"]
        M44["MOD-44 Audit Logs"]
        M01["MOD-01 Identity & Auth"]
        M02["MOD-02 User Profile & Prefs"]
        M04["MOD-04 Organizations"]
        M05["MOD-05 Teams & Memberships"]
        M06["MOD-06 Roles, RBAC & ACL"]
        M42B["MOD-42a KMS Crypto Port"]
    end

    subgraph T2["TIER 2 — Independent Core Modules (Ph 10–11, 20, 22)"]
        M07["MOD-07 Event Management"]
        M08["MOD-08 Categories & Templates"]
        M14["MOD-14 Form Builder"]
        M17["MOD-17 File Storage & AV"]
        M27["MOD-27 Ledger & Tax"]
        M25["MOD-25 Payments"]
        M32["MOD-32 CRM & Consent"]
    end

    subgraph T3["TIER 3 — Dependent Business Modules (Ph 12–16, 21)"]
        M15["MOD-15 Form Rendering"]
        M16["MOD-16 Form Submissions"]
        M18["MOD-18 Surveys & Quizzes"]
        M11["MOD-11 Ticketing"]
        M10["MOD-10 Registration"]
        M26["MOD-26 Orders & Invoices"]
        M09["MOD-09 Event Websites"]
        M12["MOD-12 Attendees"]
        M13["MOD-13 Check-In & Badges"]
        M30["MOD-30 Documents & PDF"]
        M31["MOD-31 E-Signatures"]
    end

    subgraph T4["TIER 4 — Advanced Orchestration, AI & Analytics (Ph 17–19, 24)"]
        M19["MOD-19 Workflow Engine"]
        M20["MOD-20 Automation Triggers"]
        M21["MOD-21 Approvals & Quorum"]
        M22["MOD-22 AI Model Gateway"]
        M23["MOD-23 AI Assistants (7)"]
        M24["MOD-24 AI Content Gen"]
        M38["MOD-38 Analytics (Replica)"]
        M39["MOD-39 Reporting & Exports"]
    end

    subgraph T5["TIER 5 — Integrations, Channels, Mobile & Billing (Ph 22–23, 25–26, 28)"]
        M33["MOD-33 Email & Notifs"]
        M34["MOD-34 SMS & WhatsApp"]
        M35["MOD-35 Integration Mkt"]
        M36["MOD-36 Webhooks"]
        M37["MOD-37 Dev Portal & API Keys"]
        M40["MOD-40 Attendee PWA"]
        M41["MOD-41 Offline Check-In PWA"]
        M28["MOD-28 Subscriptions"]
        M29["MOD-29 Billing & Dunning"]
    end

    subgraph T6["TIER 6 — Final Governance, Ops, QA & Release (Ph 27, 29–33)"]
        M42["MOD-42b Retention & SIEM"]
        M43["MOD-43 Privacy & DSR"]
        M45["MOD-45 Super Admin & Flags"]
        M46["MOD-46 Monitoring & DR"]
        M47["MOD-47 QA Harness (Non-RT)"]
        M48["MOD-48 Deploy & Audit (Non-RT)"]
    end

    %% Tier 1 internal DAG
    T0 --> M03 & M44 & M42B
    M03 --> M01
    M01 --> M02
    M03 & M01 & M44 --> M04
    M04 & M06 --> M05
    M03 & M04 & M44 --> M06

    %% Tier 2
    M03 & M04 & M06 & M44 --> M07 & M14 & M27 & M32
    M07 --> M08
    M03 & M42B --> M17
    M27 & M42B --> M25

    %% Tier 3
    M14 --> M15
    M15 & M17 --> M16
    M14 & M16 --> M18
    M07 & M25 & M27 --> M11
    M11 & M15 & M16 --> M10
    M11 & M27 & M30 --> M26
    M07 & M11 & M14 --> M09
    M07 & M11 & M32 --> M12
    M07 & M11 & M12 & M30 --> M13
    M17 --> M30
    M30 --> M31

    %% Tier 4
    M03 & M04 & M06 --> M19
    M19 --> M20
    M19 -.->|"Resume Event"| M21
    M20 -.->|"Trigger Outbox / Action DIP"| T3
    M03 & M42B --> M22
    M22 --> M23 & M24
    M23 -.->|"Read/Draft Only (No Pay/Sign)"| M07 & M11 & M14 & M19 & M38
    M24 -.->|"Read Only"| M07 & M09 & M30 & M38
    M38 --> M39
    T3 -.->|"Outbox Telemetry Sink"| M38

    %% Tier 5
    M32 --> M33 & M34
    M42B --> M35 & M36
    M36 & M06 --> M37
    M07 & M11 & M12 --> M40
    M07 & M11 & M13 --> M41
    M03 & M25 & M27 --> M28
    M25 & M28 & M33 --> M29

    %% Tier 6
    M42B & M44 --> M42
    M42 & M44 --> M43
    M43 -.->|"DSR Registry DIP"| T2 & T3 & T4 & T5
    M03 & M29 & M44 & M46 --> M45
    T0 --> M46
    M46 -.-> M47 --> M48
```

---

## 2. Implementation Tier Classification

| Tier | Classification | Modules Included | Gate Exit Criterion |
| :---: | :--- | :--- | :--- |
| **Tier 0** | **Shared Kernel & Infrastructure** | `common/`, `infrastructure/`, `@repo/ui`, `@repo/form-engine`, `@repo/pricing-math`, `@repo/qr-crypto` | Monorepo builds, Docker Compose parity (`PG16+pgvector`, PgBouncer, dual Redis, MinIO, Mailpit, ClamAV), CI `dependency-cruiser` active. |
| **Tier 1** | **Foundation Modules** | `MOD-01`, `MOD-02`, `MOD-03`, `MOD-04`, `MOD-05`, `MOD-06`, `MOD-42a` (KMS port), `MOD-44` | Zero-leak `FORCE RLS` verified via pool-reuse test; Auth/MFA/SSO/RBAC/ACL/Audit green. |
| **Tier 2** | **Independent Core Modules** | `MOD-07`, `MOD-08`, `MOD-14`, `MOD-17`, `MOD-25`, `MOD-27`, `MOD-32` | Core aggregates & ACID transactions pass integration tests independently; zero cross-tier upward imports. |
| **Tier 3** | **Dependent Core Business Modules** | `MOD-09`, `MOD-10`, `MOD-11`, `MOD-12`, `MOD-13`, `MOD-15`, `MOD-16`, `MOD-18`, `MOD-26`, `MOD-30`, `MOD-31` | End-to-end event → form → checkout → payment → ledger → invoice → QR ticket → check-in → doc/e-sign passes against real PG. |
| **Tier 4** | **Advanced Modules (Workflow, AI, BI)** | `MOD-19`, `MOD-20`, `MOD-21`, `MOD-22`, `MOD-23`, `MOD-24`, `MOD-38`, `MOD-39` | Outbox DAG execution `≤1.5s` p95, `hopDepth ≤ 5`, DLQ replay, 100% AI Gateway lint clean, `≥95%` evals, Replica BI `≤800ms`. |
| **Tier 5** | **Integration, Channel, Mobile & Billing Modules** | `MOD-28`, `MOD-29`, `MOD-33`, `MOD-34`, `MOD-35`, `MOD-36`, `MOD-37`, `MOD-40`, `MOD-41` | ESP/SMS/WA compliance gates, OAuth vault, SSRF-safe webhooks, OpenAPI/MCP zero-drift, offline PWA 60m outage sync, SaaS billing/dunning. |
| **Tier 6** | **Final Platform, Ops, QA & Release** | `MOD-42b`, `MOD-43`, `MOD-45`, `MOD-46`, `MOD-47`, `MOD-48` | Hash-chain & DSR erasure verified, Super Admin isolated, `RPO ≤5m / RTO ≤30m` DR drill, `0` leaks in `P157`, `160/160` FR audit pass. |

---

## 3. Complete Module-to-Module Dependency Adjacency Matrix (`MOD-01` – `MOD-48`)

| Module | Tier | Direct Sync Dependencies (Imports Facade) | Async Event Subscriptions (Consumes) | Key Consumers (Fan-In) | Cycle Risk |
| :--- | :---: | :--- | :--- | :--- | :---: |
| **`MOD-01`** | 1 | `MOD-03` (ro), `MOD-44` | `tenant.state_changed` | `MOD-02`, `04`, `05` | None (broken by DIP) |
| **`MOD-02`** | 1 | `MOD-01`, `MOD-17` (avatar) | `auth.user_registered`, `privacy.erasure_completed` | Portal UI only | None |
| **`MOD-03`** | 1 | `common`, `infra` **only** | `billing.subscription_updated`, `billing.dunning_started`, `domain.verified` | **All tenant modules** (highest fan-in) | **Zero** (leaf!) |
| **`MOD-04`** | 1 | `MOD-01`, `MOD-03`, `MOD-44` | `tenant.provisioned` | `MOD-05`, `06`, `07`, `14`, `19` | None |
| **`MOD-05`** | 1 | `MOD-01`, `MOD-03`, `MOD-04`, `MOD-06`, `MOD-44` | `auth.sso_login_succeeded` | Org UI, `MOD-45` | None |
| **`MOD-06`** | 1 | `MOD-03`, `MOD-04`, `MOD-44` | `org.member_removed` | Global `RbacGuard`, `05`, `07`, `14`, `19`, `21`, `32`, `37`, `38` | None |
| **`MOD-07`** | 2 | `MOD-03`, `MOD-04`, `MOD-06`, `MOD-44` | `approval.decided`, `order.confirmed` (optional cache) | `08`, `09`, `10`, `11`, `12`, `13`, `23` (ro), `24` (ro), `40`, `41` | None |
| **`MOD-08`** | 2 | `MOD-03`, `MOD-04`, `MOD-07` | — | Event Studio UI | None |
| **`MOD-09`** | 3 | `MOD-03`, `MOD-07`, `MOD-11` (ro), `MOD-14` (ro) | `event.updated`, `event.published`, `ticketing.tier_updated` | `web-public`, `MOD-24` (ro) | None |
| **`MOD-10`** | 3 | `MOD-03`, `MOD-07`, `MOD-11`, `MOD-14/15/16`, `MOD-25`, `MOD-27` | `event.cancelled` | `web-public` Checkout | None |
| **`MOD-11`** | 3 | `MOD-03`, `MOD-07`, `MOD-25`, `MOD-27` | `payment.succeeded`, `payment.failed`, `event.cancelled` | `09`, `10`, `12`, `13`, `23` (ro), `26`, `40`, `41` | None (via `payment.*`) |
| **`MOD-12`** | 3 | `MOD-03`, `MOD-07`, `MOD-11` (ro), `MOD-32` | `ticket.issued`, `ticket.transferred`, `ticket.cancelled`, `registration.completed` | `13`, `40` | None |
| **`MOD-13`** | 3 | `MOD-07`, `MOD-11` (scan ro), `MOD-12`, `MOD-30` | `checkin.sync_batch_received` | `41`, Staff UI | None |
| **`MOD-14`** | 2 | `MOD-03`, `MOD-04`, `MOD-06` | — | `09`, `10`, `15`, `16`, `18`, `23` (draft) | None |
| **`MOD-15`** | 3 | `MOD-14` | `form.published` | `10`, `16`, `18`, `web-public` | None |
| **`MOD-16`** | 3 | `MOD-03`, `MOD-14`, `MOD-15`, `MOD-17` | — | `10`, `18`, Portal Inbox | None |
| **`MOD-17`** | 2 | `MOD-03`, `MOD-42a` (KMS) | `privacy.erasure_completed`, `tenant.purged` | `02`, `16`, `30` | None |
| **`MOD-18`** | 3 | `MOD-14`, `MOD-15`, `MOD-16` | `form.submitted` (`SURVEY`) | Portal BI, `web-public` | None |
| **`MOD-19`** | 4 | `MOD-03`, `MOD-04`, `MOD-06` | `org.workspace_archived`, `approval.decided` | `20`, `23` (draft) | None |
| **`MOD-20`** | 4 | `MOD-19`, **ActionRegistry DIP** | *All domain triggerable events* | BullMQ Worker | Zero (DIP + Outbox) |
| **`MOD-21`** | 4 | `MOD-03`, `MOD-06`, `MOD-19` (resume port) | Invoked via Action DIP / `event.approval_requested` | Approval Inbox UI | Zero (events) |
| **`MOD-22`** | 4 | `MOD-03`, `MOD-42a` (BYOK KMS) | `event.updated`, `site.published`, `privacy.erasure_completed` | `23`, `24`, `MOD-20` AI nodes | Zero (sole SDK owner) |
| **`MOD-23`** | 4 | `MOD-22`, **ro/draft**: `07`, `11`, `14`, `19`, `38` | `analytics.rollup_completed` | Portal / Public / PWA chat | **Forbidden**: `25/27/31` |
| **`MOD-24`** | 4 | `MOD-22`, **ro**: `07`, `09`, `30`, `38` | — | Portal Studio UI | None |
| **`MOD-25`** | 2 | `MOD-03`, `MOD-27`, `MOD-42a` | `ticket.cancelled`, `approval.decided` | `10`, `11`, `28`, `29` | Zero (`payment.*` back) |
| **`MOD-26`** | 3 | Read BFF over `MOD-11` (`orders`) + `MOD-27` (`invoices`) | `payment.succeeded`, `payment.refunded` | Portal Finance, Attendee Wallet | None |
| **`MOD-27`** | 2 | `MOD-03` | `payment.succeeded`, `payment.refunded`, `chargeback.opened`, `billing.invoice_paid` | `10`, `11`, `25`, `26`, `28` | **Zero** (core leaf!) |
| **`MOD-28`** | 5 | `MOD-03`, `MOD-25`, `MOD-27` | `payment.succeeded` (platform acct) | `29`, Billing UI | None (`billing→tenancy`) |
| **`MOD-29`** | 5 | `MOD-03`, `MOD-25`, `MOD-28`, `MOD-33` | `form.submitted`, `ai.*`, `email.sent`, `msg.delivered`, `file.uploaded` | `45`, Billing Portal | None |
| **`MOD-30`** | 3 | `MOD-17`, ro DTOs (`07/11/16/26/32`) | `session.attended`, `quiz.passed`, `invoice.issued`, `ticket.issued` | `13`, `26`, `31` | None |
| **`MOD-31`** | 3 | `MOD-30`, `MOD-33` (notify) | `esign.provider_webhook` | Portal Docs UI, Public Sign | None |
| **`MOD-32`** | 2 | `MOD-03`, `MOD-06` | `form.submitted`, `ticket.issued`, `attendee.checked_in`, `document.signed`, `msg.opted_out`, `email.complained` | `12`, `33`, `34` | None |
| **`MOD-33`** | 5 | `MOD-03`, `MOD-32` (`checkConsent`) | `auth.*`, `org.member_invited`, `ticket.issued`, `invoice.issued`, `approval.requested`, `esign.sent`, `billing.dunning_started` | `29`, `31`, `39`, Notif Bell | Zero (`email.*` back) |
| **`MOD-34`** | 5 | `MOD-03`, `MOD-32` (`checkConsent`) | Workflow action calls | `MOD-20` Actions, Inbox | Zero (`msg.*` back) |
| **`MOD-35`** | 5 | `MOD-03`, `MOD-42a` | Workflow action calls | `MOD-20` Actions, Mkt UI | None |
| **`MOD-36`** | 5 | `MOD-03`, `MOD-42a` | Generic tenant outbox subscriber | `37`, Dev Portal | None |
| **`MOD-37`** | 5 | `MOD-03`, `MOD-06`, `MOD-36` | — | `/ext/v1/*`, `/mcp/v1/*` | None |
| **`MOD-38`** | 4 | `MOD-03`, `MOD-06`, `ReadReplicaService` | *All domain telemetry events* | `23`, `24`, `39` | Zero (async sink) |
| **`MOD-39`** | 4 | `MOD-33` (schedule email), `MOD-38`, `MOD-17` | `org.member_removed` | Portal Reports UI | None |
| **`MOD-40`** | 5 | `MOD-07`, `MOD-11`, `MOD-12` | `event.session_updated`, `waitlist.promoted`, `poll.opened`, `ticket.transferred` | `apps/web-pwa` | None |
| **`MOD-41`** | 5 | `MOD-07`, `MOD-11`, `MOD-13` | `event.collaborator_removed` | `apps/web-pwa` (Staff) | None |
| **`MOD-42`** | 1/6 | `MOD-03`, `MOD-44` (`MOD-42a` infra KMS port in Tier 1) | `auth.token_reuse_detected`, `org.role_updated`, `ai.guardrail_blocked`, `webhook.endpoint_disabled` | `17`, `22`, `25`, `35`, `36`, `43` | None |
| **`MOD-43`** | 6 | `MOD-42`, `MOD-44`, **DsrRegistry DIP** | — | Privacy Console UI | Zero (DIP registry!) |
| **`MOD-44`** | 1 | `common`, `infra` **only** | Sync `AuditFacade` TXN writer + async SIEM | `01`, `04`, `05`, `06`, `07`, `42`, `43`, `45` | **Zero** (leaf!) |
| **`MOD-45`** | 6 | `MOD-03`, `MOD-29`, `MOD-44`, `MOD-46`, bypass port | Aggregated alerts | `admin.<domain>` | None |
| **`MOD-46`** | 6 | `common`, `infra` **only** | OTel streams from all runtime modules | `45`, Ops/PagerDuty | **Zero** (leaf!) |
| **`MOD-47`** | 6 | *(Non-Runtime — exercises `MOD-01`–`MOD-46`)* | — | CI Gate, `48` | Non-Runtime |
| **`MOD-48`** | 6 | *(Non-Runtime — deploys `MOD-01`–`MOD-46`)* | — | Production Cloud | Non-Runtime |

---

## 4. Critical Path & Parallel Engineering Tracks

Assuming foundational Phases `05–06` (Tier 0) and `07–09` (Tier 1) complete sequentially first, engineering teams can unlock **5 parallel execution tracks** (while strictly executing prompts one-by-one per project governance when working solo):

* **Longest Critical Path (Sequential Bottleneck)**:
  `Tier 0 (P019–025)` → `MOD-03 Tenancy/RLS (P031–035)` → `MOD-01/04/05/06 Auth & Org (P026–040)` → `MOD-07 Event (P041–045)` → `MOD-14/15/16 Forms (P046–057)` → `MOD-27/25 Ledger & Pay (P100–105)` → `MOD-10/11 Ticketing & Checkout (P062–067)` → `MOD-12/13 Check-In (P068–072)` → `MOD-19/20/21 Workflows (P078–085)` → `MOD-47 QA & P157 RLS (P154–159)` → `MOD-48 Prod & Final Audit (P160–168)`.

* **Parallelizable Tracks Once Tier 1 Lands** *(Team Scaling Blueprint)*:
  * **Track A — Event Experience**: `MOD-07/08` → `MOD-09 Websites` → `MOD-10/11 Ticketing` → `MOD-12/13 Check-In` → `MOD-40/41 PWAs`.
  * **Track B — Forms & Assessments**: `MOD-14 Form Builder` → `MOD-15/16/17 Renderer/Subm/Files` → `MOD-18 Surveys/Quizzes`.
  * **Track C — Commerce, Docs & Legal**: `MOD-27 Ledger/Tax` → `MOD-25 Payments` → `MOD-26 Invoices` → `MOD-30 Docs` → `MOD-31 E-Sign` → `MOD-28/29 SaaS Billing`.
  * **Track D — Automation & AI**: `MOD-19/20/21 Workflows/Approvals` *(parallel to)* `MOD-22 AI Gateway` → `MOD-23/24 Assistants & Content`.
  * **Track E — CRM, Ecosystem & BI**: `MOD-32 CRM` → `MOD-33/34 Email/SMS/WA` → `MOD-35/36/37 Marketplace/Webhooks/DevPortal` → `MOD-38/39 Analytics/Reporting`.

> **Roadmap Sequencing Note**: Notice that the master 168-prompt sequence builds `Ticketing` (`Ph 14`) before `Payments` (`Ph 20`) and `CRM` (`Ph 22`). During `Ph 14`, `ticketing` should depend strictly on the typed **`PaymentProviderPort` / `LedgerFacade` interface contract** (and stub/sandbox integration test harness), replaced seamlessly by the live `MOD-25`/`MOD-27` production implementations in `Ph 20` — preserving clean boundaries without premature stubs in GA!

---

## 5. Development Order vs. Product Importance Matrix

**Do NOT confuse build order with commercial product importance.** Foundation plumbing builds first purely because other modules depend on it; some of the highest commercial differentiators are built in **Tiers 3–5**.

| Module Group | Build Tier (When Built) | Strategic Commercial Importance | Rationale |
| :--- | :---: | :---: | :--- |
| `MOD-03` Tenancy/RLS, `MOD-01/06` Auth/RBAC, `MOD-44` Audit | **Tier 1 (First)** | **Critical (Existential)** | Enterprise trust & zero-leak baseline; impossible to retrofit safely. |
| `MOD-07` Events, `MOD-14` Form Builder | **Tier 2 (Early)** | **Critical (Core Value)** | Primary system-of-record anchors replacing point tools. |
| `MOD-25/27` Payments & Double-Entry Ledger | **Tier 2 (Early Core)** | **Critical (Revenue & Audit)** | Zero oversell, zero float drift, 0% ticket surcharge moat (`CON-04`). |
| `MOD-10/11` Ticketing, `MOD-12/13` Check-In, `MOD-09` Sites | **Tier 3 (Mid)** | **Critical (Core Differentiator)** | Delivers full Eventbrite/Cvent/Swoogo replacement inside one platform. |
| `MOD-15/16/18` Renderer, Submissions, Surveys/Quizzes | **Tier 3 (Mid)** | **Critical (Jotform Parity+)** | Primary PLG acquisition surface and high-volume ingestion engine. |
| `MOD-19/20/21` Visual Workflows & Quorum Approvals | **Tier 4 (Mid-Late)** | **High (Platform Stickiness)** | Eliminates Zapier tax & ties all 6 domains together (`MG-07`). |
| `MOD-22/23/24` AI Gateway & 8 Specialized Assistants | **Tier 4 (Mid-Late)** | **High (Flagship Differentiator)** | Drives ≥60% faster setup (`BO-04`) while keeping gross margins ≥75%. |
| `MOD-30/31` Documents & E-Signatures | **Tier 3 (Mid)** | **High (Enterprise Expansion)** | High-value legal/waiver/contract replacement vs. DocuSign add-ons. |
| `MOD-32/33/34` CRM, Email, SMS & WhatsApp | **Tier 2 / 5** | **High (Retention & LTV)** | Turns single events into compounding year-round audience growth (`MG-03`). |
| `MOD-35/36/37` Marketplace, Webhooks, Dev Portal & MCP | **Tier 5 (Late)** | **Medium-High (Ecosystem)** | Essential for Fortune 500 IT & agency integrations (`BO-06`). |
| `MOD-28/29` SaaS Billing, Metering & Dunning | **Tier 5 (Late)** | **Critical (Commercial Launch)** | Monetization engine required before charging paying customers (`BO-05`). |
| `MOD-40/41` Attendee & Offline Check-In PWAs | **Tier 5 (Late)** | **High (Event-Day Reliability)** | Eliminates venue Wi-Fi outages (`R-06`, `PERF-05`). |
| `MOD-42/43` Security/Retention/DSR, `MOD-47/48` QA & Deploy | **Tier 6 (Final Gate)** | **Critical (GA Release Blocker)** | Mandatory enterprise procurement & zero-regression launch certification. |

---

## 6. Automated CI Boundary & Anti-Cycle Enforcement (`dependency-cruiser` Spec)

To guarantee the modular monolith never erodes into a coupled "big ball of mud" (`AR-03`, `R-01`), **Phase 05 (`P019`/`P022`)** must enforce these **7 machine-checked rules** on every Pull Request:

1. **`no-circular`**: Zero circular module/file imports across `apps/api/src/**` and `packages/**` (hard CI failure).
2. **`facade-only-cross-module`**: `modules/(A)/.*` may import from `modules/(B)/` **only** via `*.facade.ts`, `*.port.ts`, or `dto/*` — never `repositories/*`, `services/*`, or `entities/*`.
3. **`no-direct-prisma-in-services`**: Direct `@prisma/client` query calls banned outside `infrastructure/database/**` and `modules/*/repositories/**` (forces `TenantDbService.withTenantContext()`).
4. **`no-ai-sdk-outside-gateway`**: `@google/genai`, `openai`, `@anthropic-ai/sdk` banned outside `infrastructure/adapters/ai/**` and `modules/ai-gateway/**` (`BR-039`).
5. **`ai-assistants-no-financial-mutations`**: `modules/ai-assistants/**` forbidden from importing `payments.facade`, `ledger.facade`, `esignatures.facade`, or mutating ticket commands (`BR-040`).
6. **`pure-shared-packages`**: `packages/{form-engine,pricing-math,qr-crypto}/**` forbidden from importing Node built-ins, DOM APIs, NestJS, Prisma, or HTTP clients.
7. **`tenancy-and-audit-are-leaves`**: `modules/tenancy/**` and `modules/security-privacy/audit/**` forbidden from importing any business domain module (`MOD-07`–`MOD-41`).
