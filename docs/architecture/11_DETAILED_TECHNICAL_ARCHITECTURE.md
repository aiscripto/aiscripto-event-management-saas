# PROMPT 011 — Detailed Technical Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-011-DETAILED-TECHNICAL-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 011` |
| **Prompt Title** | Detailed Technical Architecture |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Authoring Role** | Principal Software Architect, Enterprise SaaS Architect, Cloud Solutions Architect & Technical Architecture Lead |
| **Document Version** | `1.0.0` (Implementation-Ready Technical Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 001` (`docs/product/01_PRODUCT_VISION.md`), `PROMPT 006` (`docs/product/06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 007` (`docs/requirements/07_FUNCTIONAL_REQUIREMENTS.md`), `PROMPT 009` (`docs/requirements/09_ACCEPTANCE_AND_TRACEABILITY.md`), `PROMPT 010` (`docs/architecture/10_HIGH_LEVEL_ARCHITECTURE.md`) |
| **Companion Artifacts** | [`docs/architecture/adr/`](./adr/README.md) (`ADR-001` through `ADR-013`) |
| **Downstream Consumers** | `PROMPT 012` (Technology Decisions & `R-09` Ratification), `PROMPT 013` (API Strategy), `PROMPT 014` (Scalability), `PROMPT 015–018` (UI/UX), `PROMPT 019–025` (Infra, Monorepo, Docker, CI & PostgreSQL/Prisma Schema), `PROMPT 026–168` (Implementation, QA, Deployment & Audit) |
| **Functional Benchmark** | Jotform (functional breadth for forms, logic, workflows, docs, payments & integrations — zero visual/brand copying) |
| **Implementation Status** | **TECHNICAL ARCHITECTURE SPECIFICATION ONLY — `0 / 160` FRs implemented; no application code modified** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Workspace Reconciliation Disclosures**:
> 1. *Prompt Title Reconciliation*: `docs/PROJECT_STATUS.md` previously listed a short placeholder label (`Domain Boundaries`) for `PROMPT 011`. Per the authoritative prompt issued by the user, this deliverable fulfills **PROMPT 011 — Detailed Technical Architecture** (Phase 03, Batch 02), which includes complete domain boundaries plus full application, backend, data, infrastructure, scaling, Mermaid diagrams, and ADR specifications.
> 2. *Runtime Alignment (`R-09` / `URR-001`)*: The current workspace root contains a starter Vite/React/Express template (`package.json`, `vite.config.ts`, `src/`). This specification preserves the approved target production architecture from `DOC-001` and `DOC-010` (**Next.js App Router + NestJS Modular Monolith + PostgreSQL 16+ / Prisma / `FORCE RLS` / `pgvector` + Redis 7+ / BullMQ + S3-Compatible Storage + OpenTelemetry**). Formal ratification of the monorepo transition occurs in **`PROMPT 012`** and execution begins in **Phase 05 (`P019–022`)**. Zero starter code files have been modified in this prompt.
> 3. *Schema Boundary*: Per prompt rules, this document defines data architecture, entity ownership, lifecycles, and transaction boundaries—**not** the complete SQL DDL or Prisma schema (`Phase 06: P023–025`).

---

# 1. Architecture Overview

This platform is an **original, commercial, enterprise-grade, multi-tenant Event Management, Advanced Form Builder, Workflow Automation, AI, Commerce & CRM SaaS** engineered across **38 functional domains (`A`–`AL`)**, **160 functional requirements**, **33 development phases**, and **168 implementation prompts**.

### 1.1 Complete Application Architecture
The system follows a **decoupled three-tier topology** backed by a **single modular monolith backend codebase** deployed into specialized stateless API and background worker roles:

| Architectural Layer | Target Technology & Pattern | Core Responsibility | Key Guarantees |
| :--- | :--- | :--- | :--- |
| **Edge & Ingress** | Global CDN + WAF + Bot Protection + Automated ACME Custom Hostnames (`Cloudflare for SaaS` / Caddy fallback) | TLS 1.3 termination, custom-domain routing (10,000+ domains), DDoS mitigation, cached static/ISR delivery, edge rate limits | `PERF-01` TTFB `≤200ms`, zero customer cert ops |
| **Frontend Applications** | Three independently deployable Next.js (App Router, React 19, TypeScript, Tailwind, shadcn/ui, Radix) apps + shared pure TS packages | Role-isolated UIs (`web-portal`, `web-public`, `web-pwa`; optional isolated `web-admin` origin) | Zero backend coupling, WCAG 2.2 AA, logic parity |
| **Backend API Tier** | NestJS Modular Monolith (`APP_ROLE=api`) — REST OpenAPI 3.1, SSE streaming, Socket.IO WebSockets | Zero-trust request pipeline, all 29 domain modules, webhook ingress, synchronous cross-module facades | Stateless HPA, strict CI module boundaries |
| **Worker & Event Tier** | Same NestJS codebase (`APP_ROLE=worker-*`) + PostgreSQL Transactional Outbox + Redis BullMQ | Async choreography, DAG workflow runs, PDF/badge rendering, AV scans, bulk comms, RAG indexing, BI exports | `NFR-05` zero silent job loss, per-tenant fairness |
| **Data, Cache & Storage** | PostgreSQL 16+ (Prisma, `FORCE RLS`, `pgvector`, FTS) + PgBouncer + Dual Redis 7+ pools + 3-Bucket S3 + CDN | Single ACID source of record, cache/rate limits/queues, quarantined uploads, immutable legal vaults | `RPO ≤5m`, `RTO ≤30m`, zero cross-tenant leaks |
| **AI & External Services** | Ports & Adapters (`ai-gateway`, `PaymentProviderPort`, `Email/MessagingPort`, `ESignPort`, `IdentityProviderPort`, `ConnectorRegistry`) | Multi-provider LLM failover, Stripe Connect/PayPal, Tax, ESP/SMS/WA, SAML/OIDC, SaaS marketplace | Zero vendor SDK leakage, circuit breakers, KMS secrets |
| **Observability & Compliance** | OpenTelemetry (OTLP) → Tempo/Prometheus/Loki + Sentry + PostgreSQL append-only hash-chained audit logs | Distributed tracing, golden-signal alerts, PII-scrubbed structured logs, tamper-evident compliance evidence | Vendor-neutral telemetry, `P0` RLS alert paging |

### 1.2 Frontend Architecture (`apps/web-*` + Shared Packages)
* **Rendering Strategy by Surface**:
  * **SSR / ISR + Edge Cache (`web-public`)**: Public Event Websites (`PERF-01`: LCP `≤1.8s`, CLS `≤0.1`, INP `≤200ms`, `Schema.org/Event` JSON-LD) and Public Form Renderer (`PERF-02`: interactive `≤1.2s` p95). Invalidated on publish via surrogate keys.
  * **Client-Heavy Authenticated SPA inside Next.js App Router (`web-portal`)**: Interactive studios (Drag-and-Drop Form Builder, Website Block Editor, React Flow Workflow DAG Designer, Document/Badge Builder, Custom Report Builder).
  * **Offline-First Progressive Web App (`web-pwa`)**: Workbox Service Worker app shell + WebRTC QR camera scanner + **AES-GCM encrypted IndexedDB** attendee manifest cache (`PERF-05`: `≤50ms` offline validation) + delta-sync queue.
* **State Management Discipline**:
  * **Server State**: `TanStack Query v5` (keyed by `[tenantId, workspaceId, resource, ...params]`; entire cache wiped immediately on logout or tenant switch).
  * **Local Canvas / Studio State**: `Zustand` (with immer undo/redo stacks for Form, Website, and Workflow builders).
  * **Form Inputs & Validation**: `React Hook Form` + `Zod` (shared from `@repo/contracts` and `@repo/form-engine`).
* **Shared Pure Workspace Packages**:
  * `@repo/ui`: Design tokens, Radix/shadcn accessible primitives (WCAG 2.2 AA), layout shells, data tables.
  * `@repo/form-engine`: Zero-dependency deterministic AST validator, conditional logic evaluator, non-`eval` formula calculator, Kahn topological cycle detector—imported by **both** frontend and backend for 100% logic parity (`AC-029`, `AC-030`).
  * `@repo/pricing-math`: Integer minor-unit currency, discount, promo stacking, and tax rounding engine.
  * `@repo/qr-crypto`: Shared QR payload verification helper (Ed25519/HMAC verification for offline Check-In PWA using event public keys).
  * `@repo/api-client`: Auto-generated OpenAPI 3.1 typed SDK + Zod response parsers; CI fails on uncommitted contract drift.
* **Frontend Security Controls**: Strict CSP headers per app, `DOMPurify` for rich text/embeds, zero raw JWTs in `localStorage` (access token kept in memory; refresh token strictly in `HttpOnly; Secure; SameSite=Lax` cookie), CSRF origin checks on cookie endpoints, and isolated cookie-less `files.<domain>` download host.

### 1.3 Backend Architecture (Summary — Detailed in §3)
* **Framework**: NestJS + TypeScript (Fastify adapter preferred for raw throughput and plugin hooks; Express adapter supported if middleware compatibility demands—ratified in `PROMPT 012`).
* **Architecture Style**: **Strictly Modularized Monolith** (`ADR-001`). 29 encapsulated domain modules covering all 38 FRS domains (`A`–`AL`).
* **Request Pipeline Order** (binding on every protected route):
  1. `CorrelationId` & W3C `traceparent` extraction / generation
  2. Security headers, strict JSON body size limit & raw-body capture (webhook routes only)
  3. Edge/Redis distributed rate limiter (`rl:{scope}:{key}`)
  4. **PAN/CVV scrubbing validator** (rejects raw card fields globally — `NEG-054`)
  5. **Authentication Guard** (JWT `EdDSA`/`RS256` verification OR SHA-256 API Key lookup OR public-route token/CAPTCHA check)
  6. **Tenant Context Resolver** (JWT `active_tenant_id` membership check, API key owner, or verified custom domain — **never** blind `X-Tenant-Id` trust)
  7. **Tenant Lifecycle & Entitlement Guard** (blocks `SUSPENDED` mutations `403 ERR-008`, checks plan feature flags & soft-grace quotas `BR-006`)
  8. **Default-Deny RBAC + Workspace + Resource ACL Guard** (`<domain>:<resource>:<action>`, PII masking flag injected into context)
  9. **Zod / DTO Input Validation Pipe** (strips unknown mass-assignment fields — `NEG-030`)
  10. **`withTenantContext()` Interceptor** (`BEGIN` → `SET LOCAL app.current_tenant_id`, `app.current_user_id` → Handler → `outbox_events` insert → `COMMIT`)
  11. **RFC 7807 Exception Filter & PII-Redacted Structured Logger**

### 1.4 Database Architecture (Summary — Detailed in §4)
* **Engine**: Managed **PostgreSQL 16+** HA with `pgvector`, `pg_trgm`, `citext`, and `pgcrypto` extensions via **Prisma ORM** (`ADR-002`). **Zero Firestore/NoSQL substitution (`CON-02`).**
* **Pooling**: **PgBouncer in Transaction Pooling Mode** across all API and worker pods.
* **Isolation**: Mandatory **`FORCE ROW LEVEL SECURITY`** on 100% of tenant-owned tables running under non-superuser, `NOBYPASSRLS` role (`app_runtime`) using transaction-scoped `SET LOCAL` (`ADR-003`).
* **Read Scaling**: Streaming Read Replicas serve heavy Analytics/BI dashboards, custom reports, and 100K+ async exports.
* **Integrity**: Check constraints (`sold_qty + held_qty <= capacity`), balanced double-entry ledger triggers, append-only immutable triggers on audit/ledger/invoice/form-version/check-in tables, and monthly declarative partitioning on high-growth append tables.

### 1.5 Authentication Architecture (`ADR-008`, Phase 07)
* **Human Login**: Argon2id password hashing + mandatory 24h email verification + breached-password screening + progressive brute-force lockout (5 fails/15m → `423 ERR-002`).
* **Tokens**: Access JWT (`≤15 min` TTL, `EdDSA`/`RS256`, rotating JWKS, kept in client memory) + opaque 256-bit rotating Refresh Token in `HttpOnly; Secure; SameSite=Lax` cookie stored as SHA-256 hash in `auth_sessions` with `family_id` replay detection (`5s` multi-tab grace window).
* **MFA & Passkeys**: RFC 6238 TOTP (KMS-encrypted), WebAuthn/FIDO2 passkeys, 10 hashed single-use recovery codes. Mandatory for Super Admins (`BR-004`) and optionally enforced per Enterprise Org.
* **Federated SSO**: Google OAuth2 (PKCE + browser-bound CSRF `state`, verified email required before linking) + Enterprise **SAML 2.0 & OIDC SSO** (Okta, Entra ID, Google Workspace) with DNS TXT domain ownership proof, dual X.509 rollover certs, JIT provisioning, and group-to-role mapping.
* **Machine / Device Auth**: Prefix-routed scoped API keys (`sk_live_*` / `sk_test_*`, SHA-256 hashed in PG, optional IP allowlist CIDR), OAuth2 Client Credentials for Marketplace apps, and event-pinned Check-In PWA staff tokens.

### 1.6 Multi-Tenant Architecture (`ADR-003`, Phase 08–09)
* **Data Model**: Shared Database + Shared Schema (`tenant_id UUID NOT NULL` leading column in composite indexes) for commercial plans, with a 3-level organizational hierarchy inside each tenant: **`Tenant → Organization → Department (≤3 levels, cycle-checked) → Workspace`**.
* **Five-Layer Defense-in-Depth**: (1) Verified Edge/Domain Resolution, (2) Auth/Lifecycle `AsyncLocalStorage` Context, (3) Default-Deny RBAC + Workspace + `resource_acls`, (4) PostgreSQL `FORCE RLS` (`SET LOCAL`), (5) Namespaced Redis (`t:{tid}:`), S3 (`tenants/{tid}/`), Search filter injection, BullMQ payload validation, and RLS-filtered `pgvector` embeddings.
* **Lifecycle & Soft-Grace Quotas**: `PROVISIONING → TRIAL → ACTIVE → PAST_DUE_GRACE → SUSPENDED → SCHEDULED_DELETION (30d) → PURGED` (honoring Legal Holds). Progressive quota alerts at `80% / 95% / 100%`; live public checkouts/form submissions enjoy a soft-grace buffer (`BR-006`, `CON-04`) while admin resource expansion above hard caps returns `402 ERR-010`.

### 1.7 Integration Architecture (`ADR-007`, `ADR-009`, `ADR-011`)
* **Strict Ports & Adapters**: Zero third-party vendor SDKs imported directly into domain business services. Every external integration implements a typed port in `apps/api/src/infrastructure/ports/`: `PaymentProviderPort`, `TaxProviderPort`, `AiProviderPort`, `EmailProviderPort`, `MessagingProviderPort`, `ESignProviderPort`, `IdentityProviderPort`, `StoragePort`, `MalwareScanPort`, `PdfRendererPort`, `SearchPort`, `VectorStorePort`, `DomainTlsPort`, and `ConnectorAdapterRegistry`.
* **Resilience & Safety**: Explicit per-call timeouts, exponential backoff + jitter retries, per-provider circuit breakers (`opossum` or custom state machine), KMS envelope-encrypted OAuth2 credential vault (`P117`), raw-body HMAC inbound webhook verification + dedupe tables, and **SSRF egress IP/DNS blocking** on all customer-defined webhook/HTTP URLs (denies RFC1918, loopback, link-local `169.254.169.254`, and re-validates every redirect hop — `NEG-047`).

### 1.8 AI Architecture (`ADR-006`, Phases 18–19 & 24)
* **Single Entry Point**: All 8 specialized AI Assistants (`P092–099`), AI workflow nodes (`P082`), and AI Business Insights (`P125`) call exclusively through **`modules/ai-gateway`**. Direct LLM SDK imports outside this module fail CI lint (`BR-039`).
* **7-Stage Control Plane**: (1) Entitlement & Monthly USD/Token Budget Gate (`402 ERR-055`), (2) Input Guardrails & PII Redaction (`422 ERR-057`), (3) SemVer Prompt Registry (`PROD` instant rollback), (4) RLS-Scoped `pgvector` RAG Retriever (`PUBLIC_EVENT` vs. `INTERNAL`), (5) Multi-Provider Router & Circuit Breaker (Gemini primary → OpenAI / Anthropic / Regional ZDR & BYOK), (6) Typed JSON-Schema Tool Registry (read-only + draft creators + semantic BI AST — **zero** unilateral payment/refund/inventory/e-sign mutations, `BR-040`), (7) Immutable `ai_usage_ledger` metering (reconciled within `±1%`).
* **Streaming**: HTTP/2 Server-Sent Events (SSE) with token accounting finalized on stream completion or abort.

### 1.9 Background Processing Architecture (`ADR-005`, Phase 17 & 30)
* **Reliable Choreography**: ACID **Transactional Outbox (`outbox_events`)** → Relay Worker (`FOR UPDATE SKIP LOCKED` + `LISTEN/NOTIFY`) → **Five Priority-Isolated BullMQ Queues** (`q:critical`, `q:workflows`, `q:rendering`, `q:campaigns`, `q:batch`) backed by dedicated `noeviction` AOF Redis (`redis-queue`).
* **Safety & Fairness**: Standard event envelope with `idempotencyKey`, `correlationId`, `causationId`, `tenantId`, and `hopDepth ≤ 5` infinite-loop breaker (`ERR-050`). Per-tenant active concurrency semaphores prevent noisy-neighbor starvation (`R-08`). Failed jobs retry 5× with exponential backoff + jitter before entering visible PostgreSQL `workflow_dlq_entries` with one-click single/bulk replay (`AC-063`).
* **Temporal Escape Hatch**: Deferred behind `WorkflowOrchestratorPort`; adopted only if >30-day multi-service compensating sagas materialize post-launch.

### 1.10 File and Media Storage Architecture (`ADR-009`, Phases 12, 15, 21, 27)
* **3-Bucket Isolation**: `uploads-quarantine` (private, pre-signed PUT `≤5 min`, 7d auto-expiry) → async magic-byte + SVG sanitization + ClamAV malware scan (`q:rendering`) → `tenant-assets-private` (KMS AES-256, versioned, CRR, optional WORM Object Lock, `tenants/{tid}/{module}/{year}/{uuid}`) OR `public-media-cdn` (CDN-cached immutable content-hash keys for approved public event media).
* **Zero Stored-XSS Downloads**: Private attachments and generated PDFs download solely via short-lived (`≤5 min`) signed `GET` URLs on isolated cookie-less `files.<domain>` with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.

### 1.11 Analytics Architecture (Phase 24 & 30)
* **Collection Pipeline**: Lightweight non-blocking telemetry endpoints and domain outbox events (`event.published`, `form.viewed`, `form.field_interacted`, `form.submitted`, `checkout.started`, `order.confirmed`, `checkin.recorded`, `email.opened/clicked`, `workflow.completed`) batch-insert into partitioned `analytics_events`.
* **Aggregation & Query Routing**: Scheduled `worker-batch` jobs maintain hourly/daily materialized rollups (`analytics_rollups`, `analytics_form_field_stats`). Dashboards, custom report builder, and AI BI Semantic AST queries execute **exclusively against PostgreSQL Read Replicas** (`PERF-07`: `≤800ms` on 100K rows; `≤2.5s` on 1M+).
* **Exports & Scheduling**: Exports `≤10,000` rows stream synchronously with RBAC PII masking; exports `>10,000` rows run asynchronously on `worker-batch`, write streamed CSV/XLSX/PDF to `tenant-assets-private`, and email signed `files.<domain>` download links.
* **Future OLAP Path**: When raw telemetry exceeds `>100M events/mo`, replace the rollup sink behind `AnalyticsQueryPort` with ClickHouse/OLAP without changing producers or dashboards.

---

# 2. Application Architecture (14 Module & Surface Boundaries)

Every user-facing surface and major functional application module has an explicit boundary, origin/route, state ownership, and forbidden coupling rule.

| # | Application Surface / Module | Deployment Host / Route | Owning Frontend App | Primary Backend Module(s) | Core Responsibility | Strict Boundary / What It Does NOT Own |
| ---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Public Website** *(Marketing + Tenant Event Microsites)* | `www.<platform>` (marketing) & `*.events.<domain>` / custom domains | `apps/web-public` *(SSR/ISR + CDN)* | `modules/websites`, `modules/events` (public read DTOs) | SEO-optimized platform landing pages and tenant-branded white-label event microsites with OpenGraph, JSON-LD, sitemap, and embedded registration/ticket widgets (`PERF-01`). | Does not execute authoring mutations, admin auth flows, or direct DB writes. Zero heavy builder bundles (`React Flow`). |
| **2** | **Authentication Application** | `auth.<domain>` or `/auth/*` routes on `web-portal` | `apps/web-portal` *(isolated auth route group)* | `modules/auth`, `modules/tenancy` (provisioning trigger) | Registration, email verification, credential login, MFA (TOTP/WebAuthn/recovery), Google OAuth, SAML 2.0/OIDC SSO discovery & ACS callbacks, password recovery, invite acceptance, session manager. | Does not own org roles UI, billing, or domain authorization policies beyond issuing verified identity/token claims. |
| **3** | **Organization Dashboard** | `app.<domain>/o/:orgSlug/*` | `apps/web-portal` | `modules/organization`, `modules/tenancy`, `modules/billing`, `modules/security-privacy` | Org/Department/Workspace tree switcher, member roster, invitations, custom role composer, resource ACL sharing, quota/usage dashboard, org audit logs, security/SSO/DSR console, subscription billing portal. | Does not embed domain-specific event/form editing engines; supplies shell, navigation, workspace scope & permission context. |
| **4** | **Event Management Module** | `app.<domain>/w/:wsId/events/*` + `/api/v1/events/*` | `apps/web-portal` | `modules/events` (`D: EVENT`) | Event CRUD & lifecycle state machine, multi-format (`IN_PERSON`/`VIRTUAL`/`HYBRID`), tracks, sessions, speakers, venues, reusable templates, event team collaborators, `.ics` feeds, publishing & public Event API. | Does not process payments, issue QR tickets, or render microsite blocks directly—exposes metadata & consumes `event.*` contracts. |
| **5** | **Form Builder** | `app.<domain>/w/:wsId/forms/:id/edit` + `/api/v1/forms/*` | `apps/web-portal` *(Zustand canvas)* | `modules/forms` (`E: FORM`), `modules/surveys` (`G: SURVEY` authoring) | Drag-and-drop Classic & Conversational studio, 35+ field library, property inspector, CRM mappings, IF/AND/OR logic builder, non-`eval` formula engine, WCAG checker, draft optimistic locks, immutable version publishing, embed/QR generation. | Does not execute public submission persistence or high-volume anonymous rendering traffic. Shares pure `@repo/form-engine` AST with renderer. |
| **6** | **Form Renderer** | `forms.<domain>/f/:slug`, custom domain embed, `/public/v1/forms/*` | `apps/web-public` *(edge-cached)* | `modules/submissions` (`F: SUBM`), `modules/surveys` (runtime poll/quiz) | High-speed public Classic/Conversational rendering (`PERF-02`), Save-and-Continue drafts, CAPTCHA, pre-signed S3 quarantine uploads, server-authoritative re-validation & formula recalculation, idempotent submission persistence, live polls & timed quiz grading (answer keys stripped). | Never mutates published form schema snapshots; never returns quiz answer keys before grading; never trusts client-calculated totals. |
| **7** | **Registration and Ticketing** | `*.events.<domain>/register`, `app.<domain>/.../tickets` + `/api/v1/ticketing/*`, `/public/v1/checkout/*` | `web-public` (checkout) + `web-portal` (catalog) + `web-pwa` (wallet) | `modules/ticketing` (`H: TICKET`) | Ticket tiers, atomic inventory holds (`CHECK` + `FOR UPDATE`), Early-Bird/group discounts, promo codes, waitlist FIFO claims, checkout orchestration, cryptographic QR issuance (`token_version`), transfers, cancellations & refund requests. | Does not store raw PAN/CVV, talk directly to Stripe SDK, or post raw SQL ledger entries—delegates via `PaymentFacade` & `LedgerFacade`. |
| **8** | **Attendee Management** | `app.<domain>/.../attendees/*`, `m.<domain>` (Attendee PWA), `checkin.<domain>` (Staff PWA) | `web-portal` (roster/badges) + `apps/web-pwa` (mobile/offline) | `modules/attendees` (`I: ATTEND`), `modules/mobile-sync` (`AC`, `AD`) | Unified attendee profiles linked to CRM, dynamic segmentation, online/offline QR scanning & validation, append-only check-in/undo logs, 300 DPI badge template & batch printing, breakout session attendance, digital QR wallet, encrypted IndexedDB delta sync & push alerts. | Does not manage global marketing email campaigns or financial ledger adjustments; emits `attendee.checked_in` / `session.attended` events. |
| **9** | **Website Builder** | `app.<domain>/w/:wsId/sites/:id/edit` + `/api/v1/sites/*` | `apps/web-portal` *(block canvas)* | `modules/websites` (`J: SITE`) | Multi-page drag-and-drop event site editor, live data-bound blocks (agenda/speakers/tickets), brand theme kits, DNS TXT custom domain claiming & ACME TLS orchestration, SEO/OpenGraph/sitemap editor, signed draft preview tokens, CDN surrogate-key publish purge. | Does not serve public visitor traffic directly (`web-public` renders cached published JSON snapshots) or allow unsanitized script injection. |
| **10** | **Workflow Engine** | `app.<domain>/w/:wsId/workflows/*`, `/approvals` + `/api/v1/workflows/*` | `apps/web-portal` *(React Flow)* | `modules/workflows` (`K: WORKFLOW`), `modules/approvals` (`L: APPROVAL`) | Visual DAG designer with Kahn cycle detection, Event-Bus/cron/webhook triggers, `IF/SWITCH/WAIT/SPLIT/JOIN` runtime, action runners (Email/SMS/WA/Doc/CRM/HTTP/AI), single/sequential/quorum human approvals with SLA escalations & OOO delegation, DLQ inspection & replay. | Does not directly execute mutating SQL inside sibling modules' tables—invokes exported facades or ports with originating `tenant_id` & `hopDepth ≤ 5`. |
| **11** | **AI Services** | `app.<domain>/.../ai/*`, embedded copilots, `/api/v1/ai/*/stream`, `/public/v1/ai/*/stream` | `web-portal` + `web-public` (reg/support widget) + `web-pwa` | `modules/ai-gateway` (`M: AI`), `modules/ai-assistants` (`N–R`) | Centralized LLM gateway, multi-provider failover, SemVer prompt registry, token/USD metering & budget caps, RLS-scoped `pgvector` RAG knowledge bases, tool registry & guardrails, eval harness, and all **8 specialized AI assistants** + AI Business Insights. | **Strictly forbidden** from importing vendor SDKs outside `ai-gateway`, issuing raw SQL, reading foreign/internal RAG chunks, or executing unilateral payments/refunds/e-signs (`BR-040`). |
| **12** | **Payment Services** | `app.<domain>/.../finance/*`, `/hooks/v1/:provider`, checkout hosted elements | `web-portal` (finance/billing) + `web-public` (hosted checkout element) | `modules/payments` (`S`), `modules/ledger` (`T`), `modules/billing` (`AE`) | Pluggable `PaymentProviderPort` (Stripe Connect / PayPal / Adyen), payment intents, tax calculation (`TaxProviderPort`), raw-body HMAC idempotent webhooks, full/partial refunds, reconciliation, sequential invoices, balanced double-entry ledger, SaaS subscription plans/metering/dunning. | Never accepts/stores raw PAN/CVV (`NEG-054`). Strictly separates tenant event payouts (Connect) from SaaS platform subscription revenue. |
| **13** | **Reporting and Analytics** | `app.<domain>/w/:wsId/analytics/*`, `/reports/*` + `/api/v1/analytics/*` | `apps/web-portal` *(charts/builder)* | `modules/analytics` (`AB: ANALYTICS`), `modules/ai-assistants` (`AIBIZ` semantic BI) | Telemetry collector, pre-built Event/Registration/Form/Survey/Revenue dashboards, visual custom report builder, scheduled report delivery, streaming CSV/XLSX/PDF exports, AI anomaly/sentiment insights. | Never executes heavy BI joins or 100K+ exports on the OLTP primary DB (routed exclusively to Read Replicas + `worker-batch`) and always enforces `pii:read_unmasked`. |
| **14** | **Platform Administration** | `admin.<domain>/*` *(separate CSP + hardware MFA + VPN/IP allowlist option)* | `apps/web-portal` *(isolated build target `apps/web-admin` optional)* | `modules/platform-admin` (`AI: ADMIN`), `platform/observability-ops` | Global tenant directory & health metrics, audited time-bounded impersonation (ticket reason + WebAuthn MFA), abuse/spam suspension, plan/quota overrides, tier/tenant feature flags, global platform config, incident ops console. | Completely unreachable from tenant JWTs (`NEG-060`); every cross-tenant action writes immutable SIEM-alerted `security_audit_logs`. |

*(Complementary backend modules — **Documents & E-Signatures** `U/V`, **CRM** `W`, **Communications** `X/Y`, **Integration Marketplace & Webhooks** `Z/AA`, **Developer Portal** `AH` — integrate directly alongside these 14 surfaces and are detailed in §3.2.)*

---

# 3. Backend Architecture

### 3.1 Modular Monolith Decision & Justification (`ADR-001`)
The backend is engineered as a **single NestJS Modular Monolith codebase** (`apps/api`) deployed across multiple isolated runtime roles (`APP_ROLE`). **Zero microservices are introduced in Phases 01–32** because:
1. **ACID Integrity Across Domains**: Checkout + inventory hold + promo increment + order + double-entry ledger + `outbox_events` insert execute in one local PostgreSQL transaction—eliminating fragile distributed 2PC/sagas.
2. **Unified Security & RLS Context**: One `AsyncLocalStorage` + `withTenantContext()` pipeline enforces Auth, Tenant, Entitlement, RBAC, and PostgreSQL `FORCE RLS` uniformly with zero cross-service token-translation drift.
3. **Operational & Cost Efficiency**: Saves an estimated `$2,000–$6,000+/mo` in premature mesh, orchestration, and duplicated DB hosting while maximizing engineering velocity across 168 prompts.
4. **Clean Escape Hatch**: Strict facade boundaries and `APP_ROLE` multi-role execution allow extracting any bottleneck module (e.g., AI proxy, PDF fleet, OLAP analytics) later without rewriting business logic (see `DOC-010` §17.4 & `ADR-001`).

### 3.2 Target Backend Directory Layout (`apps/api/src/`)
```text
apps/api/src/
├── main.ts                          # Bootstraps APP_ROLE=api (HTTP/SSE/WSS)
├── worker.ts                        # Bootstraps APP_ROLE=worker-{critical|workflows|rendering|campaigns|batch}
├── app.module.ts                    # Root composition per APP_ROLE
├── common/                          # Shared Kernel (zero domain logic, zero circular deps)
│   ├── context/                     # AsyncLocalStorage TenantContext & CorrelationId
│   ├── errors/                      # DomainError hierarchy + RFC 7807 Exception Filter (ERR-001..118)
│   ├── guards/                      # AuthGuard, TenantGuard, EntitlementGuard, RbacGuard, IdempotencyGuard
│   ├── interceptors/                # WithTenantContext, PiiScrubLogger, PanReject, OTelTracing
│   ├── pagination/                  # Cursor pagination DTOs (limit <= 100)
│   └── validation/                  # ZodPipe + shared sanitization helpers
├── infrastructure/                  # Technical Adapters (implementing Ports)
│   ├── database/                    # PrismaService (banned raw), TenantDbService (withTenantContext), ReadReplicaService
│   ├── redis/                       # TenantRedisService (cache pool) + QueueRedisService (noeviction AOF)
│   ├── outbox/                      # OutboxWriter + OutboxRelayWorker (SKIP LOCKED / LISTEN-NOTIFY)
│   ├── queues/                      # BullMQ queue factories, tenant concurrency limiter, DLQ service
│   ├── ports/                       # Payment, Tax, AI, Email, Msg, ESign, IdP, Storage, AV, PDF, Search, Vector, TLS
│   ├── adapters/                    # Stripe, PayPal, Gemini, OpenAI, Anthropic, SES, Twilio, Meta, S3, ClamAV, Playwright, Cloudflare
│   ├── security/                    # KMS envelope crypto, SSRF egress DNS/IP guard, HMAC/Ed25519 signers
│   └── observability/               # OTel SDK, Pino PII-redacting logger, Prometheus metrics registry
└── modules/                         # 29 Encapsulated Domain Modules (strict single-writer table ownership)
    ├── auth/                        # A: AUTH
    ├── tenancy/                     # B: TENANT
    ├── organization/                # C: ORG
    ├── events/                      # D: EVENT
    ├── forms/                       # E: FORM
    ├── submissions/                 # F: SUBM
    ├── surveys/                     # G: SURVEY
    ├── ticketing/                   # H: TICKET
    ├── attendees/                   # I: ATTEND
    ├── websites/                    # J: SITE
    ├── workflows/                   # K: WORKFLOW
    ├── approvals/                   # L: APPROVAL
    ├── ai-gateway/                  # M: AI (ONLY module permitted to import AI vendor adapters)
    ├── ai-assistants/               # N–R: AIEVENT, AIFORM, AIWF, AIATT, AIBIZ
    ├── payments/                    # S: PAYMENT
    ├── ledger/                      # T: LEDGER
    ├── documents/                   # U: DOC
    ├── esignatures/                 # V: ESIGN
    ├── crm/                         # W: CRM
    ├── communications/              # X: EMAIL, Y: MSG
    ├── integrations/                # Z: INTEG
    ├── webhooks/                    # AA: WEBHOOK
    ├── analytics/                   # AB: ANALYTICS
    ├── mobile-sync/                 # AC: MOBILE, AD: CHECKINPWA
    ├── billing/                     # AE: BILLING
    ├── security-privacy/            # AF: SEC, AG: PRIVACY
    ├── developer-portal/            # AH: DEVPORTAL
    └── platform-admin/              # AI: ADMIN
```

Each domain module enforces an identical internal structure:
```text
modules/<name>/
├── <name>.module.ts                 # Exports ONLY *.facade.ts and public DTO tokens
├── <name>.facade.ts                 # Public synchronous API for sibling modules (returns DTOs only)
├── controllers/                     # Thin HTTP/WS/SSE adapters (zero business logic)
├── services/                        # Domain services & state machines (internal only)
├── repositories/                    # Sole writer/reader of this module's PG tables via TenantDbService
├── listeners/                       # Outbox / BullMQ consumers (strictly idempotent)
├── dto/                             # Zod/OpenAPI request & response contracts
└── __tests__/                       # Unit & module integration specs
```

### 3.3 Module Responsibilities & Public Facade Contracts (All 38 FRS Domains)

| Module Package | FRS Code(s) | Primary Exported Facade Methods | Key Domain Events Emitted (`outbox_events`) | Strict Dependencies Allowed |
| :--- | :--- | :--- | :--- | :--- |
| `auth` | `A` | `verifyToken()`, `resolveEffectivePermissions()`, `getUserById()` | `auth.user_registered`, `auth.mfa_changed`, `auth.session_revoked` | `common`, `infra`, `tenancy` (read-only lookup port) |
| `tenancy` | `B` | `provisionTenant()`, `getTenantContext()`, `checkEntitlement()`, `consumeQuota()` | `tenant.provisioned`, `tenant.state_changed`, `tenant.quota_threshold_reached` | `common`, `infra` |
| `organization` | `C` | `assertWorkspaceAccess()`, `checkResourceAcl()`, `writeOrgAudit()` | `org.member_joined`, `org.role_updated`, `org.workspace_archived` | `common`, `infra`, `tenancy`, `auth` |
| `events` | `D` | `getEventSummary()`, `getEventAgenda()`, `assertEventAcceptingRegistrations()` | `event.created`, `event.published`, `event.updated`, `event.cancelled` | `Foundation` (`tenancy`, `organization`, `auth`) |
| `forms` | `E` | `getPublishedFormVersion()`, `validateDraftAst()`, `cloneForm()` | `form.draft_saved`, `form.published`, `form.rolled_back` | `Foundation` |
| `submissions` | `F` | `getSubmissionById()`, `querySubmissions()`, `finalizeUpload()` | `form.submitted`, `form.submission_edited`, `file.scan_completed` | `Foundation`, `forms` |
| `surveys` | `G` | `getPublicSurveySchema()`, `getQuizResult()`, `getPollTally()` | `poll.voted`, `quiz.graded`, `quiz.passed` | `Foundation`, `forms`, `submissions` |
| `ticketing` | `H` | `getTicketCatalog()`, `holdInventory()`, `confirmOrder()`, `releaseHold()`, `revokeTicket()` | `order.created`, `order.confirmed`, `ticket.issued`, `ticket.transferred`, `ticket.cancelled`, `waitlist.promoted` | `Foundation`, `events`, `forms`, `submissions`, `payments`, `ledger` |
| `attendees` | `I` | `getAttendeeProfile()`, `validateQrCheckIn()`, `listAttendeesBySegment()` | `attendee.created`, `attendee.checked_in`, `attendee.undone`, `session.attended` | `Foundation`, `events`, `ticketing`, `crm` |
| `websites` | `J` | `resolveSiteByHost()`, `getPublishedSite()`, `purgeSiteCache()` | `site.published`, `domain.verified`, `domain.suspended` | `Foundation`, `events`, `forms`, `ticketing` |
| `workflows` | `K` | `triggerDryRun()`, `enqueueWorkflowRun()`, `resumeSuspendedRun()` | `workflow.published`, `workflow.run_completed`, `workflow.dlq_routed` | `Foundation` + facade registry for action nodes (never direct DB) |
| `approvals` | `L` | `createApprovalTask()`, `submitDecision()`, `getPendingApprovals()` | `approval.requested`, `approval.decided`, `approval.escalated` | `Foundation`, `workflows` (resume port) |
| `ai-gateway` | `M` | `complete()`, `stream()`, `embed()`, `ragSearch()`, `checkBudget()` | `ai.budget_threshold_reached`, `ai.provider_failed_over`, `ai.guardrail_blocked` | `Foundation` (`tenancy` quota + KMS) |
| `ai-assistants` | `N–R` | `planEvent()`, `generateForm()`, `optimizeForm()`, `generateWorkflow()`, `askSupport()`, `runBiQuery()` | `ai.draft_materialized`, `ai.support_escalated`, `ai.anomaly_detected` | `Foundation`, `ai-gateway` + **read-only/draft** facades (`events`, `forms`, `workflows`, `ticketing`, `analytics`) |
| `payments` | `S` | `createPaymentIntent()`, `initiateRefund()`, `getTransactionStatus()` | `payment.intent_created`, `payment.succeeded`, `payment.failed`, `payment.refunded`, `chargeback.opened` | `Foundation`, `ledger` |
| `ledger` | `T` | `postBalancedJournal()`, `issueInvoice()`, `calculateTax()`, `reverseJournal()` | `ledger.journal_posted`, `invoice.issued`, `reconciliation.mismatch` | `Foundation` |
| `documents` | `U` | `renderTemplatePdf()`, `getDocumentMetadata()` | `document.generated`, `document.failed` | `Foundation`, `events`/`forms`/`ticketing`/`payments` read DTOs |
| `esignatures` | `V` | `createEnvelope()`, `voidEnvelope()`, `verifySealHash()` | `esign.sent`, `esign.signed`, `esign.completed`, `esign.declined` | `Foundation`, `documents` |
| `crm` | `W` | `upsertContactByEmail()`, `checkConsent()`, `evaluateSegment()` | `crm.contact_upserted`, `crm.consent_changed` | `Foundation` |
| `communications` | `X, Y` | `sendTransactionalEmail()`, `sendSms()`, `sendWhatsApp()`, `recordSuppression()` | `email.sent`, `email.bounced`, `email.complained`, `msg.delivered`, `msg.opted_out` | `Foundation`, `crm` (consent gate) |
| `integrations` | `Z` | `executeConnectorAction()`, `getOAuthToken()`, `listInstalledApps()` | `integration.connected`, `integration.token_failed`, `integration.revoked` | `Foundation` |
| `webhooks` | `AA` | `dispatchEvent()`, `replayDelivery()`, `verifyApiKeyScope()` | `webhook.delivery_succeeded`, `webhook.delivery_exhausted` | `Foundation` |
| `analytics` | `AB` | `executeSemanticQuery()`, `getDashboardSnapshot()`, `scheduleExport()` | `analytics.export_ready`, `analytics.report_sent` | `Foundation` (queries **Read Replica** only) |
| `mobile-sync` | `AC, AD` | `getEncryptedManifest()`, `syncCheckInDelta()`, `sendPushNotification()` | `checkin.sync_conflict_detected`, `push.sent` | `Foundation`, `attendees`, `ticketing`, `events` |
| `billing` | `AE` | `syncSubscription()`, `recordUsageMeter()`, `getCustomerPortalUrl()` | `billing.subscription_updated`, `billing.invoice_paid`, `billing.dunning_started` | `Foundation`, `tenancy`, `payments`, `ledger` |
| `security-privacy` | `AF, AG` | `encryptSecret()`, `decryptSecret()`, `writeSecurityAudit()`, `submitDsr()` | `security.anomaly_detected`, `dsr.export_ready`, `dsr.erasure_completed` | `Foundation` |
| `developer-portal` | `AH` | `getOpenApiSpec()`, `getMcpToolManifest()`, `listSandboxLogs()` | `dev.api_key_created`, `dev.api_key_revoked` | `Foundation`, `webhooks` |
| `platform-admin` | `AI` | `impersonateTenant()`, `suspendTenant()`, `evaluateFeatureFlag()` | `admin.impersonation_started`, `admin.feature_flag_changed` | `Foundation`, audited bypass port |

*(Cross-cutting non-business packages under `platform/`: `AJ: PERF`, `AK: QA`, `AL: DEPLOY`.)*

### 3.4 Dependency Rules & CI Enforcement (`dependency-cruiser`)
1. **Strictly Acyclic Layering**: `common` → `infrastructure` → `Foundation (auth/tenancy/org/sec)` → `Core Domains` → `Orchestrators (workflows/ai-assistants/analytics/platform-admin)`. Zero upward imports into `Foundation` from `common`/`infrastructure`.
2. **No Cross-Module Deep Imports**: Module A may **only** import `modules/B/B.facade.ts` and `modules/B/dto/*`—never `repositories/*`, `services/*`, or another module's Prisma models.
3. **No Direct Prisma Injection in Domain Services**: Direct `PrismaClient` imports are banned outside `infrastructure/database/` and `repositories/`; all tenant queries must flow through `TenantDbService.withTenantContext()`.
4. **No Direct AI SDK Imports**: `@google/genai`, `openai`, `@anthropic-ai/sdk` imports are banned outside `infrastructure/adapters/ai/*` and `modules/ai-gateway/` (`BR-039`).
5. **AI Mutation Safety Rule**: `modules/ai-assistants` must never import `payments.facade`, `ledger.facade`, `esignatures.facade`, or `ticketing.confirmOrder`/`revokeTicket` (`BR-040`).
6. **Pure Shared Packages**: `@repo/form-engine`, `@repo/pricing-math`, and `@repo/qr-crypto` must have zero Node, DOM, NestJS, Prisma, or network imports.

### 3.5 Event-Driven Processing & Canonical Event Envelope
All asynchronous cross-module communication travels via the **Transactional Outbox → Relay → BullMQ** (`ADR-005`). Every event strictly adheres to this JSON envelope:
```json
{
  "eventId": "0194f1a2-7c4e-7b90-8d2a-0123456789ab",
  "eventType": "order.confirmed",
  "schemaVersion": "1.0",
  "occurredAt": "2026-12-30T22:26:25.000Z",
  "tenantId": "uuid-tenant",
  "workspaceId": "uuid-workspace",
  "actorId": "uuid-user-or-null",
  "actorType": "USER | ATTENDEE | SYSTEM | API_KEY | WEBHOOK",
  "correlationId": "req-or-trace-id",
  "causationId": "parent-event-id-or-null",
  "hopDepth": 0,
  "idempotencyKey": "order.confirmed:<orderId>",
  "payload": { "...typed domain DTO, minimal PII, references IDs..." }
}
```
* **Versioning**: Breaking schema changes bump `schemaVersion` (e.g., `2.0`); consumers register explicit version handlers during rolling deploys.
* **Loop Guard**: Every workflow-emitted follow-up event increments `hopDepth`; `hopDepth > 5` stops execution deterministically (`429 ERR-050`, `R-08`).
* **Worker Tenant Enforcement**: Worker interceptor validates `event.tenantId` is a non-empty UUID **before** invoking any handler; missing `tenantId` routes straight to DLQ (`ERR-011`).

### 3.6 Background Worker Topology (`APP_ROLE`)
| Worker Role | Queue(s) Consumed | Concurrency Model | Memory / CPU Profile | Tasks Executed |
| :--- | :--- | :--- | :--- | :--- |
| **`worker-critical`** | Outbox Relay + `q:critical` | High priority, low latency (prefetch 10–20/pod) | `1 vCPU / 1 GB` | Outbox polling (`SKIP LOCKED`), payment webhook finality, QR ticket issuance, PDFKit receipts, auth/security emails |
| **`worker-workflows`** | `q:workflows` | Per-tenant semaphore (`max 10 active/tenant`) | `1 vCPU / 1.5 GB` | DAG step evaluation, delayed timers, SLA escalations, CRM upserts, outbound HMAC webhooks, Marketplace connectors |
| **`worker-rendering`** | `q:rendering` | Strictly capped (`2–4 Chromium pages/pod`) | `2 vCPU / 2–4 GB` *(egress restricted)* | Pooled Headless Chromium PDFs/badges/contracts, e-sign SHA-256 sealing, magic-byte + ClamAV file scans |
| **`worker-campaigns`** | `q:campaigns` | Rate-shaped per tenant/ESP domain | `1 vCPU / 1 GB` | Bulk email campaigns, Twilio SMS (A2P TPS), Meta WhatsApp template batches, bounce/suppression sync |
| **`worker-batch`** | `q:batch` | Low priority, scheduled + KEDA scaled | `2 vCPU / 2 GB` *(reads Replica)* | 100K+ CSV/XLSX/PDF exports, RAG chunking/embeddings, scheduled reports, analytics rollups, DSR erasures, daily ledger reconciliation, outbox purge |

### 3.7 Error Handling & RFC 7807 Contract
Every non-2xx API response returns a deterministic JSON error envelope mapped from the canonical `ERR-001`–`ERR-118` catalog (`DOC-007`):
```json
{
  "type": "https://errors.<domain>/ERR-034",
  "title": "Ticket Inventory Exhausted",
  "status": 409,
  "code": "TICKET_SOLD_OUT",
  "errId": "ERR-034",
  "detail": "Requested quantity exceeds remaining available seats for this tier.",
  "instance": "/public/v1/checkout/holds",
  "correlationId": "0194f1a2-...",
  "retryable": false,
  "fieldErrors": []
}
```
* **Client Errors (`4xx`)**: Typed `DomainError` subclasses — never logged as `error` alerts; never expose stack traces, SQL errors, or internal IDs.
* **Transient Provider/DB Errors (`429`, `502`, `503`, `504`, PG serialization `40001`)**: Marked `retryable: true`; internal workers retry with exponential backoff + jitter (`base=1s, factor=2, max=5m, attempts=5`).
* **Fatal / Security Violations (`ERR-011` RLS unbound, unhandled `5xx`)**: Scrubbed generic client message (`500 INTERNAL_ERROR` + `correlationId`), full stack logged privately to Loki/Sentry, immediate PagerDuty burn-rate/P0 alert for RLS events.

### 3.8 Transaction Management & Unit-of-Work Pattern
* **Strict Rule**: All tenant-scoped DB operations execute via `tenantDb.runInTransaction(ctx, async (tx) => { ... })`, which performs:
  1. `BEGIN`
  2. `SELECT set_config('app.current_tenant_id', $1, true)` (`SET LOCAL` equivalent — safe under PgBouncer transaction pooling!)
  3. `SELECT set_config('app.current_user_id', $2, true)`
  4. Domain repository operations (`tx.*`)
  5. Audit row insert (`tx.*_audit_logs`) if sensitive mutation
  6. Outbox event insert (`tx.outboxEvents.create(...)`) if emitting domain event
  7. `COMMIT` (or automatic `ROLLBACK` on any thrown error)
* **No Network I/O Inside DB Transactions**: External HTTP calls (Stripe, Gemini, SES, Twilio, S3, customer webhooks) are **strictly forbidden** while holding an open PostgreSQL transaction/row lock. Pattern: *Commit `PENDING` intent → call external API → commit result in second short transaction (or webhook handler)*.
* **Lock Ordering Standard**: Multi-row updates (e.g., cart containing 3 ticket tiers) sort UUIDs ascending before `SELECT ... FOR UPDATE` to prevent circular PostgreSQL deadlocks (`AR-04`).
* **Transaction Timeouts**: Default `statement_timeout = 5s`, `lock_timeout = 2s`, `idle_in_transaction_session_timeout = 5s` on OLTP `api-core` pool.

---

# 4. Data Architecture

*(Note: This defines logical data architecture, entity ownership, lifecycles, and boundaries. Full normalized table definitions, column types, indexes, and Prisma schema belong strictly to **Phase 06: Prompts 023–025**.)*

### 4.1 Core Conceptual Entity Relationship Diagram
```mermaid
erDiagram
    TENANT ||--o{ ORGANIZATION : "owns"
    ORGANIZATION ||--o{ DEPARTMENT : "structures"
    ORGANIZATION ||--o{ WORKSPACE : "scopes"
    TENANT ||--o{ TENANT_ENTITLEMENT : "enforces"
    USER ||--o{ ORG_MEMBERSHIP : "joins"
    ORGANIZATION ||--o{ ORG_MEMBERSHIP : "contains"
    WORKSPACE ||--o{ EVENT : "hosts"
    WORKSPACE ||--o{ FORM : "authors"
    WORKSPACE ||--o{ WORKFLOW : "automates"
    WORKSPACE ||--o{ AI_KNOWLEDGE_BASE : "grounds"
    EVENT ||--o{ EVENT_SESSION : "schedules"
    EVENT ||--o{ TICKET_TYPE : "sells"
    EVENT ||--o| EVENT_SITE : "publishes"
    EVENT }o--o| FORM : "binds registration"
    FORM ||--o{ FORM_VERSION : "snapshots (immutable)"
    FORM_VERSION ||--o{ FORM_SUBMISSION : "pins schema"
    FORM_SUBMISSION ||--o{ FILE_OBJECT : "attaches"
    TICKET_TYPE ||--o{ INVENTORY_HOLD : "reserves"
    ORDER ||--o{ ISSUED_TICKET : "issues"
    ORDER ||--o{ PAYMENT_TRANSACTION : "settles"
    PAYMENT_TRANSACTION ||--o{ LEDGER_JOURNAL : "posts (DR=CR)"
    LEDGER_JOURNAL ||--o{ INVOICE : "evidences"
    ISSUED_TICKET ||--o{ CHECKIN_LOG : "records (append-only)"
    CRM_CONTACT ||--o{ EVENT_ATTENDEE : "attends"
    CRM_CONTACT ||--o{ CONSENT_RECORD : "governs"
    CRM_CONTACT ||--o{ FORM_SUBMISSION : "submits (if non-anon)"
    WORKFLOW ||--o{ WORKFLOW_VERSION : "snapshots"
    WORKFLOW_VERSION ||--o{ WORKFLOW_RUN : "executes"
    WORKFLOW_RUN ||--o{ APPROVAL_TASK : "pauses for"
    DOC_TEMPLATE ||--o{ GENERATED_DOC : "renders"
    GENERATED_DOC ||--o| ESIGN_ENVELOPE : "seals"
    AI_KNOWLEDGE_BASE ||--o{ AI_KB_CHUNK : "embeds (pgvector+RLS)"
```

### 4.2 Entity Ownership Matrix (Single-Writer Rule) & Tenant Classification

| Domain Group | Core Logical Entities (Conceptual) | Sole Writer Module | Tenant Scope & RLS | Immutability / Special Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Global Identity & Catalog** | `users`, `user_identities`, `plans`, `feature_definitions`, `integration_catalog`, `system_roles` | `auth` / `billing` / `integrations` | **Global** *(non-tenant or platform-managed)* | Passwords Argon2id; refresh tokens hashed; system roles immutable. |
| **Tenancy & Governance** | `tenants`, `tenant_domains`, `tenant_entitlements`, `tenant_quota_counters`, `tenant_lifecycle_events` | `tenancy` | `tenants` global root; rest **`FORCE RLS`** | Global `UNIQUE(hostname)` on verified active custom domains. |
| **Auth Tenant Records** | `auth_sessions`, `user_mfa_factors`, `user_recovery_codes`, `sso_providers`, `password_reset_tokens`, `auth_audit_logs` | `auth` | `sso_providers`/`auth_audit_logs` **`FORCE RLS`** | `auth_audit_logs` append-only; MFA secrets KMS-encrypted. |
| **Organization & ACL** | `organizations`, `departments`, `workspaces`, `org_memberships`, `workspace_memberships`, `invitations`, `roles`, `role_permissions`, `resource_acls`, `org_audit_logs` | `organization` | **`FORCE RLS`** | `org_audit_logs` append-only with JSON before/after diff; `dept depth ≤ 3`. |
| **Events** | `events`, `event_tracks`, `event_sessions`, `event_speakers`, `event_categories`, `event_templates`, `event_collaborators`, `event_status_history` | `events` | **`FORCE RLS`** + `workspace_id` | UTC + IANA TZ always stored together; cannot delete with orders (`BR-012`). |
| **Forms & Assessments** | `forms`, `form_versions`, `form_templates`, `form_field_crm_mappings`, `surveys`, `polls`, `poll_votes`, `quiz_keys`, `quiz_attempts` | `forms` / `surveys` | **`FORCE RLS`** + `workspace_id` | `form_versions` strictly **immutable** post-publish (`BR-014`); `quiz_keys` never in public DTOs. |
| **Submissions & Files** | `form_submissions`, `form_submission_revisions`, `form_drafts`, `file_objects` | `submissions` | **`FORCE RLS`** + `workspace_id` | Revisions append-only (`BR-019`); anonymous survey rows store `NULL` IP/contact (`BR-021`). |
| **Ticketing & Orders** | `ticket_types`, `promo_codes`, `inventory_holds`, `orders`, `order_items`, `waitlist_entries`, `issued_tickets`, `ticket_transfers` | `ticketing` | **`FORCE RLS`** + `workspace_id` | `CHECK (sold_qty + held_qty <= capacity)`; `token_version` invalidates transferred QRs. |
| **Attendees & Check-In** | `event_attendees`, `attendee_segments`, `badge_templates`, `checkin_logs`, `session_attendance_logs` | `attendees` | **`FORCE RLS`** + `workspace_id` | `checkin_logs` strictly **append-only** (undo writes `UNDO_CHECK_IN`, `BR-028`). |
| **Event Websites** | `event_sites`, `site_pages`, `site_themes`, `site_preview_tokens` | `websites` | **`FORCE RLS`** + `workspace_id` | Drafts invisible publicly without signed preview token (`BR-031`). |
| **Workflows & Approvals** | `workflows`, `workflow_versions`, `workflow_runs`, `workflow_execution_steps`, `workflow_dlq_entries`, `approval_tasks`, `approval_decisions`, `approval_delegations` | `workflows` / `approvals` | **`FORCE RLS`** + `workspace_id` | `workflow_versions` immutable; `approval_decisions` append-only; secrets scrubbed from step logs. |
| **AI Platform** | `ai_prompts`, `ai_knowledge_bases`, `ai_kb_documents`, `ai_kb_chunks` (`pgvector`), `ai_usage_ledger`, `ai_form_optimization_reports`, `ai_support_escalations` | `ai-gateway` / `ai-assistants` | **`FORCE RLS`** + `visibility_scope` | `ai_usage_ledger` append-only; RAG chunks cascade-delete with parent doc (`BR-041`). |
| **Payments & Ledger** | `payment_accounts`, `payment_intents`, `payment_transactions`, `payment_webhook_events`, `refunds`, `ledger_accounts`, `ledger_journals`, `ledger_lines`, `invoices`, `tax_records`, `reconciliation_runs` | `payments` / `ledger` | **`FORCE RLS`** | **Integer minor units only**; `SUM(DR) = SUM(CR)`; journals & issued invoices **immutable**. |
| **Docs & E-Signatures** | `doc_templates`, `generated_docs`, `esign_envelopes`, `esign_signers`, `esign_audit_events` | `documents` / `esignatures` | **`FORCE RLS`** + `workspace_id` | SHA-256 sealed vault hashes + completion certificates (`WORM` S3 optional). |
| **CRM & Comms** | `crm_companies`, `crm_contacts`, `crm_segments`, `consent_records`, `email_templates`, `campaigns`, `message_logs`, `suppression_list`, `preference_tokens` | `crm` / `communications` | **`FORCE RLS`** | `consent_records` append-only; suppression list enforced pre-send across all channels. |
| **Integrations & API** | `oauth_connections` (KMS-encrypted), `webhook_endpoints`, `webhook_deliveries`, `api_keys` (SHA-256 hash) | `integrations` / `webhooks` | **`FORCE RLS`** | Zero plaintext secrets/tokens in API responses or logs; `sk_test_*` isolated from `sk_live_*`. |
| **Analytics & Billing** | `analytics_events`, `analytics_rollups`, `custom_reports`, `scheduled_reports`, `async_exports`, `subscriptions`, `usage_meter_events` | `analytics` / `billing` | **`FORCE RLS`** | Heavy analytics read strictly from Read Replica. |
| **Security, Privacy & Platform** | `security_audit_logs`, `dsr_requests`, `legal_holds`, `feature_flags`, `impersonation_sessions`, `outbox_events`, `incident_records` | `security-privacy` / `platform-admin` / `infra` | Audit/DSR **`FORCE RLS`**; flags/incidents platform-managed | `security_audit_logs` **hash-chained append-only** (`prev_hash` + `entry_hash`). |

### 4.3 Critical ACID Transaction Boundaries
1. **Tenant Provisioning (`TENANT-FR-001`)**: `tenants` + root `organizations` + default `workspaces` + `org_memberships (OWNER)` + `tenant_entitlements` + quota counters + `outbox(tenant.provisioned)`.
2. **Checkout Hold (`TICKET-FR-001`)**: Lock `ticket_types` sorted by UUID `FOR UPDATE` → verify `event.status = PUBLISHED` → verify `sold_qty + held_qty + qty <= capacity` → increment `held_qty` → increment `promo_codes.used_count` (if applied) → insert `inventory_holds` (`expires_at = now + 15m`) + `orders(PENDING_PAYMENT)`.
3. **Payment Settlement Finality (`PAYMENT-FR-003`)**: Insert `payment_webhook_events` (`UNIQUE`) → lock `orders` → convert `held_qty` to `sold_qty` → update `payment_transactions` → insert balanced `ledger_journals` + `ledger_lines` (`SUM DR == SUM CR`) → issue sequential gapless `invoices` → insert `issued_tickets` (`token_version = 1`) → insert `outbox(order.confirmed, ticket.issued)`.
4. **Form Submission (`SUBM-FR-003`)**: Re-validate AST & recalculate formulas server-side → check `Idempotency-Key` (`UNIQUE`) → insert `form_submissions` (pinning `form_version_id`) → increment submission quota counter → insert `outbox(form.submitted)`.
5. **Approval Quorum (`APPROVAL-FR-001`)**: Lock `approval_tasks` `FOR UPDATE` → verify caller eligibility & `blockSelfApproval` → insert `approval_decisions` → compute quorum deterministically → transition status once → insert `outbox(approval.decided)`.
6. **Ticket Transfer (`TICKET-FR-006`)**: Lock `issued_tickets` → verify not checked-in & within window → increment `token_version` (immediately revoking old QR!) → update holder → insert `ticket_transfers` → insert `outbox(ticket.transferred)`.

### 4.4 Data Lifecycle, Retention, Legal Holds & Archiving Strategy
| Data Class | Hot Online (PostgreSQL Primary) | Warm / Read Archive | Cold / Immutable Vault (S3) | Default Retention / Erasure Policy |
| :--- | :--- | :--- | :--- | :--- |
| **Core Active Business Data** (`events`, `forms`, `crm`, `tickets`) | Full active lifecycle | Read Replica | Daily snapshots + WAL PITR | Retained while tenant active; erased 30d after `SCHEDULED_DELETION` (unless Legal Hold). |
| **Financial Ledger, Invoices & Tax Records** | Active + 3–5 yrs | Partitioned PG | S3 Object Lock (WORM) | **7–10 years** statutory retention (exempt from DSR hard-delete; PII anonymized only if legally allowed). |
| **Security, Auth & Org Audit Logs** | 12 months (monthly partitions) | Detached archive partitions | Signed Parquet/JSONL in S3 WORM | **7 years** compliance retention (configurable per Enterprise policy). |
| **Signed E-Sign Contracts & Audit Certs** | Metadata forever | — | S3 Object Lock + CRR | **7–10 years** or tenant custom policy. |
| **High-Volume Operational Tables** (`analytics_events`, `webhook_deliveries`, `workflow_execution_steps`, `ai_usage_ledger`) | 90–180 days (monthly partitions) | 12–24 months rollups | Compressed Parquet S3 archive | Auto-detached & archived by `worker-batch` retention job; rolls up aggregates permanently. |
| **`outbox_events` (`PUBLISHED`)** | 7 days | — | — | Deleted nightly after safe replay window; `FAILED`/`DLQ` retained until resolved. |
| **Unfinalized Quarantine Uploads** | Metadata 7 days | — | S3 lifecycle auto-delete | Hard-deleted after 7 days automatically. |
| **GDPR / CCPA DSR Erasure (`P138`)** | Orchestrated via `dsr_requests` | Cascade checks | Purge backups via expiry window | Checks `legal_holds` first (`ERR-105`); anonymizes PII in non-statutory tables, cascades `ai_kb_chunks` & S3 files, records proof in `dsr_requests`. |

---

# 5. Infrastructure Architecture

### 5.1 Environment Strategy & Topology Matrix
| Environment | Purpose | Hosting Sizing & Topology | Data & Credentials Policy |
| :--- | :--- | :--- | :--- |
| **`local` (Docker Compose)** | Developer parity (`P021`) | `web-portal`, `web-public`, `web-pwa`, `api-core`, `worker-*`, PostgreSQL 16 (`pgvector`), PgBouncer, dual Redis 7, MinIO (S3), Mailpit (SMTP), ClamAV, OTel Collector | Strictly synthetic seed fixtures; mock/sandbox API keys. |
| **`preview` (Ephemeral PR)** | Automated PR review & Playwright E2E | Lightweight containers + isolated temporary PG schema/DB + shared dev Redis namespace | Auto-provisioned on PR open, destroyed on merge/close; zero prod access. |
| **`staging`** | Full QA, `P157` RLS suite, k6 load testing, webhook sandboxes | Production-mirrored Multi-AZ VPC (smaller instance classes), real managed PG/Redis/S3 + Stripe/Twilio/Gemini sandbox keys | Strictly anonymized/synthetic data; **zero live production PII**; tested backup restores. |
| **`production`** | Commercial SaaS traffic (`99.95%` target SLA) | Multi-AZ HA VPC (`3+ AZs`), zero public IPs on app/data subnets, auto-scaling HPA/KEDA pools, WAF/CDN, KMS, cross-region PITR & S3 CRR | Strict IAM least-privilege, hardware MFA bastion/SSO, immutable audits, 24/7 PagerDuty SLO alerts. |

### 5.2 Hosting, Containerization & Runtime Profiles
* **Cloud-Portable Managed Container Platform**: AWS (`EKS` or `ECS Fargate` + `RDS PG` + `ElastiCache` + `S3` + `KMS`) or GCP (`GKE`/`Cloud Run` + `Cloud SQL` + `Memorystore` + `GCS`/`R2` + `Cloud KMS`). All infrastructure codified via **Terraform / OpenTofu IaC** (`P160`).
* **Containerization Standards**:
  * Multi-stage Dockerfiles (`node:22-alpine` for API/Next.js; Debian slim for `worker-rendering` with pinned Playwright Chromium + Unicode/Noto/CJK/Arabic fonts).
  * Runs strictly as **non-root UID (`1001`)**, read-only root filesystem (writable `/tmp` mount only), pinned base image SHA digests, **SBOM + Trivy vulnerability scan + Cosign image signing** in CI (`P161`).
  * Graceful shutdown (`SIGTERM` handler stops accepting HTTP/BullMQ jobs, drains active transactions up to `25s`, closes PG/Redis cleanly).
  * Separate readiness (`/health/ready` checks PG + Redis) and liveness (`/health/live`) probes.

### 5.3 Managed Data, Cache, Queue, Storage & CDN Specifications
* **Database Hosting**: Managed PostgreSQL 16+ Multi-AZ (synchronous standby failover `<60s`), encrypted at rest (`AES-256` KMS), TLS 1.3 in transit, `1–2+` asynchronous streaming Read Replicas for analytics/exports. **PgBouncer** sidecar/managed proxy in **transaction pooling mode** (`default_pool_size` sized strictly below PG `max_connections`).
* **Cache Infrastructure**: Managed Redis 7+ Multi-AZ (`redis-cache`, `volatile-lru`) with TLS + AUTH token. Never stores authoritative stock/payment state.
* **Queue Infrastructure**: Separate managed Redis 7+ Multi-AZ (`redis-queue`, `noeviction`, **Append-Only File `everysec`**) dedicated exclusively to BullMQ + delayed timers + tenant concurrency semaphores (`ADR-010`). Scaled via **KEDA `ScaledObject`** watching queue depth & oldest-job age.
* **Object Storage**: 3 isolated S3-compatible buckets (`uploads-quarantine`, `tenant-assets-private`, `public-media-cdn`) with server-side KMS AES-256 encryption, private Block Public Access on first two buckets, Versioning + Cross-Region Replication on `tenant-assets-private`, optional WORM Object Lock on sealed contracts/invoices/audit archives, and automated 7-day abort/expiry on incomplete multipart/quarantine uploads.
* **CDN & Edge**: Cloudflare (or AWS CloudFront + WAF + `Cloudflare for SaaS` custom hostnames) handling Brotli compression, HTTP/3, static asset immutable caching (`1y`), Event Website ISR/SSR caching (`60s–5m SWR` + surrogate-key purge), bot/Turnstile challenge, DDoS protection, and automated TLS 1.3 for 10,000+ custom domains (`ADR-011`).

### 5.4 Monitoring, Logging, Backups & Disaster Recovery
* **Monitoring & Alerting (`ADR-012`)**: OpenTelemetry Collector → Prometheus/Grafana (Golden Signals, PgBouncer pool wait, PG replication lag, BullMQ depth/DLQ age, AI TTFT/spend/failover, webhook 5xx, SSL expiry `<14d`) + Tempo distributed traces + Sentry RUM/exceptions.
* **Centralized Logging**: Pino structured JSON → Loki / OpenSearch with automated PII/secret redaction pipeline; 30-day hot search + cold S3 archive. Zero raw tokens, passwords, or card fields.
* **Backups**:
  * **PostgreSQL**: Continuous WAL archiving to cross-region encrypted S3 (`RPO ≤ 5 minutes`), daily full automated snapshot (35-day retention), weekly encrypted off-region copy.
  * **S3 Storage**: Bucket versioning + Cross-Region Replication (CRR) for `tenant-assets-private`.
  * **Redis Queue**: AOF persistence + full recovery guaranteed from PostgreSQL `outbox_events` and `workflow_runs` even on catastrophic Redis wipe.
* **Disaster Recovery Targets & Drills (`P153`, `P163`)**:
  * **Target `RPO`**: `≤ 5 minutes` (data loss ceiling).
  * **Target `RTO`**: `≤ 30 minutes` (full regional/primary DB restore + traffic switchover).
  * **Verification**: Automated **quarterly restore drill** into an isolated recovery VPC validating PostgreSQL PITR replay, checksum parity, RLS policy integrity, and synthetic login/checkout smoke tests.

---

# 6. Scalability and Reliability

### 6.1 Eight Load Vectors — Bottlenecks & Engineering Mitigations

| # | Load Vector | Target Scale / SLO | Primary Bottleneck(s) | Architectural Mitigation Strategy |
| ---: | :--- | :--- | :--- | :--- |
| **1** | **Increasing Organizations (Tenants)** | `10,000+` orgs, `100,000+` workspaces, `10,000+` custom domains | DB catalog bloat, noisy-neighbor contention, ACME cert limits, RBAC lookup overhead | Shared-schema `FORCE RLS` (O(1) provisioning, zero schema-per-tenant bloat); leading `tenant_id` composite indexes; per-tenant BullMQ semaphores & rate limits; Redis RBAC/domain cache (`<1ms`); managed edge custom hostnames (`ADR-011`). |
| **2** | **Large Event Volumes** | `100,000+` active/past events, `50M+` attendees/records | Unbounded list queries, heavy BI cross-tabs, slow Event microsite SSR | Keyset/cursor pagination (`limit ≤ 100`, zero deep `OFFSET`); monthly declarative partitioning on high-growth tables; pre-aggregated `analytics_rollups`; Read Replica routing for dashboards (`PERF-07`); CDN surrogate-key cached microsites (`PERF-01`). |
| **3** | **High Registration Traffic (Flash Sales)** | `≥1,000 req/s` checkout bursts · **`0` oversells** (`PERF-10`, `R-04`) | Row lock contention on hot `ticket_types`, DB connection exhaustion, duplicate double-clicks | Optional Redis edge **virtual waiting room** / burst queue for extreme launches; PgBouncer txn pooling; ultra-short atomic `UPDATE ticket_types SET held_qty = held_qty + $q WHERE id = $id AND sold_qty + held_qty + $q <= capacity` (no slow network calls inside lock!); ascending UUID lock ordering; async fulfillment via `q:critical`. |
| **4** | **Concurrent Form Submissions & Live Polls** | `≥2,500 req/s` ingestion (`≤400ms` p95 `PERF-04`); `5,000 votes/3s` (`AC-038`) | Sync side effects (CRM/PDF/email/workflow), schema fetch bursts, DB write hot rows | CDN-cached immutable form JSON schemas; API handler writes **only** `form_submissions` + `outbox_events` inside short txn (`Idempotency-Key` dedupe); all CRM/email/workflow/PDF fan-out runs async; live polls absorb writes via Redis `HINCRBY` before batched 2–5s PG flushes + Socket.IO fan-out. |
| **5** | **Payment Processing Spikes** | Webhook bursts (`1,000s/min`), retries, gateway latency | Synchronous webhook processing timing out providers; duplicate webhook double-posting | Raw-body HMAC verify → atomic `UNIQUE` insert into `payment_webhook_events` → immediate `200 ACK` (`≤500ms`) → async `q:critical` settlement + balanced double-entry ledger; circuit breaker on Stripe/Tax APIs; nightly reconciliation job catches any edge drift. |
| **6** | **Large File Uploads & Exports** | `50MB–500MB` attachments; `100K–1M+` row exports; batch badges | API pod RAM/bandwidth saturation, stored malware, Chromium OOM kills | Direct-to-S3 pre-signed `PUT` uploads bypass API completely (`ADR-009`); isolated ClamAV scan worker; streaming Read-Replica exports directly to S3 on `worker-batch`; pooled memory-capped `worker-rendering` Chromium pods (`ADR-013`). |
| **7** | **Background Automation Storms** | Burst `200K` email campaigns, recursive workflows (`R-08`) | Queue head-of-line blocking, infinite workflow loops, ESP/SMS carrier 429 throttling | 5 physically separated BullMQ priority queues (`critical` never waits behind `campaigns`/`batch`); KEDA queue-depth autoscaling; per-tenant active concurrency caps; hard `hopDepth ≤ 5` loop breaker (`ERR-050`); per-ESP/carrier token-bucket send shapers; visible DLQ + replay UI. |
| **8** | **AI Request Volumes** | Concurrent streaming copilots (`PERF-09`: TTFT `≤1.5s` Flash / `≤3.5s` Reasoning) | LLM provider `429`/`503` outages, slow SSE connections pinning threads, unbounded COGS | Multi-provider circuit breaker auto-failover (Gemini → OpenAI → Anthropic); tiered model routing (Flash vs. Reasoning); semantic/prompt caching where safe; hard monthly USD/token tenant budgets (`402 ERR-055`); optional `APP_ROLE=ai-gateway` isolation so AI bursts never slow checkouts. |

### 6.2 Reliability & Graceful Degradation Matrix
| Failure Scenario | Blast Radius Containment | User-Visible Degraded Behavior | Recovery Mechanism |
| :--- | :--- | :--- | :--- |
| **AI Provider Outage / Budget Exhausted** | Isolated to `ai-gateway` | Auto-failover to secondary provider; if all down or `100%` budget hit, Attendee Support falls back to **static FAQ**, studio builders remain 100% usable, checkout unaffected (`AC-072`, `AC-084`). | Circuit breaker half-open probes auto-restore primary provider. |
| **ESP / SMS / WhatsApp Downtime** | Isolated to `worker-campaigns` / `q:critical` | Checkouts & tickets still issue instantly in Portal/PWA; messages buffer safely in Redis/PG queues with backoff retries. | Automatic drain on recovery; DLQ alert if >5 retries exhausted. |
| **Redis Cache Pool Down** | Graceful bypass | Slight latency bump (DB fallback for RBAC/domain/schemas); live poll temporarily queues writes. | Multi-AZ failover `<30s`; app reconnects transparently. |
| **Redis Queue Pool Wiped** | Zero lost domain events | Delayed async workflows/emails briefly paused. | Replay worker re-publishes unacknowledged rows from PostgreSQL `outbox_events` & `workflow_runs`. |
| **Venue Wi-Fi Outage During Event** | Local to venue device | Staff Check-In PWA operates **100% offline** (`PERF-05` `≤50ms`) validating signed QRs against encrypted IndexedDB manifest. | Background delta sync pushes queued scans on reconnect, flagging duplicate cross-gate conflicts. |
| **PostgreSQL Primary Crash** | Regional AZ failover | Brief write pause (`<60s`); cached public Event Websites keep serving from CDN edge. | Managed Multi-AZ synchronous standby promotes automatically + PgBouncer reconnects. |

---

# 7. Architecture Diagrams

### 7.1 Complete System Architecture
```mermaid
flowchart TB
    subgraph Actors["External & Internal Actors"]
        U_ORG["Organizers / Team / Security<br/>(Portal & Studio)"]
        U_ATT["Attendees / Respondents<br/>(Sites, Forms, Mobile PWA)"]
        U_STF["On-Site Venue Staff<br/>(Offline Check-In PWA)"]
        U_DEV["Developers / Partners<br/>(OpenAPI, SDKs, MCP)"]
        U_ADM["Platform Super Admins<br/>(MFA + VPN/Allowlist)"]
    end

    subgraph Edge["Edge & Ingress Layer"]
        CDN["Global CDN + WAF + Bot Mgmt<br/>(Static, ISR Event Sites, Cached Forms)"]
        TLS["Custom Hostname / ACME TLS 1.3<br/>(10,000+ Tenant Domains → Host Map)"]
    end

    subgraph Frontends["Frontend Tier (Independently Deployable Next.js Apps)"]
        WEB_PORTAL["apps/web-portal<br/>(app.*, dev.*, isolated admin.*)<br/>Studio, Builders, BI, Billing, Console"]
        WEB_PUBLIC["apps/web-public<br/>(*.events.*, custom domains, forms.*)<br/>SSR/ISR Sites, Form Renderer, Checkout"]
        WEB_PWA["apps/web-pwa<br/>(m.*, checkin.*)<br/>Attendee Wallet & Offline QR Scanner"]
    end

    subgraph Backend["Backend Tier (Single NestJS Modular Monolith — Multi-Role)"]
        API["api-core (APP_ROLE=api, HPA)<br/>/api/v1 · /public/v1 · /ext/v1 · /hooks/v1<br/>SSE AI Streams · Socket.IO WSS"]
        W_CRIT["worker-critical<br/>Outbox Relay, Payment Hooks, QR, Receipts"]
        W_WF["worker-workflows<br/>DAG Engine, SLA Timers, CRM, Webhooks"]
        W_REND["worker-rendering<br/>Chromium PDFs, Badges, E-Sign, ClamAV"]
        W_CAMP["worker-campaigns<br/>Email / SMS / WhatsApp Rate-Shaped"]
        W_BATCH["worker-batch<br/>100K+ Exports, RAG, Rollups, DSR, Recon"]
    end

    subgraph Data["Data, Cache, Queue & Storage Tier (Isolated Private Subnet)"]
        PGB["PgBouncer<br/>(Transaction Pooling)"]
        PG_PRI[("PostgreSQL 16+ HA Primary<br/>(Prisma · FORCE RLS · pgvector · FTS)")]
        PG_REP[("PostgreSQL Read Replica(s)<br/>(BI, Reports, Exports)")]
        R_CACHE[("Redis 7 Cache Pool<br/>(volatile-lru · t:{id}:)")]
        R_QUEUE[("Redis 7 Queue Pool<br/>(noeviction + AOF · BullMQ)")]
        S3_Q[("S3: uploads-quarantine<br/>(7d Expiry · Private)")]
        S3_P[("S3: tenant-assets-private<br/>(KMS · Versioned · CRR/WORM)")]
        S3_CDN[("S3: public-media-cdn<br/>(CDN Origin)")]
        KMS["Cloud KMS / Secrets Manager"]
    end

    subgraph External["External Providers & Observability"]
        EXT["Stripe Connect / PayPal / Tax · Gemini / OpenAI / Anthropic<br/>SES / Twilio / Meta WA · SAML / OIDC · DocuSign · SaaS Apps"]
        FILES_HOST["files.&lt;domain&gt;<br/>(Cookie-less Signed Attachment Host)"]
        OTEL["OTel Collector → Prometheus / Tempo / Loki / Sentry / SIEM"]
    end

    U_ORG --> CDN
    U_ATT --> CDN
    U_STF --> CDN
    U_DEV --> CDN
    U_ADM --> CDN
    CDN --> TLS
    TLS --> WEB_PORTAL & WEB_PUBLIC & WEB_PWA
    TLS -->|"api.*, hooks.*"| API
    WEB_PORTAL & WEB_PUBLIC & WEB_PWA -->|"HTTPS REST / SSE / WSS"| API
    WEB_PUBLIC -.->|"Pre-signed PUT"| S3_Q
    WEB_PORTAL -.->|"Signed GET (attachment)"| FILES_HOST --> S3_P
    CDN -.-> S3_CDN

    API --> PGB
    W_CRIT & W_WF & W_REND & W_CAMP & W_BATCH --> PGB
    PGB --> PG_PRI -->|"WAL Streaming"| PG_REP
    API -.-> PG_REP
    W_BATCH -.-> PG_REP

    API <--> R_CACHE
    W_CRIT & W_WF & W_REND & W_CAMP & W_BATCH <--> R_CACHE
    W_CRIT --> R_QUEUE
    R_QUEUE --> W_CRIT & W_WF & W_REND & W_CAMP & W_BATCH

    W_REND <--> S3_Q & S3_P
    W_BATCH <--> S3_P
    API -.-> KMS
    API & W_CRIT & W_WF & W_CAMP & W_BATCH <--> EXT
    API & W_CRIT & W_WF & W_REND & W_CAMP & W_BATCH --> OTEL
```

### 7.2 Frontend / Backend Communication Architecture
```mermaid
sequenceDiagram
    autonumber
    participant WP as web-portal / web-public / web-pwa
    participant PKG as Shared Pure Packages<br/>(@repo/form-engine, @repo/api-client)
    participant EDGE as Edge CDN / WAF
    participant API as NestJS api-core
    participant WS as Socket.IO (Redis Adapter)

    Note over WP,PKG: Build-Time Contract Coupling Only (Zero backend imports)
    PKG-->>WP: OpenAPI-typed SDK + Zod + AST logic evaluator

    rect rgb(235, 245, 255)
        Note over WP,API: 1. Public Cached Read (SSR/ISR Event Site & Form Schema)
        WP->>EDGE: GET https://summit.acme.com/events/2027 (or /public/v1/forms/:slug)
        EDGE-->>WP: Cached HTML/JSON (ETag, Surrogate-Key, TTFB <= 200ms)
    end

    rect rgb(235, 255, 240)
        Note over WP,API: 2. Authenticated REST Mutation (Idempotent + Zero-Trust)
        WP->>API: POST /api/v1/events (Bearer JWT + Idempotency-Key + X-Correlation-Id)
        API-->>WP: 201 Created {data, meta} (or RFC 7807 Problem JSON)
    end

    rect rgb(255, 248, 230)
        Note over WP,API: 3. AI Assistant Token Streaming (HTTP/2 SSE)
        WP->>API: POST /api/v1/ai/form-generator/stream (Accept: text/event-stream)
        API-->>WP: event: delta / event: tool_result / event: done (tokens metered)
    end

    rect rgb(245, 235, 255)
        Note over WP,WS: 4. Real-Time Bi-Directional Events (Live Polls, Headcount, Approvals)
        WP->>WS: WSS Connect (JWT handshake → room t:{tenantId}:event:{eventId})
        WS-->>WP: poll.tally_updated / checkin.headcount / approval.new_task
    end

    rect rgb(255, 235, 235)
        Note over WP,API: 5. Direct-to-S3 File Upload (Zero API Stream Load)
        WP->>API: POST /public/v1/uploads/presign {mime, size}
        API-->>WP: {uploadUrl, fileId} (uploads-quarantine, TTL 5m)
        WP->>EDGE: PUT uploadUrl (direct binary to S3)
        WP->>API: POST /public/v1/uploads/{fileId}/finalize
    end
```

### 7.3 Backend Module Relationships & Dependency Boundaries
```mermaid
flowchart TB
    subgraph Shared["Shared Kernel & Ports (Zero Domain Coupling)"]
        COM["common/ (Context, Errors, Guards, Validation)"]
        INF["infrastructure/ (TenantDbService, TenantRedis, Outbox, BullMQ, Ports/Adapters)"]
    end

    subgraph Found["Foundation Layer (DOM-02, DOM-11)"]
        AUTH["auth (A)"]
        TEN["tenancy (B)"]
        ORG["organization (C)"]
        SEC["security-privacy (AF/AG)"]
        ADM["platform-admin (AI)"]
        DEV["developer-portal (AH)"]
    end

    subgraph Core["Core Business Domains (Facades + Outbox Events ONLY)"]
        EVT["events (D)"]
        FRM["forms (E)"]
        SUBM["submissions (F)"]
        SRV["surveys (G)"]
        TKT["ticketing (H)"]
        ATT["attendees (I)"]
        SITE["websites (J)"]
        PAY["payments (S)"]
        LED["ledger (T)"]
        BIL["billing (AE)"]
        DOC["documents (U)"]
        ESIG["esignatures (V)"]
        CRM["crm (W)"]
        MSG["communications (X/Y)"]
        INTG["integrations (Z)"]
        WH["webhooks (AA)"]
        MOB["mobile-sync (AC/AD)"]
    end

    subgraph Orch["Orchestration, AI & Analytics Layer"]
        WF["workflows (K)"]
        APP["approvals (L)"]
        AIGW["ai-gateway (M)<br/>(ONLY LLM SDK User)"]
        AIAST["ai-assistants (N–R)"]
        ANL["analytics (AB)<br/>(Read Replica Only)"]
    end

    ORG --> TEN & AUTH
    ADM --> Found
    DEV --> WH & Found

    FRM --> Found
    SUBM --> FRM
    SRV --> SUBM
    EVT --> Found
    TKT --> EVT & SUBM & PAY & LED
    PAY --> LED
    BIL --> TEN & PAY & LED
    ATT --> EVT & TKT & CRM
    MOB --> ATT & TKT
    SITE --> EVT & FRM & TKT
    DOC --> Found
    ESIG --> DOC
    MSG --> CRM
    INTG --> SEC
    WH --> SEC

    WF --> Found
    WF -.->|"Action Facades / Outbox"| Core
    APP --> WF
    AIGW --> TEN & SEC
    AIAST --> AIGW
    AIAST -.->|"Read/Draft Facades ONLY (Zero Pay/Refund/Sign)"| EVT & FRM & WF & TKT & ANL
    ANL -.->|"Read Replica + Outbox Sink"| Core
```

### 7.4 End-to-End Data Flow (Registration → Payment → Workflow → CRM → AI/Analytics)
```mermaid
flowchart LR
    A["Attendee Submits<br/>Site / Form / Checkout"] --> B["api-core<br/>Re-validate AST &<br/>Price (Integer Cents)"]
    B --> C[("PG Primary (TXN)<br/>• inventory_holds<br/>• orders (PENDING)<br/>• form_submissions<br/>• outbox_events")]
    B -->|"Create Intent"| STR["Stripe Connect<br/>(Hosted Element)"]
    STR -->|"Signed Webhook"| WH["/hooks/v1/stripe<br/>(HMAC + UNIQUE dedupe)"]
    WH -->|"q:critical"| S["Settlement TXN<br/>• held → sold<br/>• ledger DR=CR<br/>• invoice + QR ticket<br/>• outbox(order.confirmed)"]
    S --> OB["Outbox Relay →<br/>BullMQ Priority Lanes"]

    OB -->|"q:critical"| QR["PDFKit Receipt +<br/>Transactional Email"]
    OB -->|"q:workflows"| WF["Workflow DAG<br/>(Approvals / Conditions)"]
    WF --> CRM["CRM Contact Upsert<br/>+ Consent Ledger"]
    WF --> DOC["Document Gen +<br/>E-Sign Envelope"]
    WF --> EXT["Outbound HMAC Webhook<br/>& Marketplace Sync"]
    OB -->|"q:batch"| ANL["analytics_events →<br/>Rollups (Read Replica)"]
    OB -->|"q:batch"| RAG["pgvector Indexing<br/>(RLS + visibility_scope)"]
    ANL --> BI["Dashboards, Exports<br/>& AI BI Semantic AST"]
    RAG --> AI["AI Support &<br/>Planning Copilots"]
```

### 7.5 Authentication, MFA, SSO, Refresh Rotation & Tenant Context Flow
```mermaid
sequenceDiagram
    autonumber
    participant Browser as Client (web-portal / web-pwa)
    participant Auth as modules/auth
    participant IdP as Google OAuth2 / SAML 2.0 / OIDC IdP
    participant Redis as Redis Cache (t:{id}:)
    participant DB as PostgreSQL (auth_sessions + FORCE RLS)
    participant Domain as Protected Domain Handler

    alt Standard Login + MFA
        Browser->>Auth: POST /api/v1/auth/login {email, password}
        Auth->>DB: Lookup user & verify Argon2id hash (check lockout counter in Redis)
        alt MFA Required / Enabled
            Auth-->>Browser: 403 ERR-003 {mfaChallengeToken (scope: mfa_only)}
            Browser->>Auth: POST /api/v1/auth/mfa/verify {code / WebAuthn assertion}
        end
    else Federated OAuth2 / Enterprise SAML SSO
        Browser->>Auth: GET /api/v1/auth/sso/init?email=user@acme.com
        Auth-->>Browser: 302 Redirect to verified IdP (PKCE + CSRF state / AuthnRequest)
        IdP-->>Auth: Callback (code or signed SAMLResponse)
        Auth->>Auth: Verify signature, dual X.509 cert, DNS-verified domain & JIT group→role map
    end

    Auth->>DB: INSERT auth_sessions (family_id, SHA-256 refresh_hash, expires_at)
    Auth->>DB: INSERT auth_audit_logs (append-only)
    Auth-->>Browser: 200 {accessToken (EdDSA, <=15m, memory)} + Set-Cookie HttpOnly Refresh Token

    Note over Browser,Domain: Subsequent Protected API Call
    Browser->>Domain: GET /api/v1/events (Authorization: Bearer JWT)
    Domain->>Redis: Verify jti not revoked · load t:{tenantId}:rbac:{userId} + entitlements
    Domain->>DB: BEGIN · SET LOCAL app.current_tenant_id = '<uuid>' · SET LOCAL app.current_user_id = '<uuid>'
    Domain->>DB: Parameterized query (enforced by FORCE RLS)
    DB-->>Domain: COMMIT · Scoped Rows Only
    Domain-->>Browser: 200 OK

    Note over Browser,Auth: Token Rotation & Replay Detection
    Browser->>Auth: POST /api/v1/auth/refresh (HttpOnly Cookie)
    alt Valid Current Hash
        Auth->>DB: Rotate hash inside same family_id (5s multi-tab grace window)
        Auth-->>Browser: New accessToken + New Refresh Cookie
    else Already-Rotated Hash (Outside 5s Grace)
        Auth->>DB: REVOKE ENTIRE family_id + log AUTH_TOKEN_REUSE_DETECTED
        Auth-->>Browser: 401 ERR-004 (Forced Re-Login)
    end
```

### 7.6 Background Job Processing (Transactional Outbox → Relay → BullMQ → DLQ)
```mermaid
flowchart TB
    subgraph WriteTxn["PostgreSQL ACID Transaction (withTenantContext)"]
        M["Business Mutation<br/>(Order / Form / Approval / Event)"]
        O["INSERT outbox_events<br/>(status='PENDING', event_id,<br/>tenant_id, hop_depth, payload)"]
    end

    subgraph Relay["worker-critical: Outbox Relay Loop"]
        POL["SELECT ... FOR UPDATE SKIP LOCKED<br/>(LISTEN/NOTIFY wakeup + 500ms poll)<br/>Check hop_depth <= 5"]
        MRK["UPDATE outbox_events<br/>SET status='PUBLISHED', published_at=now()"]
    end

    subgraph Broker["Redis 7 Queue Pool (noeviction + AOF)"]
        QC["q:critical<br/>(QR, Pay Hooks, Receipts)"]
        QW["q:workflows<br/>(DAG, SLA, CRM, Webhooks)"]
        QR["q:rendering<br/>(Chromium PDF, Badges, AV)"]
        QM["q:campaigns<br/>(Bulk Email / SMS / WA)"]
        QB["q:batch<br/>(Exports, RAG, DSR, Rollups)"]
    end

    subgraph Exec["Worker Consumer Wrapper (Every Job)"]
        VAL["1. Validate tenantId Present (else DLQ ERR-011)<br/>2. Acquire Per-Tenant Redis Concurrency Slot<br/>3. Check Idempotency Key (skip if already processed)<br/>4. Run inside withTenantContext(tenantId, fn)"]
        OK["Success → ACK + Release Slot + OTel Metric"]
        RET["Transient Error → Exponential Backoff + Jitter<br/>(Up to 5x Attempts)"]
    end

    subgraph Dead["Failure Visibility & Recovery"]
        DLQ["PostgreSQL workflow_dlq_entries / failed_jobs<br/>• Full correlationId & redacted payload<br/>• Ops Alert + One-Click Single/Bulk Replay UI"]
    end

    M --> O --> POL -->|"jobId = event_id (dedupe)"| QC & QW & QR & QM & QB
    POL --> MRK
    QC & QW & QR & QM & QB --> VAL
    VAL --> OK
    VAL --> RET
    RET -.->|"Retry"| QC & QW & QR & QM & QB
    RET -->|"Attempts Exhausted"| DLQ
    DLQ -.->|"Authorized Manual Replay"| QC & QW & QR & QM & QB
```

### 7.7 External Integration Architecture (Ports & Adapters + Security Controls)
```mermaid
flowchart LR
    subgraph Domains["Core NestJS Domain Modules (Zero Vendor SDK Imports)"]
        D_PAY["payments / ledger / billing"]
        D_AI["ai-gateway"]
        D_COM["communications"]
        D_DOC["esignatures"]
        D_AUTH["auth"]
        D_INT["integrations / webhooks"]
        D_FILE["submissions / websites"]
    end

    subgraph Ports["Typed Port Interfaces + Resilience Wrapper (Timeout · Retry · Circuit Breaker)"]
        P1["PaymentProviderPort & TaxProviderPort"]
        P2["AiProviderPort"]
        P3["EmailProviderPort & MessagingProviderPort"]
        P4["ESignProviderPort"]
        P5["IdentityProviderPort"]
        P6["ConnectorRegistry & WebhookDispatcher<br/>(+ KMS Token Vault & SSRF Egress Guard)"]
        P7["StoragePort, MalwareScanPort & DomainTlsPort"]
    end

    subgraph External["External Cloud & SaaS Providers"]
        E1["Stripe Connect · PayPal · Adyen · Stripe Tax / Avalara"]
        E2["Google Gemini · OpenAI · Anthropic · Regional ZDR / BYOK"]
        E3["Amazon SES / Postmark / Resend · Twilio SMS · Meta WhatsApp"]
        E4["Built-in Native Engine · DocuSign / Dropbox Sign"]
        E5["Google OAuth2 · Okta · Microsoft Entra ID · Google Workspace"]
        E6["Salesforce · HubSpot · Zoom · Teams · Slack · QuickBooks · Xero · Customer HTTPS"]
        E7["AWS S3 / Cloudflare R2 · ClamAV · Cloudflare for SaaS TLS"]
    end

    subgraph Ingress["Signed Inbound Webhook Ingress (/hooks/v1/:provider)"]
        IN["Raw-Body HMAC/Signature Verify<br/>+ Timestamp Replay Guard<br/>+ UNIQUE Dedupe Table → q:critical"]
    end

    D_PAY --> P1 --> E1
    D_AI --> P2 --> E2
    D_COM --> P3 --> E3
    D_DOC --> P4 --> E4
    D_AUTH --> P5 --> E5
    D_INT --> P6 --> E6
    D_FILE --> P7 --> E7

    E1 & E3 & E4 & E6 -.->|"Signed Async Callbacks"| IN
    IN -.->|"Idempotent Jobs"| Domains
```

---

# 8. Architecture Decision Records (ADRs)

All major architectural decisions are recorded individually with full **Decision, Context, Alternatives, Selected Approach, Advantages, Disadvantages, Risks, and Future Migration Considerations** inside [`docs/architecture/adr/`](./adr/README.md):

| ADR | Decision Title | Status | Link |
| :--- | :--- | :--- | :--- |
| **`ADR-001`** | Modular Monolith Backend Architecture (No Premature Microservices) | Accepted | [ADR-001](./adr/ADR-001-modular-monolith-architecture.md) |
| **`ADR-002`** | PostgreSQL 16+ with Prisma ORM as Sole Primary System of Record | Accepted | [ADR-002](./adr/ADR-002-postgresql-prisma-primary-database.md) |
| **`ADR-003`** | Five-Layer Multi-Tenant Isolation with PostgreSQL `FORCE RLS` & PgBouncer | Accepted | [ADR-003](./adr/ADR-003-multi-tenant-rls-isolation.md) |
| **`ADR-004`** | Independent Next.js Frontends & NestJS Backend Separation | **Proposed *(Ratify in P012)*** | [ADR-004](./adr/ADR-004-frontend-backend-separation-nextjs-nestjs.md) |
| **`ADR-005`** | Transactional Outbox Pattern & BullMQ Priority Queues (Temporal Deferred) | Accepted | [ADR-005](./adr/ADR-005-transactional-outbox-and-bullmq.md) |
| **`ADR-006`** | Centralized Multi-Provider AI Gateway & RLS-Scoped `pgvector` RAG | Accepted | [ADR-006](./adr/ADR-006-centralized-ai-gateway-and-pgvector-rag.md) |
| **`ADR-007`** | Pluggable Payment Abstraction, Idempotent Webhooks & Double-Entry Ledger | Accepted | [ADR-007](./adr/ADR-007-payment-abstraction-and-double-entry-ledger.md) |
| **`ADR-008`** | Rotating JWT/Cookie Auth, MFA, SAML/OIDC SSO & Default-Deny RBAC + ACL | Accepted | [ADR-008](./adr/ADR-008-auth-jwt-rotation-sso-and-rbac.md) |
| **`ADR-009`** | S3-Compatible 3-Bucket Storage, Pre-Signed Quarantine Uploads & Isolated CDN | Accepted | [ADR-009](./adr/ADR-009-object-storage-upload-quarantine-and-cdn.md) |
| **`ADR-010`** | Multi-Tier Redis Topology & Stage-1 PostgreSQL FTS behind `SearchPort` | Accepted | [ADR-010](./adr/ADR-010-redis-caching-and-search-strategy.md) |
| **`ADR-011`** | Automated Multi-Tenant Custom Domain Routing & Managed Edge ACME TLS | Accepted | [ADR-011](./adr/ADR-011-custom-domain-tls-and-edge-routing.md) |
| **`ADR-012`** | OpenTelemetry Vendor-Neutral Observability & Tamper-Evident Audit Spine | Accepted | [ADR-012](./adr/ADR-012-observability-opentelemetry-and-audit-trail.md) |
| **`ADR-013`** | Isolated Headless Chromium PDF/Badge Worker Pool & Streaming Exports | Accepted | [ADR-013](./adr/ADR-013-pdf-rendering-and-async-exports.md) |

---

# 9. Unresolved Decisions, Technical Risks & Implementation Implications

### 9.1 Unresolved Architectural Decisions
| ID | Decision Item | Impact | Target Resolution Prompt | Upstream Ref |
| :--- | :--- | :--- | :--- | :--- |
| **`UD-01`** | **Starter Vite/Express vs. Target Next.js/NestJS Monorepo Ratification** | **CRITICAL** — Blocks Phase 05 scaffolding (`P019–022`). Confirm migration to Turborepo + Next.js + NestJS (`ADR-004`). | **`PROMPT 012`** | `R-09`, `URR-001` |
| **`UD-02`** | **Cloud Provider & Managed Runtime Selection** (AWS `EKS/Fargate + RDS + S3` vs. GCP `GKE/Cloud Run + Cloud SQL + R2/GCS`) | High — Governs Terraform IaC, KMS, IAM, and R2 vs. S3 egress economics. | `PROMPT 012` / `P160` | `URR-011` |
| **`UD-03`** | **NestJS HTTP Adapter Selection** (Fastify vs. Express) | Medium — Fastify gives higher raw req/s; Express has broadest third-party middleware ecosystem (e.g., SAML/raw-body hooks). | `PROMPT 012` | `TDR-03` |
| **`UD-04`** | **Super Admin Deployment Topology** (Route group inside `web-portal` vs. standalone `apps/web-admin` container in VPN-restricted origin) | Medium — Standalone maximizes security isolation for SaaS internal ops (`P145`). | `PROMPT 012` / `P019` | `DOC-010` §2 |
| **`UD-05`** | **Commercial Payment/Tax/AI/Comms Vendor Accounts & Pricing Tier Numerics** | High — Stripe Connect KYC, ZDR AI DPAs, ESP warmup, Twilio A2P 10DLC, Meta WABA, and exact SaaS quota ceilings. | `P086`, `P100`, `P113–114`, `P130` | `URR-005..008`, `URR-012` |
| **`UD-06`** | **Data Residency Regions at GA** (Single-region HA vs. US + EU cell-based deployment day-1) | Medium — EU enterprise procurement may require dedicated EU PG/S3 cells sooner. | `PROMPT 014` / `P160` | `URR-013` |
| **`UD-07`** | **Temporal Adoption Criteria** (Confirm BullMQ-only vs. adding Temporal if specific >30d saga requirements arise) | Low — Cleanly isolated behind `WorkflowOrchestratorPort`. | `PROMPT 078` / `P151` | `ADR-005` |

### 9.2 Key Technical Risks (Cross-Referenced to `DOC-010` `AR-01`–`AR-13`)
1. **CRITICAL — Cross-Tenant Leakage (`AR-02`, `AR-07`)**: Enforced via 5-layer defense, `SET LOCAL` under PgBouncer transaction pooling, CI RLS coverage check querying `pg_class`, and adversarial `P157` test suite (**0 leaks tolerated**).
2. **CRITICAL — Flash-Sale Overselling & Deadlocks (`AR-04`)**: Atomic conditional `UPDATE` + `CHECK` constraint + sorted UUID lock ordering + zero network calls inside DB transactions + idempotent webhooks.
3. **CRITICAL — SSRF, XSS, Malware & Raw PAN (`AR-08`, `NEG-054`)**: Pre-connect IP/DNS SSRF validator (re-checks redirects), isolated `files.<domain>` download host, ClamAV quarantine, CSP/DOMPurify, and global PAN/CVV reject middleware.
4. **HIGH — Modular Monolith Erosion (`AR-03`)**: Prevented strictly via CI `dependency-cruiser` rules, facade-only imports, and event-driven choreography.
5. **HIGH — AI Margin Erosion & Unsafe Tool Actions (`AR-06`)**: 100% gateway routing, hard tenant USD/token caps, zero unilateral mutating financial tools, RLS-filtered `pgvector` RAG, CI golden-set evals (`≥95%`).
6. **HIGH — Chromium/Export OOM & Queue Starvation (`AR-05`, `AR-11`)**: Physically isolated `worker-rendering` & `worker-batch` pools, KEDA scaling, per-tenant Redis semaphores, and `hopDepth ≤ 5`.
7. **HIGH — Blocking Zero-Downtime Migrations (`AR-13`)**: Expand → Backfill → Contract, `CREATE INDEX CONCURRENTLY`, CI migration safety linter, staging dry-run.

### 9.3 Concrete Implementation Implications for Engineers (Phases 04–33)
* **Phase 04 (`P015–018` UI/UX)**: Build design tokens & accessible Radix/shadcn components cleanly inside `@repo/ui` so all 3 Next.js apps (`web-portal`, `web-public`, `web-pwa`) inherit one visual language without duplicating components.
* **Phase 05 (`P019–022` Infra)**: Stand up Turborepo + `dependency-cruiser` + Docker Compose (with **dual Redis**, PostgreSQL 16 + `pgvector`, PgBouncer, MinIO 3 buckets, Mailpit, ClamAV) + OpenAPI client codegen **before** writing domain features.
* **Phase 06 (`P023–025` Database)**: Include `tenant_id UUID NOT NULL` as leading key on every composite index of tenant tables; pair every Prisma table migration with its custom SQL `ENABLE/FORCE RLS` policy, append-only triggers (where applicable), and partition strategy; configure the `app_runtime` (`NOBYPASSRLS`) role from day one.
* **Phases 07–29 (Feature Implementation)**: Write domain logic strictly inside `modules/<name>/`, communicate across domains solely via `*.facade.ts` and `outbox_events`, enforce zero external HTTP calls inside DB transactions, route 100% of LLM calls through `ai-gateway`, and write automated RLS + unit + integration tests alongside every module (`P157` cannot be bolted on at the end).

---

# 10. Prompt 011 Acceptance Criteria Verification Checklist

| # | Acceptance Criterion / Deliverable | Status | Location |
| ---: | :--- | :--- | :--- |
| 1 | Exact prompt number, title, phase, and upstream dependencies verified | Complete | Document Header |
| 2 | All 11 required Architecture Overview layers defined | Complete | §1.1–§1.11 |
| 3 | All 14 required Application Surfaces/Modules defined with strict boundaries | Complete | §2 |
| 4 | Backend Architecture (modular monolith decision, boundaries, facades, comms, dependencies, shared services, workers, events, errors, transactions) | Complete | §3.1–§3.8 |
| 5 | Data Architecture (entities, ownership, relationships, tenant ownership, lifecycle, txns, audits, retention, archiving — zero premature SQL DDL) | Complete | §4.1–§4.4 |
| 6 | Infrastructure Architecture (dev/stage/prod, hosting, containers, PG, cache, queue, S3, CDN, monitoring, logging, backups, DR) | Complete | §5.1–§5.4 |
| 7 | Scalability & Reliability (all 8 load vectors, bottlenecks, mitigations, graceful degradation) | Complete | §6.1–§6.2 |
| 8 | All 7 required Mermaid diagrams (+ bonus Conceptual ERD) | Complete | §4.1, §7.1–§7.7 |
| 9 | Individual ADRs created for every major decision (with all 8 required sections) | Complete (`13 ADRs + README`) | `docs/architecture/adr/` |
| 10 | Unresolved decisions, risks & implementation implications clearly documented | Complete | §9.1–§9.3 |
| 11 | Zero premature code implementation (`src/`, `package.json` untouched) | Verified | Spec-only deliverable |
| 12 | Saved to `docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md`, ADRs in `docs/architecture/adr/`, status tracker updated | Complete | Pending Final Tracker Update |
