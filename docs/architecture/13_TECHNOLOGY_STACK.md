# PROMPT 013 — Technology Stack Selection and Validation

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-013-TECHNOLOGY-STACK` |
| **Prompt Number** | `PROMPT 013` |
| **Prompt Title** | Technology Stack Selection and Validation |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Authoring Role** | CTO, Principal Full-Stack Architect, Database Architect, DevOps Architect & Technology Research Specialist |
| **Document Version** | `1.0.0` (Validation & Ratification Recommendation) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 010` (`docs/architecture/10_HIGH_LEVEL_ARCHITECTURE.md`), `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` + `ADR-001`–`ADR-013`), `PROMPT 012` (`docs/architecture/12_SYSTEM_MODULE_DECOMPOSITION.md`, `12_MODULE_DEPENDENCY_MAP.md`) |
| **Companion Deliverable** | [`docs/architecture/13_TECHNOLOGY_DECISION_MATRIX.md`](./13_TECHNOLOGY_DECISION_MATRIX.md) |
| **Downstream Consumers** | `PROMPT 014` (Scalability / API Strategy per roadmap), `PROMPT 015–018` (UI/UX & Design System), `PROMPT 019–022` (Monorepo, Docker & CI Foundation), `PROMPT 023–025` (PostgreSQL & Prisma Schema), `PROMPT 026–168` (Implementation, QA, Deployment & Audit) |
| **Implementation Status** | **TECHNOLOGY SELECTION & VALIDATION ONLY — `0 / 160` FRs implemented; zero packages installed; zero repository source files modified** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Workspace Reconciliation Disclosures**:
> 1. *Prompt Title Reconciliation*: `docs/PROJECT_STATUS.md` previously tracked `PROMPT 013` with the short placeholder label *"API Strategy"* after `PROMPT 012` took *"System Module Decomposition"*. Per the authoritative prompt issued by the user, this deliverable fulfills **PROMPT 013 — Technology Stack Selection and Validation**, directly addressing the open technology decisions (`R-09` / `URR-001` and `UD-01`–`UD-04`) flagged in `DOC-011` and `DOC-012`.
> 2. *Workspace Baseline Inspection (`2026-12-30`)*: Inspected root `package.json` and `metadata.json`. Starter template currently holds `react@^19.0.1`, `vite@^8.3.0`, `@tailwindcss/vite@^4.3.3`, `tailwindcss@^4.3.3`, `express@^4.21.2`, `typescript@^7.0.2`, `lucide-react@^0.546.0`, `@google/genai@^2.4.0`, `dotenv@^17.2.3`, and `tsx@^4.21.0`. **No packages were installed and no application/config files were modified in this prompt.**
> 3. *Scope Fidelity*: Preserves all approved architectural invariants from `DOC-010`–`DOC-012`: **Modular Monolith Backend** (`ADR-001`), **PostgreSQL as Sole Primary System of Record with `FORCE RLS` & `pgvector`** (`ADR-002`, `ADR-003`, zero Firestore substitution), **Independent Next.js Frontends + NestJS Backend** (`ADR-004`), **Transactional Outbox + BullMQ** (`ADR-005`), **Centralized AI Gateway** (`ADR-006`), **Ports & Adapters** for all external vendors (`ADR-007`–`ADR-013`).

---

## Executive Summary

This document evaluates, selects, and version-validates the complete production technology stack for the **Enterprise AI-Powered Event Management, Advanced Form Builder, Workflow Automation & Business Process SaaS** (`48` logical modules, `12` bounded contexts, `38` FRS domains, `160` functional requirements).

**Core Principle — Minimal Necessary Complexity**:
* **One Primary Language (TypeScript)** across frontend, backend, workers, and shared pure packages (`@repo/form-engine`, `@repo/pricing-math`, `@repo/qr-crypto`, `@repo/contracts`) so conditional form logic, formula calculations, pricing math, and Zod validation share **100% deterministic parity** (`AC-029`, `AC-030`).
* **One Primary Database (PostgreSQL 18 GA, ≥16 compatible)** handling relational OLTP, double-entry ledger, `FORCE RLS`, JSONB dynamic schemas, Full-Text Search (Stage 1), and `pgvector` RAG embeddings — **zero premature MongoDB, Pinecone, or Kafka clusters**.
* **One Backend Codebase (`apps/api` — NestJS Modular Monolith)** deployed in isolated `APP_ROLE` containers (`api`, `worker-critical`, `worker-workflows`, `worker-rendering`, `worker-campaigns`, `worker-batch`).
* **Replaceable External Boundaries** — every payment, tax, AI, email, SMS, WhatsApp, e-signature, SSO, storage, search, and TLS vendor sits behind a typed port interface.

*(Full side-by-side 9-criterion scoring tables live in [`13_TECHNOLOGY_DECISION_MATRIX.md`](./13_TECHNOLOGY_DECISION_MATRIX.md).)*

---

# 1. Frontend Stack Evaluation & Selection

Supports three independently deployable applications (`apps/web-portal`, `apps/web-public`, `apps/web-pwa`, plus optional isolated `apps/web-admin` build target) sharing internal packages (`@repo/ui`, `@repo/form-engine`, `@repo/pricing-math`, `@repo/qr-crypto`, `@repo/api-client`).

| Layer | Evaluated Options | Selected Technology | Justification (Mapped to `DOC-010`–`012` Requirements) |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js (App Router), Vite + React SPA, Remix/React Router 7 | **Next.js `16.x` (App Router) + React `19.3.x`** | Delivers SSR/ISR + Edge surrogate-key caching required for SEO custom-domain Event Microsites (`SITE-FR-004`, `PERF-01` LCP `≤1.8s`, `PERF-02` Form `≤1.2s`), while hosting rich client-side studio builders inside `web-portal`. Starter Vite SPA lacks native SSR/ISR (`R-09`). |
| **Language** | TypeScript `7.x`, TypeScript `6.x`, JavaScript | **TypeScript `7.x` (or `6.x` fallback where decorator tooling lags — see §9.3)** | Strict static typing across 48 modules and shared contracts. TypeScript 7's Go-based compiler accelerates monorepo typechecks dramatically; see §9.3 compatibility gate with NestJS decorator metadata / ESLint tooling. |
| **Styling** | Tailwind CSS `4.x`, CSS Modules, styled-components/Emotion | **Tailwind CSS `4.3.x`** | Zero-runtime CSS engine, CSS-first `@theme` design tokens mapped cleanly into `@repo/ui` for multi-tenant white-label branding variables without runtime JS style-recalculation overhead. Matches starter repo major version. |
| **UI Component System** | shadcn/ui (Radix / Base UI), MUI, Ant Design, Chakra UI | **shadcn/ui CLI `v4+` on Radix UI Primitives** *(with Base UI compatibility noted)* | Full source ownership inside `@repo/ui`, zero runtime vendor lock-in, WCAG 2.2 AA accessible keyboard/ARIA semantics, clean white-label theming via CSS variables, and zero bloated enterprise CSS bundle leaking into `web-public`. |
| **Icons** | Lucide React, Heroicons, Tabler Icons | **Lucide React `1.x`** | Tree-shakeable, consistent stroke geometry, already aligned with starter repo & shadcn/ui conventions. |
| **Form Management** | React Hook Form, Formik, TanStack Form | **React Hook Form `7.94.x`** | Uncontrolled ref-based inputs prevent full-tree re-renders on massive 100+ field dynamic forms and studio property inspectors. Stays on stable `v7` (`v8` is still beta — excluded). |
| **Schema Validation** | Zod `4.x`, Valibot, Yup | **Zod `4.6.x`** *(via `@hookform/resolvers` `7.x`)* | Single source of truth shared between browser, `@repo/form-engine`, and NestJS API. Native `z.toJSONSchema()` aligns cleanly with **OpenAPI 3.1** (JSON Schema Draft 2020-12) and compiled fast paths (`z.compile()`). |
| **Data Fetching & Server State** | TanStack Query, SWR, RTK Query | **TanStack Query `v5.109.x`** | Mature caching, optimistic updates, cursor-pagination infinite queries, request dedupe, retry/backoff, and deterministic full-cache wipe keyed by `[tenantId, workspaceId, ...]` on logout/tenant switch. |
| **Client-Side State** | Zustand, Redux Toolkit, Jotai | **Zustand `5.1.x`** *(+ Immer middleware)* | Lightweight, zero-boilerplate store for Form Builder canvas, Website Block Editor, Workflow Designer UI state, and undo/redo history stacks without coupling server entities into global stores. |
| **Data Grids / Tables** | TanStack Table, AG Grid Community/Enterprise | **TanStack Table `v9.x`** *(+ virtualization)* | Headless, tiny bundle, integrates cleanly with shadcn/ui, supports 100K+ virtualized submission/attendee/CRM tables with server-side cursor pagination and RBAC PII-masking cells. No AG Grid commercial license lock-in. |
| **Drag-and-Drop** | `dnd-kit`, Pragmatic Drag and Drop, react-beautiful-dnd (deprecated) | **`@dnd-kit/core` `6.3.x`** *(+ `@dnd-kit/sortable`)* | Accessible keyboard + touch + pointer drag-and-drop for Form Builder fields, multi-column layouts, Website Builder sections, and agenda session ordering (WCAG 2.2 AA). Zero unmaintained legacy deps. |
| **Visual Workflow Builder** | React Flow (`@xyflow/react`), Rete.js, JointJS | **React Flow (`@xyflow/react` `13.1.x`)** | Industry-standard React node/edge DAG canvas powering `MOD-19` (`≤50` nodes, custom Trigger/Condition/Action/Approval/AI nodes, minimap, zoom, validation overlays, keyboard navigation). |
| **Charts & Analytics** | Recharts, Apache ECharts, Chart.js, Visx | **Recharts `3.11.x`** *(default KPIs/dashboards)* + **Apache ECharts `6.1.x`** *(lazy-loaded only in BI/analytics heatmaps, funnels & large series)* | Recharts gives idiomatic React JSX composition for 90% of standard charts; ECharts handles heavy canvas-rendered cross-tabs, geo maps, and dense time-series (`10K+` points) cleanly on demand without bloating `web-public`. |
| **Rich Text Editing** | Tiptap, Lexical, Slate, Quill | **Tiptap `3.35.x`** *(+ **DOMPurify `3.5.x`** server/client sanitize)* | ProseMirror-backed headless editor with strong TypeScript support for email campaigns, document/waiver templates (`MOD-30`), event descriptions, and merge-tag (`{{attendee.first_name}}`) custom inline nodes. |
| **Offline PWA & QR Scan** | Serwist (Workbox successor), next-pwa (unmaintained) | **Serwist `9.6.x`** + native **IndexedDB** (Web Crypto `AES-GCM` wrapper) + WebRTC QR (`BarcodeDetector` + WASM fallback) | Active Next.js App Router compatible Service Worker tooling for `apps/web-pwa` (`MOD-40`, `MOD-41`), delivering `PERF-05` (`≤50ms` offline scan) and reliable background delta sync across 60m venue Wi-Fi outages (`R-06`). |
| **Accessibility** | Radix/shadcn ARIA + `axe-core` + `eslint-plugin-jsx-a11y` | **`@axe-core/playwright` `4.14.x`** + **`eslint-plugin-jsx-a11y`** | Automated WCAG 2.2 AA enforcement in CI across forms, checkout, event microsites, and portal studios — directly backing Form Builder's built-in accessibility checker (`FORM-FR-005`). |
| **Frontend Testing** | Vitest + RTL + Playwright + Storybook | **Vitest `5.1.x`**, **Testing Library**, **Playwright `1.65.x`**, **Storybook `11.1.x`** | Shared Vitest runner across pure packages and UI units; Playwright covers real-browser drag-and-drop, checkout, offline PWA, and WCAG E2E; Storybook documents `@repo/ui` states and visual regressions. |

