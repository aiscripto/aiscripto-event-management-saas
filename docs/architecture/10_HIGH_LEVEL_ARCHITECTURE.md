# PROMPT 010 — High-Level System Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-010-HIGH-LEVEL-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 010` |
| **Prompt Title** | High-Level System Architecture |
| **Phase** | Phase 03 — Architecture (Batch 01: Prompts 001–010) |
| **Authoring Role** | Principal SaaS Architect & Enterprise CTO |
| **Document Version** | `1.0.0` (Authoritative Architectural Baseline) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 001` (`01_PRODUCT_VISION.md`), `PROMPT 002–005` (`02`–`05`), `PROMPT 006` (`06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 007` (`07_FUNCTIONAL_REQUIREMENTS.md`), `PROMPT 008` (`08_PERSONAS_AND_USER_JOURNEYS.md`), `PROMPT 009` (`09_ACCEPTANCE_AND_TRACEABILITY.md`) |
| **Downstream Consumers** | `PROMPT 011` (Domain Boundaries), `PROMPT 012` (Technology Decisions & `R-09` Ratification), `PROMPT 013` (API Strategy), `PROMPT 014` (Scalability), `PROMPT 015–018` (UI/UX), `PROMPT 019–025` (Infra & PostgreSQL/Prisma Schema), `PROMPT 026–168` (Implementation, QA, Deployment & Final Audit) |
| **Architectural Style** | **Modular Monolith Backend + Independently Deployable Frontend Applications + Dedicated Async Worker Runtime** *(Zero unnecessary microservices)* |
| **Primary System of Record** | **PostgreSQL 16+ with Prisma ORM, Row-Level Security (`FORCE RLS`), and `pgvector`** *(Never Firestore)* |
| **Implementation Status** | **ARCHITECTURE SPECIFICATION ONLY — No application code created or modified (`0 / 160` FRs implemented)** |
| **Status** | Completed — Awaiting User Approval |

---

## Executive Summary & Architectural Principles

This document defines the authoritative high-level system architecture for the **Enterprise AI-Powered Event Management, Advanced Form Builder, Workflow Automation & Business Process SaaS**—a commercial, enterprise-grade, multi-tenant platform covering **38 functional domains (`A`–`AL`)**, **160 functional requirements**, **33 development phases**, and **168 implementation prompts**.

### Core Architectural Tenets (Binding Rules)
1. **Modular Monolith First (`No Unnecessary Microservices`)**: The backend is architected as a **strictly modularized NestJS monolith** deployed as stateless API containers alongside a **separate worker runtime** built from the same codebase. Domain modules communicate strictly via exported public interfaces (in-process facades) or durable domain events (Transactional Outbox → Event Bus / BullMQ). Microservice extraction is prohibited unless justified by empirical scaling, security-isolation, or runtime-specialization criteria documented in §17.4.
2. **PostgreSQL as the Sole Primary Business Database**: All transactional business state—tenants, organizations, events, versioned forms, submissions, ticket inventory, orders, double-entry financial ledger journals, workflows, approvals, CRM records, audit logs, and RAG vector embeddings (`pgvector`)—persists in **PostgreSQL 16+** via **Prisma ORM**. **Firestore or NoSQL document stores must never replace PostgreSQL** for relational or transactional business data.
3. **Independently Structured & Deployable Frontend and Backend**: Frontends (Next.js/React/TypeScript) and backend services (NestJS/TypeScript API + Worker) are decoupled at build, repository-package, network, and deployment boundaries, communicating solely via versioned OpenAPI 3.1 REST APIs, SSE streams, and WebSockets.
4. **Zero-Trust Defense-in-Depth Multi-Tenancy**: Every tenant-owned record is protected at five independent layers: (1) Edge/Domain tenant resolution, (2) Auth/Tenant Context middleware, (3) Default-deny RBAC + Resource ACL guard, (4) Mandatory **PostgreSQL `FORCE ROW LEVEL SECURITY` (`app.current_tenant_id`)**, and (5) Namespace-isolated Redis (`t:{tenant_id}:`), S3 (`tenants/{tenant_id}/`), Search indexes, BullMQ jobs, and `pgvector` embeddings.
5. **Clear External Integration Boundaries (Ports & Adapters)**: All external providers—Payment Gateways, Tax Engines, AI LLM Providers, Email/SMS/WhatsApp, E-Signature Providers, OAuth SaaS Connectors, Identity Providers (SAML/OIDC), Object Storage, and Malware Scanners—sit behind typed internal interface ports with adapter implementations, circuit breakers, idempotency guarantees, and zero SDK leakage into domain logic.
6. **Transactional Outbox & Reliable Event-Driven Choreography**: Domain mutations commit business data and an `outbox_events` row in the **same PostgreSQL ACID transaction**. Background relay workers publish events to BullMQ queues and outbound webhooks, guaranteeing **at-least-once delivery with zero silent data loss (`NFR-05`)**.

### Repository Baseline Note (`R-09` / `URR-001`)
> **Workspace Inspection Disclosure**: As verified in `docs/PROJECT_STATUS.md`, the current workspace root contains a starter Vite/React/Express template (`package.json`, `vite.config.ts`, `src/`). This architecture specifies the authoritative **target production architecture** (Next.js + NestJS + PostgreSQL/Prisma + Redis + BullMQ). No starter files have been altered in Prompt 010. Formal ratification of the runtime migration plan and monorepo transition occurs in **Prompt 012 (Technology Decisions)** and **Phase 05 (Prompts 019–022)**.

---

# PART I — SYSTEM CONTEXT & CONTAINER ARCHITECTURE

## 1. System Context Diagram (C4 Level 1)

The platform serves **7 customer segments** (`SEG-01`–`SEG-07`) and **10 primary personas** (`P-01`–`P-10` / `PER-01`–`PER-16`) across internal staff, external attendees/respondents, developers, and third-party SaaS ecosystems.

```mermaid
C4Context
    title System Context Diagram — Enterprise AI Event & Workflow SaaS

    Person(organizer, "Event Organizer / Admin / Team", "Creates events, forms, surveys, workflows, campaigns, docs & reviews analytics (P-01 to P-05, P-08)")
    Person(attendee, "Attendee / Form Respondent", "Visits microsites, registers, pays, signs waivers, uses QR wallet & AI support (P-07)")
    Person(staff, "On-Site Venue Staff", "Scans QR passes online/offline, prints badges, tracks session attendance (P-06)")
    Person(developer, "Partner / Enterprise Developer", "Integrates via REST API, OpenAPI Sandbox, Webhooks, SDKs & MCP tools (P-09)")
    Person(superadmin, "SaaS Super Administrator", "Manages tenants, plans, feature flags, abuse controls & platform ops (P-10)")

    System(platform, "Enterprise AI Event & Workflow SaaS", "Unified multi-tenant SaaS for Event Management, Form Building, Ticketing, Websites, Visual Workflows, AI Assistants, Payments/Ledger, Docs/E-Sign, CRM, Analytics & Mobile PWAs")

    System_Ext(payment_ext, "Payment & Tax Providers", "Stripe / PayPal / Adyen, Stripe Tax / Avalara (PCI tokenized checkout & webhooks)")
    System_Ext(ai_ext, "Multi-Provider AI Models", "Google Gemini, OpenAI, Anthropic, Regional ZDR Endpoints (LLM, Embeddings, Reranking)")
    System_Ext(comms_ext, "Messaging Providers", "ESP (SES/Postmark/Resend), Twilio SMS, Meta WhatsApp Business Cloud API")
    System_Ext(idp_ext, "Identity Providers (SSO/OAuth)", "Google OAuth2, Okta, Microsoft Entra ID, Google Workspace (SAML 2.0 / OIDC)")
    System_Ext(esign_ext, "External E-Sign Providers", "Optional DocuSign / Dropbox Sign adapters alongside native ESIGN/UETA/eIDAS engine")
    System_Ext(saas_ext, "Integration Marketplace SaaS", "Salesforce, HubSpot, Zoom, Teams, Slack, Google Workspace, M365, QuickBooks, Xero, Zapier")
    System_Ext(infra_ext, "Cloud Storage, CDN & DNS/ACME", "S3-compatible Object Storage, Cloudflare/CloudFront CDN & WAF, ACME TLS & DNS")
    System_Ext(obs_ext, "Observability & SIEM", "OpenTelemetry Collector, Prometheus/Grafana, Loki/ELK, Sentry, Enterprise SIEM Sinks")

    Rel(organizer, platform, "Uses Organizer Portal & AI Studio", "HTTPS / WSS")
    Rel(attendee, platform, "Uses Event Sites, Forms & Attendee PWA", "HTTPS / SSE / WSS")
    Rel(staff, platform, "Uses Offline-First Check-In PWA", "HTTPS / Delta Sync")
    Rel(developer, platform, "Uses Developer Portal & Public APIs", "HTTPS / OpenAPI 3.1")
    Rel(superadmin, platform, "Uses Super Admin Console (MFA enforced)", "HTTPS / mTLS or VPN")

    Rel(platform, payment_ext, "Payment intents, refunds, tax calc; receives HMAC webhooks", "HTTPS / JSON")
    Rel(platform, ai_ext, "Metered LLM, streaming & embedding calls via AI Gateway", "HTTPS / SSE")
    Rel(platform, comms_ext, "Transactional/campaign Email, SMS, WhatsApp; delivery callbacks", "HTTPS / SMTP / Webhooks")
    Rel(platform, idp_ext, "OAuth2/OIDC/SAML 2.0 authentication & JIT sync", "HTTPS / SAML XML")
    Rel(platform, esign_ext, "Optional external signature envelopes & webhooks", "HTTPS / Webhooks")
    Rel(platform, saas_ext, "OAuth2 synced workflows, outbound webhooks, video meetings", "HTTPS / REST")
    Rel(platform, infra_ext, "Pre-signed uploads, CDN assets, custom domain TLS", "HTTPS / S3 API / ACME")
    Rel(platform, obs_ext, "Traces, structured logs, metrics, audit streams", "OTLP / gRPC")
