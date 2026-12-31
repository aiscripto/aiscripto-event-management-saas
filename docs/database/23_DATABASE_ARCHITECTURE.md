# PROMPT 023 — Database Architecture Specification

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-023-DATABASE-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 023` |
| **Prompt Title** | Database Architecture and Data Modeling |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **Authoring Role** | Principal Database Architect, PostgreSQL Specialist, Data Modeling Expert & Enterprise SaaS Architect |
| **Document Version** | `1.0.0` (Authoritative Architectural Specification) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 006` (`DOC-006-PRD`), `PROMPT 007` (`DOC-007-FRS`), `PROMPT 009` (`DOC-009-ACCEPTANCE-TRACEABILITY`), `PROMPT 011` (`DOC-011-DETAILED-TECHNICAL-ARCHITECTURE` + `ADR-001`–`013`), `PROMPT 012` (`DOC-012-SYSTEM-MODULE-DECOMPOSITION`), `PROMPT 013` (`DOC-013-TECHNOLOGY-STACK`), `PROMPT 015` (`DOC-015-SECURITY-ARCHITECTURE`), `PROMPT 022` (`DOC-022-CI-CD-WORKFLOW`) |
| **Companion Deliverables** | [`23_DOMAIN_DATA_MODEL.md`](./23_DOMAIN_DATA_MODEL.md) · [`23_ENTITY_RELATIONSHIP_DIAGRAMS.md`](./23_ENTITY_RELATIONSHIP_DIAGRAMS.md) · [`23_DATA_LIFECYCLE.md`](./23_DATA_LIFECYCLE.md) |
| **Downstream Consumers** | `PROMPT 024` (Complete Database Schema Design — exact column types, DDL, constraints, indexes), `PROMPT 025` (Prisma 7 Schema Implementation, SQL Migrations & RLS Enforcement), `PROMPT 026–168` (Domain Services, Security Testing `P157`, Perf Optimization `P150`, Prod Migrations `P163`) |
| **Implementation Scope** | **ARCHITECTURE & DATA MODELING SPECIFICATION ONLY — zero application code modified, zero migrations implemented** |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Repository Baseline Inspection & Reconciliation

Prior to authoring this specification, the existing workspace and approved project documents were inspected on `2026-12-31`:

1. **Existing DB Scaffolding (Preserved Unmodified)**:
   - `database/README.md` designates `database/prisma/schema.prisma`, `database/migrations/`, `database/rls/`, and `database/seeds/` as the Phase 06 target structure.
   - `infrastructure/docker/init-postgres.sql` already bootstraps the four approved PostgreSQL extensions: `vector` (`pgvector`), `pg_trgm`, `citext`, and `pgcrypto`.
   - `server/database/connection.ts` implements `createDatabaseManager()` using `pg.Pool` with primary (`DATABASE_URL`) and optional read-replica (`READ_REPLICA_URL`) pools, `application_name` tagging, `statement_timeout`, and TLS enforcement (`sslmode=require|verify-ca|verify-full` / `rejectUnauthorized: true` in `staging`/`production`).
   - `server/config/config.ts` already defines `database.url`, `database.directUrl`, `database.readReplicaUrl`, `database.poolMax`, `database.statementTimeoutMs`, and `database.sslRequired`.
   - **No Prisma package, `schema.prisma`, or SQL migration files exist yet** (scheduled strictly for `PROMPT 024`–`025`).
2. **PostgreSQL Version Reconciliation**:
   - `ADR-002` established **PostgreSQL 16+** as the baseline minimum.
   - `DOC-013` (§3, §9.1) and `database/README.md` refined the target production line to **PostgreSQL 18.x GA** (compatible with `16+`/`17` LTS; `19` preview excluded).
   - **Binding Architectural Target**: Target **PostgreSQL 18 GA** with strict SQL compatibility down to PostgreSQL 16+ so local, managed RDS/Cloud SQL, and CI environments remain interoperable.
3. **ORM Alignment (`UD-08`)**:
   - `ADR-002` and `DOC-013` recommend **Prisma ORM `7.x` (pinned)** with `@prisma/adapter-pg` and checked-in custom SQL migrations for PostgreSQL features Prisma does not natively express (`FORCE ROW LEVEL SECURITY`, triggers, partial/GIN/HNSW indexes, declarative partitions, `CHECK` constraints). `UD-08` (Prisma `7.x` vs. Drizzle vs. Prisma `8.x`) remains formally flagged in §11.
4. **No Firestore / NoSQL Substitution (`CON-02`)**:
   - PostgreSQL is the **sole primary transactional system of record** for all 13 business & platform domains. Redis is strictly ephemeral cache/queues/rate-limits/live-poll absorption; S3/R2 is strictly binary object storage.

---

## 2. Primary Relational Database Architecture

### 2.1 Core Engine & Required Extensions

| Extension | Purpose in Platform | Key Domains Using It |
| :--- | :--- | :--- |
| **`pgcrypto`** | Cryptographic UUID generation fallback, SHA-256 hashing helpers for audit hash-chains & token checks (note: app layer generates **UUIDv7** for time-ordered PKs). | All domains, Audit (`MOD-44`), E-Sign (`MOD-31`) |
| **`pg_trgm`** | Trigram GIN indexing for fuzzy substring search (`ILIKE '%term%'`) on names, emails, event titles, form titles, and CRM contacts. | Events, Forms, Attendees, CRM |
| **`citext`** | Case-insensitive text uniqueness for normalized user emails, org/tenant slugs, event slugs, promo codes, and verified domains. | Identity, Tenancy, Events, Ticketing, Websites |
| **`vector` (`pgvector`)** | Native dense vector embeddings (`vector(1536)` with model-version tracking) + HNSW ANN cosine similarity inside PostgreSQL `FORCE RLS`. | AI Knowledge Bases & RAG (`MOD-22`, `MOD-23`) |