> **Bundle Isolation Rule**: `React Flow`, `Tiptap`, `Recharts`/`ECharts`, `dnd-kit`, and `Storybook` dependencies are **strictly banned** from `apps/web-public` so public Event Websites and Form Renderer retain minimal JS payloads (`LCP ≤1.8s`, `INP ≤200ms`).

---

# 2. Backend Stack Evaluation & Selection

Powers the **single NestJS Modular Monolith codebase** (`apps/api`) deployed into stateless `APP_ROLE=api` and `APP_ROLE=worker-*` container roles (`ADR-001`, `ADR-004`).

| Layer | Evaluated Options | Selected Technology | Justification |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js LTS, Bun, Deno | **Node.js `26.x` LTS ("Lithium")** *(EOL Apr 2029; `24.x` Krypton EOL Apr 2028 compatible)* | Native Active LTS with full V8 ecosystem maturity for NestJS, Prisma, BullMQ, OpenTelemetry, SAML XML, Chromium/Playwright, and native `Temporal` API. Avoids Node 22 ("Jod") which hits EOL April 30, 2027. |
| **Backend Framework** | NestJS, Fastify standalone, Express standalone, Hono, Go/Java | **NestJS `12.x`** | Enforces modular encapsulation (`28` packages / `48` logical modules), DI, guards, interceptors, lifecycle hooks, exception filters, and multi-role standalone worker bootstrap (`worker.ts`) — solving the structural risks of bare Express at 160-FR enterprise scale. |
| **HTTP Adapter (`UD-03`)** | Fastify `5.x`, Express `4/5` | **Fastify `5.12.x`** *(Recommended for `UD-03`)* | Higher throughput/lower tail latency for `≥2,500 req/s` form ingestion & `≥1,000 req/s` checkout bursts, native JSON schema serialization, clean raw-body plugin hook for webhook HMAC verification, and mandatory peer alignment with NestJS 12 `@nestjs/platform-fastify`. *(Express remains an explicit fallback only if a specific legacy SAML middleware requires it — verify in `P019` spike.)* |
| **REST Architecture** | Versioned REST (OpenAPI 3.1), GraphQL, tRPC | **Versioned REST (`OpenAPI 3.1`)** (`/api/v1/*`, `/public/v1/*`, `/ext/v1/*`, `/hooks/v1/*`) | Universal CDN caching on public GETs (`web-public`), predictable RFC 7807 error envelopes (`ERR-001`–`118`), easy rate limiting, standard enterprise developer API & MCP tool generation (`MOD-37`), and straightforward webhook ingress. *(tRPC lacks external partner ergonomics; GraphQL adds unnecessary N+1/DoS complexity and weakens edge caching.)* |
| **Real-Time / WebSockets** | Socket.IO + Redis Adapter, native `ws`, Ably/Pusher | **Socket.IO `4.8.x`** + `@socket.io/redis-adapter` *(+ **HTTP/2 SSE** for AI token streaming)* | Built-in room scoping (`t:{tenantId}:event:{eventId}`), auto-reconnection with polling fallback through corporate venue firewalls, horizontal multi-pod fan-out via Redis Pub/Sub for live polls (`5,000 votes/3s`) & check-in headcounts. Zero per-message SaaS tax. |
| **Background Workers & Job Queues** | BullMQ + Redis, pg-boss, RabbitMQ/SQS, Temporal | **Transactional Outbox (PostgreSQL) + BullMQ `6.x` (dedicated Redis `noeviction` AOF)** *(Temporal deferred)* | Sub-second dispatch (`PERF-06 ≤1.5s`), 5 priority-isolated queues (`q:critical`, `q:workflows`, `q:rendering`, `q:campaigns`, `q:batch`), delayed/cron jobs, per-tenant concurrency semaphores, zero extra broker ops. Temporal remains deferred behind `WorkflowOrchestratorPort` (`ADR-005`). |
| **Event Processing** | Internal Event Bus + PG Transactional Outbox, Kafka/NATS | **PostgreSQL Transactional Outbox (`FOR UPDATE SKIP LOCKED` + `LISTEN/NOTIFY`)** → BullMQ | Guarantees atomic commit between domain state mutation and event emission (`NFR-05` zero silent loss) with zero distributed 2PC or Kafka cluster cost. Kafka is unnecessary below `>50K events/s` sustained. |
| **Validation** | Zod `4.x` (Standard Schema), `class-validator`, TypeBox | **Zod `4.6.x`** *(NestJS 12 native Standard Schema / `nestjs-zod` bridge verified in `P019`)* | Eliminates dual DTO validation (`class-validator` + frontend Zod), prevents mass-assignment (`NEG-030`), shares exact schemas with `@repo/form-engine` and React Hook Form, and emits native JSON Schema 2020-12 for OpenAPI 3.1. |
| **Authentication** | Custom NestJS Auth + Passport/WebAuthn/`@node-saml`, Auth0/Clerk/Cognito | **First-Party NestJS Auth (`MOD-01`)** using **Argon2id**, `jose` (`EdDSA`/`RS256` JWTs), `@simplewebauthn/server` (FIDO2/Passkeys), `otpauth` (TOTP), `openid-client` (OIDC/OAuth2), `@node-saml/node-saml` (SAML 2.0) | Avoids extreme per-MAU vendor pricing on high-volume attendee/organizer populations, preserves total ownership of `auth_sessions` token-family replay detection, dual X.509 SAML rollover, DNS-verified domain claims, and strict `FORCE RLS` linkage (`ADR-008`). |
| **Authorization** | Custom Default-Deny RBAC + Resource ACL Guard, CASL, SpiceDB/OPA | **In-Process Default-Deny RBAC + Workspace + `resource_acls` Guard (`MOD-06`)** *(Redis-cached, `≤1s` invalidation)* | Direct deterministic evaluation of `<domain>:<resource>:<action>`, custom role anti-escalation ceilings (`BR-009`), `pii:read_unmasked` masking flags, and time-bounded external sharing ACLs without network latency or external policy-server drift. |
| **PDF & Badge Rendering** | Headless Chromium (Playwright) + PDFKit, Gotenberg, DocRaptor | **Hybrid**: **PDFKit** *(simple receipts/QR tickets in `worker-critical`)* + **Pooled Playwright Chromium** *(HTML/CSS invoices, certificates, 300 DPI badges in isolated `worker-rendering`)* | Isolates Chromium RAM/CPU blast radius, avoids per-PDF SaaS fees at 100K+ event scale, and supports rich RTL/CJK/Unicode fonts (`ADR-013`). |
| **API Documentation** | `@nestjs/swagger` (OpenAPI 3.1) + Scalar UI / Redoc | **`@nestjs/swagger` (OpenAPI 3.1 JSON)** + **Scalar** (interactive Developer Portal & Try-It Sandbox) + auto-generated **`@repo/api-client`** | Zero contract drift (CI fails on uncommitted OpenAPI diff); feeds both internal frontend SDK and external Developer Portal (`MOD-37`) + MCP tool schema exports. |