```

### External Actor Boundary Summary
| Actor Category | Entry Surface | Authentication Model | Tenant Resolution |
| :--- | :--- | :--- | :--- |
| **Organizer / Workspace Member** | Organizer Portal (`app.<domain>`) | JWT Access (`≤15m`) + Rotating `HttpOnly` Refresh Cookie, MFA, Google OAuth, SAML/OIDC SSO | Verified JWT `active_tenant_id` + DB membership check |
| **External Collaborator** | Organizer Portal (scoped view) | Magic/Invite Onboarding + JWT + Time-Bounded `resource_acls` | Verified JWT + explicit ACL resource predicate |
| **Attendee / Respondent** | Public Event Sites, Form Renderer, Attendee PWA | Anonymous (public submit/checkout w/ CAPTCHA) or Authenticated Attendee Portal session | Verified Custom Domain `Host` lookup or published slug/form ID |
| **On-Site Venue Staff** | Staff Mobile Check-In PWA | Device-scoped Event Staff JWT + local encrypted IndexedDB manifest cache | JWT `tenant_id` + pinned `event_id` scope |
| **Developer / Integration** | Developer Portal & Public API (`api.<domain>`) | Permission-scoped API Keys (`sk_live_*` / `sk_test_*`) or OAuth2 Client Credentials | API key hash lookup in PostgreSQL |
| **SaaS Super Admin** | Super Admin Console (`admin.<domain>`) | Hardware WebAuthn MFA mandatory + short TTL + optional IP/VPN restriction | Explicit audited platform-admin bypass context |

---

## 2. Container Diagram (C4 Level 2) & Frontend/Backend Separation

The system enforces **strict frontend/backend separation**: independently built, containerized, scaled, and deployed Next.js frontend runtimes communicate exclusively over versioned HTTP/REST, Server-Sent Events (SSE), and WebSockets with the stateless NestJS modular-monolith API and dedicated Worker runtime.

```mermaid
flowchart TB
    subgraph Edge["Edge & Ingress Layer (CDN / WAF / TLS 1.3)"]
        CDN["Global CDN & WAF<br/>(Cloudflare / CloudFront)<br/>Static Assets, Cached Forms/Sites,<br/>DDoS/Bot Protection, Rate Limits"]
        TLS["Reverse Proxy / Custom Domain Ingress<br/>(ACME Automated TLS for 10,000+ Domains)<br/>Routes Host → Tenant / App"]
    end

    subgraph FE["Frontend Tier (Independently Deployable Next.js / React / TS Apps)"]
        FE_APP["Organizer, Admin & Developer Portal<br/>(Next.js App Router + shadcn/ui +<br/>Radix + React Flow + TanStack Query + Zustand)<br/>• Organizer Studio & Builders<br/>• Admin Console (isolated route group/origin)<br/>• Developer Portal & OpenAPI Sandbox"]
        FE_PUB["Public Event Websites & Form Renderer<br/>(Next.js SSR / ISR / Edge-Cached)<br/>• Custom-Domain Event Microsites (SEO)<br/>• Classic & Conversational Form Renderer<br/>• Live Poll Display & Checkout UI"]
        FE_PWA["Attendee & Staff Check-In PWAs<br/>(Next.js PWA + Service Worker + IndexedDB)<br/>• Attendee Digital QR Wallet & Agenda<br/>• Offline-First Staff QR Scanner & Delta Sync"]
    end

    subgraph BE["Backend Tier (Single NestJS Modular Monolith Codebase — 2 Deployment Roles)"]
        API["NestJS Core API Server (Stateless, HPA)<br/>• REST API (/api/v1/*) + OpenAPI 3.1<br/>• Public API (/public/v1/*) & Webhook Ingress<br/>• WebSockets / Socket.IO (Live Polls, Presence)<br/>• SSE Streaming (AI Assistants)<br/>• Auth, Tenant Context, RLS & RBAC Pipeline<br/>• All Domain Modules (DOM-02 to DOM-12)"]
        WORKER["NestJS Background Worker & Scheduler<br/>(Stateless Pool, Queue-Specialized Scaling)<br/>• Transactional Outbox Relay<br/>• BullMQ Fair-Queued Consumers<br/>• Workflow DAG & Cron Execution<br/>• PDF / Badge / Export Rendering<br/>• Email/SMS/WA Fan-Out & Webhook Retries<br/>• AI RAG Chunking & Embedding Jobs<br/>• Optional Temporal Worker (Long-Running Flows)"]
    end

    subgraph DATA["Data, Cache, Search & Storage Tier"]
        PGB["PgBouncer<br/>(Transaction Pooling)"]
        PG[("PostgreSQL 16+ Primary<br/>(Prisma ORM · FORCE RLS)<br/>• Business & Ledger Tables<br/>• Outbox & Audit Logs<br/>• pgvector RAG Embeddings")]
        PGR[("PostgreSQL Read Replica(s)<br/>• Analytics & BI Dashboards<br/>• Custom Reports & Exports<br/>• Semantic AI BI Queries")]
        REDIS[("Redis 7+ Cluster<br/>(Tenant-Prefixed t:{id}:)<br/>• Sessions/Revocation/Perms<br/>• Domain→Tenant Routing<br/>• Rate Limits & Poll Counters<br/>• BullMQ Queues & Pub/Sub<br/>• WebSocket Adapter")]
        S3[("S3-Compatible Object Storage<br/>(AES-256 · tenants/{id}/)<br/>• Form Attachments (Quarantine/Clean)<br/>• Event Media & Brand Assets<br/>• Signed PDFs & Audit Certs<br/>• Async Exports & Backups")]
        MEILI[("Search Index (PostgreSQL FTS /<br/>OpenSearch Upgrade Path)<br/>• Submissions, Contacts, Events<br/>• Mandatory tenant_id Filter")]
    end

    subgraph EXT["External Services & Observability"]
        EXT_API["Stripe/PayPal · Tax · Gemini/OpenAI/Anthropic<br/>ESP · Twilio · Meta WA · SAML/OIDC · E-Sign · SaaS"]
        OTEL["OpenTelemetry Collector → Metrics / Logs / Traces"]
    end

    CDN --> TLS
    TLS -->|"app.*, admin.*, dev.*"| FE_APP
    TLS -->|"*.events.*, custom domains"| FE_PUB
    TLS -->|"m.*, checkin.*"| FE_PWA
    TLS -->|"api.*, hooks.*"| API

    FE_APP -->|"HTTPS REST / SSE / WSS"| API
    FE_PUB -->|"HTTPS REST / SSR Internal / WSS"| API
    FE_PWA -->|"HTTPS Delta Sync / WSS"| API

    API -->|"SET LOCAL app.current_tenant_id"| PGB
    WORKER -->|"SET LOCAL app.current_tenant_id"| PGB
    PGB --> PG
    API -.->|"Read-only Analytics"| PGR
    WORKER -.->|"Heavy Exports/BI"| PGR
    PG -->|"WAL Streaming Replication"| PGR

    API <--> REDIS
    WORKER <--> REDIS
    API -->|"Pre-signed URLs / Internal"| S3
    WORKER <--> S3
    API -.-> MEILI
    WORKER -.-> MEILI

    API <--> EXT_API
    WORKER <--> EXT_API
    API --> OTEL
    WORKER --> OTEL
    FE_APP -.->|"RUM / Errors"| OTEL
    FE_PUB -.->|"Core Web Vitals"| OTEL