> **Version Compatibility Note**: On PostgreSQL 18+, native `uuidv7()` is available directly in core SQL; for PostgreSQL 16/17 compatibility, application-layer UUIDv7 generation (RFC 9562) is the standard primary key strategy so PK inserts stay sequential and B-tree index fragmentation stays minimal (`UDM-02`).

### 2.2 Database Ownership Strategy (Single-Writer Module Rule)

Consistent with `ADR-001` and `DOC-012`, **every table has exactly one owning backend module permitted to execute `INSERT`, `UPDATE`, or `DELETE`**:

- Cross-module reads occur **exclusively through the owning module's exported TypeScript `*.facade.ts`**, never via cross-module table joins inside arbitrary repositories.
- Exception: Read-only analytics/reporting queries (`MOD-38`/`MOD-39`) execute against **Read Replicas** using curated SQL views/rollups (`analytics_rollups`, `analytics_form_field_stats`) or materialized read models populated from domain events (`outbox_events`).
- Cross-module state changes propagate either synchronously via exported facades inside a single shared unit-of-work transaction (`withTenantContext`) or asynchronously via **`outbox_events` → BullMQ** (`ADR-005`).

### 2.3 Database Roles & Least-Privilege Access

| PostgreSQL Role | Attributes | Purpose | Allowed Operations |
| :--- | :--- | :--- | :--- |
| **`db_migrator`** | `LOGIN`, `NOSUPERUSER`, schema owner (CI/CD release job only via `DIRECT_DATABASE_URL`) | Runs versioned Expand → Backfill → Contract DDL migrations, RLS policies, triggers, and partition maintenance. | DDL (`CREATE`/`ALTER`), owner of tables in `public`. **Never used by API/worker pods.** |
| **`app_runtime`** | `LOGIN`, `NOSUPERUSER`, `NOCREATEDB`, `NOCREATEROLE`, **`NOBYPASSRLS`** | Used by **100% of API and worker pods** through PgBouncer transaction pooling (`DATABASE_URL`). | DML (`SELECT`/`INSERT`/`UPDATE`/`DELETE`) constrained by **`FORCE ROW LEVEL SECURITY`** and table-level `REVOKE UPDATE, DELETE` on append-only tables. |
| **`app_replica_ro`** | `LOGIN`, `NOSUPERUSER`, **`NOBYPASSRLS`**, read-only grants | Used by `READ_REPLICA_URL` connections for BI dashboards, custom reports, and 100K+ async exports. | `SELECT` only, still strictly bound by **`FORCE ROW LEVEL SECURITY`** via `SET LOCAL app.current_tenant_id`. |
| **`app_admin_bypass`** | `LOGIN`, `NOSUPERUSER`, narrowly scoped `SECURITY DEFINER` RPCs / isolated pool | Strictly restricted to audited Super Admin cross-tenant platform support, login email lookup, custom-domain Host→tenant resolution, and global cron sweepers. | **Never** exposed on tenant HTTP routes; every cross-tenant action writes immutable SIEM-alerted `security_audit_logs` (`DOC-015 §3.4`). |