---

# 3. Database and Data Services Evaluation & Selection

| Layer | Evaluated Options | Selected Technology | Justification |
| :--- | :--- | :--- | :--- |
| **Primary Database** | PostgreSQL `18` / `17`, MySQL 8, Firestore/MongoDB | **PostgreSQL `18.x` GA** *(compatible with `16+`/`17` LTS; `19` excluded until GA on managed clouds)* | Sole ACID system of record (`CON-02`, `ADR-002`). Native `FORCE ROW LEVEL SECURITY`, `CHECK` inventory invariants, balanced double-entry ledger triggers, `JSONB`+GIN, declarative monthly partitioning, `pg_trgm`, and `pgvector`. Zero Firestore substitution. |
| **Connection Pooling** | PgBouncer, AWS RDS Proxy, Supabase Supavisor | **PgBouncer `1.26.x`** *(Transaction Pooling Mode)* | Lightweight, cloud-portable, handles 10,000+ client connections cleanly. Strictly paired with transaction-scoped `SET LOCAL` (`select set_config(..., true)`) and `NOBYPASSRLS` `app_runtime` role to eliminate pool bleed (`ADR-003`). |
| **ORM & Data Access** | Prisma ORM `7.x`, Prisma ORM `8.x`, Drizzle ORM, TypeORM | **Prisma ORM `7.x` (Pinned)** *(see §9.3 & Decision Matrix for explicit `Prisma 7` vs `Prisma 8` vs `Drizzle` analysis)* | Mature `schema.prisma` contract, battle-tested `prisma migrate`, driver adapters (`@prisma/adapter-pg`), and clean `withTenantContext()` transaction wrapper. *Important note*: **Prisma 8** (`v8.0.1`) is a brand-new rewrite that removes `$extends` and renames schema/CLI flows; **Drizzle** offers native `pgPolicy()` declarations. Keeping `prisma@7` minimizes launch risk while preserving an audited upgrade/comparison gate before `P023` (see Unresolved Decisions). |
| **Database Migrations** | Prisma Migrate + Custom SQL Migration Files, Flyway, Liquibase | **Prisma Migrate (`prisma@7`) + Checked-In Custom SQL** *(RLS policies, triggers, partitions, `CONCURRENTLY` indexes)* | Single versioned migration history inside `apps/api/prisma/migrations/`, enforcing **Expand → Backfill → Contract** zero-downtime rules + CI SQL safety linter (`P025`, `P163`). |
| **Cache & Queue Store** | Redis `8.x` (or Valkey `8.x`), Memcached | **Two Physically Isolated Managed Pools**: `redis-cache` (`volatile-lru`) & `redis-queue` (`noeviction` + AOF `everysec`) — **Redis `8.x` / Valkey-compatible** | Prevents cache eviction pressure from ever dropping BullMQ jobs (`ADR-010`). Powers rate limiting, session revocation, RBAC cache (`<1ms`), custom-domain lookup, live poll `HINCRBY` absorption, distributed locks, and Socket.IO adapter. Valkey compatibility eliminates Redis licensing lock-in. |
| **Search Infrastructure** | PostgreSQL FTS + `pg_trgm`, Meilisearch, Typesense, OpenSearch | **Stage 1: PostgreSQL FTS (`tsvector`) + `pg_trgm` + GIN** behind **`SearchPort`** → **Stage 2: OpenSearch `3.x`** *(trigger: `>10M` indexed records or p95 `>500ms`)* | Zero extra infrastructure/sync bugs at launch; inherits `FORCE RLS` automatically (`ADR-010`). OpenSearch adapter drops in cleanly behind `SearchPort` for typo-tolerant faceted search at high scale. |
| **Vector Database (RAG)** | `pgvector` inside PostgreSQL, Pinecone, Qdrant, Weaviate | **`pgvector` (`0.8.x` / `1.0.x`) inside PostgreSQL** *(HNSW index + `FORCE RLS`)* | Guarantees **atomic transactional deletion** of KB embeddings (no orphan PII chunks after DSR/doc delete — `BR-041`), enforces tenant & `PUBLIC_EVENT`/`INTERNAL` scope via native RLS, and eliminates a separate vector database bill (`ADR-006`). Migrate behind `VectorStorePort` only if `>50M` vectors or dedicated ANN SLA needed. |
| **Object Storage** | AWS S3, Cloudflare R2, Google Cloud Storage, MinIO (local) | **S3-Compatible 3-Bucket Architecture** (`uploads-quarantine`, `tenant-assets-private`, `public-media-cdn`) via `@aws-sdk/client-s3` + **MinIO** locally | Strict isolation, zero-trust pre-signed PUT uploads, **ClamAV** (`clamscan` `2.4.x`) quarantine scanning, cookie-less `files.<domain>` download origin, KMS AES-256, Versioning + CRR + optional WORM Object Lock (`ADR-009`). **Cloudflare R2** is strongly recommended for `public-media-cdn` / heavy exports due to `$0` egress fees. |
| **Backups & PITR** | Managed PG WAL archiving + CRR snapshots + S3 Object Versioning | **Continuous WAL Archiving (`RPO ≤5m`)** + Daily 35-day Snapshots + Cross-Region S3 CRR + Quarterly Restore Drills | Backed by PostgreSQL `outbox_events` recovery even on total Redis wipe (`DOC-011` §5.4). |
| **Reporting & Analytics Queries** | PostgreSQL Read Replicas + Rollups, ClickHouse, BigQuery | **Stage 1: PG Read Replicas + Partitioned `analytics_events` + Materialized Rollups** behind `AnalyticsQueryPort` → **Stage 2: ClickHouse** *(trigger: `>100M events/mo`)* | Meets `PERF-07` (`≤800ms` on 100K rows; `≤2.5s` on 1M+) while protecting OLTP primary and reusing existing PostgreSQL security/masking controls. |
| **Database Scaling Path** | Vertical + Read Replicas + Partitioning → Cell Sharding | **3-Stage Scaling**: (1) HA Primary + 1–2 Read Replicas + Monthly Partitions; (2) OLAP offload (`ClickHouse`); (3) Tenant-to-Shard Regional Cells (US/EU/APAC) | Zero upfront sharding complexity; clean directory-based tenant sharding path for Fortune 500 residency & scale (`ADR-002`). |

---

# 4. AI Infrastructure Evaluation & Selection

> **Design Discipline**: **Not every AI feature requires a separate model or microservice.** All **8 Specialized AI Assistants** (`P092–099`), workflow AI nodes (`P082`), and AI Business Insights (`P125`) share **one centralized `modules/ai-gateway` (`MOD-22`)** inside the NestJS backend with **tiered model routing** (fast/economical model for classification, forms, drafts, and support; stronger reasoning model only for complex planning, optimization, and semantic BI synthesis).