```

### Container Responsibilities & Deployment Independence
| Container | Runtime Stack | Scaling Unit | Independent Deploy? | Key Responsibility |
| :--- | :--- | :--- | :---: | :--- |
| **`web-portal`** | Next.js (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Radix UI, React Flow, TanStack Query, RHF, Zod, Zustand | Stateless Pods/Tasks | **Yes** | Authenticated Organizer Studio, Drag-and-Drop Builders (Form, Website, Workflow), CRM, Billing, Security Console, Developer Portal, and isolated Super Admin Console (`admin.*` origin with separate CSP & MFA policy). |
| **`web-public`** | Next.js (SSR/ISR + Edge Cache), React, TypeScript, Tailwind CSS, Zod, shared AST runtime | Stateless Pods + CDN | **Yes** | Ultra-fast SEO Event Websites (custom domains, `PERF-01` LCP ≤1.8s), Public Form Renderer (`PERF-02` ≤1.2s), Surveys/Polls/Quizzes, and Ticketing Checkout. |
| **`web-pwa`** | Next.js PWA, Service Worker (Workbox), IndexedDB (AES-GCM encrypted), WebRTC QR | Static Edge + SW | **Yes** | Attendee Mobile Wallet (`digital QR`, agenda, transfers, AI Support) and Offline-First Staff Check-In PWA (`PERF-05` ≤50ms local scan, delta sync). |
| **`api-core`** | NestJS, TypeScript, Fastify/Express adapter, Prisma, Socket.IO, OpenAPI 3.1 | Stateless HPA Pods | **Yes** | Canonical REST API, Public Developer API, HMAC Webhook Ingress, WebSockets, SSE AI streaming, Auth/Tenant/RLS/RBAC pipeline, all modular-monolith business domains. |
| **`worker-runtime`** | NestJS Standalone App Context, BullMQ, Puppeteer/Chromium (PDF pool), optional Temporal Worker | Queue-Specific HPA Pools | **Yes** | Outbox relay, critical interactive jobs (QR/receipts/webhooks), standard jobs (workflows/PDFs/campaigns), heavy batch jobs (exports/RAG indexing/reports), scheduled cron jobs. |
| **`db-primary` / `db-replica`** | PostgreSQL 16+ (+ `pgvector`, `pg_trgm`, `citext`), PgBouncer | Managed HA Primary + Standby + Read Replicas | Managed Service | Single ACID system of record with `FORCE RLS`, double-entry ledger, transactional outbox, append-only audits, and vector embeddings. |
| **`cache-queue`** | Redis 7+ (Cluster/Sentinel HA, separate DB/clusters for Cache vs. BullMQ persistence) | Managed Multi-AZ | Managed Service | Rate limiting, session revocation, RBAC cache, custom-domain lookup, live poll counters, distributed locks, BullMQ backing store, Socket.IO Redis adapter. |
| **`object-storage`** | S3-compatible (AWS S3 / Cloudflare R2 / MinIO in local Docker) | Managed Cloud | Managed Service | Tenant-prefixed media, form attachments (quarantine + clean buckets), PDFs/badges, SHA-256 sealed e-sign vaults, async exports, PITR WAL/backup archives. |

> **Frontend Packaging Strategy (`3 Apps, 1 Shared Design System`)**: To prevent monorepo sprawl while keeping builds and deployments isolated, the frontend uses three independently deployable Next.js apps (`apps/web-portal`, `apps/web-public`, `apps/web-pwa`) sharing internal workspace packages (`@repo/ui` shadcn/ui design system, `@repo/form-engine` pure deterministic AST/logic/formula runtime, `@repo/api-client` OpenAPI-generated typed client + Zod schemas, `@repo/config`). *(Admin Console may run as its own deployment `apps/web-admin` sharing `@repo/ui` if strict network/VPC isolation is selected in Prompt 012/019).*

---

# PART II — APPLICATION BOUNDARIES & MODULAR MONOLITH DESIGN

## 3. Domain Architecture Diagram (Modular Monolith)

The NestJS backend is organized into **strictly encapsulated domain modules** mapping 100% of the **6 Primary Backend Domains** (`Event, Form, Workflow, AI, Payment, Communication`), **12 PRD Domain Groups (`DOM-01`–`DOM-12`)**, and **38 FRS Domains (`A`–`AL`)**. Cross-domain calls occur **only** via exported module facades (`*.facade.ts` / `*.ports.ts`) or immutable Domain Events published through the Transactional Outbox—**never** by querying another domain's Prisma tables directly.

```mermaid
flowchart TB
    subgraph CrossCutting["Cross-Cutting Request Pipeline & Shared Kernel"]
        REQ["HTTP / WSS / SSE / Worker Entry"]
        MW["1. Request ID & OTel Trace · 2. Rate Limit & WAF Headers<br/>3. AuthN (JWT / API Key / Public Token) · 4. Tenant Resolver<br/>5. Entitlement/Quota Check · 6. RBAC + Resource ACL Guard<br/>7. withTenantContext() → Prisma SET LOCAL app.current_tenant_id"]
        OUTBOX["Transactional Outbox & Internal Event Bus<br/>(Committed inside same PG TXN → Relay → BullMQ)"]
    end

    subgraph Foundation["Platform Foundation Modules (DOM-02, DOM-11)"]
        M_AUTH["Identity & Auth (A: AUTH)<br/>Login, MFA, OAuth, SAML/OIDC,<br/>Sessions, RBAC Engine"]
        M_TENANT["Tenancy & Entitlements (B: TENANT)<br/>Provisioning, RLS Context,<br/>Lifecycle, Soft-Grace Quotas"]
        M_ORG["Organization & ACL (C: ORG)<br/>Org/Dept/Workspace Tree, Invites,<br/>Custom Roles, Resource ACLs, Audit"]
        M_SEC["Security, Privacy & Compliance<br/>(AF: SEC, AG: PRIVACY)<br/>KMS Vault, Retention, DSR, Audit Hash"]
        M_DEV["Developer Platform (AH: DEVPORTAL)<br/>OpenAPI Sandbox, API Keys,<br/>SDK Gen, MCP Tool Schemas"]
        M_ADMIN["Platform Super Admin (AI: ADMIN)<br/>Tenant Ops, Impersonation,<br/>Feature Flags, Incidents"]
    end

    subgraph CoreDomains["Six Primary Business Domains + Docs & Analytics (DOM-03 through DOM-10)"]
        subgraph D_EVT["EVENT DOMAIN (DOM-03)"]
            M_EVT["Event Core (D: EVENT)"]
            M_TKT["Ticketing & Waitlist (H: TICKET)"]
            M_ATT["Attendees & Check-In (I: ATTEND)"]
            M_SITE["Event Websites (J: SITE)"]
        end

        subgraph D_FRM["FORM DOMAIN (DOM-04)"]
            M_FRM["Form Builder & AST (E: FORM)"]
            M_SUBM["Renderer & Submissions (F: SUBM)"]
            M_SRV["Surveys, Polls & Quizzes (G: SURVEY)"]
        end

        subgraph D_WF["WORKFLOW DOMAIN (DOM-05)"]
            M_WF["Visual DAG Engine (K: WORKFLOW)"]
            M_APP["Approvals & Quorum (L: APPROVAL)"]
        end

        subgraph D_AI["AI DOMAIN (DOM-06)"]
            M_AIGW["Centralized AI Gateway (M: AI)<br/>Router, Prompts, Metering,<br/>pgvector RAG, Tool Registry, Guardrails"]
            M_AIAST["8 Specialized AI Assistants<br/>(N–R: AIEVENT, AIFORM, AIWF,<br/>AIATT, AIBIZ)"]
        end

        subgraph D_PAY["PAYMENT & BILLING DOMAIN (DOM-07)"]
            M_PAY["Payment Abstraction (S: PAYMENT)"]
            M_LED["Tax, Invoices & Ledger (T: LEDGER)"]
            M_BIL["SaaS Subscriptions & Metering<br/>(AE: BILLING)"]
        end

        subgraph D_DOC["DOCS & E-SIGN (DOM-08)"]
            M_DOC["Document Generator (U: DOC)"]
            M_ESIG["E-Signature Vault (V: ESIGN)"]
        end

        subgraph D_COM["COMMUNICATION & CRM DOMAIN (DOM-09)"]
            M_CRM["CRM & Consent Ledger (W: CRM)"]
            M_EML["Email Studio & Delivery (X: EMAIL)"]
            M_MSG["SMS / WhatsApp / Prefs (Y: MSG)"]
            M_INT["Marketplace & OAuth Vault (Z: INTEG)"]
            M_WH["Webhooks Engine (AA: WEBHOOK)"]
        end

        subgraph D_ANL["ANALYTICS & MOBILE (DOM-10)"]
            M_ANL["Analytics, BI & Exports (AB: ANALYTICS)"]
            M_MOB["Mobile/PWA Sync Facades<br/>(AC: MOBILE, AD: CHECKINPWA)"]
        end
    end

    subgraph Ports["Adapter Boundary Layer (External Ports)"]
        P_OUT["Payment Adapters · AI Provider Adapters · ESP/SMS/WA Adapters<br/>E-Sign Adapter · S3 Storage Adapter · IdP/SAML Adapter · SaaS Connectors"]
    end

    REQ --> MW --> Foundation
    MW --> CoreDomains
    CoreDomains --> OUTBOX
    Foundation --> OUTBOX
    OUTBOX -->|"Async Fan-Out"| M_WF
    OUTBOX -->|"Async Fan-Out"| M_ANL
    OUTBOX -->|"Async Fan-Out"| M_CRM
    OUTBOX -->|"Async Fan-Out"| M_WH
    M_AIAST --> M_AIGW
    M_AIGW -.->|"Read/Draft Tools via Facades"| CoreDomains
    CoreDomains --> Ports
    Foundation --> Ports