> **Table-Level Defense-in-Depth**: In addition to append-only `BEFORE UPDATE OR DELETE` PostgreSQL triggers, `REVOKE UPDATE, DELETE` is explicitly applied to `app_runtime` on `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `ledger_postings`, `consent_records`, `ai_usage_ledger`, `checkin_logs`, `approval_decisions`, and `esign_audit_events`.

---

## 3. Schema Organization

### 3.1 Physical PostgreSQL Schema Layout

| Strategy Evaluated | Decision | Rationale |
| :--- | :---: | :--- |
| **Single `public` schema with domain-prefixed snake_case tables** (+ dedicated `ext` schema for extensions & `ops` for partition/maintenance metadata) | **SELECTED** | Seamless Prisma `7.x` single-schema compatibility, zero Prisma `multiSchema` preview friction, clean cross-domain FKs within one DB, zero PgBouncer `search_path` drift, clear ownership via canonical prefixes (`auth_`, `org_`, `event_`, `form_`, `survey_`, `ticket_`, `attendee_`, `site_`, `workflow_`, `approval_`, `ai_`, `payment_`, `ledger_`, `doc_`, `esign_`, `crm_`, `comm_`, `integ_`, `webhook_`, `analytics_`, `billing_`, `sec_`, `platform_`). |
| Schema-per-domain (13+ PG schemas) | Rejected | Adds `multiSchema` migration friction in Prisma, complicates cross-domain `FOREIGN KEY` graphs and RLS CI catalog scripts with minimal operational benefit inside a modular monolith. |
| Schema-per-tenant (Bridge model) | Rejected (`ADR-003`) | Causes PostgreSQL catalog bloat, autovacuum degradation, and `shared_buffers` thrashing past ~1,000 tenants. |
| Database-per-tenant (Silo model) | Deferred to Stage 3 | Prohibitive migration fan-out and idle compute cost for self-serve/SMB/Mid-Market; reserved as future regional/Fortune-500 cell-sharding option. |

### 3.2 Naming & Column Conventions (Binding for `PROMPT 024`–`025`)

- **Tables**: plural `snake_case` with domain prefix when ambiguous (e.g., `events`, `event_sessions`, `form_submissions`, `ledger_postings`).
- **Columns**: `snake_case`; timestamps always `TIMESTAMPTZ` in UTC (`created_at`, `updated_at`, `deleted_at`, `published_at`, `expires_at`).
- **Primary Keys**: `id UUID PRIMARY KEY` using **time-ordered UUIDv7** (exceptions: global reference lookup keys like `permissions.key`, `plans.code`, or composite PKs on pure join tables).
- **Foreign Keys**: `<referenced_singular>_id UUID`, explicitly named `fk_<table>_<column>`.
- **Boolean Flags**: `is_<state>` / `has_<feature>` / `can_<action>`, always `NOT NULL DEFAULT false`.
- **Monetary Values**: **Strictly `BIGINT` integer minor units** (`*_amount_minor`, e.g., cents) paired with explicit `currency_code CHAR(3)` (ISO-4217). **Zero `FLOAT`/`DOUBLE`/`NUMERIC` for transactional money** (`ADR-007`).
- **Timezones**: Always store instant as `TIMESTAMPTZ` (UTC) **plus** explicit `timezone VARCHAR(64)` (IANA string, e.g., `America/New_York`) for events, schedules, crons, and reporting.
- **Opaque Secrets/Tokens**: Zero plaintext secrets stored. Passwords use `Argon2id`; tokens/API keys/invites store **SHA-256 hashes** (`*_hash BYTEA/TEXT`); OAuth tokens, TOTP secrets, SAML private keys, and BYOK AI keys store **KMS envelope ciphertext** (`*_ciphertext BYTEA` + `kms_key_id` + `encryption_version`).
- **Optimistic Concurrency**: Mutable collaborative records (forms, sites, workflows, events, ticket tiers, CRM contacts) include `lock_version INT NOT NULL DEFAULT 1`.

---

## 4. Connection Management & Pooling

### 4.1 Three-Endpoint Connection Topology (Matches `server/config/config.ts`)

| Env Var | Target | Pool Mode | Consumers | Timeouts |
| :--- | :--- | :--- | :--- | :--- |
| **`DATABASE_URL`** | **PgBouncer `1.26.x`** → Primary PG | **Transaction Pooling** | All `APP_ROLE=api` and `APP_ROLE=worker-*` pods (`app_runtime`) | `statement_timeout = 5s` (API), `30s` (`worker-batch`); `lock_timeout = 2s`; `idle_in_transaction_session_timeout = 5s` |
| **`DIRECT_DATABASE_URL`** | Direct Primary PG (TLS 1.3) | Direct session | Prisma/SQL migration jobs (`db_migrator`) & `LISTEN/NOTIFY` outbox wakeup listener | `lock_timeout = 3s` (migrations), `statement_timeout = 60s` (DDL/backfill overrides) |
| **`READ_REPLICA_URL`** | Streaming Read Replica(s) via PgBouncer | Transaction Pooling | Analytics dashboards, custom reports, semantic AI BI queries, 100K+ async exports (`app_replica_ro`) | `statement_timeout = 15s` (dashboards), `120s` (streaming exports) |

### 4.2 Sizing & Safety Rules

- **Formula**: `max_pg_connections > (pgbouncer_default_pool_size × number_of_pgbouncer_instances) + migration_headroom (10) + replication_admin_headroom (15)`.
- **PgBouncer Transaction-Pooling Compatibility Rules**:
  - **NEVER** use session-level `SET` (always `SET LOCAL` / `SELECT set_config('app.current_tenant_id', $1, true)` inside an explicit `BEGIN...COMMIT` transaction block).
  - **NEVER** rely on session-level `PREPARE` statements, temporary tables (`TEMP TABLE`), or session-level advisory locks (`pg_advisory_lock`) over the pooled URL (use `pg_advisory_xact_lock` inside a transaction).
  - `LISTEN/NOTIFY` for outbox relay wakeup runs on a single dedicated direct connection (or falls back gracefully to fast polling).
- **TLS & Fail-Closed Enforcement**: In `staging`/`production`, `server/database/connection.ts` enforces TLS (`rejectUnauthorized: true`).
- **Replica Lag Protection**: Read-after-write critical paths (e.g., user just submitted a form and refreshes receipt, or payment confirmation) read strictly from Primary. Dashboards/reports may display `"Data fresh as of <timestamp>"` when replication lag exceeds `10s`.

---

## 5. Transaction Management & Concurrency

### 5.1 Canonical `withTenantContext` Unit-of-Work Pattern

Every tenant-scoped database operation executes inside a single transactional wrapper:

```sql
BEGIN;
SELECT set_config('app.current_tenant_id', $1, true);  -- UUID, transaction-local
SELECT set_config('app.current_user_id',   $2, true);  -- UUID or empty string
SELECT set_config('app.current_actor_type', $3, true); -- USER | ATTENDEE | SYSTEM | API_KEY | WEBHOOK
-- 1. Domain repository SQL (all RLS policies enforce tenant_id = current_setting(...))
-- 2. Optional immutable audit log insert
-- 3. Optional outbox_events insert (same ACID boundary)
COMMIT;
```

### 5.2 Transaction Discipline Rules

1. **Zero Network I/O Inside Open Transactions**: Never call Stripe, Gemini/OpenAI, SES, Twilio, S3, ClamAV, or customer webhooks while holding a PostgreSQL transaction or row lock. Pattern: *Commit `PENDING` intent → perform external call → commit finality in a second short transaction (or webhook handler)*.
2. **Default Isolation Level**: `READ COMMITTED` paired with explicit atomic conditional `UPDATE` or `SELECT ... FOR UPDATE` where invariants require serialization (prevents unnecessary `40001` retry storms while guaranteeing correctness).
3. **Deterministic Lock Ordering**: Multi-row updates (e.g., checkout cart holding 3 ticket tiers) **sort target UUIDs ascending** prior to `FOR UPDATE` to prevent circular deadlocks (`40P01`).
4. **Transient Retry Policy**: Serialization failures (`40001`) and deadlocks (`40P01`) on idempotent units of work retry up to `3` times with bounded jitter (`25–150ms`) at the repository/service boundary.
5. **Short Transaction Budget**: OLTP interactive transactions must target `<50ms` hold time (hard ceiling governed by `idle_in_transaction_session_timeout = 5s`).

### 5.3 Critical ACID Transaction Boundaries

| # | Business Operation | Tables Mutated Atomically | Concurrency / Integrity Guard |
| :-: | :--- | :--- | :--- |
| **1** | **Tenant Provisioning** (`TENANT-FR-001`) | `tenants`, `organizations`, `workspaces`, `roles` (seeded copies/bindings), `org_memberships`, `tenant_entitlements`, `tenant_quota_counters`, `tenant_lifecycle_events`, `outbox_events` | Single transaction; global unique `tenants.slug` (`409 ERR-009`). |
| **2** | **Ticket Checkout Hold** (`TICKET-FR-001/003`) | `ticket_types`, `promo_codes`, `inventory_holds`, `orders`, `order_items`, `registration_sessions`, `outbox_events` | Ascending UUID `FOR UPDATE` + atomic `WHERE sold_qty + held_qty + $q <= capacity` + `CHECK` constraint (`0` oversells). |
| **3** | **Payment Settlement Finality** (`PAYMENT-FR-003`) | `payment_webhook_events`, `payment_intents`, `payment_transactions`, `orders`, `ticket_types`, `inventory_holds`, `issued_tickets`, `ledger_journals`, `ledger_postings`, `invoices`, `tax_records`, `outbox_events` | `UNIQUE(provider, provider_event_id)` dedupe; balanced `SUM(DR) = SUM(CR)` deferred constraint trigger; gapless tenant invoice sequence via locked counter table. |
| **4** | **Form Submission** (`SUBM-FR-003`) | `idempotency_keys`, `form_submissions` (+ optional `form_submission_answers`), `tenant_quota_counters`, `outbox_events` | `UNIQUE(tenant_id, form_id, idempotency_key)`; pinned `form_version_id`; server-recalculated formulas. |
| **5** | **Ticket Transfer** (`TICKET-FR-006`) | `issued_tickets`, `ticket_transfers`, `event_attendees`, `outbox_events` | `FOR UPDATE` on ticket; verify not checked in; increment `token_version` (instantly invalidates old QR offline & online). |
| **6** | **Approval Quorum Vote** (`APPROVAL-FR-001`) | `approval_tasks`, `approval_decisions`, `outbox_events` | `FOR UPDATE` on task; block self-approval; `UNIQUE(approval_task_id, voter_user_id)`; deterministic single transition. |
| **7** | **Partial/Full Refund** (`PAYMENT-FR-004`) | `payment_transactions`, `refunds`, `orders`, `issued_tickets` (optional cancel), `ledger_journals`, `ledger_postings`, `credit_notes`, `outbox_events` | `FOR UPDATE` on transaction; assert `refunded_minor + requested <= captured_minor` (`422 ERR-066`). |
| **8** | **Last-Owner Guard** (`ORG-FR-002`) | `org_memberships`, `org_audit_logs`, `outbox_events` | Lock active `ORG_OWNER` membership rows `FOR UPDATE`; reject if remaining active owners would drop to `0` (`409 ERR-012`). |

---

## 6. Multi-Tenant Data Strategy (`ADR-003`, `DOC-015 §4`)

### 6.1 Ownership Classification Matrix

Every table in [`23_DOMAIN_DATA_MODEL.md`](./23_DOMAIN_DATA_MODEL.md) belongs to exactly one ownership class:

| Ownership Class | `tenant_id` Column | `FORCE RLS` Policy | Examples |
| :--- | :---: | :---: | :--- |
| **`GLOBAL`** | Absent | No (strictly restricted DB grants / non-PII catalog or global identity) | `users`, `user_credentials`, `user_profiles`, `user_identities`, `user_mfa_factors`, `plans`, `feature_definitions`, `permissions`, `integration_catalog`, `ai_provider_configs`, `platform_feature_flags`, `global_config` |
| **`TENANT-RLS`** | `UUID NOT NULL` | **Mandatory `ENABLE + FORCE RLS`** | `tenant_domains`, `tenant_entitlements`, `sso_providers`, `organizations`, `departments`, `org_memberships`, `roles`, `invitations`, `crm_contacts`, `crm_companies`, `payment_accounts`, `ledger_accounts`, `ledger_journals`, `invoices`, `subscriptions`, `api_keys`, `webhook_endpoints`, `oauth_connections`, `dsr_requests`, `legal_holds`, `security_audit_logs` |
| **`WORKSPACE-RLS`** | `UUID NOT NULL` *(+ `workspace_id UUID NOT NULL`)* | **Mandatory `ENABLE + FORCE RLS`** + app workspace/ACL guard | `workspaces`, `events`, `event_sessions`, `forms`, `form_submissions`, `surveys`, `ticket_types`, `orders`, `issued_tickets`, `event_attendees`, `event_sites`, `workflows`, `workflow_runs`, `approval_tasks`, `ai_knowledge_bases`, `ai_kb_chunks`, `doc_templates`, `esign_envelopes`, `custom_reports` |
| **`TENANT-ROOT`** | `id` IS the tenant ID | Restricted lookup (user membership join or audited bypass) | `tenants` |
| **`HYBRID-GLOBAL-OR-TENANT`** | `UUID NULL` *(platform default = `NULL`; tenant override = UUID)* | `USING (tenant_id IS NULL OR tenant_id = current_tenant)` / `WITH CHECK (tenant_id = current_tenant)` | `event_templates` (system vs tenant), `form_templates` (system vs tenant), `ai_prompt_versions` (global default vs tenant override), `ai_assistant_definitions`, `email_templates` (starter vs custom) |

### 6.2 Canonical PostgreSQL `FORCE RLS` Policy Template

Applied identically by `PROMPT 025` to **every** `TENANT-RLS` and `WORKSPACE-RLS` table (including **every child partition**):

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table> FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_select_modify ON <table>
  AS RESTRICTIVE
  FOR ALL
  TO app_runtime, app_replica_ro
  USING (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
  );
```