| Capability | Evaluated Options | Selected Approach | Key Guarantees |
| :--- | :--- | :--- | :--- |
| **Primary LLM Provider** | Google Gemini API / Vertex AI, OpenAI, Anthropic | **Google Gemini** (`@google/genai` `3.12.x`) — **Tiered**: Flash class *(default high-volume/low-latency)* + Pro/Reasoning class *(complex synthesis)* | Strong price/performance, native structured JSON outputs, long context for event docs/RAG, low TTFT (`PERF-09`: `≤1.5s` Flash), and regional/Vertex ZDR enterprise paths. Starter repo already aligns with `@google/genai` (note upgrade to `3.x` in `P019`). |
| **Fallback / Secondary Providers** | OpenAI (`openai` `7.83.x`), Anthropic (`@anthropic-ai/sdk` `1.25.x`), Enterprise Regional ZDR / BYOK | **Multi-Provider Circuit Breaker Failover**: Primary (Gemini) → Secondary (OpenAI) → Tertiary (Anthropic) → Enterprise BYOK / Regional ZDR Endpoint | Zero single-vendor outage risk (`AC-072`), zero customer lock-in, automatic per-provider health probes. |
| **Provider Abstraction** | Custom typed `AiProviderPort` inside `modules/ai-gateway`, LangChain/LlamaIndex, Vercel AI SDK | **Thin Custom `AiProviderPort` + Zod Structured Output Wrapper** *(Zero heavy LangChain bloat)* | Direct deterministic control over streaming SSE, retries, circuit breakers, PII redaction, exact token extraction, and KMS BYOK decryption. CI lint (`dependency-cruiser`) **bans** importing `@google/genai`, `openai`, or `@anthropic-ai/sdk` outside `infrastructure/adapters/ai/` (`BR-039`). |
| **Model Configuration** | Database-backed tier routing matrix (`ai_model_configs`) | **Dynamic Tier Mapping** (`FAST`, `BALANCED`, `REASONING`, `EMBEDDING`) in PostgreSQL + Redis cache | Swap deprecated model IDs or tune temperature/max-tokens/cost per feature or tenant tier **without redeploying code**. |
| **Embeddings** | Provider embedding API (Gemini / OpenAI `1536`-dim) | **Unified Embedding Adapter** behind `EmbeddingPort` *(dimension tagged per `ai_kb_chunks.model_version`)* | Enables safe model upgrades via background re-embed without mixing incompatible vector spaces. |
| **RAG Architecture** | PostgreSQL `pgvector` + Hybrid BM25 (`tsvector`) RRF | **Hybrid Search (pgvector HNSW + PG FTS Reciprocal Rank Fusion)** inside `FORCE RLS` | Higher recall on exact ticket names, room numbers, and policies than pure vectors alone; strict `PUBLIC_EVENT` vs. `INTERNAL` isolation (`BR-041`, `BR-049`). |
| **Prompt Management** | Git-synced DB SemVer Prompt Registry (`ai_prompts`), Langfuse, PromptLayer | **First-Party SemVer DB Prompt Registry (`P088`)** *(staged `DRAFT → STAGING → PROD`, instant rollback)* + optional **Langfuse** (self-hosted OTel-compatible tracing) | Full auditability inside PostgreSQL (`RLS`-safe, zero prompt PII leaving VPC to third-party SaaS). |
| **AI Usage Tracking & Token Accounting** | Append-only `ai_usage_ledger` in PostgreSQL | **Exact per-call token/USD accounting** (input, output, cached, embedding tokens × versioned rate card) finalized on SSE close/abort | Reconciles within `±1%` against provider invoices (`MOD-22`, `P089`), feeds SaaS metered billing (`MOD-29`). |
| **Cost Controls** | Multi-level budget gates in `ai-gateway` + response/prompt caching | **Tenant Monthly USD/Token Caps** (`80% / 95%` alerts, `100%` hard `402 ERR-055` preserving checkout/static FAQ fallback), per-endpoint max output tokens, semantic/prompt cache where safe | Protects **≥75% AI gross margin** and eliminates runaway prompt loops (`AR-06`, `R-08`). |
| **AI Evaluation & Guardrails** | Golden-set CI eval harness + deterministic JSON-Schema tool guards + Prompt-injection/PII filter | **Automated Eval Runner (`P091`)** (golden datasets, schema pass rate, groundedness/citation checks, `≥95%` pass gate) + **Zero Unilateral Financial/E-Sign Tools (`BR-040`)** | Every prompt or model bump must pass golden-set regression tests before `PROD` promotion. |
| **Static Fallback** | Non-AI graceful degradation | Cached Event **FAQ responder** & unchanged classic studio editors when AI is down or capped | Keeps event registration, ticket sales, and check-in **100% operational** during LLM outages. |

---

# 5. Infrastructure, DevOps, Observability & DR Stack

| Layer | Evaluated Options | Selected Technology | Justification |
| :--- | :--- | :--- | :--- |
| **Monorepo & Package Manager** | pnpm + Turborepo, Nx, Yarn Berry, Bun workspaces | **pnpm `12.x` *(or `10.x` LTS fallback — verify in `P019`)* + Turborepo `2.11.x`** | Strict dependency isolation (zero phantom deps), fast content-addressed disk store, remote CI caching across `apps/web-*`, `apps/api`, and `packages/*`. |
| **Containerization** | Docker (BuildKit multi-stage), Podman | **Docker Engine + Multi-Stage BuildKit Dockerfiles** (`node:26-alpine` for API/Next.js; Debian slim for `worker-rendering` Chromium + Noto/CJK/Arabic fonts) | Non-root UID `1001`, read-only rootfs, pinned SHA digests, `SIGTERM` graceful drain (`25s`), separate `/health/live` & `/health/ready` probes. |
| **Container Orchestration** | AWS `ECS Fargate`, Kubernetes (`EKS`/`GKE`), Railway/Render/Fly.io | **Stage 1–2 Dev/Launch: Managed PaaS or `AWS ECS Fargate`** *(zero K8s control-plane ops)* → **Stage 3 Enterprise Scale: `EKS` / `GKE` + KEDA** *(all codified in **OpenTofu**)* | Matches cloud maturity realistically without drowning a lean engineering team in Kubernetes upgrades on Day 1, while identical OCI containers migrate smoothly to K8s + KEDA queue autoscaling when scale demands (`UD-02`). |
| **Cloud Provider (`UD-02`)** | AWS, GCP, Hetzner/Cloudflare hybrid | **Primary Recommendation: AWS** *(RDS PG, ElastiCache/Valkey, S3, KMS, Secrets Manager, SES, ECS Fargate → EKS)* **+ Cloudflare Edge** *(CDN, WAF, R2 public media/exports, Cloudflare for SaaS TLS)* | Broadest enterprise procurement familiarity (SOC 2/ISO/HIPAA BAAs), native `RDS PG` Multi-AZ + `PgBouncer`/Proxy, SES economics, paired with Cloudflare's `$0`-egress R2 and automated 10,000+ custom-domain ACME TLS. **GCP (`Cloud Run`/`GKE` + `Cloud SQL` + `Cloud KMS` + `Vertex Gemini`)** is a fully viable alternative — see Unresolved Decision `UD-02`. |
| **Infrastructure as Code** | OpenTofu, Terraform, Pulumi, AWS CDK | **OpenTofu `1.13.x`** *(Terraform HCL compatible, MPL-2.0 open source)* | Zero HashiCorp BSL license risk, full provider ecosystem compatibility, drift detection in CI, clean environment parity (`staging` ↔ `production`). |
| **CI/CD** | GitHub Actions, GitLab CI, CircleCI | **GitHub Actions** *(+ **Trivy** container scan, **SBOM**, **Cosign** image signing, **`dependency-cruiser` `18.9.x`**, **OIDC** keyless cloud deploy)* | Native PR checks, zero long-lived cloud keys in GitHub secrets, matrix parallelization for unit/RLS/E2E gates, and seamless ephemeral preview environments. |
| **CDN, WAF & Custom Domains (`ADR-011`)** | Cloudflare for SaaS, AWS CloudFront + ACM, Caddy (self-hosted) | **Cloudflare** *(CDN, WAF, DDoS, Turnstile bot protection, HTTP/3, **Cloudflare for SaaS** Custom Hostnames for 10,000+ tenant domains)* | Eliminates custom-domain TLS ops, provides instant surrogate-key cache purge on publish, and blocks layer-7 flash-sale bot floods before they hit origin pods. Caddy serves local/self-hosted parity if needed. |
| **DNS** | Cloudflare DNS, AWS Route 53 | **Cloudflare DNS** | Instant propagation, integrated DNS-01/TXT verification workflows for custom domains & SSO/DKIM records, API-driven automation. |
| **Secrets Management** | AWS Secrets Manager / KMS (or GCP Secret Manager / Cloud KMS), HashiCorp Vault | **Cloud Provider KMS + Secrets Manager** *(envelope encryption for tenant OAuth tokens, MFA secrets, BYOK AI keys — `MOD-42`)* | Managed HA, automatic rotation, IAM audit logs, FIPS 140-2/3 backing; zero self-hosted Vault cluster burden. *(OpenBao/Vault only if on-prem/multi-cloud single-plane becomes mandatory.)* |
| **Observability & Monitoring (`ADR-012`)** | OpenTelemetry → Grafana Stack (`Prometheus`, `Tempo`, `Loki`), Datadog, New Relic | **OpenTelemetry JS SDK `3.2.x`** *(OTLP)* → **Grafana Cloud** *(Launch)* / **Self-Hosted Prometheus + Tempo + Loki + Grafana** *(Scale)* | Strictly vendor-neutral instrumentation (`Traces + Metrics + Logs`); avoids Datadog's punitive per-host/custom-metric pricing at scale. |
| **Structured Logging** | Pino, Winston, Bunyan | **Pino `10.4.x`** *(JSON + automated PII/secret redaction pipeline)* | Ultra-low CPU overhead (`~5×` faster than Winston), native Fastify 5 integration, W3C `trace_id` correlation, strict zero-PAN/zero-token scrubbing before ingestion. |
| **Error Tracking & RUM** | Sentry, Rollbar, Datadog RUM | **Sentry (`@sentry/node` `11.30.x` + Next.js SDK)** | Best-in-class source-mapped stack traces, release regression tracking, Core Web Vitals (`PERF-01`), session replay (with strict PII input masking!) and NestJS/Fastify integration. |
| **Load & Security Testing** | Grafana k6, Artillery, JMeter, OWASP ZAP | **Grafana k6 `2.4.x`** + **OWASP ZAP** + **Trivy** | Scriptable JS load suites validating `1,000 req/s` checkout zero-oversell (`PERF-10`), `2,500 req/s` form ingestion (`PERF-04`), and `5,000 votes/3s` live polls (`P159`). |
| **Backups & Disaster Recovery** | PITR + CRR + Automated Drills | **PG Continuous WAL (`RPO ≤5m`)** + Daily 35d Snapshots + **S3 CRR/Object Lock** + Multi-AZ (`RTO ≤30m`) + Quarterly Restore Drill | Verified end-to-end recovery testing including RLS integrity verification (`P153`, `P163`). |