```

### Complete Mapping of All 38 FRS Domains (`A`–`AL`) & 12 PRD Groups (`DOM-01`–`DOM-12`)
| NestJS Module Package | FRS Domains Included | PRD Group | Core Backend Domain | Target Phases |
| :--- | :--- | :---: | :--- | :--- |
| `modules/auth` | `A (AUTH)` | `DOM-02` | Platform Foundation | Ph 07 |
| `modules/tenancy` | `B (TENANT)` | `DOM-02` | Platform Foundation | Ph 08 |
| `modules/organization` | `C (ORG)` | `DOM-02` | Platform Foundation | Ph 08–09 |
| `modules/events` | `D (EVENT)` | `DOM-03` | **Event Domain** | Ph 10 |
| `modules/forms` | `E (FORM)` | `DOM-04` | **Form Domain** | Ph 11 |
| `modules/submissions` | `F (SUBM)` | `DOM-04` | **Form Domain** | Ph 12 |
| `modules/surveys` | `G (SURVEY)` | `DOM-04` | **Form Domain** | Ph 13 |
| `modules/ticketing` | `H (TICKET)` | `DOM-03` | **Event Domain** | Ph 14 |
| `modules/attendees` | `I (ATTEND)` | `DOM-03` | **Event Domain** | Ph 15 |
| `modules/websites` | `J (SITE)` | `DOM-03` | **Event Domain** | Ph 16 |
| `modules/workflows` | `K (WORKFLOW)` | `DOM-05` | **Workflow Domain** | Ph 17 |
| `modules/approvals` | `L (APPROVAL)` | `DOM-05` | **Workflow Domain** | Ph 17 |
| `modules/ai-gateway` | `M (AI)` | `DOM-06` | **AI Domain** | Ph 18 |
| `modules/ai-assistants` | `N–R (AIEVENT..AIBIZ)` | `DOM-06` | **AI Domain** | Ph 19, 24 |
| `modules/payments` | `S (PAYMENT)` | `DOM-07` | **Payment Domain** | Ph 20 |
| `modules/ledger` | `T (LEDGER)` | `DOM-07` | **Payment Domain** | Ph 20 |
| `modules/documents` | `U (DOC)` | `DOM-08` | Documents & E-Sign | Ph 21 |
| `modules/esignatures` | `V (ESIGN)` | `DOM-08` | Documents & E-Sign | Ph 21 |
| `modules/crm` | `W (CRM)` | `DOM-09` | **Communication Domain** | Ph 22 |
| `modules/communications` | `X (EMAIL)`, `Y (MSG)` | `DOM-09` | **Communication Domain** | Ph 22 |
| `modules/integrations` | `Z (INTEG)` | `DOM-09` | **Communication Domain** | Ph 23 |
| `modules/webhooks` | `AA (WEBHOOK)` | `DOM-09` | **Communication Domain** | Ph 23 |
| `modules/analytics` | `AB (ANALYTICS)` | `DOM-10` | Analytics & BI | Ph 24 |
| `modules/mobile-sync` | `AC (MOBILE)`, `AD (CHECKINPWA)` | `DOM-10` | Mobile/PWA Sync | Ph 25 |
| `modules/billing` | `AE (BILLING)` | `DOM-07` | **Payment Domain** | Ph 26 |
| `modules/security-privacy` | `AF (SEC)`, `AG (PRIVACY)` | `DOM-11` | Governance & Security | Ph 27 |
| `modules/developer-portal` | `AH (DEVPORTAL)` | `DOM-11` | Developer Platform | Ph 28 |
| `modules/platform-admin` | `AI (ADMIN)` | `DOM-11` | Super Admin Ops | Ph 29 |
| `platform/observability-ops` | `AJ (PERF)`, `AK (QA)`, `AL (DEPLOY)` | `DOM-12` | Cross-Cutting Infra | Ph 30–33 |

### Enforced Module Boundary Rules (Lint-Checked in CI)
* **No Cross-Module Table Imports**: ESLint `dependency-cruiser` / boundary rules forbid Module A from directly importing Module B's internal Prisma repositories or entities.
* **Facade & Event Contract**: Synchronous cross-module reads/commands use exported `*.facade.ts` interfaces (returning typed DTOs, never ORM models); asynchronous cross-module reactions subscribe to versioned Event-Bus contracts (`packages/contracts/events`).
* **Acyclic Dependency Direction**: `Foundation` → zero dependencies on `CoreDomains`. `AI Gateway` → never directly calls `Payment` or `Ledger` mutating methods (`BR-040`). `Pure Libraries` (`@repo/form-engine`, `@repo/pricing-math`, `@repo/qr-crypto`) → zero framework/DB dependencies, shared cleanly between frontend and backend for 100% logic parity.

---

# PART III — COMMUNICATION, SECURITY & MULTI-TENANT DATA ARCHITECTURE

## 4. API Communication Strategy

| Channel | Endpoint Pattern | Protocol / Format | Primary Consumers | Key Architectural Guarantees |
| :--- | :--- | :--- | :--- | :--- |
| **Internal Authenticated REST** | `/api/v1/*` | HTTPS / JSON (OpenAPI 3.1) | `web-portal`, `web-pwa` | Versioned URI, Zod validation, cursor pagination (`limit` ≤100), standard RFC 7807 / `{code, message, details, correlationId}` error envelope, `Idempotency-Key` on mutations. |
| **Public Runtime REST** | `/public/v1/*` | HTTPS / JSON | `web-public`, embedded forms | Strict IP + form/event rate limits, CAPTCHA token check, CDN cache headers (`Cache-Control` / `ETag`) on read-only schemas & event pages. |
| **External Developer API** | `/ext/v1/*` | HTTPS / JSON (OpenAPI 3.1) | External SDKs, Partners, MCP | Scoped API Keys / OAuth2, `X-RateLimit-*` headers, sandbox vs. live key prefix isolation (`sk_test_*` vs `sk_live_*`), webhook HMAC docs. |
| **Inbound Webhook Ingress** | `/hooks/v1/:provider/:tenantRef?` | HTTPS / Raw Body JSON | Stripe, PayPal, Twilio, Meta, E-Sign, SaaS | Preserves raw byte buffer for HMAC-SHA256 / provider signature verification, timestamp replay guard, fast `2xx` ACK after durable PG/queue receipt. |
| **Server-Sent Events (SSE)** | `/api/v1/ai/*/stream`, `/public/v1/ai/*/stream` | HTTPS / `text/event-stream` | AI Assistants (8 copilots) | One-way low-overhead token streaming over HTTP/2, clean backpressure & abort signals, per-token accounting finalized on stream close. |
| **WebSockets (Bi-Directional)** | `wss://api.<domain>/ws` | Socket.IO + Redis Adapter | Live Polls, Check-In Headcount, Approval Inbox, Workflow Live Run Logs | JWT handshake auth, tenant- and resource-scoped rooms (`t:{tenantId}:event:{eventId}`), horizontal fan-out across API pods via Redis Pub/Sub. |

---

## 5. Authentication Integration & Tenant Context Propagation

### End-to-End Request Lifecycle (Zero-Trust Pipeline)

```mermaid
sequenceDiagram
    autonumber
    participant Client as Client (Portal / Public / PWA / API)
    participant Edge as CDN / WAF / Custom Domain Ingress
    participant Guard as NestJS Auth + Tenant + RBAC Pipeline
    participant Redis as Redis Cache (t:{id}:)
    participant DB as PostgreSQL (PgBouncer + FORCE RLS)
    participant Mod as Domain Module (e.g., Ticketing / Form)

    Client->>Edge: HTTPS Request (JWT / API Key / Host / Correlation-ID)
    Edge->>Guard: TLS 1.3 terminated · Bot/Rate check passed · Forward X-Request-Id
    Guard->>Guard: 1. Validate JWT signature (RS256/EdDSA, ≤15m) OR SHA-256 API Key
    Guard->>Redis: 2. Check session/token revocation & resolve Custom Domain Host→tenant_id
    Redis-->>Guard: Active session OK · Verified tenant_id (never trust raw X-Tenant-Id)
    Guard->>Redis: 3. Fetch cached RBAC Permission Set + Tenant State + Entitlements
    Redis-->>Guard: Permissions, Lifecycle State (ACTIVE), Quotas
    Guard->>Guard: 4. Default-Deny Check: role + customRole + resourceACL ⊇ required perm
    alt Unauthorized / Suspended / Hard Quota Exceeded
        Guard-->>Client: 401 / 403 ERR-006..008 / 402 ERR-010 (+ immutable audit event)
    end
    Guard->>DB: 5. BEGIN TXN · SET LOCAL app.current_tenant_id = '<uuid>'
    Guard->>DB:    SET LOCAL app.current_user_id = '<uuid>'
    Guard->>Mod: 6. Execute domain handler inside AsyncLocalStorage TenantContext
    Mod->>DB: 7. Parameterized Prisma queries (enforced automatically by FORCE RLS)
    Mod->>DB: 8. Insert outbox_events row in SAME TXN (if domain state mutated)
    DB-->>Mod: COMMIT
    Mod-->>Client: 9. JSON Response + X-Correlation-Id + X-RateLimit-*
```

### Authentication Integration Standards (`Phase 07: P026–P030`)
* **Human Credentials**: Argon2id password hashing, mandatory email verification (24h token), rotating `HttpOnly; Secure; SameSite=Lax` refresh cookies stored strictly as SHA-256 hashes with **token-family replay detection** (`5s` multi-tab grace window).
* **MFA & Passkeys**: RFC 6238 TOTP (KMS-encrypted secrets), WebAuthn/FIDO2 passkeys, 10 single-use hashed recovery codes. Mandatory MFA policy toggleable per Enterprise Org and **always required for Super Admins (`BR-004`)**.
* **Federated Identity (OAuth2 / SAML 2.0 / OIDC)**: Standard adapter layer (`Passport` / `openid-client` / `@node-saml/node-saml`) supporting Google Sign-In (PKCE + browser-bound CSRF `state`), plus Enterprise SAML 2.0 & OIDC SSO (Okta, Microsoft Entra ID, Google Workspace) with DNS TXT domain verification, dual X.509 rollover certs, and JIT provisioning + group-to-role mapping.
* **Non-Human / Machine Auth**: Scoped API Keys (`SHA-256` hashed in PostgreSQL, prefix-routed for fast lookup), OAuth2 Client Credentials for Partner integrations, and short-lived device-bound tokens for Staff Check-In PWAs.
* **Background Worker Propagation**: Every BullMQ job and Outbox event envelope carries an immutable `{tenantId, workspaceId, actorId, actorType, correlationId, causations}` header. Worker interceptor **fails fast to DLQ** if `tenantId` is missing (`ERR-011`, `TENANT-FR-004`), and executes inside the exact same `withTenantContext()` transaction wrapper.

---

## 6. Database Architecture (PostgreSQL 16+ · Prisma · RLS · `pgvector`)

### Why PostgreSQL Remains the Sole Primary Database
* **ACID Guarantees for Critical Commerce**: Flash-sale ticket inventory (`CHECK (sold_qty + held_qty <= capacity)` + `SELECT ... FOR UPDATE` / atomic conditional `UPDATE`), promo-code redemption caps, approval quorum locks, and balanced double-entry financial ledger journals (`SUM(DR) = SUM(CR)`) demand strict relational ACID semantics.
* **Native Row-Level Security (`FORCE RLS`)**: Enforces tenant isolation directly inside the database engine, preventing even accidental `WHERE` omissions in application code from leaking data (`R-02`).
* **Rich Hybrid Capabilities**: Native `JSONB` (with GIN indexes) handles versioned form schemas and dynamic submissions; `pgvector` (HNSW/IVFFlat indexes) handles tenant-isolated RAG embeddings without deploying a separate vector database prematurely; `pg_trgm` & PostgreSQL Full-Text Search handle core search out of the box.

### Multi-Tenant Schema & Isolation Design (`Phases 06 & 08: P023–P025, P031–P033`)
1. **Shared Database, Shared Schema + `tenant_id` + `FORCE RLS`** *(Primary tier for all commercial plans)*:
   * Every tenant-owned table includes `tenant_id UUID NOT NULL` (leading column in composite indexes `(tenant_id, ...)`), `workspace_id UUID` where workspace-scoped, and UTC `created_at` / `updated_at`.
   * PostgreSQL Policy Template:
     ```sql
     ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
     ALTER TABLE <table> FORCE ROW LEVEL SECURITY;
     CREATE POLICY tenant_isolation ON <table>
       USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
       WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
     ```
   * **Fail-Closed Connection Pooling**: Application connects as a **non-superuser, `NOBYPASSRLS` role** through **PgBouncer in Transaction Pooling mode**. Using **`SET LOCAL`** (never session-level `SET`) guarantees tenant state resets automatically on `COMMIT`/`ROLLBACK` and never bleeds between pooled requests.
   * **Audited Platform Bypass**: Super Admin cross-tenant operations use a dedicated restricted internal DB role / explicit `SECURITY DEFINER` stored routines or scoped bypass context that writes a mandatory immutable `security_audit_logs` record (`actor`, `ticket_id`, `reason`, `target_tenant_id`).
2. **Data Partitioning & High-Growth Table Strategy**:
   * **Declarative Range Partitioning (by month)** ready for append-heavy tables: `form_submissions`, `analytics_events`, `workflow_execution_steps`, `webhook_deliveries`, `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `ai_usage_ledger`.
   * **Immutability Triggers**: Append-only PostgreSQL triggers deny `UPDATE`/`DELETE` on `audit_logs`, `financial_ledger_entries`, `invoices` (post-issue), `form_versions` (post-publish), and `checkin_logs` (`NEG-020`, `NEG-028`, `NEG-058`).
   * **Zero-Downtime Migrations**: Prisma Migrate strictly following **Expand → Backfill → Contract** rules (`P025`, `P163`), automated CI migration linting (flagging destructive locks, missing `CONCURRENTLY` indexes, missing RLS policies on new tenant tables).
3. **Global vs. Tenant Tables**:
   * *Global (non-RLS or platform-managed)*: `users` (global human identity across orgs), `plans`, `feature_definitions`, `integration_catalog`, `system_roles`, `tenants` (accessed strictly via membership/admin policies).
   * *Tenant-Owned (`FORCE RLS` mandatory)*: All org, workspace, event, ticket, attendee, site, form, submission, survey, workflow, approval, AI prompt/KB/vector/ledger, payment, invoice, ledger, doc, e-sign, CRM, email/SMS, webhook, analytics, billing, DSR, and audit tables.
4. **Vector Storage (`pgvector`)**:
   * Knowledge base chunks store `embedding vector(1536)` (dimension configurable per embedding model version) with HNSW index partitioned/filtered alongside `tenant_id`, `workspace_id`, and `visibility_scope` (`INTERNAL` vs `PUBLIC_EVENT`) enforced by RLS so RAG queries can never retrieve foreign or internal-only chunks (`BR-041`, `BR-049`).

---

## 7. Event-Driven Communication & Background Job Architecture

### Transactional Outbox Pattern + BullMQ Priority Lanes

```mermaid
flowchart LR
    subgraph TXN["ACID PostgreSQL Transaction"]
        MUT["Domain Mutation<br/>(e.g., Order Paid / Form Submitted)"]
        OB["INSERT INTO outbox_events<br/>(event_id, event_type, version,<br/>tenant_id, payload, status='PENDING')"]
    end

    RELAY["Outbox Relay Worker<br/>(SKIP LOCKED polling /<br/>LISTEN-NOTIFY trigger)<br/>Marks PUBLISHED"]

    subgraph Queues["Redis-Backed BullMQ Priority Queues (Fair per-Tenant Concurrency)"]
        Q_CRIT["q:critical<br/>• QR Ticket Issuance<br/>• Payment Webhook Processing<br/>• Transactional Receipts / Auth Emails"]
        Q_STD["q:workflows<br/>• DAG Step Executions<br/>• CRM Auto-Enrichment<br/>• Outbound Webhooks (HMAC)<br/>• Approval SLA Timers"]
        Q_DOC["q:rendering<br/>• Dynamic PDF & Badge Generation<br/>• E-Sign Sealing<br/>• Malware Scan Callback"]
        Q_COMMS["q:campaigns<br/>• Bulk Email / SMS / WhatsApp<br/>• Per-Tenant Send Rate Shapers"]
        Q_BATCH["q:batch<br/>• 100K+ CSV/XLSX/PDF Exports<br/>• RAG Chunking & Embeddings<br/>• Scheduled Reports & DSR Purges<br/>• Analytics Rollups"]
    end

    DLQ["Dead-Letter Queue & PG Table<br/>(workflow_dlq_entries / failed_jobs)<br/>Alerting + One-Click Replay UI"]
    TEMP["Optional Temporal Engine<br/>(Deferred until needed for<br/>multi-month durable timers /<br/>complex saga compensations)"]

    MUT --> OB --> RELAY
    RELAY --> Q_CRIT & Q_STD & Q_DOC & Q_COMMS & Q_BATCH
    Q_CRIT & Q_STD & Q_DOC & Q_COMMS & Q_BATCH -->|"After 5× exp backoff + jitter"| DLQ
    RELAY -.->|"Future phase flag if justified"| TEMP
```

* **Event Envelope Standard**: `{eventId, eventType, schemaVersion, occurredAt, tenantId, workspaceId, actorId, correlationId, causationId, hopDepth, idempotencyKey, payload}`.
* **Infinite-Loop Prevention (`R-08`)**: `hopDepth` increments on every workflow-triggered follow-up event; hard ceiling `hopDepth ≤ 5` halts recursive loops deterministically (`ERR-050`).
* **Tenant Fairness (Noisy-Neighbor Protection)**: BullMQ Pro-style group keys or custom Redis per-tenant active-job semaphores cap concurrent jobs per tenant per queue so a 200K-email campaign or massive export from Tenant A never starves Tenant B's check-in QR issuance.
* **BullMQ vs. Temporal Decision**: **BullMQ + PostgreSQL state machine** is the primary runtime for Phases 10–30 (zero extra cluster ops, sub-second dispatch meeting `PERF-06 ≤1.5s`, native Node/TS/NestJS ergonomics, full durability backed by PG `workflow_runs` & `approval_tasks` tables). **Temporal** is explicitly **deferred** behind an orchestrator interface and introduced only if Phase 17/30 load or ultra-long-lived durable multi-month workflows (e.g., complex compensating cross-provider sagas lasting >30 days with replay debugging requirements) justify its operational cost (see TDR-06).

---

# PART IV — AI, PAYMENTS, INTEGRATIONS, STORAGE & CACHING

## 8. AI Model Gateway Placement & Safety Architecture (`Phases 18–19, 24`)

All **8 Specialized AI Assistants** (`P092–099`) and **AI Business Insights** (`P125`) are strictly prohibited from importing vendor LLM SDKs directly. **100% of AI traffic** flows through the **`modules/ai-gateway`** module inside the NestJS backend:

```mermaid
flowchart LR
    subgraph Callers["AI Assistants & Workflow AI Nodes (Zero Direct SDK Imports)"]
        A1["AI Event Planner (P092)"]
        A2["AI Form Gen & Opt (P093–94)"]
        A3["AI Workflow Gen (P095)"]
        A4["AI Reg & Support (P096–97)"]
        A5["AI BI & Reports/Mktg (P098–99, P125)"]
        A6["Workflow AI Action Nodes (P082)"]
    end

    subgraph GW["Centralized AI Model Gateway (modules/ai-gateway)"]
        POLICY["1. Quota / Budget & Entitlement Gate<br/>(Soft Alerts 80/95% · Hard Cap 402 ERR-055)"]
        GUARD["2. Input Guardrails & PII Redactor<br/>(Prompt-Injection Filter · Secret Scrub)"]
        PROMPT["3. Versioned Prompt Registry<br/>(SemVer Templates · Dev/Stage/Prod Rollback)"]
        RAG["4. Tenant-Isolated RAG Retriever<br/>(pgvector + FORCE RLS · PUBLIC vs INTERNAL)"]
        ROUTER["5. Multi-Provider Router & Circuit Breaker<br/>(Tiered: Flash vs Reasoning · Auto-Failover)"]
        TOOLS["6. Typed JSON-Schema Tool Registry<br/>(Read-Only + Draft Builders · Zero Auto-Pay/Refund)"]
        METER["7. Token/Cost Metering Ledger<br/>(Exact USD & Tokens → ai_usage_ledger)"]
    end

    subgraph Providers["External LLM & Embedding Providers (Zero-Data-Retention)"]
        P1["Google Gemini (Primary)"]
        P2["OpenAI (Fallback / Alt)"]
        P3["Anthropic (Reasoning Fallback)"]
        P4["Enterprise Regional ZDR / BYOK"]
    end

    Callers --> POLICY --> GUARD --> PROMPT --> RAG --> ROUTER
    ROUTER <--> TOOLS
    ROUTER --> P1 & P2 & P3 & P4
    ROUTER --> METER
```

* **Deployment Placement**: Inside the NestJS modular monolith initially (sharing direct low-latency RBAC, Entitlement, and RLS transaction contexts). Because LLM calls are I/O-bound HTTP/SSE streams, async non-blocking Node.js handles high concurrency well; dedicated SSE timeout/connection tuning and an optional **AI Gateway Deployment Role** (`APP_ROLE=ai-gateway` from the same repo) allow isolating heavy AI streaming pods from transactional ticketing traffic if needed in Phase 30 without splitting the codebase.
* **Strict Safety Invariant (`BR-040`, `BR-050`–`BR-052`)**: Tools exposed to LLMs never execute live payments, refunds, ticket inventory overrides, or legally binding e-signatures unilaterally; they return validated drafts, semantic BI ASTs (never raw SQL), or pre-filled checkout carts requiring deterministic server recalculation and explicit human confirmation.

---

## 9. Payment Integration & Double-Entry Financial Ledger Architecture (`Phases 20, 26`)

```mermaid
flowchart TB
    CHECKOUT["Public Checkout / SaaS Billing UI<br/>(Hosted Payment Elements — Zero Raw PAN/CVV)"]
    PAY_SVC["Payment Domain Service (modules/payments)<br/>• Server-Authoritative Pricing & Tax Calc<br/>• Atomic Inventory Hold Verification<br/>• Idempotency-Key Enforcement"]
    PORT["PaymentProviderPort (Interface)<br/>createIntent · capture · refund · verifyWebhook"]
    ADAPT["Provider Adapters<br/>• Stripe / Stripe Connect (Primary)<br/>• PayPal (Secondary)<br/>• Adyen / Regional (Extensible)"]
    HOOK["Webhook Ingress (/hooks/v1/:provider)<br/>1. Raw-body HMAC Signature Verification<br/>2. Insert payment_webhook_events (UNIQUE event_id)<br/>3. Fast 200 ACK → q:critical Worker"]
    LEDGER["Double-Entry Financial Ledger (modules/ledger)<br/>• ACID Transaction: SUM(Debit) == SUM(Credit)<br/>• Integer Minor Units (cents) + ISO-4127 Currency<br/>• Immutable Append-Only Journals + Reversals"]
    INV["Invoices & Tax Engine<br/>• Sequential Gapless Invoice Numbers<br/>• Stripe Tax / Avalara Adapter + PDF Trigger"]

    CHECKOUT -->|"Tokenized intent"| PAY_SVC
    PAY_SVC --> PORT --> ADAPT
    ADAPT -.->|"Async Signed Webhooks"| HOOK
    HOOK -->|"Idempotent State Transition"| PAY_SVC
    PAY_SVC --> LEDGER
    PAY_SVC --> INV
```

* **Zero PCI-DSS Raw Card Scope (`SEC-07`, `NEG-054`)**: Card entry occurs strictly in provider-hosted iframes/Elements; API request middleware rejects and scrubs any field matching raw PAN/CVV patterns.
* **Commercial SaaS vs. Tenant Event Payments**: Cleanly separated account routing—Tenant ticket revenues flow via **Stripe Connect** (or tenant-connected merchant credentials) supporting **0% platform ticket surcharge on paid tiers (`CON-04`)**, while SaaS subscription billing (`modules/billing`, Phase 26) charges tenants into the platform's own merchant account with real-time metered overage aggregation and dunning recovery.
* **Atomic Ledger Reconciliation**: Every payment capture, processor fee, tax liability, partial/full refund, payout, or chargeback writes balanced immutable debit/credit journal entries. Scheduled reconciliation workers compare provider settlement reports against `ledger_entries` daily and flag discrepancies to Super Admin ops.

---

## 10. External Service Integration Architecture (`Phases 22, 23, 27, 28`)

All outbound/inbound third-party integrations use the **Ports & Adapters** pattern with strict timeouts, exponential backoff retries, circuit breakers, and KMS-encrypted credential storage:

| Integration Category | Internal Port / Module | Primary / Reference Providers | Security & Boundary Controls |
| :--- | :--- | :--- | :--- |
| **Payments & Tax** | `PaymentProviderPort` / `TaxProviderPort` | Stripe Connect, PayPal, Stripe Tax / Avalara | HMAC webhook verification, idempotency keys, zero PAN storage, circuit breaker + reconciliation. |
| **AI & Embeddings** | `AiProviderPort` (`ai-gateway`) | Google Gemini, OpenAI, Anthropic, Regional ZDR | Zero-data-retention config, KMS BYOK decryption, token metering, PII redaction pre-call. |
| **Email (ESP)** | `EmailProviderPort` (`communications`) | Amazon SES / Postmark / Resend | Per-tenant DKIM/SPF/DMARC verification, bounce/complaint suppression webhooks, rate shaping. |
| **SMS & WhatsApp** | `MessagingProviderPort` (`communications`) | Twilio (A2P 10DLC), Meta WhatsApp Cloud API | Pre-approved templates, opt-in consent ledger check pre-send, stop-keyword auto-suppression. |
| **E-Signatures** | `ESignProviderPort` (`esignatures`) | Built-in Native Engine + DocuSign / Dropbox Sign | SHA-256 tamper-evident sealing, completion audit certificates, KMS-encrypted provider OAuth tokens. |
| **Identity / SSO** | `IdentityProviderPort` (`auth`) | Google OAuth2, Okta, Entra ID, Google Workspace | PKCE, CSRF state, DNS TXT domain ownership proof, SAML X.509 signature validation. |
| **Marketplace Connectors** | `ConnectorAdapterRegistry` (`integrations`) | Salesforce, HubSpot, Zoom, Teams, Slack, Google/M365, QuickBooks, Xero, Zapier/Make | KMS envelope-encrypted OAuth2 token vault (`P117`), auto-refresh locks, least-privilege scopes. |
| **Outbound Webhooks** | `WebhookDispatcher` (`webhooks`) | Any customer HTTPS endpoint | SSRF egress blocker (denies RFC1918, loopback, link-local `169.254.169.254`, re-validates redirects), HMAC-SHA256 + timestamp signature, 5× retry + DLQ + manual replay. |
| **Object Storage & AV** | `StoragePort` / `MalwareScanPort` | AWS S3 / Cloudflare R2 (MinIO local) + ClamAV | Pre-signed URLs, quarantine → clean bucket promotion, magic-byte validation, KMS AES-256. |
| **Observability / SIEM** | `OTLP Exporter` / Audit Sink | Grafana/Prometheus/Loki/Tempo, Sentry, SIEM | Scrubbed PII/secret fields in logs/spans, async buffered export so telemetry never blocks APIs. |

---

## 11. File Storage Architecture (`Phases 12, 15, 21, 27`)

* **Bucket Isolation & Prefix Strategy**:
  * **`uploads-quarantine` (Private)**: Target for all untrusted public form attachments and user uploads via short-lived (`≤5 min`) pre-signed `PUT` URLs enforcing `Content-Length-Range` and declared MIME type. Zero public read access.
  * **`tenant-assets-private` (Private, AES-256 KMS)**: Promoted clean attachments, generated tax invoices, e-signature contracts/audit certificates (WORM / Object Lock retention optional), async CSV/XLSX/PDF exports, and DSR privacy archives—all strictly prefixed **`tenants/{tenant_id}/{module}/{year}/{uuid}`** and served solely via short-lived signed `GET` URLs with **`Content-Disposition: attachment`** from an isolated non-cookie domain (`files.<domain>`) to eliminate stored XSS.
  * **`public-media-cdn` (CDN-Origin)**: Approved non-sensitive event cover banners, speaker avatars, brand logos, and website assets served via global CDN with immutable content-hash URLs.
* **Upload Verification Pipeline**: Pre-signed PUT completes → S3 Event / API finalize → `q:rendering` worker validates **magic bytes** (rejecting disguised executables — `EC-025`, `ERR-028`), strips unsafe metadata/SVG scripts, runs **ClamAV / managed malware scan**, marks DB `file_objects.scan_status = CLEAN | INFECTED`, and copies clean objects into `tenant-assets-private` (quarantining infected files immediately).

---

## 12. Multi-Layer Caching Strategy (`Redis + CDN + Browser`)

| Cache Layer | Data Cached | Key / Namespace Convention | TTL | Invalidation Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **Edge CDN (Cloudflare/CF)** | Static JS/CSS/fonts, public images, published Event Website SSR/ISR pages, public Form JSON schemas | `host + path + schema_version` | 5m–1y (immutable assets); 60s–5m SWR (pages) | On-demand surrogate-key purge on `event.published`, `site.published`, `form.published`. |
| **Redis — Security & Routing** | Custom Domain → `tenant_id` map, revoked JWT JTIs, active user RBAC permission sets, tenant lifecycle/entitlement snapshot | `t:{tenantId}:rbac:{userId}`, `dom:{hostname}` | 1–15 min | **Immediate explicit `DEL`/Pub-Sub invalidation** on role change, ACL edit, domain update, or tenant suspend (`≤1s` convergence). |
| **Redis — Hot Read-Through** | Published form ASTs, event agenda JSON, ticket catalog read view *(never checkout stock source-of-truth!)* | `t:{tenantId}:form:{id}:v{n}` | 5–30 min | Version-pinned keys (immutable published versions never need purge!) + explicit delete on unpublish. |
| **Redis — Atomic Ephemeral** | Live poll vote counters (`HINCRBY`), distributed rate limiters (token bucket / sliding window), idempotency-in-flight locks, checkout burst gatekeepers | `t:{tenantId}:poll:{id}`, `rl:{scope}:{key}` | Poll duration / window TTL | Periodic async flush to PostgreSQL (poll tallies); sliding expiration. |
| **Browser / PWA Local Cache** | TanStack Query server cache (memory), encrypted IndexedDB attendee QR manifest for Offline Check-In PWA | Scoped per active `tenantId` + `eventId` | Session / Event end | Cleared automatically on logout or tenant switch; delta-synced via `updated_since` cursor. |

> **Cache Integrity Rule**: Redis is **never** the sole authoritative source of truth for ticket inventory counts, payment states, or ledger balances—PostgreSQL transactions always perform the authoritative final check. Every Redis key holding tenant data **must** start with `t:{tenantId}:` (enforced by a shared `TenantRedisService` wrapper).

---

# PART V — INFRASTRUCTURE, DEPLOYMENT, SCALABILITY & OBSERVABILITY

## 13. Deployment Architecture & Environments (`Phases 05, 32`)

```mermaid
flowchart TB
    subgraph CI["CI/CD Pipeline (GitHub Actions / Automated Quality Gates)"]
        SRC["Monorepo (Git)"] --> BUILD["Lint · Typecheck · Unit · Integration · RLS Tests<br/>SBOM & Secret Scan · Docker Image Build & Sign"]
        BUILD --> REG["Container Registry (Signed Immutable Images)"]
    end

    subgraph Cloud["Production Cloud Region (Multi-AZ VPC — AWS / GCP Equivalent)"]
        subgraph EdgeZone["Edge & Public Subnet"]
            WAF["Global CDN + WAF + Bot Mgmt"]
            ALB["Load Balancer / Custom Domain Ingress<br/>(Automated ACME TLS 1.3)"]
        end

        subgraph AppZone["Private App Subnet (ECS Fargate / Kubernetes EKS/GKE)"]
            WEB_P["web-portal Pods (2+ AZs, HPA)"]
            WEB_PUB["web-public Pods (2+ AZs, HPA)"]
            API_P["api-core Pods (3+ AZs, HPA)"]
            WRK_C["worker-critical Pool (HPA)"]
            WRK_S["worker-standard / batch Pools (KEDA Queue HPA)"]
        end

        subgraph DataZone["Isolated Data Subnet (Zero Public IPs)"]
            PGB_P["PgBouncer Pooler"]
            PG_P[("PostgreSQL 16 Primary (Multi-AZ Sync Standby)")]
            PG_R[("PostgreSQL Read Replica(s)")]
            RED_P[("Redis 7 Multi-AZ (App + Queue Clusters)")]
        end

        KMS["Cloud KMS / Secrets Manager"]
        S3_P[("S3 Encrypted Buckets + Cross-Region Backup Vault")]
    end

    REG -->|"Blue/Green or Rolling + Auto-Rollback"| AppZone
    WAF --> ALB --> WEB_P & WEB_PUB & API_P
    API_P --> PGB_P
    WRK_C & WRK_S --> PGB_P
    PGB_P --> PG_P
    PG_P --> PG_R
    API_P -.-> PG_R
    WRK_S -.-> PG_R
    API_P & WRK_C & WRK_S <--> RED_P
    AppZone -.-> KMS
    AppZone -.-> S3_P
    PG_P -.->|"Continuous WAL + Daily Snapshots (RPO ≤5m)"| S3_P
```

### Environment Matrix
| Environment | Purpose | Topology | Data Policy |
| :--- | :--- | :--- | :--- |
| **`local` (Docker Compose)** | Developer parity (`P021`) | Next.js + NestJS + PostgreSQL 16 (`pgvector`) + Redis 7 + MinIO (S3) + Mailpit (SMTP) + ClamAV | Synthetic local seed fixtures only. |
| **`preview` (Ephemeral PR)** | Automated PR review & E2E | Lightweight containers + isolated test DB schema | Auto-destroyed on PR merge/close. |
| **`staging`** | Pre-prod QA, RLS tests, k6 load, webhook sandboxes | Production-mirrored Multi-AZ (smaller sizing), Stripe/Twilio/AI test keys | Strictly anonymized/synthetic data; **zero live prod PII**. |
| **`production`** | Commercial SaaS traffic | Multi-AZ HA, auto-scaling pools, automated backups + cross-region encrypted copy, strict IAM/KMS | Full encryption, RLS, immutable audits, PITR (`RPO ≤5m`, `RTO ≤30m`). |

### Automated Backup & Disaster Recovery (`NFR-02`, `P153`, `P163`)
* **PostgreSQL**: Continuous WAL archiving + automated point-in-time recovery (PITR) to cross-region immutable encrypted storage (**target `RPO ≤ 5 minutes`**) + automated Multi-AZ synchronous standby failover + tested restore runbooks (**target `RTO ≤ 30 minutes`**).
* **S3 Object Storage**: Versioning enabled + Cross-Region Replication (CRR) for `tenant-assets-private` (signed legal docs, invoices, uploads) + lifecycle archiving.
* **Redis**: AOF persistence on the BullMQ cluster (plus PostgreSQL `outbox_events` and `workflow_runs` allow full state recovery even if Redis is wiped completely!).

---

## 14. Horizontal Scaling Strategy (`NFR` §14, `PERF-01`–`PERF-10`)

| Bottleneck / Load Scenario | Target SLO | Scaling Mechanism |
| :--- | :--- | :--- |
| **Flash-Sale Ticket Launches** (`R-04`) | `≥1,000 req/s` checkout/hold · `0` oversells | Stateless API HPA + Redis burst waiting-room/rate limiter + PgBouncer transaction pooling + short-duration atomic row lock on `ticket_types` (`CHECK (sold_qty + held_qty <= capacity)`) + immediate async fulfillment via `q:critical`. |
| **Viral Forms & Live Polls** | `≥2,500 req/s` ingestion · `<0.1%` 5xx | CDN-cached immutable form schemas + stateless API ingestion writing strictly `form_submissions` + `outbox_events` (`≤400ms` p95), deferring CRM/PDF/email/workflow fan-out to workers; live poll tallies absorb spikes in Redis atomic hashes before batched DB flushes. |
| **Public Event Websites** | `TTFB ≤200ms` · `LCP ≤1.8s` | Next.js ISR/SSR cached at global CDN edge with surrogate-key invalidation on publish. |
| **10,000+ Custom Domains** | Automated TLS · Fast tenant routing | Wildcard/on-demand ACME TLS termination at edge (`Cloudflare for SaaS` or Caddy/Ingress controller) + Redis-cached `dom:{host} → tenant_id` lookup (`<1ms`). |
| **Heavy BI / Analytics & Exports** | `≤800ms` (100K rows) · `≤2.5s` (1M+) | Routed exclusively to **PostgreSQL Read Replicas**, pre-aggregated hourly/daily rollup tables (`analytics_rollups`), composite `(tenant_id, event_id, created_at)` indexes, and cursor-streamed async S3 exports for >10K rows. |
| **Background Worker Storms** (`R-08`) | `≤1.5s` trigger-to-step · Zero starvation | Split worker deployments by queue class (`critical`, `workflows`, `rendering`, `campaigns`, `batch`) scaled via **KEDA queue-depth autoscaling** with strict per-tenant concurrency caps. |
| **High-Volume Check-In Venues** | Online `≤200ms` · Offline `≤50ms` | Offline-first Staff PWA validates Ed25519/HMAC QR signatures completely locally in memory against encrypted IndexedDB manifest; delta sync batches queue cleanly on reconnect. |
| **Database Scale Evolution Path** | Multi-year growth without rewrite | Stage 1: Single Primary + 2 Read Replicas + Monthly Table Partitioning → Stage 2: Dedicated ClickHouse/OLAP replica for extreme BI if >100M events/mo → Stage 3: Enterprise Cell-Based Sharding (dedicated DB pool for largest Fortune 500 tenants or EU/US data residency pods). |

---

## 15. Monitoring & Observability Architecture (`NFR-06`, `P152`)

* **Unified Correlation Spine**: Every inbound HTTP request, WebSocket frame, Outbox event, BullMQ job, outbound webhook, and AI Gateway call carries **`correlation_id`**, **`tenant_id`** (never raw PII), and W3C **`traceparent`**.
* **Three Pillars (OpenTelemetry Vendor-Neutral Pipeline)**:
  1. **Distributed Tracing (OTel → Tempo / Jaeger / Datadog)**: End-to-end flamegraphs spanning `Browser → Next.js → NestJS API → Prisma/PG → Outbox → BullMQ → AI/Payment Provider`.
  2. **Metrics & Golden Signals (Prometheus → Grafana)**: Request rate/error/duration (RED), DB connection pool saturation & RLS errors, ticket hold contention, BullMQ queue lag & DLQ depth, AI TTFT / token spend / failover rate, webhook delivery success, and custom domain SSL expiry.
  3. **Structured Centralized Logging (Pino JSON → Loki / ELK / OpenSearch)**: Automatic PII/secret redaction middleware (zero passwords, tokens, raw PANs, or unmasked emails in logs).
* **Real-User Monitoring & Error Tracking**: Sentry (or equivalent) capturing frontend Web Vitals (`PERF-01`), PWA offline sync errors, and backend exceptions with release tags and source maps.
* **Alerting & SLO Burn Rates**: PagerDuty/Opsgenie multi-window alerts for 5xx error spike (`>0.5%`), DLQ growth, payment webhook lag, PG replication lag (`>10s`), SSL expiry (`<14d`), and any **RLS policy / cross-tenant violation attempt (`P0` immediate page)**.

---

# PART VI — TECHNOLOGY DECISION REGISTER & COST TRADE-OFFS

## 16. Technology Decision Register (TDR)

| TDR ID | Decision Area | Selected Choice | Key Alternatives Evaluated | Rationale & Trade-Offs | Cost / Ops Profile |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TDR-01** | **Backend Topology** | **NestJS Modular Monolith** (API + Worker roles from 1 codebase) | Distributed Microservices; Serverless Lambda-only | Enforces clean domain boundaries with zero network-hop latency, single ACID transactions (crucial for checkout + outbox + ledger), vastly lower DevOps overhead, and easy future extraction. *Trade-off*: requires CI boundary linting to prevent coupling. | **Low–Med** infra; highest team velocity |
| **TDR-02** | **Frontend Stack & Separation** | **Next.js (App Router) + React + TS + Tailwind + shadcn/ui + Radix + TanStack Query + RHF + Zod + React Flow + Zustand** | Vite SPA-only; Angular; Remix | Next.js delivers SEO-critical SSR/ISR Event Websites (`PERF-01`) alongside rich interactive SPAs for Form/Workflow Builders (`React Flow`) and PWA support; shadcn/ui + Radix guarantee accessible WCAG 2.2 AA primitives. *Note: Reconciles starter Vite template (`R-09`/`URR-001`) in Prompt 012 & Phase 05.* | **Low–Med** compute; CDN minimizes SSR load |
| **TDR-03** | **Backend Runtime & API** | **NestJS + TypeScript + REST (OpenAPI 3.1) + Socket.IO** | Express barebones; GraphQL; Go/Rust | NestJS provides enterprise DI, modular encapsulation, guards/interceptors (ideal for Tenant/RLS/RBAC pipeline), native OpenAPI generation, and shared TS contracts/AST packages with frontend. | **Low–Med** compute; single language across stack |
| **TDR-04** | **Primary Database & ORM** | **PostgreSQL 16+ + Prisma ORM + `FORCE RLS`** | MySQL; MongoDB; Firestore *(prohibited)* | ACID transactions, `FORCE RLS` defense-in-depth, `JSONB` for dynamic form schemas, `pgvector` for RAG, partitioning, and strict relational ledger constraints. Prisma delivers type-safe schema migrations. *Trade-off*: connection pooling (PgBouncer) required under high concurrency; Prisma needs `$transaction` wrapper for `SET LOCAL` RLS binding. | **Med** managed DB (scales vertically + read replicas) |
| **TDR-05** | **Vector / RAG Store** | **`pgvector` inside PostgreSQL** *(with `VectorStorePort` abstraction)* | Pinecone; Weaviate; Qdrant | Eliminates a second datastore, keeps RAG chunks strictly under PostgreSQL **`FORCE RLS`** with transactional delete consistency (`BR-041`), and saves early infra spend. *Trade-off*: HNSW memory tuning needed above ~5–10M vectors (port allows future Qdrant/managed switch). | **$0 extra base vendor** (included in PG compute/RAM) |
| **TDR-06** | **Background Jobs & Orchestration** | **BullMQ + Redis + PG Outbox** *(Temporal deferred)* | Temporal day-1; RabbitMQ; AWS SQS | BullMQ covers 95%+ of triggers, retries, DLQs, delays, and cron jobs with sub-second latency and zero extra JVM/Cassandra/DB cluster to operate. **Temporal** is evaluated only if ultra-long-lived (>30d) multi-service compensating sagas materialize post-launch. | **Low** (shares Redis HA); avoids ~$500–$2K/mo early Temporal ops |
| **TDR-07** | **Cache & Ephemeral State** | **Redis 7+ Cluster** *(separate cache vs. queue logical isolation)* | Memcached; DynamoDB | Atomic ops (`HINCRBY`, Lua token buckets), BullMQ requirement, Socket.IO adapter, sub-ms domain/RBAC caching. *Trade-off*: volatile without AOF, mitigated by PG Outbox recovery. | **Low–Med** managed Multi-AZ Redis |
| **TDR-08** | **File & Object Storage** | **S3-Compatible Storage (R2 or AWS S3)** + Global CDN | Storing blobs in PG; Local disk | Infinite durability, cheap storage, pre-signed direct uploads offload API bandwidth, zero egress fees on R2 option. | **Very Low** ($0.015–$0.023/GB-mo + egress/CDN) |
| **TDR-09** | **PDF & Badge Rendering** | **Isolated Headless Chromium / Playwright Pool in `worker-rendering`** (+ lightweight PDFKit for simple receipts) | External paid PDF API; Sync API rendering | Full HTML/CSS/Unicode/SVG/QR fidelity matching live builder previews with zero per-PDF vendor fees. Isolated in dedicated memory-capped worker pool so renders never OOM the core API. | **Low–Med** memory-tuned worker pods |
| **TDR-10** | **Search Engine** | **PostgreSQL FTS + `pg_trgm` + GIN Indexes (Stage 1)** behind `SearchPort` | OpenSearch / Elasticsearch day-1; Algolia | Keeps initial operational footprint lean and automatically enforces `FORCE RLS`. `SearchPort` supports seamless swap to OpenSearch/Meilisearch when cross-table full-text datasets exceed PG comfort thresholds. | **$0 extra base vendor** (Stage 1) |
| **TDR-11** | **AI Provider Strategy** | **Centralized Multi-Provider Gateway** (Gemini primary + OpenAI/Anthropic fallbacks) | Single-vendor hardcoding | Prevents vendor lock-in, survives `429`/`503` outages via automatic failover, optimizes COGS via tiered routing (Flash vs. Reasoning), enforces ZDR/BYOK & strict token metering. | **Variable COGS** — bounded by tenant quotas (`R-03`, `HY-04`) |
| **TDR-12** | **Observability** | **OpenTelemetry (OTLP)** vendor-neutral pipeline | Vendor-locked proprietary SDKs | Zero lock-in; swap freely between self-hosted Grafana Stack (Loki/Tempo/Prometheus) and Datadog/Honeycomb/New Relic via Collector config. | **Low** (Grafana Cloud/self-hosted) to **Med** (SaaS APM) |
| **TDR-13** | **Custom Domain TLS** | **Edge Wildcard/On-Demand ACME (`Cloudflare for SaaS` or Caddy Ingress)** | Manual per-domain cert provisioning | Scales seamlessly to 10,000+ tenant domains (`P075`) with automatic HTTP-01/TXT issuance & renewal and DDoS/WAF protection at the edge. | **Low** (often free up to 100 hostnames, ~$0.10/hostname/mo after) |

### Rough Monthly Infrastructure Cost Envelope (Illustrative Sizing Guide — `[ESTIMATE]`)
| Stage | Approx. Scale | Typical Managed Cloud Compute/DB/Cache/CDN/Obs | Variable Third-Party COGS |
| :--- | :--- | :--- | :--- |
| **Dev / Staging** | Internal engineering + QA | **~$250 – $650 / mo** | Test sandboxes / minimal AI tokens |
| **Early Commercial Launch** | ~50–250 active orgs, ≤100K events/mo | **~$1,200 – $3,000 / mo** *(Multi-AZ PG, Redis, 2–4 API/Web/Worker pods, CDN, S3, OTel)* | Driven by SMS/WA, ESP, AI tokens (covered by plan caps/metering) |
| **Growth / Enterprise Scale** | ~2,000–5,000 orgs, 1M+ submissions/mo, flash sales | **~$5,500 – $15,000 / mo** *(PG HA + Read Replicas, partitioned tables, dedicated KEDA worker pools, WAF/Custom Domains)* | Linearly protected by usage-based AI/SMS/storage metering (`BO-05`) |

*(Note: Eliminating premature microservices, Temporal, OpenSearch, and Pinecone at launch saves an estimated **$2,000–$6,000/month** in baseline cloud ops plus significant engineering maintenance overhead while preserving clean interface ports to introduce them strictly when load justifies it.)*

---

# PART VII — ARCHITECTURAL RISK REGISTER & GOVERNANCE

## 17. Architectural Risk Register

Traces and expands all relevant upstream risks (`R-01`–`R-18`, `URR-001`–`URR-014`) into concrete architectural mitigations:

| Risk ID | Category | Upstream Ref | Architectural Risk Description | Likelihood / Impact | Architectural Mitigation | Target Prompt(s) |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **AR-01** | **Runtime Mismatch** | `R-09`, `URR-001` | Starter repo uses Vite/React/Express while target architecture requires Next.js + NestJS + PostgreSQL/Prisma + Redis. | High / **Critical** | Formally ratify monorepo target stack in Prompt 012 and execute clean repository scaffolding in Phase 05 before feature implementation begins. | `P012`, `P019–022` |
| **AR-02** | **Cross-Tenant Data Leak** | `R-02`, `NFR-04` | Missing `WHERE tenant_id` filter, pooled DB connection bleed, unscoped Redis/S3/RAG query, or spoofed `X-Tenant-Id` header. | Med / **Critical** | Five-layer defense-in-depth: verified tenant resolver + `FORCE RLS` with `SET LOCAL` inside PgBouncer txn pooling + `TenantRedisService` prefixing + S3 prefixing + RLS-filtered `pgvector` + automated adversarial test suite (`0` leaks allowed). | `P032–033`, `P090`, `P157` |
| **AR-03** | **Modular Monolith Erosion** | `R-01` | Direct cross-module table joins or circular imports erode monolith into an unmaintainable "big ball of mud." | Med / High | Enforce `dependency-cruiser` CI rules prohibiting cross-module repository imports; permit only exported `*.facade.ts` and versioned Event-Bus events. | `P011`, `P019`, `P022` |
| **AR-04** | **Flash-Sale Overselling & Deadlocks** | `R-04`, `NFR-03` | Concurrent ticket checkouts create oversold capacity, duplicate charges, or PostgreSQL lock deadlocks. | High / **Critical** | Atomic conditional stock updates (`CHECK (sold_qty + held_qty <= capacity)`), sorted lock ordering, short txn timeouts, 15-min expiring holds + sweeper, idempotent payment intents & webhook dedupe table. | `P062`, `P065`, `P102`, `P159` |
| **AR-05** | **Outbox / Queue Failure & Loops** | `R-08`, `NFR-05` | Infinite recursive workflows or tenant campaign spikes starve critical QR/receipt queues or drop jobs silently. | Med / High | `hopDepth ≤ 5` hard limit, separate queue pools (`critical` vs `campaigns`/`batch`), per-tenant concurrency caps, transactional outbox durability, visible DLQ + replay UI. | `P080`, `P083`, `P151` |
| **AR-06** | **AI Cost Overruns & Unsafe Actions** | `R-03`, `URR-006` | Uncapped LLM calls erode gross margin; prompt injection causes data leak or unauthorized refunds/price tampering. | High / High | 100% traffic through centralized AI Gateway with hard budget caps (`402 ERR-055`), tiered model routing, PII redactor, strict RAG scope (`PUBLIC_EVENT` vs `INTERNAL`), and zero direct mutating financial tools (`BR-040`). | `P086–091`, `P096–098` |
| **AR-07** | **PgBouncer + Prisma RLS Pool Pitfall** | `TENANT-FR-003` | Using Prisma outside an interactive `$transaction` with PgBouncer transaction pooling can lose or leak `app.current_tenant_id`. | Med / **Critical** | Ban bare Prisma client usage in domain services via lint/DI; mandate `withTenantContext(tenantId, tx => ...)` Prisma extension running `SET LOCAL` on every query batch, verified via concurrency pool-reuse tests. | `P024`, `P033`, `P157` |
| **AR-08** | **SSRF, XSS & Upload Malware** | `SEC-06`, `SEC-08` | User-defined webhook URLs, PDF HTML templates, custom site embeds, or disguised `.exe` uploads compromise internal cloud metadata or end-users. | Med / **Critical** | Egress IP/DNS validator (blocking RFC1918/metadata IPs on every redirect hop), DOMPurify/strict CSP, non-`eval` formula AST, isolated `files.<domain>` download host with `attachment`, magic-byte + ClamAV quarantine pipeline. | `P050–051`, `P056`, `P074`, `P082`, `P107`, `P118`, `P135` |
| **AR-09** | **Offline Check-In Conflicts** | `R-06` | Venue Wi-Fi loss causes duplicate admissions across multiple gates or stale revoked QRs post-transfer. | Med / High | Cryptographically signed QR payloads (`token_version`), local encrypted IndexedDB cache, append-only `checkin_logs` conflict reconciliation flagging duplicate scans with prior gate/staff/time on sync. | `P070–071`, `P128–129` |
| **AR-10** | **Custom Domain / SSL Failures** | `R-15`, `URR-011` | Misconfigured customer DNS or ACME rate limits stall custom-domain launches or allow domain hijacking across tenants. | Med / Med | Mandatory DNS TXT ownership verification before claim, global unique DB constraint on verified hostname (`409 ERR-044`), managed edge SaaS TLS (`Cloudflare for SaaS`) for rate-limit-free scaling to 10K+ domains. | `P075` |
| **AR-11** | **Headless Chromium / Export OOM** | `PERF-08` | Concurrent heavy PDF/badge renders or 100K-row Excel exports exhaust RAM inside the main API process. | Med / High | Strictly isolate Chromium & streaming export jobs inside memory-capped `worker-rendering` / `worker-batch` containers—never execute inside `api-core`. | `P057`, `P107`, `P124` |
| **AR-12** | **External Provider Outages** | `URR-005..010` | Stripe, Gemini, Twilio, ESP, or E-Sign API downtime cascades into hung HTTP threads or dropped orders. | Med / High | Strict outbound timeouts, circuit breakers, AI multi-provider auto-failover, async queue decoupling for comms/webhooks/PDFs, and daily reconciliation sweeps. | `P087`, `P100–104`, `P113–114` |
| **AR-13** | **Migration Locking at Scale** | `NFR-08` | Blocking `ALTER TABLE` or non-concurrent index builds lock high-traffic event/submission tables during deployment. | Med / High | Strict Expand → Backfill → Contract workflow, `CREATE INDEX CONCURRENTLY`, CI migration safety linter, staging dry-run with realistic row counts. | `P025`, `P163` |

### 17.4 Criteria for Extracting a Microservice Later (Escape Hatch Policy)
A domain module may be extracted from the modular monolith **only** if **at least one** of the following triggers is empirically proven in telemetry:
1. **Extreme Independent Resource Profile** (e.g., Chromium PDF fleet or AI proxy saturating CPU/memory/connections differently from core API — first step is always running a separate `APP_ROLE` deployment from the same monorepo before splitting repos).
2. **Strict Regulatory / Hardware / Network Isolation** (e.g., Enterprise dedicated-VPC single-tenant AI/RAG or PCI enclave).
3. **Hyper-Scale Data Bottleneck** (e.g., Analytics ingestion exceeding PostgreSQL read-replica write/OLAP limits → extract Analytics sink to ClickHouse/OLAP while keeping PG authoritative).
4. **Organizational Team Topology** (>40–50 engineers facing sustained deploy contention across unrelated domains).

---

## 18. Prompt 010 Acceptance Criteria Verification Checklist

| # | Requirement / Deliverable | Status | Location in Document |
| ---: | :--- | :--- | :--- |
| 1 | Exact prompt number, title, phase & dependencies identified | Complete | Document Header |
| 2 | High-Level Architecture Document covering all 20 tasks | Complete | Parts I–VII (§1–§17) |
| 3 | System Context Diagram (C4 Level 1) | Complete | §1 (Mermaid + Actor Table) |
| 4 | Container Diagram (C4 Level 2) & independent FE/BE separation | Complete | §2 (Mermaid + Container Table) |
| 5 | Domain Architecture Diagram (Modular Monolith + all 38 FRS domains `A`–`AL` & 12 PRD groups) | Complete | §3 (Mermaid + Full Mapping Table) |
| 6 | API Communication, Auth Integration & Tenant Context Propagation | Complete | §4, §5 (Sequence Diagram + Pipeline) |
| 7 | Database Architecture (PostgreSQL 16+, Prisma, `FORCE RLS`, `pgvector`, partitioning — zero Firestore) | Complete | §6 |
| 8 | Background Jobs, Event-Driven Outbox & BullMQ vs. Temporal rationale | Complete | §7 (Mermaid) + TDR-06 |
| 9 | AI Model Gateway Placement & Safety Architecture | Complete | §8 (Mermaid) |
| 10 | Payment Integration, Webhooks & Double-Entry Ledger Architecture | Complete | §9 (Mermaid) |
| 11 | Integration Architecture, File Storage & Multi-Layer Caching | Complete | §10, §11, §12 |
| 12 | Infrastructure Overview, Deployment, Environments, Backup/DR & Horizontal Scaling Strategy | Complete | §13 (Mermaid), §14 |
| 13 | Monitoring & Observability Architecture (OTel, Traces, Metrics, Logs, Alerts) | Complete | §15 |
| 14 | Technology Decision Register (Trade-offs & Illustrative Costs) | Complete | §16 (TDR-01–TDR-13 + Cost Table) |
| 15 | Architectural Risk Register & Microservice Escape Hatch Criteria | Complete | §17 (`AR-01`–`AR-13` + §17.4) |
| 16 | No unnecessary microservices; PostgreSQL preserved; zero application code written | Verified | Spec-only deliverable (`src/`, `package.json` untouched) |
| 17 | Saved to `docs/architecture/10_HIGH_LEVEL_ARCHITECTURE.md`, tracker updated, paused for approval | Complete | `docs/architecture/10_HIGH_LEVEL_ARCHITECTURE.md` & `docs/PROJECT_STATUS.md` |