- **Fail-Closed Guarantee**: If `app.current_tenant_id` is unset or empty string `''`, `NULLIF(..., '')::uuid` evaluates to `NULL`; `tenant_id = NULL` evaluates to `UNKNOWN` (false) → **0 rows returned, every write rejected (`42501`)**.
- **CI Migration Gate (`CT-04` / `ERR-117`)**: Automated SQL catalog check verifies every table containing a `tenant_id` column (excluding documented `HYBRID` allowlist with explicit `tenant_id IS NULL` read-only policy) has `relrowsecurity = true AND relforcerowsecurity = true`.

### 6.3 Cross-Tenant Uniqueness & Global Routing Lookups

- **Tenant-Scoped Uniqueness**: Almost all business keys are unique **within a tenant**, never globally, so Tenant A cannot block Tenant B:
  - `UNIQUE (tenant_id, slug)` on `events`, `forms`, `event_sites`, `workspaces`
  - `UNIQUE (tenant_id, code)` on `promo_codes`, `ledger_accounts`
  - `UNIQUE (tenant_id, email_normalized)` on `crm_contacts` (where `deleted_at IS NULL`)
  - `UNIQUE (tenant_id, invoice_number)` on `invoices`
- **Globally Unique Keys** (legitimate cross-tenant routing/identity invariants):
  - `users.email_normalized` (`UNIQUE`) — one global human identity across multiple organizations (`EC-016`).
  - `tenants.slug` (`UNIQUE`) — globally unique subdomain prefix.
  - `tenant_domains.hostname` (`UNIQUE` where `verification_status = 'VERIFIED' AND is_active = true`) — prevents domain hijacking (`NEG-044`).
  - `api_keys.key_prefix` + `key_hash` (`UNIQUE`) — resolves tenant deterministically from bearer API key.