---

# 6. Third-Party Integrations Architecture (Replaceable Ports & Adapters)

Every external vendor sits strictly behind a typed NestJS port inside `apps/api/src/infrastructure/ports/` — **zero vendor SDK leakage into domain services**:

| Category | Internal Port | Primary Adapter | Secondary / Extensible Adapters | Notes & Lock-In Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **Payments** | `PaymentProviderPort` | **Stripe / Stripe Connect** (`stripe` `23.4.x`) | PayPal, Adyen, Regional PSPs | Hosted Elements (zero raw PAN/CVV scope), HMAC webhook dedupe, `0%` platform ticket fee on paid tiers (`CON-04`). |
| **Tax Calculation** | `TaxProviderPort` | **Stripe Tax** | Avalara, TaxJar, Rule-table fallback | Isolated from ledger postings; server recalculates on checkout submit. |
| **Email (ESP)** | `EmailProviderPort` | **Amazon SES** *(bulk/cost)* or **Resend `6.x` / Postmark `5.x`** *(transactional high-deliverability)* | SendGrid, Mailgun, Customer SMTP | **Mailpit** in local Docker. Per-tenant DKIM/SPF/DMARC, bounce/complaint webhook auto-suppression. |
| **SMS & WhatsApp** | `MessagingProviderPort` | **Twilio `6.4.x`** *(A2P 10DLC SMS)* + **Meta WhatsApp Business Cloud API** | Vonage, MessageBird | Mandatory opt-in consent ledger check (`MOD-32`) & `STOP` auto-suppression pre-send. |
| **Calendar** | `CalendarProviderPort` | **Native `.ics` (RFC 5545)** + **Google Calendar API** | Microsoft Graph (Outlook/M365), Apple CalDAV | Two-way sync via OAuth2 token vault (`MOD-35`). |
| **Video Conferencing** | `MeetingProviderPort` | **Zoom** (OAuth/S2S) + **Microsoft Teams** (Graph) | Google Meet, Custom RTMP/URL | Auto-creates session rooms & syncs attendance hooks for virtual/hybrid events. |
| **Analytics (Product)** | `AnalyticsSinkPort` | **First-Party PG Rollups (`MOD-38`)** | PostHog (optional self-hosted), GA4 (tenant opt-in embed on `web-public`) | Zero PII sent to external ad trackers by default; cookie-consent banner gated. |
| **CRM** | `ConnectorAdapterRegistry` | **First-Party Built-in CRM (`MOD-32`)** | **Salesforce**, **HubSpot**, Pipedrive, Zoho | Bidirectional sync via OAuth2 vault (`P117`) & idempotent external IDs. |
| **Accounting** | `ConnectorAdapterRegistry` | First-Party Ledger & Invoices (`MOD-27`) | **QuickBooks Online**, **Xero** | Automated journal/invoice sync for enterprise finance teams. |
| **E-Signatures** | `ESignProviderPort` | **Native Built-in Engine (`MOD-31`)** *(SHA-256 vault + audit cert)* | **DocuSign**, Dropbox Sign | Satisfies ESIGN/UETA/eIDAS workflows natively; external adapters serve enterprise mandates. |
| **Cloud Storage Sync** | `ConnectorAdapterRegistry` | First-Party S3/R2 (`MOD-17`) | Google Drive, Dropbox, OneDrive/SharePoint | Automated form attachment / signed PDF archival via workflow nodes. |
| **Identity Providers** | `IdentityProviderPort` | **Google OAuth2/OIDC** (`openid-client`) | **Okta**, **Microsoft Entra ID**, **Google Workspace** (SAML 2.0 `@node-saml/node-saml`) | Dual X.509 cert rollover, DNS TXT domain verification, JIT provisioning. |
| **Webhooks / Automation** | `WebhookDispatcher` | First-Party HMAC-SHA256 Engine (`MOD-36`) | Zapier, Make, n8n (via `/ext/v1/*` + webhooks) | Strict SSRF egress IP/DNS validator (blocks RFC1918, loopback, `169.254.169.254`, redirects). |
| **Bot / Abuse Protection** | `CaptchaPort` | **Cloudflare Turnstile** | hCaptcha, reCAPTCHA Enterprise | Privacy-friendly invisible challenge on anonymous forms/checkouts/auth. |

---

# 7. Technology Decision Matrix Reference

A complete, scored 9-criterion comparison matrix across **Functionality, Cost, Developer Productivity, Scalability, Security, Community Support, Vendor Lock-In, Maintenance Burden, and Integration Compatibility** for every major layer (Frontend Frameworks, State/UI, Drag-and-Drop/Workflows, Backend Frameworks, HTTP Adapters, API Style, Workers/Queues, Primary DB, ORM, Search, Vector DB, Cache, Object Storage, AI Providers/Abstraction, Auth, Cloud/Hosting, IaC, CI/CD, CDN/TLS, Observability, and Testing) is provided in the companion deliverable:

* **[`docs/architecture/13_TECHNOLOGY_DECISION_MATRIX.md`](./13_TECHNOLOGY_DECISION_MATRIX.md)**

---

# 8. Final Recommended Production Stack Summary

| Stack Tier | Approved / Recommended Technologies | Primary Rationale |
| :--- | :--- | :--- |
| **Monorepo & Toolchain** | `pnpm` + `Turborepo` + `TypeScript` + `dependency-cruiser` + `OpenAPI 3.1` codegen | Strict package boundaries, zero circular deps, fast cached builds, shared pure TS logic packages across web & API. |
| **Frontend Stack** | `Next.js 16` (App Router) + `React 19.3` + `Tailwind CSS 4.3` + `shadcn/ui` (`Radix UI`) + `Lucide` + `React Hook Form 7` + `Zod 4` + `TanStack Query 5` + `TanStack Table 9` + `Zustand 5` + `dnd-kit 6` + `React Flow 13` + `Recharts 3` / `ECharts 6` + `Tiptap 3` + `DOMPurify 3` + `Serwist 9` | Covers SSR/ISR SEO custom-domain microsites, 35+ dynamic forms, accessible drag-and-drop, visual DAG workflows, BI dashboards, and offline check-in PWAs in one cohesive, bundle-isolated design system. |
| **Backend Stack** | `Node.js 26 LTS` + `NestJS 12` (Modular Monolith, Multi-Role `APP_ROLE`) + `Fastify 5` + `Zod 4` Standard Schema + `REST OpenAPI 3.1` (`Scalar` UI) + `Socket.IO 4.8` + `HTTP/2 SSE` + `BullMQ 6` + PG Transactional Outbox + First-Party Auth (`Argon2id`, `jose`, `SimpleWebAuthn`, `otpauth`, `openid-client`, `@node-saml`) + `PDFKit` & pooled `Playwright Chromium` | Enforces 48-module encapsulation, zero-trust Auth/Tenant/RBAC/RLS pipeline, reliable async choreography without Kafka/Temporal bloat, and high-concurrency checkout/submission throughput. |
| **Database & Data Stack** | `PostgreSQL 18 GA` (`FORCE RLS`, `pgvector`, `pg_trgm`, `citext`, FTS, monthly partitions) + `PgBouncer 1.26` (Txn pooling) + `Prisma ORM 7.x` *(pinned)* + `Redis 8` (dual isolated `cache` + `queue` pools, Valkey-compatible) + 3-Bucket `S3` / `Cloudflare R2` (`@aws-sdk/client-s3`) + `ClamAV` (`clamscan`) + PG Read Replicas | Rock-solid ACID invariants for inventory & double-entry ledger, engine-enforced tenant isolation, transactional RAG deletion, zero premature polyglot DB complexity, clean Stage-2 OpenSearch/ClickHouse ports. |
| **AI Stack** | Centralized `modules/ai-gateway` (`AiProviderPort`, zero SDK leakage) + Primary `Google Gemini` (`@google/genai 3.x`) + Failover `OpenAI 7.x` / `Anthropic 1.x` / Regional ZDR & BYOK + `pgvector` Hybrid RAG + SemVer DB Prompt Registry + `ai_usage_ledger` metering + CI Golden-Set Evals | Multi-provider resilience, tiered cost routing protecting `≥75%` AI margins, strict human-in-the-loop safety (`BR-040`), zero RAG cross-tenant leaks (`BR-041`). |
| **Infrastructure & DevOps** | `Docker` (non-root, read-only, BuildKit) + `AWS` (`ECS Fargate` → `EKS+KEDA`, `RDS PG`, `ElastiCache/Valkey`, `S3`, `KMS`, `Secrets Manager`, `SES`) + `Cloudflare` (`CDN`, `WAF`, `Turnstile`, `DNS`, `R2`, `Cloudflare for SaaS` TLS) + `OpenTofu 1.13` + `GitHub Actions` (`OIDC`, `Trivy`, `Cosign`, `SBOM`) | Enterprise-grade Multi-AZ HA (`RPO ≤5m`, `RTO ≤30m`), `$0`-egress media/exports via R2, automated 10,000+ custom-domain SSL, zero vendor-locked PaaS traps. |
| **Testing Stack** | `Vitest 5` + `React Testing Library` + `Playwright 1.65` + `@axe-core/playwright 4.14` + `Storybook 11` + `Grafana k6 2.4` + `OWASP ZAP` + Dedicated `P157` RLS/RBAC Isolation Suite | Full pyramid covering unit logic parity, real-PostgreSQL integration, WCAG 2.2 AA, offline PWA, flash-sale load, and zero-leak multi-tenancy certification. |
| **Monitoring & Observability** | `OpenTelemetry JS SDK 3.2` (OTLP) + `Pino 10.4` (PII-scrubbed JSON) + `Prometheus / Tempo / Loki / Grafana` + `Sentry` (`@sentry/node 11.x` + browser RUM) + Hash-Chained PG Audit Logs | Vendor-neutral distributed tracing, golden signals, queue/AI/RLS burn-rate alerts, tamper-evident compliance evidence. |