- **Pre-Tenant Routing Functions**: Narrowly scoped `SECURITY DEFINER` PostgreSQL functions (returning only `{tenant_id, status, site_id}` or auth challenge metadata) resolve tenant context during:
  1. Custom-domain `Host` lookup (`resolve_tenant_by_host(hostname)`).
  2. Public form/event slug lookup under platform subdomain (`resolve_tenant_by_slug(slug)`).
  3. Inbound payment/provider webhook routing (`payment_webhook_events` + provider account ID lookup).
  4. API key authentication (`resolve_tenant_by_api_key_hash(hash)`).

### 6.4 Non-SQL Isolation Parity (`TENANT-FR-004`)

| Layer | Mandatory Isolation Pattern |
| :--- | :--- |
| **Redis Cache / PubSub / Locks** | `t:{tenant_id}:<namespace>:<key>` (enforced by `TenantRedisService`) |
| **S3 / R2 Object Storage** | `tenants/{tenant_id}/{module}/{year}/{file_uuid}` |
| **BullMQ / Outbox Payloads** | Mandatory `tenantId` UUID; worker fails fast to DLQ (`ERR-011`) if absent |
| **PG Full-Text / `pgvector` RAG** | Inherits `FORCE RLS` + explicit `visibility_scope` (`PUBLIC_EVENT` vs `INTERNAL`) |
| **Stage-2 Search (`OpenSearch`)** | Mandatory non-overridable `bool.filter.term.tenant_id` clause |

---

## 7. Indexing Strategy & Query Optimization

### 7.1 Index Taxonomy Rules

1. **Tenant-Leading Composite B-Tree (Default Rule)**: Every B-tree index on a tenant-owned table places **`tenant_id` first** (and `workspace_id` second where queries filter by workspace), followed by equality predicates, sort key, and range columns (e.g., `(tenant_id, workspace_id, status, created_at DESC)`).
2. **Foreign Key Indexing**: **100% of FK columns** participating in `JOIN`, `ON DELETE CASCADE`, or parent lookups must have a supporting index (prevents full-table locks on parent deletion).
3. **Partial Indexes**: Used for hot sparse subsets — e.g.:
   - `outbox_events (next_attempt_at, id) WHERE status = 'PENDING'` (tiny active relay index)
   - `inventory_holds (expires_at) WHERE status = 'ACTIVE'` (fast 30s expiration sweeper)
   - `events (tenant_id, start_at) WHERE status IN ('PUBLISHED', 'LIVE') AND deleted_at IS NULL`
   - Soft-delete unique indexes: `UNIQUE (tenant_id, slug) WHERE deleted_at IS NULL`