---

# 9. Version and Compatibility Validation

> All versions below were verified against official npm registries, release pages, and cloud documentation as of **`2026-12-30`**. No unverified or invented version numbers are used. Minor/patch versions are locked via `pnpm-lock.yaml` during **Phase 05 (`P019`)**.

### 9.1 Verified Stable Version Baseline Table

| Component | Verified Stable Line (Dec 2026) | Recommended Pin Strategy | Official Source / Notes |
| :--- | :--- | :--- | :--- |
| **Node.js Runtime** | `v26.x` ("Lithium" Active LTS, EOL Apr 2029); `v24.x` ("Krypton" Maint LTS, EOL Apr 2028) | **`node:26-alpine` / `>=26.0.0`** | `nodejs.org` — *Supersedes `node:22-alpine` in `DOC-011` §5.2 (`v22` hits EOL Apr 30, 2027).* |
| **pnpm** | `12.31.0` *(stable major)* | `^12` *(verify CI/Turborepo compat; `10.x` fallback)* | `npmjs.com/package/pnpm` |
| **Turborepo** | `2.11.x` | `^2.11.0` | `turborepo.dev` |
| **TypeScript** | `7.1.x` *(Go-based compiler)* | **`^7.0` or `^6.x` pinned** *(see §9.3!)* | `npmjs.com/package/typescript` *(starter repo already has `^7.0.2`)* |
| **Next.js** | `16.5.x` *(Active LTS line)* | `^16.5.0` | `nextjs.org` |
| **React / React DOM** | `19.3.1` | `^19.3.0` | `react.dev` / `npmjs.com` *(starter repo has `^19.0.1`)* |
| **Tailwind CSS** | `4.3.x` | `^4.3.0` | `tailwindcss.com` *(starter repo has `^4.3.3`)* |
| **Radix UI / shadcn CLI** | `@radix-ui` `1.10.x` · `shadcn` CLI `v4+` | Pin individual primitives | `shadcn.com` *(note Base UI is now CLI default; pass Radix option explicitly)* |
| **Lucide React** | `1.97.0` | `^1.97.0` | `npmjs.com/package/lucide-react` *(starter has `^0.546.0`)* |
| **React Hook Form** | `7.94.0` *(v8 is beta — skip)* | `^7.94.0` | `npmjs.com/package/react-hook-form` |
| **@hookform/resolvers** | `7.0.26` | `^7.0.26` | `npmjs.com/package/@hookform/resolvers` |
| **Zod** | `4.6.7` *(native `z.toJSONSchema()`)* | `^4.6.0` | `zod.dev` / `npmjs.com` |
| **TanStack Query** | `5.109.x` | `^5.109.0` | `npmjs.com/package/@tanstack/react-query` |
| **TanStack Table** | `9.3.8` | `^9.3.0` | `libraries.sh` / npm |
| **Zustand** | `5.1.1` | `^5.1.0` | `npmjs.com/package/zustand` |
| **@dnd-kit/core** | `6.3.x` | `^6.3.0` | `npmjs.com/package/@dnd-kit/core` |
| **@xyflow/react (React Flow)** | `13.1.x` | `^13.1.0` | `reactflow.dev` / `npmjs.com` |
| **Recharts** | `3.11.3` | `^3.11.0` | `deps.dev` / npm |
| **Apache ECharts** | `6.1.0` | `^6.1.0` | `npmjs.com/package/echarts` |
| **Tiptap (`@tiptap/core`)** | `3.35.x` | `^3.35.0` | `tiptap.dev` / `npmjs.com` |
| **DOMPurify** | `3.5.2` | `^3.5.0` | `npmjs.com/package/dompurify` |
| **Serwist (`@serwist/next`)** | `9.6.0` | `^9.6.0` | `npmjs.com/package/serwist` *(verify Next.js 16 Turbopack compat in `P126`)* |
| **NestJS** | `12.8.x` *(ESM-native + Standard Schema)* | `^12.8.0` | `github.com/nestjs/nest` / `endoflife.date` |
| **Fastify** | `5.12.x` *(required by NestJS 12 Fastify adapter)* | `^5.12.0` | `fastify.dev` |
| **Socket.IO** | `4.8.4` | `^4.8.4` | `socket.io` |
| **PostgreSQL** | `18.x` GA (`16`, `17`, `18` GA on RDS & Cloud SQL; `19` is Preview only) | **`18.x` GA** *(fallback `17` if extension lag)* | `postgresql.org`, AWS RDS docs, Google Cloud SQL docs |
| **pgvector** | `0.8.x` / `1.0.0` | `>=0.8.0` (`1.0.0` preferred once GA on RDS/Cloud SQL) | `github.com/pgvector/pgvector` |
| **PgBouncer** | `1.26.2` | `1.26.x` | `pgbouncer.org` |
| **Prisma ORM** | **`7.x`** *(stable classic)* · **`8.0.1`** *(major TS rewrite)* | **`prisma@7` pinned** *(see §9.3)* | `prisma.io` |
| **Redis** | `8.12` *(Valkey-compatible wire protocol)* | `8.x` | `github.com/redis/redis` |
| **BullMQ** | `6.9.1` | `^6.9.0` | `bullmq.io` |
| **@opensearch-project/opensearch** | `3.10.0` *(Stage-2 deferred)* | Deferred | `npmjs.com` |
| **clamscan** | `2.4.0` *(ClamAV daemon wrapper)* | `^2.4.0` | `npmjs.com/package/clamscan` |
| **@google/genai** | `3.12.0` | `^3.12.0` | `npmjs.com/package/@google/genai` *(starter has `^2.4.0`)* |
| **openai** | `7.83.0` | `^7.83.0` | `npmjs.com/package/openai` |
| **@anthropic-ai/sdk** | `1.25.0` | `^1.25.0` | `npmjs.com/package/@anthropic-ai/sdk` |
| **stripe** | `23.4.0` | `^23.4.0` | `npmjs.com/package/stripe` |
| **resend** | `6.51.2` | `^6.51.0` | `npmjs.com/package/resend` |
| **postmark** | `5.1.1` | `^5.1.0` | `github.com/ActiveCampaign/postmark.js` |
| **twilio** | `6.4.1` | `^6.4.0` | `npmjs.com/package/twilio` |
| **pino** | `10.4.0` | `^10.4.0` | `npmjs.com/package/pino` |
| **OpenTelemetry JS SDK** | `3.2.x` *(stable Logs+Metrics+Traces, dual ESM/CJS)* | `^3.2.0` | `opentelemetry.io` |
| **@sentry/node** | `11.30.0` | `^11.30.0` | `npmjs.com/package/@sentry/node` |
| **Vitest** | `5.1.x` | `^5.1.0` | `vitest.dev` / `npmjs.com` |
| **Playwright (`@playwright/test`)** | `1.65.x` | `^1.65.0` | `playwright.dev` |
| **@axe-core/playwright** | `4.14.1` | `^4.14.0` | `npmjs.com/package/@axe-core/playwright` |
| **Storybook** | `11.1.2` | `^11.1.0` | `npmjs.com/package/storybook` |
| **Grafana k6** | `2.4.0` | `2.4.x` | `github.com/grafana/k6` |
| **dependency-cruiser** | `18.9.1` | `^18.9.0` | `npmjs.com/package/dependency-cruiser` |
| **OpenTofu / Terraform** | `OpenTofu 1.13.11` · `Terraform 1.17.3` | `OpenTofu ^1.13` | `github.com/opentofu/opentofu`, `endoflife.date` |