4. **GIN Indexes**:
   - `jsonb_path_ops` GIN index on `form_submissions.answers_jsonb` (or targeted expression indexes) for dynamic filter queries (`PERF-07`).
   - `tsvector` GIN index on generated search vectors for `events`, `crm_contacts`, `form_submissions`, and `ai_kb_chunks` (hybrid BM25 + vector RRF).
   - `gin_trgm_ops` GIN index on `crm_contacts.email`, `crm_contacts.full_name`, `events.title`, `event_attendees.display_name` for fuzzy autocomplete.
5. **HNSW Vector Index (`pgvector`)**: `ai_kb_chunks (embedding vector_cosine_ops)` with `m = 16, ef_construction = 64` (per `model_version` partial index where appropriate) supporting fast approximate nearest-neighbor retrieval behind `FORCE RLS`.
6. **Covering Indexes (`INCLUDE`)**: Hot read paths (QR scan lookup `(tenant_id, qr_token_hash) INCLUDE (id, event_id, status, token_version, ticket_type_id)`) satisfy check-in reads via Index-Only Scan (`≤200ms` p95 online).
7. **Over-Indexing Guard**: Avoid redundant indexes (e.g., `(tenant_id)` if `(tenant_id, created_at)` already exists). Every new index on tables `>1M` rows must be created with **`CREATE INDEX CONCURRENTLY`** outside transactional DDL.

### 7.2 Pagination, Large Tables & Reporting Workloads

- **Mandatory Keyset / Cursor Pagination**: All list APIs (`DOC-014`) use opaque `(sort_value, id)` base64url cursors (`limit ≤ 100`). **Deep `OFFSET` (`OFFSET > 1000`) is prohibited** in OLTP endpoints to eliminate O(N) row scans.
- **Large Submission & Registration Tables**:
  - List inbox queries **never `SELECT *`** — exclude heavy `TOAST`ed `JSONB` blobs unless explicitly requested by view columns or detail endpoint.
  - Hot summary metrics (`total_submissions`, `sold_qty`, `held_qty`, `checked_in_count`) live on parent summary columns or pre-aggregated rollup tables (`analytics_rollups`, `analytics_form_field_stats`), never live `COUNT(*)` over multi-million-row tables.
  - Exports `>10,000` rows stream server-side via PostgreSQL cursor (`COPY`/batch `5,000` rows) on `READ_REPLICA_URL` inside `worker-batch` directly to S3.
- **High-Volume Dynamic Form Answers Strategy**: Hybrid storage — authoritative immutable `answers_jsonb` inside `form_submissions` (fast single-row write for `≥2,500 req/s` `PERF-04`, zero schema migrations when users add fields) **plus** selective projection table `form_submission_answers` populated asynchronously/conditionally for indexed reporting fields (flagged in `UDM-03`).

### 7.3 Partitioning vs. Sharding Policy (No Premature Sharding)

> **Policy**: **Do NOT introduce horizontal sharding at launch.** Partition **only** verified high-growth append-only tables via native PostgreSQL monthly declarative `RANGE (created_at)` partitioning (created automatically by a scheduled maintenance job 3 months ahead).

| Table | Partitioned? | Strategy | Justification |
| :--- | :---: | :--- | :--- |
| `form_submissions` | **Yes** | Monthly `RANGE (created_at)` | Multi-million-row ingestion (`≥2,500 req/s`), retention detach & fast time-window scans. |
| `analytics_events` | **Yes** | Monthly `RANGE (occurred_at)` | Highest telemetry volume; 90–180d hot window cleanly detached to S3 Parquet. |
| `workflow_execution_steps` | **Yes** | Monthly `RANGE (started_at)` | High fan-out (1 run = 5–30 steps); 90d hot window. |
| `webhook_deliveries` | **Yes** | Monthly `RANGE (attempted_at)` | Outbound retry bursts; 90d hot window. |
| `ai_usage_ledger` | **Yes** | Monthly `RANGE (created_at)` | Append-only metering per LLM call/chunk; aligns with monthly billing close. |
| `usage_meter_events` | **Yes** | Monthly `RANGE (occurred_at)` | High-frequency SaaS metering events. |
| `auth_audit_logs`, `org_audit_logs`, `security_audit_logs` | **Yes** | Monthly `RANGE (occurred_at)` | Immutable compliance retention (12m hot PG → 7y cold S3 WORM). |
| `message_logs` | **Yes** | Monthly `RANGE (created_at)` | Bulk Email/SMS/WA campaigns (`200K+` bursts). |
| All other tables (`events`, `forms`, `orders`, `issued_tickets`, `crm_contacts`, etc.) | **No** *(Revisit >50M rows)* | Standard unpartitioned + composite indexes | Keeps FK constraints simple (PostgreSQL FKs into partitioned tables require partition key in PK/unique index) and avoids planner overhead. |

**3-Stage Scaling Roadmap (`ADR-002`)**:
1. **Stage 1 (Launch → ~3K Orgs)**: HA Primary + 1–2 Read Replicas + Monthly Partitions above + PgBouncer + Redis cache.
2. **Stage 2 (>100M analytics events/mo OR >10M search docs)**: Offload OLAP telemetry behind `AnalyticsQueryPort` to ClickHouse and full-text faceted search behind `SearchPort` to OpenSearch.
3. **Stage 3 (Regional Residency / Fortune 500 >10K Orgs)**: Directory-based tenant-to-cell sharding (US/EU/APAC PostgreSQL clusters) requiring zero domain query rewrites because `tenant_id` already leads every index and RLS policy.

---

## 8. Data Integrity & Race-Condition Prevention

| Integrity Mechanism | Implementation Rule | Representative Invariants |
| :--- | :--- | :--- |
| **Referential Integrity** | Explicit PostgreSQL `FOREIGN KEY` constraints on all core entity relationships (using composite `(tenant_id, id)` FK targets on tenant tables where feasible — see `UDM-04` — to prevent cross-tenant FK linkage even if a bug bypassed RLS!). | `events.workspace_id → workspaces`, `issued_tickets.order_id → orders`, `ledger_postings.journal_id → ledger_journals`. |
| **Check Constraints** | Enforce domain math & state enums inside PG engine. | `ticket_types`: `CHECK (sold_qty >= 0 AND held_qty >= 0 AND sold_qty + held_qty <= capacity)`; `events`: `CHECK (end_at > start_at)`; `ledger_postings`: `CHECK ((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0))`; `departments`: `CHECK (depth BETWEEN 1 AND 3)`. |
| **Deferred Constraint Trigger** | Validate cross-row accounting invariants at `COMMIT`. | `ledger_journals` / `ledger_postings`: `SUM(debit_minor) = SUM(credit_minor)` per `(journal_id, currency_code)` (`ERR-068`). |
| **Immutable Append-Only Triggers** | `BEFORE UPDATE OR DELETE` trigger raises SQL exception `ERR-104`. | `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `ledger_journals` (once `POSTED`), `ledger_postings`, `invoices` (once `ISSUED`), published `form_versions` & `workflow_versions`, `checkin_logs`, `approval_decisions`, `consent_records`, `esign_audit_events`, `ai_usage_ledger`. |
| **Hash-Chained Tamper Evidence** | `security_audit_logs` stores `prev_hash` + `entry_hash = SHA256(prev_hash || canonical_row)` per tenant partition stream. | Nightly integrity verifier detects any out-of-band DBA tampering (`DOC-015`). |
| **Idempotency** | Dedicated `idempotency_keys` table (`UNIQUE(tenant_id, scope, idempotency_key)`) storing request hash + cached response status/body (`24h–7d` TTL), plus provider-event dedupe (`UNIQUE(provider, provider_event_id)`). | Double-click form submits, checkout retries, Stripe webhook storms, BullMQ at-least-once consumer replays. |
| **Optimistic Concurrency** | `lock_version` column checked in `UPDATE ... WHERE id = $1 AND lock_version = $expected`. Mismatch returns `409 Conflict` (`ERR-022`). | Form Builder drafts, Website page editor, Workflow DAG designer, Event settings edits. |
| **Pessimistic / Atomic Guards** | Atomic `UPDATE ... WHERE condition` or ascending-UUID `SELECT ... FOR UPDATE`. | Flash-sale ticket holds, promo code `max_redemptions`, approval quorum winner, last-owner removal, partial refund ceiling. |

---

## 9. Backup, High Availability & Disaster Recovery

| Layer | Configuration | Target | Notes |
| :--- | :--- | :---: | :--- |
| **High Availability** | Managed PostgreSQL Multi-AZ synchronous standby (3 AZ topology in prod). | Automatic failover `< 60s` | Zero committed-transaction loss on single-AZ outage. |
| **Continuous WAL Archiving (PITR)** | WAL segments shipped continuously to cross-region encrypted S3 (`AES-256` KMS). | **`RPO ≤ 5 minutes`** | Restores to any arbitrary second within 35-day window. |
| **Automated Full Snapshots** | Daily automated encrypted snapshot (35d retention) + weekly cross-region copy. | 35-day rollback floor | Immutable snapshot policy prevents accidental deletion. |
| **Redis Recovery** | `redis-queue` uses `noeviction` + AOF `everysec`; catastrophic wipe reconstructed from PostgreSQL **`outbox_events`** & `workflow_runs`. | Zero silent event loss (`NFR-05`) | Redis is never authoritative for orders, stock, or ledger. |
| **S3 / R2 Durability** | Bucket versioning + Cross-Region Replication (CRR) on `tenant-assets-private`; optional WORM Object Lock on e-sign/invoice/audit vaults. | `11 nines` durability | Synced with PG object metadata refs. |
| **Recovery Verification** | Automated **quarterly restore drill** (`P153`, `P163`) into isolated VPC recording results in `dr_drill_reports`. | **`RTO ≤ 30 minutes`** | Verifies PITR replay, row checksums, `FORCE RLS` catalog check (`CT-04`), and synthetic login/checkout smoke tests. |

*(Full retention, archival, soft/hard deletion, and GDPR/CCPA DSR erasure rules are specified in [`23_DATA_LIFECYCLE.md`](./23_DATA_LIFECYCLE.md).)*

---

## 10. Read/Write Workload Separation

| Workload Type | DB Target | Isolation / Resource Control |
| :--- | :--- | :--- |
| **OLTP Writes & Critical Reads** (Auth, Checkout, Form Submit, Check-In, Payments, Approvals) | **Primary (`DATABASE_URL`)** | `statement_timeout = 5s`, `lock_timeout = 2s`, small indexed queries, zero network I/O in txns. |
| **Dashboards, BI Cross-Tabs, Custom Reports, AI Semantic BI** | **Read Replica (`READ_REPLICA_URL`)** | `statement_timeout = 15s`, `app_replica_ro` role with identical `FORCE RLS`, rollup-first queries. |
| **100K+ Streaming Exports, Scheduled Reports, Recon Diffs** | **Read Replica (`READ_REPLICA_URL`)** | Executed inside `worker-batch`, `statement_timeout = 120s`, streams directly to S3. |
| **Bulk Ingestion / Backfills / Retention Detach** | **Primary (`DIRECT_DATABASE_URL` or batch pool)** | Bounded batches (`1,000–5,000` rows/txn) with `pg_sleep` throttling to prevent replication lag & WAL spikes. |

---

## 11. Unresolved Data-Model Decisions (For Ratification Before `PROMPT 024`)

| ID | Decision Item | Options | Recommended Path | Impact |
| :--- | :--- | :--- | :--- | :--- |
| **`UDM-01`** | **ORM Final Ratification (`UD-08`)** | (A) `Prisma 7.x` pinned + custom SQL migrations · (B) `Drizzle ORM` (native `pgPolicy()`) · (C) `Prisma 8.x` | **(A) `Prisma 7.x` pinned** (matches `ADR-002`/`DOC-013`, lowest churn) | Dictates `PROMPT 025` schema DSL syntax & RLS wrapper code. |
| **`UDM-02`** | **Primary Key UUIDv7 Generation Layer** | (A) App-layer RFC 9562 UUIDv7 (PG 16/17/18 portable) · (B) Native PG 18 `uuidv7()` default | **(A) App-layer UUIDv7** with PG fallback (`gen_random_uuid()` only for manual SQL inserts) | Preserves PG 16+ CI/cloud portability (`ADR-002`). |
| **`UDM-03`** | **`form_submission_answers` Normalized Table** | (A) Pure JSONB (`form_submissions.answers_jsonb` + GIN) · (B) Hybrid JSONB + async-projected `form_submission_answers` for flagged/indexed fields | **(B) Hybrid** — JSONB authoritative on write (`≥2,500 req/s`), selective async projection only for fields marked `is_indexed_for_bi = true` | Balances write throughput with fast typed cross-tab/BI aggregations. |
| **`UDM-04`** | **Composite Tenant Foreign Keys `(tenant_id, fk_id)`** | (A) Standard single-column `fk_id → parent(id)` + RLS · (B) Composite `(tenant_id, fk_id) → parent(tenant_id, id)` on core tenant tables | **(B) Composite FKs on high-risk tenant joins** (orders, tickets, submissions, payments, files, ACLs) | Structurally prevents cross-tenant FK links even under DBA/migration bugs; slightly wider index keys. |
| **`UDM-05`** | **Partition Key Inclusion on Child Tables** | (A) Strict PG FKs from non-partitioned children into partitioned parents (requires `(id, created_at)` PK) · (B) Logical app-verified IDs or composite `(id, created_at)` references | **(B) Composite PK `(id, created_at)` on partitioned tables + logical event-ref IDs where cross-month links occur** (e.g., `form_submissions` referenced by `orders`) | Avoids locking child FKs when detaching old monthly partitions. |
| **`UDM-06`** | **Global `email` Uniqueness vs. Per-Tenant Isolated Identities** | (A) Single global `users` table (one login joins multiple orgs) · (B) Per-tenant isolated user rows | **(A) Global `users` table** (`BR-001`, `EC-016`) + optional Enterprise SAML-only tenant binding | Enables frictionless multi-org workspace switching & agency workflows. |
| **`UDM-07`** | **`teams` vs. `departments` Coexistence** | (A) Functional `teams` separate from hierarchical `departments` · (B) Merge `teams` as flat alias of `departments` | **(A) Distinct `departments` (org chart `≤3` levels) + `teams` (cross-dept working groups / event squads)** | Covers enterprise matrix orgs (e.g., cross-department "Summit 2027 Team"). |
| **`UDM-08`** | **Day-1 Data Residency / Regional Clusters (`UD-06`)** | (A) Single primary region + Multi-AZ HA · (B) Dual US + EU DB cells Day-1 | **(A) Single primary region Day-1** with `tenant.data_region` column pre-modeled for Stage-3 cell routing | Avoids premature dual-cluster cost while staying cell-shard ready. |
| **`UDM-09`** | **Embedding Vector Dimension & Re-Index Policy** | (A) Single `vector(1536)` column · (B) `vector(1536)` + `embedding_model` + `embedding_dim` metadata (+ separate HNSW per active model) | **(B) Tag `embedding_model` & allow dual-column transition** so Gemini/OpenAI embedding upgrades never mix vector spaces | Zero-downtime RAG model upgrades (`ADR-006`). |
| **`UDM-10`** | **Invoice Sequential Numbering Scope & Gaplessness** | (A) Per-tenant fiscal-year gapless counter row (`tenant_sequences` locked `FOR UPDATE`) · (B) Global sequence | **(A) Per-tenant + per-series gapless counter row** (e.g., `INV-2027-00001`, `CN-2027-00001`) | Meets EU/global statutory invoicing compliance without cross-tenant volume leakage. |

---

## 12. Prompt 023 Acceptance Criteria Checklist (`23_DATABASE_ARCHITECTURE.md`)

| # | Criterion | Status | Location |
| :-: | :--- | :---: | :--- |
| 1 | Primary DB, ownership, schema org, pooling, transactions, indexing, read/write, backup & recovery defined | Complete | §2–§10 |
| 2 | Consistent with approved PostgreSQL, Prisma 7, `FORCE RLS`, Outbox, `pgvector`, and double-entry ledger ADRs | Complete | §1–§8 |
| 3 | Multi-tenant ownership, context, isolation, cross-tenant uniqueness & indexing explicit | Complete | §6–§7 |
| 4 | No premature sharding introduced; partitioning justified strictly on append-only growth tables | Complete | §7.3 |
| 5 | Integrity constraints, idempotency, concurrency & race-condition prevention defined | Complete | §5.3, §8 |
| 6 | Unresolved data-model decisions explicitly listed | Complete | §11 |
| 7 | Zero application code or migrations modified | Complete | Verified |