### 9.2 Reconciling Starter Repo vs. Approved Stack
| Package | Starter `package.json` | Target Stack | Phase 05 Action |
| :--- | :--- | :--- | :--- |
| `vite` + `express` | `vite@^8.3.0`, `express@^4.21.2` | `Next.js 16` + `NestJS 12` (`Fastify 5`) | Replace in `P019` monorepo scaffold once `UD-01` approved. |
| `react` / `react-dom` | `^19.0.1` | `^19.3.0` | Align patch/minor inside pnpm workspace catalog. |
| `tailwindcss` | `^4.3.3` | `^4.3.x` | **Compatible** — keep version line. |
| `lucide-react` | `^0.546.0` | `^1.97.0` | Upgrade to `1.x` inside `@repo/ui`. |
| `@google/genai` | `^2.4.0` | `^3.12.0` | Upgrade strictly inside `apps/api` (`ai-gateway` adapter only). |
| `typescript` | `^7.0.2` | `^7.x` *(or `^6.x` in `apps/api` if decorator compat issue)* | Validate during `P019` scaffold spike. |

### 9.3 Critical Compatibility Constraints & Known Conflict Watchlist

1. **NestJS 12 + ESM + TypeScript 6/7 + Fastify 5**:
   * NestJS 12 migrated core packages to native ESM (requiring **Node `>=20.19` / `>=22.12`**, easily met by Node `26 LTS`), requires **Fastify `5.x`** (Fastify 4 crashes at boot), and expects **TypeScript `6+`**.
   * *Conflict Watch*: Verify `emitDecoratorMetadata` / SWC / `tsc` compatibility with **TypeScript `7.x`** (Go compiler port) inside `apps/api` during `P019`. If NestJS CLI/decorators or `@nestjs/swagger` plugins fail on TS 7, run `typescript@^6.x` in `apps/api` while keeping `typescript@^7.x` for typechecking `apps/web-*` — or pin TS 6 monorepo-wide until NestJS confirms 100% TS 7 metadata parity.
2. **Prisma ORM `7.x` vs. Prisma ORM `8.0.1`**:
   * `Prisma 8` (`v8.0.1`) is a complete ground-up rewrite replacing `schema.prisma` with `contract.prisma`, dropping `$extends`, replacing `prisma generate`/`migrate dev` with `prisma contract emit`, and splitting into `@prisma/orm-postgres` + `@prisma/orm-extension-pgvector`.
   * *Risk*: Day-1 adoption of a `v8.0.x` rewrite across 160 FRs with custom `FORCE RLS` SQL migrations and NestJS DI raises unnecessary migration/ecosystem churn.
   * *Recommendation*: **Pin `prisma@7` and `@prisma/client@7`** explicitly in `package.json` (`ADR-002` parity, mature `prisma migrate` + `schema.prisma` + `@prisma/adapter-pg` + `$transaction`/`$executeRaw` RLS wrapper), and re-evaluate `Prisma 8` (via side-by-side `init --from-prisma7-schema`) only after `v8.2+` proves stable.
3. **`@nestjs/swagger` + `nestjs-zod` + Zod `4.6.x`**:
   * Search verification shows `@nestjs/swagger` `11.2.x` and `nestjs-zod` `3.0.x` were the commonly cited versions — **verify exact NestJS 12 + Zod 4 peer-dependency compatibility** in `P019` before writing domain controllers! Use Zod 4's native `z.toJSONSchema()` + NestJS 12 Standard Schema pipe (`~standard`) directly if `nestjs-zod` lags on NestJS 12 peer deps.
4. **PostgreSQL `18` vs `19` + `pgvector`**:
   * **PostgreSQL 19 is Preview-only** on AWS RDS and Google Cloud SQL — **never deploy Preview DBs to production**. Standardize on **PostgreSQL `18.x` GA** (confirm `pgvector` `0.8.x`/`1.0.x` availability in the chosen cloud region before provisioning `P160`; fall back to `17.x` if a managed addon lags).
5. **shadcn/ui CLI `v4+` Default Primitive Change**:
   * `shadcn/ui` CLI `v4+` shifted its default headless primitive to Base UI while continuing to support Radix UI. **Explicitly select Radix UI** during `@repo/ui` initialization (`P015`/`P019`) to match `DOC-010`/`011` and ensure consistent WCAG 2.2 AA behavior across all portals.
6. **Serwist `9.6.x` + Next.js `16` Bundler**:
   * Next.js 16 emphasizes Turbopack; verify `@serwist/next` build mode compatibility in `P019` / `P126` (using Webpack build flag for `apps/web-pwa` if required until Turbopack plugin parity lands).
7. **Peer Dependency Pinning for React `19.3` Ecosystem**:
   * Older third-party React widgets can fail `peerDependencies` checks against `react@19.3`. Enforce strict library review; use pnpm `catalog:` to guarantee single React/Zod/TypeScript instances across the monorepo.

### 9.4 Long-Term Upgrade Strategy
* **Automated Dependency PRs**: Renovate Bot grouped weekly by risk tier (patches auto-tested in CI; minors reviewed; majors behind spike branches).
* **Quarterly Runtime Cadence**: Track Node.js LTS upgrades (`26 → 27+` under Node's new annual all-LTS schedule) and PostgreSQL minor patches (`RDS/Cloud SQL` blue/green windows).
* **Major Framework Guardrails**: Upgrade `Next.js`, `NestJS`, and `Prisma` only in isolated branches running the **full Playwright E2E + `P157` RLS isolation + k6 smoke** suites. Never bundle a framework major bump with feature work.

---

# 10. Cost and Risk Analysis

### 10.1 Free / Low-Cost Development & Staging Options
* **100% Free Local Development (`$0/mo`)**: Docker Compose (`PostgreSQL 18 + pgvector`, `PgBouncer`, dual `Redis 8`, `MinIO` S3, `Mailpit` SMTP, `ClamAV`, `OTel Collector` + local Grafana/Loki/Tempo) + free-tier Gemini AI Studio / Stripe Test Mode / Twilio Sandbox.
* **CI & Hosting Free/Starter Tiers**: GitHub Actions (free tier for small teams / public or low-cost minutes), Cloudflare Free DNS/Turnstile/R2 (`10 GB` free storage, `$0` egress), Sentry Developer/Team starter, Grafana Cloud free tier (`50 GB` logs/traces/metrics/mo).
* **Estimated Staging Environment (`~$150–$400/mo`)**: Single-AZ small managed PG + Valkey/Redis + 1–2 small ECS Fargate/Cloud Run services + R2/S3 + sandbox APIs.

### 10.2 Production Infrastructure Cost Estimates (Indicative Monthly Ranges — Excl. Pass-Through SMS/AI COGS)

| Cost Component | Stage 1: Commercial Launch (`~100–500` active orgs) | Stage 2: Growth (`~1K–3K` orgs, `100K+` reg/mo) | Stage 3: Enterprise Scale (`10K+` orgs, flash sales) |
| :--- | :---: | :---: | :---: |
| **Compute (API + Web + 5 Worker Roles)** | `$250 – $650` | `$1,200 – $3,000` | `$5,000 – $15,000+` |
| **Managed PostgreSQL HA + Read Replicas + PITR** | `$200 – $500` | `$900 – $2,200` | `$3,500 – $12,000+` |
| **Managed Redis/Valkey (Dual Cache + Queue Pools)** | `$80 – $200` | `$350 – $900` | `$1,500 – $4,000` |
| **S3 / R2 Object Storage & Backups** | `$20 – $80` | `$150 – $500` | `$800 – $3,000` |
| **Cloudflare CDN / WAF / Custom Hostnames (`SaaS`)** | `$25 – $250` | `$250 – $1,200` | `$1,500 – $5,000` |
| **Observability (Grafana Cloud / Self-Hosted + Sentry)** | `$50 – $200` | `$300 – $1,000` | `$1,200 – $4,000` |
| **KMS / Secrets / Logging / NAT / Misc Cloud** | `$50 – $150` | `$250 – $600` | `$1,000 – $3,000` |
| **Estimated Fixed Infra Total / Month** | **`~$675 – $2,030/mo`** | **`~$3,400 – $9,400/mo`** | **`~$14,500 – $46,000+/mo`** |

*(Variable pass-through COGS — LLM tokens, SES/Postmark email volume, Twilio SMS/WhatsApp segments, Stripe Connect fees paid by event organizer/buyer — scale linearly with revenue and are metered/capped per plan in `MOD-22` & `MOD-29`.)*

### 10.3 Vendor Lock-In & Migration Paths

| Area | Lock-In Risk | Mitigation / Clean Migration Path |
| :--- | :---: | :--- |
| **Cloud Compute (`ECS` / `Cloud Run`)** | Low | OCI Docker containers + OpenTofu IaC; portable to EKS, GKE, or bare-metal K8s. |
| **Database (`PostgreSQL`)** | Very Low | Pure standard PostgreSQL + SQL RLS/triggers; portable across RDS, Cloud SQL, Neon, Aurora, Crunchy, self-hosted. |
| **Cache/Queue (`Redis` / `Valkey`)** | Very Low | Valkey wire-compatible; BullMQ v6 even added PostgreSQL backend option as emergency/simpler path. |
| **Storage (`S3` / `R2`)** | Very Low | Standard S3 API (`@aws-sdk/client-s3`); swap endpoint URL between AWS S3, Cloudflare R2, GCS S3-interop, MinIO. |
| **AI Providers (`Gemini` / `OpenAI` / `Anthropic`)** | Low | 100% isolated behind `AiProviderPort`; DB-driven tier router swaps providers in minutes. |
| **Payments (`Stripe Connect`)** | Medium | Business calls `PaymentProviderPort` only, though connected-account onboarding migrations require re-KYC of merchants — keep Stripe primary while maintaining PayPal/Adyen adapter readiness. |
| **Custom Domain TLS (`Cloudflare for SaaS`)** | Medium | Abstracted behind `DomainTlsPort`; fallback path to AWS CloudFront + ACM or self-hosted Caddy ACME cluster if pricing spikes. |
| **Observability (`OTel` + `Pino`)** | Very Low | Standard OTLP protocol swaps freely between Grafana Cloud, self-hosted LGTM, Honeycomb, Datadog, or Dynatrace. |
| **Framework (`Next.js` App Router)** | Medium | Core domain logic, AST engine, pricing math, validation, and API live **outside** Next.js (`apps/api`, `packages/*`). |

### 10.4 Top Operational & Technology Risks
1. **ORM Major Churn (`Prisma 7` vs `8`)**: Mitigated by pinning `prisma@7` for launch stability, isolating DB calls inside `repositories/` + `TenantDbService`, and scheduling any v8 upgrade behind a dedicated migration spike.
2. **TypeScript 7 / NestJS 12 Ecosystem Edge Cases**: Mitigated by testing `tsc`, SWC, ESLint, `dependency-cruiser`, and `@nestjs/swagger` in Phase 05 (`P019`) before writing business code; `TS 6.x` fallback available immediately.
3. **Node/Chromium Memory Exhaustion in `worker-rendering`**: Mitigated by running Headless Chromium strictly in a dedicated memory-capped, egress-restricted container pool (`ADR-013`).
4. **Cloudflare for SaaS / Egress Cost Spikes**: Mitigated by serving heavy static/media/export blobs from `$0`-egress Cloudflare R2 and maintaining `DomainTlsPort`.
5. **Runaway LLM Spend / Outages**: Mitigated by hard tenant budgets (`402 ERR-055`), tiered Flash-first routing, circuit breakers across 3 LLM vendors, and non-AI FAQ fallback.

---

# 11. Clear Approved-Stack Recommendation & Unresolved Decisions

### 11.1 Recommended Stack for Immediate Ratification
> **CTO Recommendation**: **Approve the complete stack documented in §8 and §9** — moving forward in **Phase 05 (`P019`)** with a **`pnpm` + `Turborepo`** monorepo running **`Next.js 16` / `React 19.3` / `Tailwind 4.3` / `shadcn/ui (Radix)`** frontends, **`Node.js 26 LTS` + `NestJS 12` + `Fastify 5` + `Zod 4` + `BullMQ 6` + `Socket.IO 4.8`** backend, **`PostgreSQL 18 GA` (`FORCE RLS` + `pgvector`) + `PgBouncer 1.26` + `Prisma 7.x` pinned + dual `Redis 8` pools + 3-bucket `S3/R2`**, **`Gemini` primary behind `AiProviderPort`**, **`OpenTofu 1.13` + `GitHub Actions` + `OpenTelemetry 3.2` + `Grafana/Sentry`**, and **`Vitest 5` + `Playwright 1.65` + `axe-core` + `k6 2.4`**.

### 11.2 Status of Unresolved Decisions (`UD-01`–`UD-07` from `DOC-011`/`012`)

| ID | Decision Item | Status After `PROMPT 013` | Resolution / Remaining Action |
| :--- | :--- | :--- | :--- |
| **`UD-01`** | Starter Vite/Express → Target Next.js/NestJS Monorepo (`R-09`/`URR-001`) | **Recommended: APPROVE MIGRATION** *(Pending user sign-off)* | Authorize replacing starter Vite/Express scaffold with `pnpm` + Turborepo + Next.js 16 + NestJS 12 in `P019`. *(ADR-004 advances to Accepted upon approval.)* |
| **`UD-02`** | Cloud Hosting Vendor (AWS vs. GCP) | **OPEN — Recommended: AWS + Cloudflare** | Confirm **AWS** (`ECS Fargate → EKS`, `RDS PG`, `ElastiCache/Valkey`, `S3/KMS`, `SES`) + **Cloudflare** (`CDN/WAF/R2/SaaS TLS`) vs. **GCP** (`Cloud Run/GKE`, `Cloud SQL`, `Vertex Gemini`) prior to `P160`. |
| **`UD-03`** | NestJS HTTP Adapter (Fastify vs. Express) | **Recommended: Fastify `5.12.x`** *(Pending user sign-off)* | Confirm Fastify 5 with a quick `P019` raw-body HMAC + SAML middleware smoke check (Express fallback retained). |
| **`UD-04`** | Super Admin Console Origin (`web-portal` route vs. standalone `apps/web-admin`) | **OPEN — Recommend standalone `apps/web-admin` build target** | Decide before `P019` folder scaffold; both options reuse `@repo/ui` with zero duplication. |
| **`UD-05`** | Commercial Vendor Accounts & Tier Pricing Numerics | **OPEN** | Stripe Connect KYC, ZDR AI DPAs, ESP warmup, Twilio A2P 10DLC, Meta WABA, exact SaaS plan caps (`P086`, `P100`, `P113–114`, `P130`). |
| **`UD-06`** | Day-1 Data Residency (Single-Region HA vs. US + EU cells) | **OPEN** | Resolve in `PROMPT 014` (Scalability) / `P160` based on initial EU enterprise pipeline. |
| **`UD-07`** | Temporal Orchestrator Adoption | **Deferred (BullMQ Primary)** | Revisit at `P078` / `P151` only if >30-day multi-service compensating sagas are required. |
| **`UD-08` *(New)*** | **`Prisma 7.x` pinned vs. `Drizzle ORM` vs. `Prisma 8.0.x`** | **Recommended: `Prisma 7.x` pinned** *(Confirm before `P023`)* | Re-verify after checking team SQL/RLS preference (`Drizzle` has native `pgPolicy()`; `Prisma 8` is newly GA rewrite). |
| **`UD-09` *(New)*** | **Exact `TS 7` vs `TS 6` + `nestjs-zod` vs Native Standard Schema** | **OPEN — Verify in `P019` Spike** | Run clean lockfile & decorator metadata compilation test when scaffolding `apps/api`. |

---

# 12. Prompt 013 Acceptance Criteria Verification

| # | Acceptance Criterion | Status | Location |
| ---: | :--- | :--- | :--- |
| 1 | All technology layers covered (Frontend, Backend, DB/Data, AI, Infra/DevOps, Integrations, Testing, Monitoring) | Complete | §1–§6, §8 |
| 2 | Decisions supported by technical reasoning tied to product requirements | Complete | §1–§6 + Companion Matrix |
| 3 | Version compatibility validated against official sources (no invented versions) | Complete | §9.1–§9.4 |
| 4 | Production suitability, HA, security, scaling, and DR addressed | Complete | §2–§5, §10 |
| 5 | Cost and vendor lock-in addressed across dev/launch/growth/scale | Complete | §10.1–§10.4 |
| 6 | Final stack consistent with approved Prompts 010–012 & ADRs (`ADR-001`–`013`) | Complete | §1–§8, §9.2 |
| 7 | No unnecessary technology introduced (no premature Kafka, Pinecone, K8s Day-1, LangChain, MongoDB) | Complete | Exec Summary, §3, §4, §5 |
| 8 | Clear approved-stack recommendation and unresolved decisions listed | Complete | §11.1–§11.2 |
| 9 | Zero packages installed & zero repo application code modified | Complete | Verified |
