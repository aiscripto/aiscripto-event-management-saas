# PROMPT 024 — Complete Database Schema Specification

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-024-COMPLETE-DATABASE-SCHEMA` |
| **Prompt Number** | `PROMPT 024` |
| **Prompt Title** | Complete Database Schema Design |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **Authoring Role** | Principal PostgreSQL Database Engineer, Prisma Architect & Enterprise Data Modeler |
| **Document Version** | `1.0.0` (Implementation-Ready Physical Schema Specification) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 023` ([`23_DATABASE_ARCHITECTURE.md`](./23_DATABASE_ARCHITECTURE.md), [`23_DOMAIN_DATA_MODEL.md`](./23_DOMAIN_DATA_MODEL.md), [`23_ENTITY_RELATIONSHIP_DIAGRAMS.md`](./23_ENTITY_RELATIONSHIP_DIAGRAMS.md), [`23_DATA_LIFECYCLE.md`](./23_DATA_LIFECYCLE.md)), `PROMPT 012` (`DOC-012-SYSTEM-MODULE-DECOMPOSITION`), `PROMPT 013` (`DOC-013-TECHNOLOGY-STACK`), `PROMPT 014` (`DOC-014-API-ARCHITECTURE`), `PROMPT 015` (`DOC-015-SECURITY-ARCHITECTURE`), `PROMPT 007` (`DOC-007-FRS`) |
| **Companion Deliverables** | [`24_PRISMA_SCHEMA_SPECIFICATION.md`](./24_PRISMA_SCHEMA_SPECIFICATION.md) · [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md) · [`24_MIGRATION_PLAN.md`](./24_MIGRATION_PLAN.md) |
| **Downstream Consumers** | `PROMPT 025` (Database Implementation & Migration System), `PROMPT 026–168` (Domain Implementations, `P150` Query Optimization, `P157` Isolation Testing, `P163` Prod Migrations) |
| **Database Target** | **PostgreSQL 18.x GA** *(strict SQL compatibility down to PostgreSQL 16+)* · **Prisma ORM `7.x` (pinned, pending `UDM-01`)** + `@prisma/adapter-pg` · Extensions: `pgcrypto`, `pg_trgm`, `citext`, `vector` (`pgvector`) |
| **Scope Count** | **186 approved baseline tables** across all 13 Domain Groups (+ Infra) · **100% column-level specification** · **Zero placeholders** |
| **Implementation Status** | **DESIGN SPECIFICATION ONLY — zero code, Prisma files, or SQL migrations created or executed** |
| **Status** | Completed — Awaiting User Approval |

> **Table Convention Key**:
> - **Ownership**: `GLOBAL` (no `tenant_id`), `TENANT-ROOT` (`tenants.id`), `TENANT-RLS` (`tenant_id NOT NULL` + `FORCE RLS`), `WORKSPACE-RLS` (`tenant_id` + `workspace_id` + `FORCE RLS`), `HYBRID` (`tenant_id NULL` = platform default, RLS read-all / write-tenant).
> - **Deletion**: `HARD` (standard SQL delete), `SOFT` (`deleted_at TIMESTAMPTZ`), `ARCHIVE` (`status = 'ARCHIVED'`), `TTL` (nightly bounded purge), `IMMUTABLE` (DB trigger + `REVOKE UPDATE, DELETE` forbid modification/deletion), `RESTRICT` (blocked if children exist).
> - **Tags**: `[PII]` personally identifiable · `[KMS]` envelope ciphertext · `[HASH]` Argon2id/SHA-256 only · `[IMMUTABLE]` append-only · `[PART]` monthly declarative `RANGE` partition · `[OPT-LOCK]` optimistic `lock_version`.
> - **Zero UUID Constant**: `ZERO_UUID` denotes `'00000000-0000-0000-0000-000000000000'::uuid` used solely in functional unique indexes for `HYBRID` nullable `tenant_id` columns (PostgreSQL 15+ also supports `UNIQUE NULLS NOT DISTINCT`, noted in [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md)).
> - **Standard Audit Timestamps**: Where listed, `created_at` and `updated_at` are `TIMESTAMPTZ(3) NOT NULL DEFAULT now()`.

---

## 1. Schema Standards & Data Modeling Rules

### 1.1 Naming Conventions

| Object Type | Convention | Example | Notes |
| :--- | :--- | :--- | :--- |
| **PostgreSQL Schema** | `public` (domain tables), `ext` (extensions, optional managed cloud compat), `ops` (partition/maintenance helpers) | `public.events` | Single `public` schema avoids Prisma multi-schema friction & PgBouncer `search_path` drift. |
| **Tables** | Plural `snake_case` with canonical domain prefix when ambiguous | `event_sessions`, `form_submissions`, `ledger_postings` | Prefixes: `user_`, `auth_`, `sso_`, `tenant_`, `org_`, `workspace_`, `team_`, `role_`, `event_`, `form_`, `survey_`, `poll_`, `quiz_`, `ticket_`, `order_`, `attendee_`, `checkin_`, `site_`, `workflow_`, `approval_`, `ai_`, `payment_`, `ledger_`, `billing_`, `doc_`, `esign_`, `crm_`, `consent_`, `message_`, `integration_`, `webhook_`, `analytics_`, `security_`. |
| **Columns** | `snake_case`; singular nouns; boolean flags `is_`/`has_`/`can_`/`allow_`/`require_` | `is_published`, `has_mfa`, `sold_qty` | Never quote mixed-case identifiers in SQL. |
| **Primary Keys** | `pk_<table>` (`id` column, or composite PK on join/partitioned tables) | `pk_events`, `pk_role_permissions` | Natural string keys limited to static registries (`permissions.key`, `feature_definitions.key`, `system_settings.key`). |
| **Foreign Keys** | `fk_<table>_<col_or_ref>` | `fk_events_workspace_id` | Referenced column `<singular>_id`. Composite tenant FKs named `fk_<table>_tenant_<singular>_id`. |
| **Unique Constraints** | `uq_<table>_<columns>` | `uq_events_tenant_slug` | Soft-delete partial uniques append `_active`. |
| **Check Constraints** | `chk_<table>_<rule>` | `chk_ticket_types_inventory` | Always explicitly named for clean migration diffs & error mapping. |
| **Indexes** | `idx_<table>_<cols>[_partial]` · `gin_...` · `hnsw_...` | `idx_events_tenant_ws_start` | Prefix identifies non-B-tree structures (`gin_`, `hnsw_`). |
| **Triggers / Functions** | `trg_<table>_<action>` · `fn_<purpose>` | `trg_audit_logs_immutable`, `fn_block_mutation` | Never place business workflows inside triggers; restrict to integrity/immutability/timestamps. |
| **RLS Policies** | `pol_<table>_tenant_isolation` | `pol_events_tenant_isolation` | Uniform name across all tenant-scoped tables enables CI catalog checks. |

### 1.2 Primary Key Strategy

- **Default (`UDM-02`)**: **`UUID` (RFC 9562 time-ordered UUIDv7)** generated in the application layer (`uuidv7` library / Node.js crypto helper) so inserts remain monotonically ordered, keeping B-tree primary key pages compact and compatible across PostgreSQL 16, 17, and 18. Column DDL omits `gen_random_uuid()` except as a fallback default (`DEFAULT gen_random_uuid()`) strictly for ad-hoc manual SQL/seed safety.
- **Partitioned Tables (`UDM-05`)**: Composite PK **`(id, <partition_key>)`** (e.g., `(id, created_at)` or `(id, occurred_at)`) as required by PostgreSQL declarative partitioning for unique constraints.
- **Pure Join Tables**: Composite PK of the two (or three) FK IDs (e.g., `(role_id, permission_key)`), avoiding surrogate ID bloat.
- **Global Reference Registries**: Natural `VARCHAR(128)` keys (`permissions.key`, `feature_definitions.key`, `system_settings.key`) for readable FK references and idempotent seeds.

### 1.3 Foreign Key Strategy

- **Single-Writer Enforcement**: Every FK column explicitly defines `ON DELETE` and `ON UPDATE` behavior (`RESTRICT`, `CASCADE`, or `SET NULL`). `ON UPDATE CASCADE` is never used on immutable UUID PKs.
- **Composite Tenant Foreign Keys (`UDM-04`)**: On high-risk tenant-scoped joins (`events`, `forms`, `orders`, `issued_tickets`, `event_attendees`, `payment_intents`, `ledger_postings`, `esign_envelopes`, `ai_kb_chunks`, `campaigns`, etc.), parent tables expose `UNIQUE (tenant_id, id)` and children enforce `FOREIGN KEY (tenant_id, <ref>_id) REFERENCES <parent>(tenant_id, id)`. This structurally guarantees zero cross-tenant linkage even if RLS were disabled during a DBA script.
- **Logical Cross-Partition References (`UDM-05`)**: Because PostgreSQL restricts standard FKs targeting partitioned tables unless the partition key is stored on the child, references from unpartitioned tables to monthly-partitioned tables (e.g., `orders.submission_id` → `form_submissions`, `survey_responses.submission_id`) use indexed logical UUID columns verified by the application facade and retention checks.
- **Nullable Circular FKs**: Added in Migration Wave 8 (`ALTER TABLE ... ADD CONSTRAINT`) after both tables exist (full inventory in [`24_MIGRATION_PLAN.md`](./24_MIGRATION_PLAN.md) §3).

### 1.4 Timestamp & Timezone Conventions

- **Storage**: Every point-in-time column uses **`TIMESTAMPTZ(3)`** (millisecond precision, UTC normalized in PostgreSQL). Never use `TIMESTAMP WITHOUT TIME ZONE`.
- **Wall-Clock / Calendar Interpretation**: Entities representing scheduled local times (`events`, `event_sessions`, `venues`, `workflow_triggers`, `scheduled_reports`, `user_profiles`, `tenants`) pair UTC `TIMESTAMPTZ(3)` instants with an explicit **`timezone VARCHAR(64)`** storing validated IANA timezone identifiers (e.g., `America/New_York`, `Europe/Berlin`, `Asia/Tokyo`).
- **Date-Only Columns**: Pure calendar dates without time-of-day (e.g., `period_start` for monthly quotas when date-bucketed, fiscal year ints) use `DATE` or `SMALLINT` explicitly.

### 1.5 Nullable Fields Discipline

- Default all columns to **`NOT NULL`** unless absence carries genuine semantic meaning (e.g., `deleted_at`, `published_at`, `parent_department_id`, optional `contact_id`, nullable `tenant_id` on `HYBRID` platform defaults or pre-tenant auth audit logs).
- Booleans are **always `NOT NULL DEFAULT false`** (never tri-state nullable booleans).
- Collection arrays (e.g., `tags TEXT[]`, `scopes TEXT[]`) are **`NOT NULL DEFAULT '{}'`** so queries avoid `COALESCE` checks.
- Empty strings `''` are rejected on email/slug/code columns via `CHECK` or Zod validation — store `NULL` when optional and absent.

### 1.6 Enum Strategy (Zero-Downtime Portability)

- **Standard**: Prefer **`VARCHAR(32–64) NOT NULL` + explicit named `CHECK (col IN (...))` constraint** over PostgreSQL native `CREATE TYPE ... AS ENUM` for evolving business statuses and types.
  - *Rationale*: Native PG enums cannot easily drop/rename values and require exclusive metadata locks or multi-step hacks for rewrites. `VARCHAR + CHECK` validates strictly at the engine level, maps cleanly to TypeScript/Zod enums in Prisma (`String` + app enum type or validated repository layer), and alters atomically via `NOT VALID` → `VALIDATE CONSTRAINT` (`ADR-002`).
- **Prisma Mapping Note**: [`24_PRISMA_SCHEMA_SPECIFICATION.md`](./24_PRISMA_SCHEMA_SPECIFICATION.md) documents both options; **canonical recommendation is `VARCHAR + CHECK`** for all mutable domain statuses (`events.status`, `orders.status`, `tenants.status`, etc.), reserving native PG `enum` only if explicitly ratified for truly immutable technical constants (e.g., `actor_type`).

### 1.7 JSON / JSONB Usage Rules

- **Permitted Strictly For**: Variable user-authored schemas/ASTs (`forms.draft_schema_jsonb`, `form_logic_rules.condition_ast_jsonb`, `workflows.draft_dag_jsonb`, `site_pages.blocks_jsonb`), dynamic form answers (`form_submissions.answers_jsonb`), provider-specific extensible metadata (`custom_fields_jsonb`, `audit` `before_jsonb`/`after_jsonb`), and snapshot payloads (`invoices.snapshot_jsonb`).
- **Prohibited For**: Primary keys, foreign keys used in relational joins, tenant isolation keys, money/balances, inventory counts, RBAC roles/permissions, or raw secrets/PAN/CVV.
- **Safety**: Suffix every JSONB column with `_jsonb`; validate strictly via Zod v4 before write; cap payload sizes (e.g., form schema `≤2 MB`, submission answers `≤1 MB`, webhook payload `≤256 KB`) at API & optional `CHECK (octet_length(col::text) <= ...)` bounds; index selectively with `GIN (col jsonb_path_ops)`; exclude heavy JSONB columns from OLTP list projections.

### 1.8 Decimal, Monetary & Precision Rules

| Measure Class | PostgreSQL Type | Example Column | Rule |
| :--- | :--- | :--- | :--- |
| **Transactional Money** (prices, orders, fees, refunds, taxes, ledger, SaaS invoices) | **`BIGINT`** + **`currency_code CHAR(3)`** | `total_minor`, `debit_minor` | Integer minor units (e.g., USD cents, JPY yen). **Zero `FLOAT`/`DOUBLE`/`NUMERIC` for money (`ADR-007`).** |
| **AI Usage Micro-Cost** (fractional token pricing) | **`BIGINT`** (`microusd`) | `cost_microusd` | `1 USD = 1,000,000 microusd` (exact integer math; zero rounding drift). |
| **Percentages / Tax Rates** | **`INTEGER`** basis points (`bps`) or **`NUMERIC(7,4)`** | `tax_rate_bps`, `percentage` | `1% = 100 bps` (e.g., `8.25% = 825 bps`). `NUMERIC(7,4)` permitted for quiz scores / eval pass rates (`0.0000`–`100.0000`). |
| **Quantities & Counters** | **`INTEGER`** (bounded) or **`BIGINT`** (cumulative) | `sold_qty`, `used_value` | Paired with `CHECK (col >= 0)`. |
| **Geocoordinates** | **`NUMERIC(9,6)`** | `geo_lat`, `geo_lng` | Sub-meter accuracy without IEEE-754 drift. |
| **Physical Dimensions** (badges) | **`NUMERIC(7,2)`** | `width_mm`, `height_mm` | Print-accurate 300 DPI layouts. |
| **Analytics Aggregates** | **`NUMERIC(20,4)`** | `metric_value` | Supports fractional averages/rates in rollups. |
| **Dense Vector Embeddings** | **`vector(1536)`** (`pgvector`) | `embedding` | Tagged with `embedding_model` + `embedding_dim` (`UDM-09`). |

### 1.9 Unique Constraints & Tenant-Aware Uniqueness

- Every business-facing unique constraint on a tenant table **MUST lead with `tenant_id`** (e.g., `UNIQUE (tenant_id, slug)`).
- Soft-deletable entities use **partial unique indexes**: `UNIQUE (tenant_id, slug) WHERE deleted_at IS NULL` so deleted slugs can be reused cleanly.
- `HYBRID` tables (`tenant_id NULL` for system defaults) prevent duplicate system rows via `UNIQUE (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), <code>)` (or PG 15+ `UNIQUE NULLS NOT DISTINCT`).
- Global uniqueness is strictly restricted to legitimate platform-routing/identity invariants: `users.email_normalized`, `tenants.slug`, verified active `tenant_domains.hostname`, `api_keys (key_prefix, key_hash)`, `developer_apps.client_id`, `user_identities (provider, provider_subject)`, `payment_webhook_events (provider, provider_event_id)`, and `plans.code` / `permissions.key`.

### 1.10 Index Conventions

- **Tenant-Leading Composite B-Tree**: `(tenant_id, [workspace_id,] equality_cols, sort_col DESC)`.
- **100% FK Coverage**: Every FK column used in joins, `CASCADE`, or `RESTRICT` delete checks has a supporting B-tree index.
- **Hot Partial Indexes**: Narrow sparse queues/expiries (`outbox_events WHERE status = 'PENDING'`, `inventory_holds WHERE status = 'ACTIVE'`).
- **Covering Indexes (`INCLUDE`)**: Index-only reads on hot paths (QR scan lookup, session refresh hash).
- **Non-Blocking Production Creation**: `CREATE INDEX CONCURRENTLY` mandatory on tables exceeding `1M` rows.

---

## 2. Complete Table Specifications (`186` Baseline Tables)

> **Reading Guide**: Every table below documents its exact Table Name, Owning Module, Ownership/RLS Class, Purpose, Deletion Behavior, every Column (name, PG type, required/optional, default, keys/constraints), Foreign Keys, Unique Constraints, and Indexes. *(Detailed SQL `CHECK` expressions, trigger code, and query justifications are cross-referenced in [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md).)*

---

## 2.1 Domain 1 — Identity, Users & Authentication (`13` tables · `MOD-01`, `MOD-02`)

### 1. `users`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[PII]` · **Deletion**: `SOFT` → DSR Anonymize (`email_normalized → deleted+<id>@anonymized.local`)
- **Purpose**: Global human identity root shared across organizations (`EC-016`, `UDM-06`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` (app UUIDv7) |
| `email_normalized` | `CITEXT` | NO | — | `UQ` (`uq_users_email_normalized`), `CHK` valid email |
| `email_verified_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `status` | `VARCHAR(24)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`LOCKED`,`SUSPENDED`,`DELETED`) |
| `is_platform_admin` | `BOOLEAN` | NO | `false` | Super Admin gate (requires MFA) |
| `last_login_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` updated_at |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete marker |

- **Indexes**: `uq_users_email_normalized (email_normalized)`, `idx_users_status (status) WHERE deleted_at IS NULL`, `idx_users_platform_admin (id) WHERE is_platform_admin = true`.

### 2. `user_credentials`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: Isolated Argon2id password verifier & progressive lockout state (prevents accidental DTO projection from `users`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `UQ`, `FK → users(id) ON DELETE CASCADE` |
| `password_hash` | `TEXT` | NO | — | Argon2id PHC string |
| `pepper_version` | `SMALLINT` | NO | `1` | Supports HMAC pepper rotation |
| `password_changed_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `failed_login_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `locked_until` | `TIMESTAMPTZ(3)` | YES | `NULL` | 5 fails / 15m lockout |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Indexes**: `uq_user_credentials_user_id (user_id)`.

### 3. `user_profiles`
- **Owner**: `MOD-02` · **Scope**: `GLOBAL` · **Tags**: `[PII]` · **Deletion**: `HARD` (`CASCADE` from `users`) / Anonymized on DSR
- **Purpose**: Display identity, localization, and accessibility profile distinct from security credentials.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `UQ`, `FK → users(id) ON DELETE CASCADE` |
| `full_name` | `VARCHAR(160)` | NO | — | — |
| `display_name` | `VARCHAR(80)` | YES | `NULL` | — |
| `job_title` | `VARCHAR(120)` | YES | `NULL` | — |
| `phone_e164` | `VARCHAR(24)` | YES | `NULL` | E.164 format |
| `avatar_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` (deferred/null on erase) |
| `locale` | `VARCHAR(16)` | NO | `'en-US'` | BCP 47 tag |
| `timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `a11y_prefs_jsonb` | `JSONB` | NO | `'{}'` | Reduced motion, high contrast, font scale |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Indexes**: `uq_user_profiles_user_id (user_id)`, `idx_user_profiles_avatar_file (avatar_file_id) WHERE avatar_file_id IS NOT NULL`.

### 4. `user_preferences`
- **Owner**: `MOD-02` · **Scope**: `GLOBAL` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: Personal UI theme, default active tenant/workspace context, and global notification defaults.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `UQ`, `FK → users(id) ON DELETE CASCADE` |
| `default_tenant_id` | `UUID` | YES | `NULL` | `FK → tenants(id) ON DELETE SET NULL` (deferred) |
| `default_workspace_id` | `UUID` | YES | `NULL` | `FK → workspaces(id) ON DELETE SET NULL` (deferred) |
| `theme_mode` | `VARCHAR(20)` | NO | `'SYSTEM'` | `CHK` IN (`LIGHT`,`DARK`,`SYSTEM`) |
| `date_format` | `VARCHAR(24)` | NO | `'YYYY-MM-DD'` | — |
| `time_format` | `VARCHAR(8)` | NO | `'24H'` | `CHK` IN (`12H`,`24H`) |
| `notification_prefs_jsonb` | `JSONB` | NO | `'{}'` | Digest cadence & channel toggles |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Indexes**: `uq_user_preferences_user_id (user_id)`, `idx_user_preferences_default_tenant (default_tenant_id)`.

### 5. `user_security_settings`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: Per-user MFA enforcement flags, step-up requirements, and known device fingerprints.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `UQ`, `FK → users(id) ON DELETE CASCADE` |
| `is_mfa_enabled` | `BOOLEAN` | NO | `false` | — |
| `mfa_enforced_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `require_step_up_for_exports` | `BOOLEAN` | NO | `false` | — |
| `last_security_review_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `known_device_hashes_jsonb` | `JSONB` | NO | `'[]'` | Hashed device signatures |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Indexes**: `uq_user_security_settings_user_id (user_id)`.

### 6. `user_identities`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[PII]` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: Federated OAuth2 (Google) / OIDC / SAML 2.0 external identity links.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `sso_provider_id` | `UUID` | YES | `NULL` | `FK → sso_providers(id) ON DELETE SET NULL` (deferred) |
| `provider` | `VARCHAR(40)` | NO | — | e.g., `GOOGLE`, `OIDC`, `SAML2` |
| `provider_subject` | `VARCHAR(255)` | NO | — | External stable `sub` / `NameID` |
| `provider_email` | `CITEXT` | YES | `NULL` | — |
| `is_email_verified` | `BOOLEAN` | NO | `false` | Unverified cannot auto-link (`EC-004`) |
| `linked_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `last_used_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Unique**: `uq_user_identities_provider_subject (provider, provider_subject)`.
- **Indexes**: `idx_user_identities_user_id (user_id)`, `idx_user_identities_sso_provider (sso_provider_id) WHERE sso_provider_id IS NOT NULL`.

### 7. `user_mfa_factors`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: Enrolled TOTP secrets (KMS envelope-encrypted) and WebAuthn/FIDO2 passkey/hardware key credentials.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `factor_type` | `VARCHAR(20)` | NO | — | `CHK` IN (`TOTP`,`WEBAUTHN`) |
| `label` | `VARCHAR(80)` | NO | `'Authenticator'` | User-friendly name |
| `totp_secret_ciphertext` | `BYTEA` | YES | `NULL` | Required if `factor_type='TOTP'` |
| `kms_key_id` | `VARCHAR(255)` | YES | `NULL` | Envelope KMS key ARN/ID |
| `encryption_version` | `SMALLINT` | YES | `NULL` | — |
| `last_used_timestep` | `BIGINT` | YES | `NULL` | TOTP replay guard |
| `credential_id` | `BYTEA` | YES | `NULL` | WebAuthn credential ID |
| `webauthn_public_key` | `BYTEA` | YES | `NULL` | COSE public key |
| `sign_count` | `BIGINT` | YES | `0` | WebAuthn clone detector |
| `transports` | `TEXT[]` | NO | `'{}'` | WebAuthn transports |
| `verified_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `last_used_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_user_mfa_webauthn_cred (user_id, credential_id)` partial `WHERE credential_id IS NOT NULL`.
- **Indexes**: `idx_user_mfa_factors_user_verified (user_id, verified_at)`.

### 8. `user_recovery_codes`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE` from `users`)
- **Purpose**: 10 single-use hashed MFA recovery codes per user.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `code_hash` | `TEXT` | NO | — | SHA-256/Argon2id hash |
| `consumed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Single-use marker |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_user_recovery_codes_user_hash (user_id, code_hash)`.
- **Indexes**: `idx_user_recovery_codes_active (user_id) WHERE consumed_at IS NULL`.

### 9. `auth_sessions`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[HASH]` · **Deletion**: `TTL` (30d post-expiry/revoke)
- **Purpose**: Rotating refresh-token sessions with token-family replay detection & 5s multi-tab grace window.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `active_tenant_id` | `UUID` | YES | `NULL` | `FK → tenants(id) ON DELETE SET NULL` (deferred) |
| `family_id` | `UUID` | NO | — | Groups rotated tokens for reuse revocation |
| `refresh_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hex/base64 |
| `previous_token_hash` | `TEXT` | YES | `NULL` | 5s concurrent tab grace |
| `previous_token_grace_until` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `ip_prefix` | `VARCHAR(64)` | YES | `NULL` | Masked IP prefix |
| `user_agent` | `VARCHAR(512)` | YES | `NULL` | Truncated UA |
| `mfa_verified_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Step-up timestamp |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `last_seen_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `revoked_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `revoke_reason` | `VARCHAR(64)` | YES | `NULL` | e.g., `LOGOUT`, `TOKEN_REUSE`, `TENANT_SUSPENDED` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_auth_sessions_refresh_hash (refresh_token_hash)`.
- **Indexes**: `idx_auth_sessions_user_active (user_id, expires_at) WHERE revoked_at IS NULL`, `idx_auth_sessions_family (family_id)`, `idx_auth_sessions_prev_hash (previous_token_hash) WHERE previous_token_hash IS NOT NULL`, `idx_auth_sessions_tenant (active_tenant_id) WHERE active_tenant_id IS NOT NULL`, `idx_auth_sessions_ttl (expires_at)`.

### 10. `account_verification_tokens`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[HASH]` · **Deletion**: `TTL` (post-expiry sweep)
- **Purpose**: Single-use hashed tokens for email verification and email-change confirmation (`24h` TTL).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `token_type` | `VARCHAR(32)` | NO | — | `CHK` IN (`EMAIL_VERIFY`,`EMAIL_CHANGE`) |
| `token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `target_email` | `CITEXT` | NO | — | Destination address |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `consumed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `uq_acct_verify_tokens_hash (token_hash)`, `idx_acct_verify_tokens_user (user_id, token_type) WHERE consumed_at IS NULL`, `idx_acct_verify_tokens_ttl (expires_at)`.

### 11. `password_reset_tokens`
- **Owner**: `MOD-01` · **Scope**: `GLOBAL` · **Tags**: `[HASH]` · **Deletion**: `TTL` (post-expiry sweep)
- **Purpose**: Single-use password recovery tokens (`30m–1h` TTL); issuing new invalidates prior active tokens.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `requested_ip_hash` | `TEXT` | YES | `NULL` | Privacy-safe hash |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `consumed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `uq_pw_reset_tokens_hash (token_hash)`, `idx_pw_reset_tokens_user_active (user_id) WHERE consumed_at IS NULL`, `idx_pw_reset_tokens_ttl (expires_at)`.

### 12. `sso_providers`
- **Owner**: `MOD-01` · **Scope**: `TENANT-RLS` · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Enterprise SAML 2.0 / OIDC Identity Provider configurations with dual certificate rollover.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `slug` | `CITEXT` | NO | — | `UQ(tenant_id, slug)` |
| `display_name` | `VARCHAR(120)` | NO | — | — |
| `protocol` | `VARCHAR(16)` | NO | — | `CHK` IN (`SAML2`,`OIDC`) |
| `entity_id` | `VARCHAR(512)` | YES | `NULL` | SAML IdP Entity ID / OIDC Issuer |
| `sso_url` | `TEXT` | YES | `NULL` | ACS target / auth URL |
| `primary_x509_cert` | `TEXT` | YES | `NULL` | PEM certificate |
| `secondary_x509_cert` | `TEXT` | YES | `NULL` | Zero-downtime cert rollover |
| `client_id` | `VARCHAR(255)` | YES | `NULL` | OIDC client ID |
| `client_secret_ciphertext` | `BYTEA` | YES | `NULL` | KMS envelope ciphertext |
| `kms_key_id` | `VARCHAR(255)` | YES | `NULL` | — |
| `encryption_version` | `SMALLINT` | YES | `NULL` | — |
| `group_role_map_jsonb` | `JSONB` | NO | `'{}'` | IdP group → internal role map |
| `verified_domains` | `TEXT[]` | NO | `'{}'` | Claimed corporate domains |
| `enforce_sso` | `BOOLEAN` | NO | `false` | Break-glass owner bypass in app |
| `is_jit_enabled` | `BOOLEAN` | NO | `true` | Auto-provision memberships |
| `is_enabled` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_sso_providers_tenant_id (tenant_id, id)`, `uq_sso_providers_tenant_slug (tenant_id, slug)`.
- **Indexes**: `idx_sso_providers_tenant_enabled (tenant_id, is_enabled)`.

### 13. `auth_audit_logs`
- **Owner**: `MOD-44` · **Scope**: `TENANT-RLS` *(nullable `tenant_id` for pre-tenant)* · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (12m hot PG → 7y S3 WORM)
- **Purpose**: Append-only authentication, MFA, SSO, and token-replay audit trail partitioned monthly by `occurred_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, occurred_at)` |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | YES | `NULL` | Nullable for global pre-tenant login failures |
| `user_id` | `UUID` | YES | `NULL` | Logical ref (no FK lock on partition) |
| `event_type` | `VARCHAR(48)` | NO | — | `LOGIN_OK`,`LOGIN_FAIL`,`MFA_VERIFY`,`SSO_ASSERT`,`TOKEN_REUSE`, etc. |
| `outcome` | `VARCHAR(16)` | NO | — | `CHK` IN (`SUCCESS`,`FAILURE`,`BLOCKED`) |
| `failure_reason` | `VARCHAR(64)` | YES | `NULL` | Error code (`ERR-*`) |
| `ip_hash` | `TEXT` | YES | `NULL` | Salted SHA-256 |
| `user_agent` | `VARCHAR(512)` | YES | `NULL` | Truncated UA |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | Trace/request ID |
| `metadata_redacted_jsonb` | `JSONB` | NO | `'{}'` | Secret-scrubbed context |

- **Indexes**: `idx_auth_audit_tenant_time (tenant_id, occurred_at DESC)`, `idx_auth_audit_user_time (user_id, occurred_at DESC)`, `idx_auth_audit_event_time (event_type, occurred_at DESC)`.

---

## 2.2 Domain 2 — Tenancy, Organizations, Teams & RBAC (`18` tables · `MOD-03`–`MOD-06`)

### 14. `tenants`
- **Owner**: `MOD-03` · **Scope**: `TENANT-ROOT` · **Tags**: `[OPT-LOCK]` · **Deletion**: `RESTRICT` (30d `SCHEDULED_DELETION` → anonymized `PURGED`)
- **Purpose**: Root isolation and billing boundary for every SaaS customer account.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `slug` | `CITEXT` | NO | — | `UQ` global subdomain key |
| `name` | `VARCHAR(160)` | NO | — | — |
| `status` | `VARCHAR(24)` | NO | `'PROVISIONING'` | `CHK` IN (`PROVISIONING`,`TRIAL`,`ACTIVE`,`PAST_DUE_GRACE`,`SUSPENDED`,`SCHEDULED_DELETION`,`PURGED`) |
| `data_region` | `VARCHAR(24)` | NO | `'us-east-1'` | Stage-3 cell routing readiness (`UDM-08`) |
| `default_currency` | `CHAR(3)` | NO | `'USD'` | ISO-4217 |
| `default_timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `trial_ends_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `deletion_scheduled_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | 30d cooling-off deadline |
| `purged_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Final irreversible purge proof timestamp |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Indexes**: `uq_tenants_slug (slug)`, `idx_tenants_status (status)`, `idx_tenants_deletion_due (deletion_scheduled_at) WHERE status = 'SCHEDULED_DELETION'`.

### 15. `tenant_domains`
- **Owner**: `MOD-03` (`MOD-09` reads) · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: DNS-verified corporate email domains (SSO) and custom event microsite/white-label hostnames.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `hostname` | `CITEXT` | NO | — | Partial global `UQ` when verified & active |
| `domain_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`EMAIL_SSO`,`EVENT_SITE`,`WHITE_LABEL`) |
| `dns_txt_token` | `VARCHAR(128)` | NO | — | Ownership challenge |
| `verification_status` | `VARCHAR(24)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`VERIFIED`,`FAILED`,`REVOKED`) |
| `tls_status` | `VARCHAR(24)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`ISSUING`,`ACTIVE`,`FAILED`) |
| `is_active` | `BOOLEAN` | NO | `false` | — |
| `verified_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `last_checked_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_tenant_domains_tenant_id (tenant_id, id)`, `uq_tenant_domains_active_host (hostname) WHERE is_active = true AND verification_status = 'VERIFIED'`.
- **Indexes**: `idx_tenant_domains_tenant_type (tenant_id, domain_type)`.

### 16. `tenant_entitlements`
- **Owner**: `MOD-03` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Materialized effective boolean/numeric entitlements per tenant (synced from plan + add-ons + overrides).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `feature_key` | `VARCHAR(128)` | NO | — | `FK → feature_definitions(key) ON DELETE RESTRICT` |
| `source` | `VARCHAR(16)` | NO | `'PLAN'` | `CHK` IN (`PLAN`,`ADDON`,`OVERRIDE`) |
| `is_enabled` | `BOOLEAN` | NO | `false` | — |
| `limit_value` | `BIGINT` | YES | `NULL` | `NULL` = unlimited |
| `override_reason` | `VARCHAR(255)` | YES | `NULL` | Required if `source='OVERRIDE'` |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Optional temp override |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_tenant_entitlements_key (tenant_id, feature_key)`.
- **Indexes**: `idx_tenant_entitlements_feature (feature_key)`, `idx_tenant_entitlements_expires (expires_at) WHERE expires_at IS NOT NULL`.

### 17. `tenant_quota_counters`
- **Owner**: `MOD-03` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Atomic quota consumption counters with 80%/95%/100% alert watermarks and soft-grace enforcement.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `metric_key` | `VARCHAR(64)` | NO | — | e.g., `seats`, `events`, `submissions`, `ai_tokens`, `sms_sent`, `storage_bytes` |
| `period_start` | `TIMESTAMPTZ(3)` | NO | — | `'1970-01-01'` for non-periodic gauges like `seats` |
| `period_end` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `used_value` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `hard_limit` | `BIGINT` | YES | `NULL` | `NULL` = unlimited |
| `soft_grace_pct` | `SMALLINT` | NO | `10` | `CHK BETWEEN 0 AND 100` |
| `alert_80_sent_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `alert_95_sent_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `alert_100_sent_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_tenant_quota_metric_period (tenant_id, metric_key, period_start)`.
- **Indexes**: `idx_tenant_quota_tenant (tenant_id, metric_key)`.

### 18. `tenant_lifecycle_events`
- **Owner**: `MOD-03` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Immutable record of every tenant state transition (`PROVISIONING→TRIAL→ACTIVE→SUSPENDED→PURGED`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `actor_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `from_state` | `VARCHAR(24)` | YES | `NULL` | `NULL` on initial provision |
| `to_state` | `VARCHAR(24)` | NO | — | Valid tenant status |
| `reason` | `VARCHAR(512)` | YES | `NULL` | — |
| `ticket_ref` | `VARCHAR(64)` | YES | `NULL` | Support/billing ticket reference |
| `metadata_jsonb` | `JSONB` | NO | `'{}'` | — |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_tenant_lifecycle_tenant_time (tenant_id, occurred_at DESC)`.

### 19. `organizations`
- **Owner**: `MOD-04` · **Scope**: `TENANT-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Legal/brand entity inside a tenant (1:1 default, extensible to multi-org enterprise).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `slug` | `CITEXT` | NO | — | `UQ(tenant_id, slug)` |
| `name` | `VARCHAR(160)` | NO | — | — |
| `legal_name` | `VARCHAR(200)` | YES | `NULL` | — |
| `tax_id` | `VARCHAR(64)` | YES | `NULL` | VAT / EIN |
| `website_url` | `TEXT` | YES | `NULL` | — |
| `logo_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `billing_address_jsonb` | `JSONB` | NO | `'{}'` | Street, city, state, postal, country |
| `brand_defaults_jsonb` | `JSONB` | NO | `'{}'` | Brand colors, typography defaults |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_organizations_tenant_id (tenant_id, id)`, `uq_organizations_tenant_slug (tenant_id, slug)`.

### 20. `departments`
- **Owner**: `MOD-04` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from org; `RESTRICT` if child departments exist)
- **Purpose**: Hierarchical organizational chart (`depth BETWEEN 1 AND 3`) with materialized path cycle guard.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `organization_id` | `UUID` | NO | — | Composite `FK(tenant_id, organization_id) → organizations` |
| `parent_department_id` | `UUID` | YES | `NULL` | Self `FK(tenant_id, parent_department_id) → departments ON DELETE RESTRICT` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `depth` | `SMALLINT` | NO | `1` | `CHK (depth BETWEEN 1 AND 3)` |
| `materialized_path` | `VARCHAR(256)` | NO | — | e.g., `/<root_id>/<child_id>/` |
| `cost_center_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_departments_tenant_id (tenant_id, id)`, `uq_departments_org_slug (tenant_id, organization_id, slug)`.
- **Indexes**: `idx_departments_parent (tenant_id, parent_department_id)`, `idx_departments_path (tenant_id, materialized_path)`.

### 21. `workspaces`
- **Owner**: `MOD-04` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `ARCHIVE` (`status='ARCHIVED'`; `RESTRICT` delete)
- **Purpose**: Primary operational isolation unit inside an organization (e.g., Agency clients, University departments).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `organization_id` | `UUID` | NO | — | Composite `FK(tenant_id, organization_id) → organizations ON DELETE RESTRICT` |
| `department_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, department_id) → departments ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | `UQ(tenant_id, slug)` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `status` | `VARCHAR(16)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`ARCHIVED`) |
| `budget_cap_minor` | `BIGINT` | YES | `NULL` | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | ISO-4217 |
| `brand_kit_jsonb` | `JSONB` | NO | `'{}'` | Workspace theme/logo overrides |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `archived_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_workspaces_tenant_id (tenant_id, id)`, `uq_workspaces_tenant_slug (tenant_id, slug)`.
- **Indexes**: `idx_workspaces_tenant_org_status (tenant_id, organization_id, status)`, `idx_workspaces_dept (tenant_id, department_id) WHERE department_id IS NOT NULL`.

### 22. `teams`
- **Owner**: `MOD-05` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Cross-departmental working groups / event squads distinct from hierarchical `departments` (`UDM-07`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `organization_id` | `UUID` | NO | — | Composite `FK(tenant_id, organization_id) → organizations ON DELETE CASCADE` |
| `workspace_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | `UQ(tenant_id, slug)` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `description` | `VARCHAR(512)` | YES | `NULL` | — |
| `team_type` | `VARCHAR(32)` | NO | `'OPERATIONS'` | `CHK` IN (`OPERATIONS`,`EVENT_SQUAD`,`APPROVERS`,`SUPPORT`,`CUSTOM`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_teams_tenant_id (tenant_id, id)`, `uq_teams_tenant_slug (tenant_id, slug)`.
- **Indexes**: `idx_teams_tenant_ws (tenant_id, workspace_id)`.

### 23. `team_memberships`
- **Owner**: `MOD-05` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: M:N assignment of users to functional teams.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `team_id` | `UUID` | NO | — | Composite `FK(tenant_id, team_id) → teams ON DELETE CASCADE` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `team_role` | `VARCHAR(16)` | NO | `'MEMBER'` | `CHK` IN (`LEAD`,`MEMBER`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_team_memberships_pair (tenant_id, team_id, user_id)`.
- **Indexes**: `idx_team_memberships_user (tenant_id, user_id)`.

### 24. `org_memberships`
- **Owner**: `MOD-05` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`BR-008` last-owner guard prevents removing last active `ORG_OWNER`)
- **Purpose**: Authoritative seat-counting organization membership linking global `users` to tenant roles.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `organization_id` | `UUID` | NO | — | Composite `FK(tenant_id, organization_id) → organizations ON DELETE CASCADE` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `role_id` | `UUID` | NO | — | `FK → roles(id) ON DELETE RESTRICT` |
| `status` | `VARCHAR(16)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`SUSPENDED`,`REMOVED`) |
| `invited_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `joined_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_org_memberships_org_user (tenant_id, organization_id, user_id)`.
- **Indexes**: `idx_org_memberships_user (user_id, status)`, `idx_org_memberships_role (tenant_id, role_id)`, `idx_org_memberships_active_seats (tenant_id, status) WHERE status = 'ACTIVE'`.

### 25. `workspace_memberships`
- **Owner**: `MOD-05` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Scoped RBAC assignment inside a specific workspace.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE CASCADE` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `role_id` | `UUID` | NO | — | `FK → roles(id) ON DELETE RESTRICT` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ws_memberships_ws_user (tenant_id, workspace_id, user_id)`.
- **Indexes**: `idx_ws_memberships_user (tenant_id, user_id)`, `idx_ws_memberships_role (tenant_id, role_id)`.

### 26. `invitations`
- **Owner**: `MOD-05` · **Scope**: `TENANT-RLS` · **Tags**: `[PII][HASH]` · **Deletion**: `TTL` / `HARD` (`CASCADE`)
- **Purpose**: Single and bulk CSV team invitations (`7d` TTL, SHA-256 hashed token, revocable).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `organization_id` | `UUID` | NO | — | Composite `FK(tenant_id, organization_id) → organizations ON DELETE CASCADE` |
| `email_normalized` | `CITEXT` | NO | — | Invitee email |
| `role_id` | `UUID` | NO | — | `FK → roles(id) ON DELETE RESTRICT` |
| `workspace_ids` | `UUID[]` | NO | `'{}'` | Target workspaces |
| `team_ids` | `UUID[]` | NO | `'{}'` | Target teams |
| `token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`ACCEPTED`,`EXPIRED`,`REVOKED`) |
| `invited_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | Default `now() + 7 days` |
| `accepted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `revoked_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_invitations_token_hash (token_hash)`, `uq_invitations_pending_email (tenant_id, organization_id, email_normalized) WHERE status = 'PENDING'`.
- **Indexes**: `idx_invitations_tenant_status (tenant_id, status, expires_at)`.

### 27. `permissions`
- **Owner**: `MOD-06` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Canonical platform permission key registry (`<domain>:<resource>:<action>`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `key` | `VARCHAR(128)` | NO | — | `PK` (e.g., `event:core:publish`, `pii:read_unmasked`) |
| `domain` | `VARCHAR(32)` | NO | — | Grouping key |
| `description` | `VARCHAR(255)` | NO | — | — |
| `is_sensitive` | `BOOLEAN` | NO | `false` | Requires elevated grant/audit |
| `is_pii_unmask` | `BOOLEAN` | NO | `false` | Marks PII unmask rights |

- **Indexes**: `idx_permissions_domain (domain)`.

### 28. `roles`
- **Owner**: `MOD-06` · **Scope**: `HYBRID` (`tenant_id NULL` = immutable system role) · **Deletion**: `HARD` (`CASCADE`; system roles protected)
- **Purpose**: Built-in system roles and tenant-defined custom RBAC roles (`BR-009` anti-escalation).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = global system role; `FK → tenants(id) ON DELETE CASCADE` |
| `code` | `VARCHAR(64)` | NO | — | e.g., `ORG_OWNER`, `EVENT_MANAGER`, `CHECKIN_STAFF` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `scope` | `VARCHAR(16)` | NO | `'ORG'` | `CHK` IN (`ORG`,`WORKSPACE`,`EVENT`) |
| `is_system` | `BOOLEAN` | NO | `false` | System roles immutable |
| `mask_pii_default` | `BOOLEAN` | NO | `true` | Default PII masking behavior |
| `description` | `VARCHAR(512)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_roles_tenant_code ((COALESCE(tenant_id, ZERO_UUID)), code)`.
- **Indexes**: `idx_roles_tenant_scope (tenant_id, scope)`.

### 29. `role_permissions`
- **Owner**: `MOD-06` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE` from `roles`)
- **Purpose**: Join table mapping exact canonical permission keys to roles.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `role_id` | `UUID` | NO | — | `PK`, `FK → roles(id) ON DELETE CASCADE` |
| `permission_key` | `VARCHAR(128)` | NO | — | `PK`, `FK → permissions(key) ON DELETE RESTRICT` |
| `tenant_id` | `UUID` | YES | `NULL` | Denormalized from `roles.tenant_id` for RLS policy simplicity |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_role_permissions_perm (permission_key)`, `idx_role_permissions_tenant (tenant_id)`.

### 30. `resource_acls`
- **Owner**: `MOD-06` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` / TTL expiry sweep)
- **Purpose**: Fine-grained polymorphic resource-level sharing (e.g., share single Event or Form with external collaborator or Team).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `resource_type` | `VARCHAR(32)` | NO | — | `CHK` IN (`EVENT`,`FORM`,`SITE`,`WORKFLOW`,`DOC`,`REPORT`,`KB`) |
| `resource_id` | `UUID` | NO | — | Target resource ID |
| `principal_type` | `VARCHAR(16)` | NO | — | `CHK` IN (`USER`,`TEAM`,`DEPARTMENT`,`ROLE`) |
| `principal_id` | `UUID` | NO | — | Target principal ID |
| `access_level` | `VARCHAR(16)` | NO | — | `CHK` IN (`VIEW`,`COMMENT`,`EDIT`,`APPROVE`,`MANAGE`) |
| `granted_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Optional time-bounded share |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_resource_acls_grant (tenant_id, resource_type, resource_id, principal_type, principal_id)`.
- **Indexes**: `idx_resource_acls_lookup (tenant_id, principal_type, principal_id, resource_type)`, `idx_resource_acls_expires (expires_at) WHERE expires_at IS NOT NULL`.

### 31. `org_audit_logs`
- **Owner**: `MOD-44` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (12m hot PG → 7y S3 WORM)
- **Purpose**: Immutable organization hierarchy, membership, role, and ACL change audit log (`before_jsonb`/`after_jsonb` redacted).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, occurred_at)` |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | Required |
| `actor_user_id` | `UUID` | YES | `NULL` | Logical ref |
| `action` | `VARCHAR(64)` | NO | — | e.g., `MEMBER_INVITED`, `ROLE_UPDATED`, `ACL_GRANTED` |
| `target_type` | `VARCHAR(32)` | NO | — | Entity name |
| `target_id` | `UUID` | YES | `NULL` | Entity ID |
| `before_jsonb` | `JSONB` | YES | `NULL` | Secret-redacted prior state |
| `after_jsonb` | `JSONB` | YES | `NULL` | Secret-redacted new state |
| `ip_hash` | `TEXT` | YES | `NULL` | Salted SHA-256 |
| `user_agent` | `VARCHAR(512)` | YES | `NULL` | — |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | — |

- **Indexes**: `idx_org_audit_tenant_time (tenant_id, occurred_at DESC)`, `idx_org_audit_target (tenant_id, target_type, target_id, occurred_at DESC)`.

---

## 2.3 Domain 3 — Events Management (`13` tables · `MOD-07`, `MOD-08`)

### 32. `event_categories`
- **Owner**: `MOD-08` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Hierarchical custom taxonomy of event categories (Conference, Gala, Webinar, Workshop).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `parent_id` | `UUID` | YES | `NULL` | Self `FK(tenant_id, parent_id) → event_categories ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | `UQ(tenant_id, slug)` |
| `name` | `VARCHAR(100)` | NO | — | — |
| `color_hex` | `CHAR(7)` | YES | `NULL` | `CHK` regex `^#[0-9A-Fa-f]{6}$` |
| `icon` | `VARCHAR(48)` | YES | `NULL` | Icon identifier |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_categories_tenant_id (tenant_id, id)`, `uq_event_categories_tenant_slug (tenant_id, slug)`.
- **Indexes**: `idx_event_categories_parent (tenant_id, parent_id)`.

### 33. `venues`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT` (if events reference venue)
- **Purpose**: Reusable physical, virtual, or hybrid venue catalog.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE RESTRICT` |
| `slug` | `CITEXT` | NO | — | — |
| `venue_type` | `VARCHAR(16)` | NO | `'PHYSICAL'` | `CHK` IN (`PHYSICAL`,`VIRTUAL`,`HYBRID`) |
| `name` | `VARCHAR(160)` | NO | — | — |
| `address_jsonb` | `JSONB` | NO | `'{}'` | Structured address |
| `geo_lat` | `NUMERIC(9,6)` | YES | `NULL` | `CHK BETWEEN -90 AND 90` |
| `geo_lng` | `NUMERIC(9,6)` | YES | `NULL` | `CHK BETWEEN -180 AND 180` |
| `timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `max_capacity` | `INTEGER` | YES | `NULL` | `CHK > 0` |
| `accessibility_notes` | `TEXT` | YES | `NULL` | — |
| `virtual_platform_meta_jsonb` | `JSONB` | NO | `'{}'` | Zoom/Meet/Teams config refs |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_venues_tenant_id (tenant_id, id)`, `uq_venues_ws_slug (tenant_id, workspace_id, slug)`.
- **Indexes**: `idx_venues_tenant_ws (tenant_id, workspace_id)`.

### 34. `events`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `SOFT` (hard delete blocked if paid orders exist `BR-012`)
- **Purpose**: Authoritative event record supporting in-person, virtual, and hybrid formats with DST-safe UTC+IANA times.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE RESTRICT` |
| `venue_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, venue_id) → venues ON DELETE SET NULL` |
| `registration_form_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, registration_form_id) → forms ON DELETE SET NULL` |
| `template_id` | `UUID` | YES | `NULL` | `FK → event_templates(id) ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | Partial `UQ(tenant_id, slug) WHERE deleted_at IS NULL` |
| `title` | `VARCHAR(200)` | NO | — | — |
| `subtitle` | `VARCHAR(300)` | YES | `NULL` | — |
| `description_html` | `TEXT` | YES | `NULL` | Sanitized HTML |
| `event_format` | `VARCHAR(16)` | NO | `'IN_PERSON'` | `CHK` IN (`IN_PERSON`,`VIRTUAL`,`HYBRID`) |
| `status` | `VARCHAR(24)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`PENDING_APPROVAL`,`PUBLISHED`,`LIVE`,`COMPLETED`,`ARCHIVED`,`CANCELLED`) |
| `visibility` | `VARCHAR(16)` | NO | `'PUBLIC'` | `CHK` IN (`PUBLIC`,`UNLISTED`,`PRIVATE`,`INVITE_ONLY`) |
| `start_at` | `TIMESTAMPTZ(3)` | NO | — | UTC instant |
| `end_at` | `TIMESTAMPTZ(3)` | NO | — | `CHK (end_at > start_at)` |
| `timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `capacity` | `INTEGER` | YES | `NULL` | `CHK > 0` (`NULL` = unlimited) |
| `reg_open_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `reg_close_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | `CHK (reg_close_at IS NULL OR reg_open_at IS NULL OR reg_close_at > reg_open_at)` |
| `virtual_join_url` | `TEXT` | YES | `NULL` | — |
| `banner_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `search_tsv` | `TSVECTOR` | YES | `NULL` | Generated FTS vector (`title + subtitle`) |
| `published_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_events_tenant_id (tenant_id, id)`, `uq_events_tenant_slug_active (tenant_id, slug) WHERE deleted_at IS NULL`.
- **Indexes**: `idx_events_tenant_ws_status_start (tenant_id, workspace_id, status, start_at DESC)`, `idx_events_live_start (tenant_id, start_at) WHERE status IN ('PUBLISHED','LIVE') AND deleted_at IS NULL`, `idx_events_venue (tenant_id, venue_id)`, `idx_events_reg_form (tenant_id, registration_form_id)`, `gin_events_search_tsv (search_tsv)`, `gin_events_title_trgm (title gin_trgm_ops)`.

### 35. `event_category_links`
- **Owner**: `MOD-08` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: M:N linkage between events and taxonomy categories.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `event_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `category_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, category_id) → event_categories ON DELETE CASCADE` |
| `tenant_id` | `UUID` | NO | — | RLS key |
| `workspace_id` | `UUID` | NO | — | Workspace scope |

- **Indexes**: `idx_event_cat_links_cat (tenant_id, category_id)`.

### 36. `event_settings`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: 1:1 behavioral configuration flags for ticketing, check-in, AI support, and localization.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `allow_waitlist` | `BOOLEAN` | NO | `true` | — |
| `allow_ticket_transfers` | `BOOLEAN` | NO | `true` | — |
| `transfer_cutoff_hours` | `INTEGER` | NO | `24` | `CHK >= 0` |
| `allow_cancellations` | `BOOLEAN` | NO | `false` | — |
| `refund_policy_jsonb` | `JSONB` | NO | `'{}'` | Cutoffs & fee rules |
| `checkin_mode` | `VARCHAR(16)` | NO | `'SINGLE'` | `CHK` IN (`SINGLE`,`MULTI_ENTRY`) |
| `require_approval_to_publish` | `BOOLEAN` | NO | `false` | — |
| `enable_ai_support` | `BOOLEAN` | NO | `false` | — |
| `locale_codes` | `TEXT[]` | NO | `'{en-US}'` | — |
| `custom_meta_jsonb` | `JSONB` | NO | `'{}'` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_settings_tenant_event (tenant_id, event_id)`.

### 37. `event_tracks`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Agenda track grouping (e.g., Engineering, Leadership, Workshops).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `color_hex` | `CHAR(7)` | YES | `NULL` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_event_tracks_tenant_id (tenant_id, id)`, `uq_event_tracks_event_slug (event_id, slug)`.
- **Indexes**: `idx_event_tracks_event_order (tenant_id, event_id, sort_order)`.

### 38. `event_sessions`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Individual agenda sessions, rooms, ticket-gated access, and CE credit metadata.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `track_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, track_id) → event_tracks ON DELETE SET NULL` |
| `venue_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, venue_id) → venues ON DELETE SET NULL` |
| `title` | `VARCHAR(200)` | NO | — | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `session_type` | `VARCHAR(24)` | NO | `'TALK'` | `CHK` IN (`KEYNOTE`,`TALK`,`PANEL`,`WORKSHOP`,`NETWORKING`,`BREAK`,`OTHER`) |
| `room_name` | `VARCHAR(120)` | YES | `NULL` | — |
| `virtual_url` | `TEXT` | YES | `NULL` | — |
| `start_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `end_at` | `TIMESTAMPTZ(3)` | NO | — | `CHK (end_at > start_at)` |
| `capacity` | `INTEGER` | YES | `NULL` | `CHK > 0` |
| `allow_waitlist` | `BOOLEAN` | NO | `false` | — |
| `requires_ticket_types` | `UUID[]` | NO | `'{}'` | Empty = open to all passes |
| `ce_credits` | `NUMERIC(5,2)` | YES | `NULL` | Continuing education credits |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_sessions_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_event_sessions_event_time (tenant_id, event_id, start_at)`, `idx_event_sessions_track (tenant_id, track_id) WHERE track_id IS NOT NULL`.

### 39. `event_speakers`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII]` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Event speaker bios, photos, and optional CRM contact links.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `contact_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, contact_id) → crm_contacts ON DELETE SET NULL` |
| `photo_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `full_name` | `VARCHAR(160)` | NO | — | — |
| `title` | `VARCHAR(140)` | YES | `NULL` | — |
| `organization` | `VARCHAR(160)` | YES | `NULL` | — |
| `bio` | `TEXT` | YES | `NULL` | Sanitized |
| `social_links_jsonb` | `JSONB` | NO | `'{}'` | — |
| `is_featured` | `BOOLEAN` | NO | `false` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_speakers_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_event_speakers_event_order (tenant_id, event_id, is_featured DESC, sort_order)`, `idx_event_speakers_contact (tenant_id, contact_id) WHERE contact_id IS NOT NULL`.

### 40. `event_session_speakers`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: M:N join linking speakers to sessions with role label.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `session_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, session_id) → event_sessions ON DELETE CASCADE` |
| `speaker_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, speaker_id) → event_speakers ON DELETE CASCADE` |
| `tenant_id` | `UUID` | NO | — | RLS key |
| `workspace_id` | `UUID` | NO | — | — |
| `speaker_role` | `VARCHAR(24)` | NO | `'PANELIST'` | `CHK` IN (`KEYNOTE`,`PANELIST`,`MODERATOR`,`HOST`) |
| `sort_order` | `INTEGER` | NO | `0` | — |

- **Indexes**: `idx_session_speakers_speaker (tenant_id, speaker_id)`.

### 41. `event_sponsors`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Event sponsor tiers, booths, logos, sponsorship value, and CRM company link.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `company_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, company_id) → crm_companies ON DELETE SET NULL` |
| `logo_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `name` | `VARCHAR(160)` | NO | — | — |
| `tier` | `VARCHAR(24)` | NO | `'PARTNER'` | `CHK` IN (`PLATINUM`,`GOLD`,`SILVER`,`BRONZE`,`PARTNER`,`EXHIBITOR`) |
| `website_url` | `TEXT` | YES | `NULL` | — |
| `booth_number` | `VARCHAR(32)` | YES | `NULL` | — |
| `sponsorship_amount_minor` | `BIGINT` | YES | `NULL` | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `is_visible` | `BOOLEAN` | NO | `true` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_event_sponsors_event_tier (tenant_id, event_id, tier, sort_order)`, `idx_event_sponsors_company (tenant_id, company_id) WHERE company_id IS NOT NULL`.

### 42. `event_collaborators`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Event-scoped staff/collaborator assignments (Check-In Staff, Sponsor Viewer, Editor, Approver).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `role_id` | `UUID` | NO | — | `FK → roles(id) ON DELETE RESTRICT` |
| `added_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_event_collaborators_event_user (event_id, user_id)`.
- **Indexes**: `idx_event_collaborators_user (tenant_id, user_id)`.

### 43. `event_templates`
- **Owner**: `MOD-08` · **Scope**: `HYBRID` (`tenant_id NULL` = platform blueprint) · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Reusable event blueprint snapshots with relative-offset agenda/ticket/theme templates (`EC-018`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = system template |
| `workspace_id` | `UUID` | YES | `NULL` | `NULL` = org-wide or global |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `category` | `VARCHAR(64)` | NO | `'CONFERENCE'` | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `blueprint_jsonb` | `JSONB` | NO | `'{}'` | Tracks, offset sessions, ticket tiers, theme refs |
| `is_featured` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_templates_scope_slug ((COALESCE(tenant_id, ZERO_UUID)), slug)`.
- **Indexes**: `idx_event_templates_category (tenant_id, category)`.

### 44. `event_status_history`
- **Owner**: `MOD-07` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Immutable state-transition log for event publishing, cancellation, and completion audits.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `actor_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `from_status` | `VARCHAR(24)` | YES | `NULL` | — |
| `to_status` | `VARCHAR(24)` | NO | — | — |
| `reason` | `VARCHAR(512)` | YES | `NULL` | — |
| `checklist_snapshot_jsonb` | `JSONB` | NO | `'{}'` | Pre-publish verification snapshot |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_event_status_history_event (tenant_id, event_id, occurred_at DESC)`.

---

## 2.4 Domain 4 — Forms, Versions, Logic, Submissions & File Vault (`13` tables · `MOD-14`–`MOD-17`)

### 45. `form_themes`
- **Owner**: `MOD-14` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Reusable CSS design token theme presets for rendered forms.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = starter theme |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `tokens_jsonb` | `JSONB` | NO | `'{}'` | Colors, typography, radius |
| `logo_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `custom_css_sanitized` | `TEXT` | YES | `NULL` | Stripped/scoped CSS allowlist |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_form_themes_scope_slug ((COALESCE(tenant_id, ZERO_UUID)), slug)`.

### 46. `forms`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `SOFT`
- **Purpose**: Authoritative form definition header supporting Classic, Conversational, Survey, and Quiz modes.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE RESTRICT` |
| `event_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, event_id) → events ON DELETE SET NULL` |
| `theme_id` | `UUID` | YES | `NULL` | `FK → form_themes(id) ON DELETE SET NULL` |
| `template_id` | `UUID` | YES | `NULL` | `FK → form_templates(id) ON DELETE SET NULL` |
| `active_version_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, active_version_id) → form_versions ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | Partial `UQ(tenant_id, slug) WHERE deleted_at IS NULL` |
| `title` | `VARCHAR(200)` | NO | — | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `form_kind` | `VARCHAR(24)` | NO | `'CLASSIC'` | `CHK` IN (`CLASSIC`,`CONVERSATIONAL`,`SURVEY`,`QUIZ`) |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`PUBLISHED`,`PAUSED`,`CLOSED`,`ARCHIVED`) |
| `draft_schema_jsonb` | `JSONB` | NO | `'{}'` | Live editable AST (`≤2 MB`) |
| `submission_limit` | `INTEGER` | YES | `NULL` | `CHK > 0` |
| `closes_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `requires_captcha` | `BOOLEAN` | NO | `true` | — |
| `allow_save_continue` | `BOOLEAN` | NO | `false` | — |
| `total_submissions_count` | `BIGINT` | NO | `0` | Denormalized counter (`CHK >= 0`) |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_forms_tenant_id (tenant_id, id)`, `uq_forms_tenant_slug_active (tenant_id, slug) WHERE deleted_at IS NULL`.
- **Indexes**: `idx_forms_tenant_ws_status (tenant_id, workspace_id, status, updated_at DESC)`, `idx_forms_event (tenant_id, event_id) WHERE event_id IS NOT NULL`, `gin_forms_title_trgm (title gin_trgm_ops)`.

### 47. `form_versions`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE` post-publish (`RESTRICT`)
- **Purpose**: Frozen immutable snapshots of published form schemas (`BR-014`); historical submissions pin `form_version_id`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE RESTRICT` |
| `version_number` | `INTEGER` | NO | — | `CHK > 0` |
| `schema_jsonb` | `JSONB` | NO | — | Frozen compiled schema AST |
| `schema_hash` | `CHAR(64)` | NO | — | SHA-256 integrity hash |
| `is_published` | `BOOLEAN` | NO | `true` | Trigger locks once `true` |
| `change_summary` | `VARCHAR(300)` | YES | `NULL` | — |
| `published_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `published_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_form_versions_tenant_id (tenant_id, id)`, `uq_form_versions_form_num (form_id, version_number)`.
- **Indexes**: `idx_form_versions_form_pub (tenant_id, form_id, published_at DESC)`.

### 48. `form_sections`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: Relational index of form pages, sections, and repeating table groups synced from draft schema.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `parent_section_id` | `UUID` | YES | `NULL` | Self `FK(tenant_id, parent_section_id) → form_sections ON DELETE CASCADE` |
| `section_key` | `VARCHAR(80)` | NO | — | Stable AST key |
| `title` | `VARCHAR(200)` | NO | `''` | — |
| `section_type` | `VARCHAR(24)` | NO | `'PAGE'` | `CHK` IN (`PAGE`,`SECTION`,`REPEATING_TABLE`) |
| `page_index` | `INTEGER` | NO | `0` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |

- **Unique**: `uq_form_sections_tenant_id (tenant_id, id)`, `uq_form_sections_form_key (form_id, section_key)`.
- **Indexes**: `idx_form_sections_form_order (tenant_id, form_id, page_index, sort_order)`.

### 49. `form_fields`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: Normalized catalog of `≥35` form field definitions, PII classifications, and BI indexing flags.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `section_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, section_id) → form_sections ON DELETE SET NULL` |
| `field_key` | `VARCHAR(80)` | NO | — | Stable AST key |
| `field_type` | `VARCHAR(40)` | NO | — | e.g., `SHORT_TEXT`,`EMAIL`,`SELECT`,`FILE`,`SIGNATURE`,`MATRIX`,`NPS` |
| `label` | `VARCHAR(300)` | NO | — | — |
| `is_required` | `BOOLEAN` | NO | `false` | — |
| `is_hidden_default` | `BOOLEAN` | NO | `false` | — |
| `pii_classification` | `VARCHAR(16)` | NO | `'NONE'` | `CHK` IN (`NONE`,`LOW`,`SENSITIVE`,`RESTRICTED`) |
| `is_indexed_for_bi` | `BOOLEAN` | NO | `false` | Enables projection into `form_submission_answers` (`UDM-03`) |
| `validation_jsonb` | `JSONB` | NO | `'{}'` | Regex, min/max, MIME bounds |
| `options_jsonb` | `JSONB` | YES | `NULL` | Select/radio/matrix options |
| `sort_order` | `INTEGER` | NO | `0` | — |

- **Unique**: `uq_form_fields_form_key (form_id, field_key)`.
- **Indexes**: `idx_form_fields_section_order (tenant_id, form_id, section_id, sort_order)`, `idx_form_fields_bi (tenant_id, form_id) WHERE is_indexed_for_bi = true`.

### 50. `form_logic_rules`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: Declarative IF/AND/OR AST rules evaluated identically on client and server (`@repo/form-engine`, zero `eval`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `rule_key` | `VARCHAR(80)` | NO | — | — |
| `rule_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`VISIBILITY`,`REQUIRE`,`SKIP_PAGE`,`SET_VALUE`,`CALCULATE`,`REDIRECT`) |
| `condition_ast_jsonb` | `JSONB` | NO | — | Boolean expression AST |
| `action_jsonb` | `JSONB` | NO | — | Target mutation / formula AST |
| `priority` | `INTEGER` | NO | `0` | Deterministic evaluation order |
| `is_enabled` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_form_logic_rules_form_key (form_id, rule_key)`.
- **Indexes**: `idx_form_logic_rules_exec (tenant_id, form_id, priority) WHERE is_enabled = true`.

### 51. `form_field_crm_mappings`
- **Owner**: `MOD-14` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: Internal mapping from form field keys to CRM contact/company properties (**never exposed in public DTOs**).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `field_key` | `VARCHAR(80)` | NO | — | — |
| `crm_target_entity` | `VARCHAR(16)` | NO | `'CONTACT'` | `CHK` IN (`CONTACT`,`COMPANY`) |
| `crm_target_field` | `VARCHAR(80)` | NO | — | e.g., `email_normalized`, `custom.diet` |
| `upsert_strategy` | `VARCHAR(24)` | NO | `'OVERWRITE_IF_SET'` | `CHK` IN (`OVERWRITE_IF_SET`,`FILL_EMPTY_ONLY`,`APPEND`) |

- **Unique**: `uq_form_crm_map (form_id, field_key, crm_target_entity, crm_target_field)`.

### 52. `form_templates`
- **Owner**: `MOD-14` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Reusable starter and vertical form templates.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = marketplace/system template |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `category` | `VARCHAR(64)` | NO | `'EVENT'` | — |
| `form_kind` | `VARCHAR(24)` | NO | `'CLASSIC'` | `CHK` IN (`CLASSIC`,`CONVERSATIONAL`,`SURVEY`,`QUIZ`) |
| `description` | `TEXT` | YES | `NULL` | — |
| `schema_jsonb` | `JSONB` | NO | `'{}'` | — |
| `is_featured` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_form_templates_scope_slug ((COALESCE(tenant_id, ZERO_UUID)), slug)`.

### 53. `form_drafts`
- **Owner**: `MOD-15` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH][PII]` · **Deletion**: `TTL` (30d post-update)
- **Purpose**: Save-and-Continue partial responses protected by hashed resume magic tokens.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `form_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_version_id) → form_versions ON DELETE RESTRICT` |
| `resume_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `respondent_email` | `CITEXT` | YES | `NULL` | Optional email for resume link |
| `partial_answers_jsonb` | `JSONB` | NO | `'{}'` | — |
| `current_page` | `INTEGER` | NO | `0` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | `now() + 30 days` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_form_drafts_token_hash (resume_token_hash)`.
- **Indexes**: `idx_form_drafts_ttl (expires_at)`, `idx_form_drafts_form (tenant_id, form_id)`.

### 54. `form_submissions`
- **Owner**: `MOD-16` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PART][PII]` · **Deletion**: `SOFT` (retention detach/DSR anonymize)
- **Purpose**: High-throughput (`≥2,500 req/s`) authoritative dynamic form submissions partitioned monthly by `created_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, created_at)` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Logical/FK → `forms(id)` |
| `form_version_id` | `UUID` | NO | — | Pinned immutable `form_versions(id)` (`BR-014`) |
| `event_id` | `UUID` | YES | `NULL` | Optional linked event |
| `contact_id` | `UUID` | YES | `NULL` | **MUST be `NULL` for anonymous surveys (`BR-021`)** |
| `idempotency_key` | `VARCHAR(128)` | YES | `NULL` | Prevents double-click duplicates |
| `status` | `VARCHAR(16)` | NO | `'SUBMITTED'` | `CHK` IN (`SUBMITTED`,`FLAGGED`,`SPAM`,`DELETED`) |
| `answers_jsonb` | `JSONB` | NO | `'{}'` | Authoritative server-recalculated answers (`≤1 MB`) |
| `computed_jsonb` | `JSONB` | NO | `'{}'` | Recalculated formulas/scores |
| `utm_jsonb` | `JSONB` | NO | `'{}'` | Attribution params |
| `submitter_ip_hash` | `TEXT` | YES | `NULL` | **`NULL` for anonymous surveys (`BR-021`)** |
| `user_agent` | `VARCHAR(512)` | YES | `NULL` | — |
| `duration_seconds` | `INTEGER` | YES | `NULL` | `CHK >= 0` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_form_submissions_idem (tenant_id, form_id, idempotency_key, created_at)` partial `WHERE idempotency_key IS NOT NULL`.
- **Indexes**: `idx_form_subm_inbox (tenant_id, form_id, created_at DESC) WHERE deleted_at IS NULL`, `idx_form_subm_contact (tenant_id, contact_id, created_at DESC) WHERE contact_id IS NOT NULL`, `idx_form_subm_event (tenant_id, event_id, created_at DESC) WHERE event_id IS NOT NULL`, `gin_form_subm_answers (answers_jsonb jsonb_path_ops)`.

### 55. `form_submission_answers`
- **Owner**: `MOD-16` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PART]` · **Deletion**: `HARD` (partition retention / DSR anonymize)
- **Purpose**: Selective hybrid normalized projection (`UDM-03`) for fields marked `is_indexed_for_bi = true`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, created_at)` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `submission_id` | `UUID` | NO | — | Logical ref → `form_submissions(id)` |
| `form_id` | `UUID` | NO | — | — |
| `field_key` | `VARCHAR(80)` | NO | — | — |
| `row_index` | `INTEGER` | NO | `0` | Repeating table row index (`0` = scalar) |
| `value_text` | `TEXT` | YES | `NULL` | — |
| `value_number` | `NUMERIC(20,6)` | YES | `NULL` | — |
| `value_bool` | `BOOLEAN` | YES | `NULL` | — |
| `value_date` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `value_jsonb` | `JSONB` | YES | `NULL` | Multi-select/matrix cell value |

- **Unique**: `uq_subm_answers_cell (submission_id, field_key, row_index, created_at)`.
- **Indexes**: `idx_subm_answers_form_field_text (tenant_id, form_id, field_key, value_text) WHERE value_text IS NOT NULL`, `idx_subm_answers_form_field_num (tenant_id, form_id, field_key, value_number) WHERE value_number IS NOT NULL`.

### 56. `form_submission_revisions`
- **Owner**: `MOD-16` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE][PII]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Append-only inline submission edit audit trail.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `submission_id` | `UUID` | NO | — | Logical ref → `form_submissions(id)` |
| `editor_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `previous_answers_jsonb` | `JSONB` | NO | — | — |
| `new_answers_jsonb` | `JSONB` | NO | — | — |
| `edit_reason` | `VARCHAR(300)` | YES | `NULL` | — |
| `edited_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_subm_revisions_subm (tenant_id, submission_id, edited_at DESC)`.

### 57. `file_objects`
- **Owner**: `MOD-17` · **Scope**: `TENANT-RLS` · **Tags**: `[ADR-009]` · **Deletion**: `RESTRICT` (7d TTL on `QUARANTINE`)
- **Purpose**: Metadata & ClamAV malware quarantine state for all S3/R2 uploaded binaries.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `owner_entity_type` | `VARCHAR(40)` | NO | — | e.g., `SUBMISSION`,`EVENT`,`USER_AVATAR`,`DOC`,`KB_DOC` |
| `owner_entity_id` | `UUID` | YES | `NULL` | Owning entity ID |
| `bucket` | `VARCHAR(32)` | NO | `'QUARANTINE'` | `CHK` IN (`QUARANTINE`,`PRIVATE`,`PUBLIC_CDN`) |
| `object_key` | `VARCHAR(512)` | NO | — | `tenants/{tid}/{module}/{year}/{uuid}` |
| `original_filename` | `VARCHAR(255)` | NO | — | Metadata only (never used in path) |
| `declared_mime` | `VARCHAR(128)` | NO | — | — |
| `detected_mime` | `VARCHAR(128)` | YES | `NULL` | Magic-byte verified |
| `byte_size` | `BIGINT` | NO | — | `CHK >= 0` |
| `sha256_checksum` | `CHAR(64)` | YES | `NULL` | Hex digest |
| `scan_status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`CLEAN`,`INFECTED`,`REJECTED`) |
| `scan_detail` | `VARCHAR(255)` | YES | `NULL` | Signature/rejection reason |
| `uploaded_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | 7d quarantine auto-expiry |
| `scanned_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_file_objects_tenant_id (tenant_id, id)`, `uq_file_objects_bucket_key (bucket, object_key)`.
- **Indexes**: `idx_file_objects_owner (tenant_id, owner_entity_type, owner_entity_id)`, `idx_file_objects_quarantine_ttl (expires_at) WHERE bucket = 'QUARANTINE'`, `idx_file_objects_scan_pending (created_at) WHERE scan_status = 'PENDING'`.

---

## 2.5 Domain 5 — Surveys, Live Polls & Quizzes (`8` tables · `MOD-18`)

### 58. `surveys`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: 1:1 extension on `forms` configuring survey, NPS, CSAT, or graded quiz behavior (`BR-021` anonymity guard).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE SET NULL` |
| `survey_mode` | `VARCHAR(16)` | NO | `'STANDARD'` | `CHK` IN (`STANDARD`,`NPS`,`CSAT`,`QUIZ`) |
| `is_anonymous` | `BOOLEAN` | NO | `false` | When `true`, strips IP/user/contact (`BR-021`) |
| `randomize_questions` | `BOOLEAN` | NO | `false` | — |
| `randomize_choices` | `BOOLEAN` | NO | `false` | — |
| `piping_enabled` | `BOOLEAN` | NO | `false` | Answer piping across pages |
| `allow_multiple_responses` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_surveys_tenant_id (tenant_id, id)`, `uq_surveys_tenant_form (tenant_id, form_id)`.
- **Indexes**: `idx_surveys_event (tenant_id, event_id) WHERE event_id IS NOT NULL`.

### 59. `survey_questions`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `surveys`)
- **Purpose**: Extended question metadata for NPS, Likert, Matrix, Ranking, and scored Quiz items.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `survey_id` | `UUID` | NO | — | Composite `FK(tenant_id, survey_id) → surveys ON DELETE CASCADE` |
| `form_field_key` | `VARCHAR(80)` | NO | — | Corresponds to `form_fields.field_key` |
| `question_key` | `VARCHAR(80)` | NO | — | — |
| `question_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`NPS`,`CSAT`,`LIKERT`,`MATRIX`,`RANKING`,`MCQ`,`MULTI_SELECT`,`SHORT_TEXT`,`ESSAY`) |
| `prompt_text` | `TEXT` | NO | — | — |
| `options_jsonb` | `JSONB` | NO | `'[]'` | Choices/rows/columns |
| `rubric_meta_jsonb` | `JSONB` | NO | `'{}'` | Public rubric display metadata |
| `points_possible` | `NUMERIC(7,2)` | NO | `0` | `CHK >= 0` |
| `sort_order` | `INTEGER` | NO | `0` | — |

- **Unique**: `uq_survey_questions_tenant_id (tenant_id, id)`, `uq_survey_questions_key (survey_id, question_key)`.
- **Indexes**: `idx_survey_questions_order (tenant_id, survey_id, sort_order)`.

### 60. `survey_responses`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `surveys`)
- **Purpose**: Analytics-ready wrapper summarizing NPS buckets, CSAT scores, and session attribution per response.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `survey_id` | `UUID` | NO | — | Composite `FK(tenant_id, survey_id) → surveys ON DELETE CASCADE` |
| `submission_id` | `UUID` | NO | — | Logical ref → `form_submissions(id)` |
| `event_session_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_session_id) → event_sessions ON DELETE SET NULL` |
| `ticket_type_id` | `UUID` | YES | `NULL` | Logical/deferred ref → `ticket_types(id)` |
| `contact_id` | `UUID` | YES | `NULL` | **`NULL` when `surveys.is_anonymous = true`** |
| `nps_score` | `SMALLINT` | YES | `NULL` | `CHK BETWEEN 0 AND 10` |
| `nps_bucket` | `VARCHAR(16)` | YES | `NULL` | `CHK` IN (`PROMOTER`,`PASSIVE`,`DETRACTOR`) |
| `csat_score` | `SMALLINT` | YES | `NULL` | `CHK BETWEEN 1 AND 5` |
| `completed_duration_sec` | `INTEGER` | YES | `NULL` | `CHK >= 0` |
| `submitted_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_survey_responses_subm (survey_id, submission_id)`.
- **Indexes**: `idx_survey_responses_analytics (tenant_id, survey_id, nps_bucket, submitted_at DESC)`, `idx_survey_responses_session (tenant_id, event_session_id) WHERE event_session_id IS NOT NULL`.

### 61. `polls`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: High-concurrency live event/session interactive polling definitions.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `session_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, session_id) → event_sessions ON DELETE SET NULL` |
| `question` | `VARCHAR(400)` | NO | — | — |
| `options_jsonb` | `JSONB` | NO | `'[]'` | `[{id, label, color}]` |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`OPEN`,`CLOSED`) |
| `allow_multi_select` | `BOOLEAN` | NO | `false` | — |
| `max_selections` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `show_results_live` | `BOOLEAN` | NO | `true` | — |
| `opened_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `closed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_polls_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_polls_event_status (tenant_id, event_id, status)`.

### 62. `poll_votes`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE` from `polls`)
- **Purpose**: Deduplicated live poll vote ledger flushed asynchronously from Redis `HINCRBY` (`5,000 votes/3s`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `poll_id` | `UUID` | NO | — | Composite `FK(tenant_id, poll_id) → polls ON DELETE CASCADE` |
| `voter_token_hash` | `TEXT` | NO | — | Salted session/device hash |
| `option_id` | `VARCHAR(64)` | NO | — | Matches option in `polls.options_jsonb` |
| `voted_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_poll_votes_dedupe (poll_id, voter_token_hash, option_id)`.
- **Indexes**: `idx_poll_votes_tally (tenant_id, poll_id, option_id)`.

### 63. `quiz_configs`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `surveys`)
- **Purpose**: 1:1 timer, attempt cap, grading threshold, and certificate rules for scored quizzes.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `survey_id` | `UUID` | NO | — | Composite `FK(tenant_id, survey_id) → surveys ON DELETE CASCADE` |
| `time_limit_seconds` | `INTEGER` | YES | `NULL` | `CHK > 0` |
| `max_attempts` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `pass_threshold_pct` | `NUMERIC(5,2)` | NO | `70.00` | `CHK BETWEEN 0 AND 100` |
| `allow_partial_credit` | `BOOLEAN` | NO | `true` | — |
| `shuffle_options` | `BOOLEAN` | NO | `false` | — |
| `show_feedback_mode` | `VARCHAR(20)` | NO | `'IMMEDIATE'` | `CHK` IN (`IMMEDIATE`,`AFTER_CLOSE`,`NEVER`) |
| `issue_certificate_on_pass` | `BOOLEAN` | NO | `false` | Triggers `quiz.passed` → `MOD-30` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_quiz_configs_survey (survey_id)`.

### 64. `quiz_keys`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `survey_questions`)
- **Purpose**: Strictly isolated answer key table (**NEVER serialized in public DTOs — `BR-020` / `NEG-035`**).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `survey_id` | `UUID` | NO | — | Composite `FK(tenant_id, survey_id) → surveys ON DELETE CASCADE` |
| `question_id` | `UUID` | NO | — | Composite `FK(tenant_id, question_id) → survey_questions ON DELETE CASCADE` |
| `correct_answer_jsonb` | `JSONB` | NO | — | Server-only canonical answer(s) |
| `scoring_rubric_jsonb` | `JSONB` | NO | `'{}'` | Weighted/partial credit map |
| `negative_marking_points` | `NUMERIC(5,2)` | NO | `0` | `CHK >= 0` |
| `explanation_text` | `TEXT` | YES | `NULL` | Revealed only per `show_feedback_mode` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_quiz_keys_question (question_id)`.
- **Indexes**: `idx_quiz_keys_survey (tenant_id, survey_id)`.

### 65. `quiz_attempts`
- **Owner**: `MOD-18` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `surveys`)
- **Purpose**: Timed quiz attempt state machine with server deadline enforcement (+15s grace auto-finalize `ERR-033`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `survey_id` | `UUID` | NO | — | Composite `FK(tenant_id, survey_id) → surveys ON DELETE CASCADE` |
| `participant_key` | `VARCHAR(128)` | NO | — | User ID, contact ID, or email hash |
| `attempt_number` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `contact_id` | `UUID` | YES | `NULL` | Deferred `FK → crm_contacts(id) ON DELETE SET NULL` |
| `submission_id` | `UUID` | YES | `NULL` | Logical ref → `form_submissions(id)` |
| `status` | `VARCHAR(20)` | NO | `'IN_PROGRESS'` | `CHK` IN (`IN_PROGRESS`,`SUBMITTED`,`AUTO_FINALIZED`,`GRADED`) |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `deadline_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Computed server-side |
| `submitted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `score_earned` | `NUMERIC(8,2)` | YES | `NULL` | — |
| `score_possible` | `NUMERIC(8,2)` | YES | `NULL` | — |
| `percentage` | `NUMERIC(7,4)` | YES | `NULL` | `0.0000`–`100.0000` |
| `is_passed` | `BOOLEAN` | NO | `false` | — |
| `grading_breakdown_jsonb` | `JSONB` | NO | `'{}'` | Per-question earned/feedback |

- **Unique**: `uq_quiz_attempts_participant (survey_id, participant_key, attempt_number)`.
- **Indexes**: `idx_quiz_attempts_due (deadline_at) WHERE status = 'IN_PROGRESS' AND deadline_at IS NOT NULL`, `idx_quiz_attempts_survey (tenant_id, survey_id, status)`.

---

## 2.6 Domain 6 — Registration, Ticketing & Orders (`10` tables · `MOD-10`, `MOD-11`, `MOD-26`)

### 66. `ticket_types`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `RESTRICT` (if orders/tickets exist)
- **Purpose**: Ticket tiers & inventory counters enforcing **zero oversells** via PostgreSQL `CHECK` + sorted `FOR UPDATE`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `code` | `VARCHAR(48)` | NO | — | e.g., `VIP`, `GA`, `EARLY_BIRD` |
| `name` | `VARCHAR(140)` | NO | — | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `price_minor` | `BIGINT` | NO | `0` | Integer minor units (`CHK >= 0`) |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | ISO-4217 |
| `is_free` | `BOOLEAN` | NO | `false` | `CHK (NOT is_free OR price_minor = 0)` |
| `capacity` | `INTEGER` | NO | — | `CHK >= 0` |
| `sold_qty` | `INTEGER` | NO | `0` | `CHK (sold_qty >= 0)` |
| `held_qty` | `INTEGER` | NO | `0` | `CHK (held_qty >= 0 AND sold_qty + held_qty <= capacity)` |
| `min_per_order` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `max_per_order` | `SMALLINT` | NO | `10` | `CHK (max_per_order >= min_per_order)` |
| `sales_start_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `sales_end_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | `CHK (sales_end_at IS NULL OR sales_start_at IS NULL OR sales_end_at > sales_start_at)` |
| `visibility` | `VARCHAR(16)` | NO | `'PUBLIC'` | `CHK` IN (`PUBLIC`,`HIDDEN`,`ACCESS_CODE`) |
| `allowed_session_ids` | `UUID[]` | NO | `'{}'` | Empty = general admission |
| `early_bird_rules_jsonb` | `JSONB` | NO | `'[]'` | Time/qty pricing schedule |
| `group_discount_rules_jsonb` | `JSONB` | NO | `'[]'` | Volume discount tiers |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ticket_types_tenant_id (tenant_id, id)`, `uq_ticket_types_event_code (event_id, code)`.
- **Indexes**: `idx_ticket_types_event_sales (tenant_id, event_id, is_active, sort_order)`.

### 67. `promo_codes`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`/`events`)
- **Purpose**: Percentage or fixed-minor-unit discount codes with atomic redemption caps.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | YES | `NULL` | `NULL` = org-wide promo; `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `code` | `CITEXT` | NO | — | Case-insensitive |
| `discount_type` | `VARCHAR(16)` | NO | — | `CHK` IN (`PERCENT`,`FIXED_MINOR`) |
| `discount_value` | `BIGINT` | NO | — | `bps` (`≤10000`) for PERCENT, minor units for FIXED |
| `currency_code` | `CHAR(3)` | YES | `NULL` | Required if `FIXED_MINOR` |
| `max_redemptions` | `INTEGER` | YES | `NULL` | `CHK > 0` |
| `used_count` | `INTEGER` | NO | `0` | `CHK (max_redemptions IS NULL OR used_count <= max_redemptions)` |
| `per_buyer_limit` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `applicable_ticket_type_ids` | `UUID[]` | NO | `'{}'` | Empty = all tiers |
| `starts_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `ends_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_promo_codes_tenant_id (tenant_id, id)`, `uq_promo_codes_scope_code (tenant_id, (COALESCE(event_id, ZERO_UUID)), code)`.
- **Indexes**: `idx_promo_codes_active (tenant_id, event_id, is_active)`.

### 68. `registration_sessions`
- **Owner**: `MOD-10` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH][PII]` · **Deletion**: `TTL` (30d post-expiry if abandoned)
- **Purpose**: Checkout cart state machine bridging inventory holds, form capture, and payment intent handoff.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `session_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `status` | `VARCHAR(24)` | NO | `'SELECTING'` | `CHK` IN (`SELECTING`,`HOLDING`,`PAYMENT_PENDING`,`CONFIRMED`,`EXPIRED`,`CANCELLED`) |
| `buyer_email` | `CITEXT` | YES | `NULL` | — |
| `promo_code_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, promo_code_id) → promo_codes ON DELETE SET NULL` |
| `draft_attendees_jsonb` | `JSONB` | NO | `'[]'` | Temporary per-ticket registration info |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | Default `now() + 15 minutes` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_reg_sessions_tenant_id (tenant_id, id)`, `uq_reg_sessions_token_hash (session_token_hash)`.
- **Indexes**: `idx_reg_sessions_expiry (expires_at) WHERE status IN ('SELECTING','HOLDING','PAYMENT_PENDING')`.

### 69. `inventory_holds`
- **Owner**: `MOD-10` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `TTL` (7d post-`EXPIRED`/`RELEASED`)
- **Purpose**: Expiring atomic seat reservation rows powering flash-sale hold/release sweeper (`30s` cadence).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `registration_session_id` | `UUID` | NO | — | Composite `FK(tenant_id, registration_session_id) → registration_sessions ON DELETE CASCADE` |
| `ticket_type_id` | `UUID` | NO | — | Composite `FK(tenant_id, ticket_type_id) → ticket_types ON DELETE RESTRICT` |
| `order_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, order_id) → orders ON DELETE SET NULL` |
| `quantity` | `INTEGER` | NO | — | `CHK > 0` |
| `status` | `VARCHAR(16)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`CONVERTED`,`EXPIRED`,`RELEASED`) |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `released_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_inventory_holds_active_exp (expires_at) WHERE status = 'ACTIVE'`, `idx_inventory_holds_ticket (tenant_id, ticket_type_id, status)`, `idx_inventory_holds_session (tenant_id, registration_session_id)`.

### 70. `orders`
- **Owner**: `MOD-26` (`modules/ticketing`) · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII]` · **Deletion**: `RESTRICT` (financial record; DSR anonymizes buyer PII only)
- **Purpose**: Authoritative server-calculated commercial order header (integer minor units only, `0%` ticket surcharge `CON-04`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `registration_session_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, registration_session_id) → registration_sessions ON DELETE SET NULL` |
| `buyer_contact_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, buyer_contact_id) → crm_contacts ON DELETE SET NULL` |
| `promo_code_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, promo_code_id) → promo_codes ON DELETE SET NULL` |
| `submission_id` | `UUID` | YES | `NULL` | Logical ref → `form_submissions(id)` |
| `order_number` | `VARCHAR(48)` | NO | — | Gapless/formatted per tenant (`ORD-2027-00001`) |
| `idempotency_key` | `VARCHAR(128)` | YES | `NULL` | — |
| `status` | `VARCHAR(24)` | NO | `'PENDING_PAYMENT'` | `CHK` IN (`PENDING_PAYMENT`,`CONFIRMED`,`PARTIALLY_REFUNDED`,`REFUNDED`,`CANCELLED`,`EXPIRED`) |
| `subtotal_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `discount_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `tax_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `total_minor` | `BIGINT` | NO | `0` | `CHK (total_minor = subtotal_minor - discount_minor + tax_minor AND total_minor >= 0)` |
| `refunded_minor` | `BIGINT` | NO | `0` | `CHK (refunded_minor >= 0 AND refunded_minor <= total_minor)` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | ISO-4217 |
| `buyer_name` | `VARCHAR(160)` | NO | — | — |
| `buyer_email` | `CITEXT` | NO | — | — |
| `billing_address_jsonb` | `JSONB` | NO | `'{}'` | — |
| `confirmed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_orders_tenant_id (tenant_id, id)`, `uq_orders_tenant_number (tenant_id, order_number)`, `uq_orders_tenant_idem (tenant_id, idempotency_key) WHERE idempotency_key IS NOT NULL`.
- **Indexes**: `idx_orders_event_status_time (tenant_id, event_id, status, created_at DESC)`, `idx_orders_buyer_email (tenant_id, buyer_email)`, `idx_orders_contact (tenant_id, buyer_contact_id) WHERE buyer_contact_id IS NOT NULL`.

### 71. `order_items`
- **Owner**: `MOD-26` (`modules/ticketing`) · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Immutable pricing snapshot line items per ticket tier on an order.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `order_id` | `UUID` | NO | — | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `ticket_type_id` | `UUID` | NO | — | Composite `FK(tenant_id, ticket_type_id) → ticket_types ON DELETE RESTRICT` |
| `description_snapshot` | `VARCHAR(200)` | NO | — | Tier name at purchase |
| `quantity` | `INTEGER` | NO | — | `CHK > 0` |
| `unit_price_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `discount_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `tax_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `tax_rate_bps` | `INTEGER` | NO | `0` | Basis points (`825` = `8.25%`) |
| `line_total_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |

- **Unique**: `uq_order_items_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_order_items_order (tenant_id, order_id)`, `idx_order_items_ticket_type (tenant_id, ticket_type_id)`.

### 72. `waitlist_entries`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII][HASH]` · **Deletion**: `HARD` (`CASCADE` from `ticket_types`)
- **Purpose**: FIFO promotion queue with hashed time-limited purchase offer links.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `ticket_type_id` | `UUID` | NO | — | Composite `FK(tenant_id, ticket_type_id) → ticket_types ON DELETE CASCADE` |
| `position_seq` | `BIGINT` | NO | — | Monotonic FIFO sequence |
| `email_normalized` | `CITEXT` | NO | — | — |
| `full_name` | `VARCHAR(160)` | NO | — | — |
| `quantity_requested` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `status` | `VARCHAR(16)` | NO | `'WAITING'` | `CHK` IN (`WAITING`,`OFFERED`,`CONVERTED`,`EXPIRED`,`CANCELLED`) |
| `offer_token_hash` | `TEXT` | YES | `NULL` | `UQ` when set |
| `offer_expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_waitlist_active_email (ticket_type_id, email_normalized) WHERE status IN ('WAITING','OFFERED')`, `uq_waitlist_offer_hash (offer_token_hash) WHERE offer_token_hash IS NOT NULL`.
- **Indexes**: `idx_waitlist_fifo (tenant_id, ticket_type_id, status, position_seq)`.

### 73. `issued_tickets`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH][PII]` · **Deletion**: `RESTRICT`
- **Purpose**: Individual cryptographic QR passes issued post-order confirmation; incrementing `token_version` instantly revokes prior QR codes online and offline.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `order_id` | `UUID` | NO | — | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `order_item_id` | `UUID` | NO | — | Composite `FK(tenant_id, order_item_id) → order_items ON DELETE RESTRICT` |
| `ticket_type_id` | `UUID` | NO | — | Composite `FK(tenant_id, ticket_type_id) → ticket_types ON DELETE RESTRICT` |
| `attendee_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, attendee_id) → event_attendees ON DELETE SET NULL` |
| `ticket_number` | `VARCHAR(48)` | NO | — | Human-readable pass code |
| `qr_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 of signed QR payload |
| `token_version` | `INTEGER` | NO | `1` | `CHK >= 1`, bumped on transfer/reissue |
| `status` | `VARCHAR(16)` | NO | `'VALID'` | `CHK` IN (`VALID`,`CHECKED_IN`,`TRANSFERRED`,`CANCELLED`,`REFUNDED`) |
| `holder_name` | `VARCHAR(160)` | NO | — | — |
| `holder_email` | `CITEXT` | NO | — | — |
| `checked_in_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `issued_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_issued_tickets_tenant_id (tenant_id, id)`, `uq_issued_tickets_number (tenant_id, ticket_number)`, `uq_issued_tickets_qr_hash (qr_token_hash)`.
- **Indexes**: `idx_issued_tickets_qr_cover (tenant_id, qr_token_hash) INCLUDE (id, event_id, status, token_version, ticket_type_id, attendee_id)` (Index-Only Scan `≤200ms` p95), `idx_issued_tickets_event_status (tenant_id, event_id, status)`, `idx_issued_tickets_order (tenant_id, order_id)`.

### 74. `ticket_transfers`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE][PII]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Immutable custody transfer history capturing QR `token_version` revocation.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `issued_ticket_id` | `UUID` | NO | — | Composite `FK(tenant_id, issued_ticket_id) → issued_tickets ON DELETE RESTRICT` |
| `from_email` | `CITEXT` | NO | — | — |
| `to_email` | `CITEXT` | NO | — | — |
| `previous_token_version` | `INTEGER` | NO | — | — |
| `new_token_version` | `INTEGER` | NO | — | `CHK (new_token_version > previous_token_version)` |
| `initiated_by_actor` | `VARCHAR(64)` | NO | — | `BUYER`/`HOLDER`/`ORGANIZER` + ID |
| `transferred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_ticket_transfers_ticket (tenant_id, issued_ticket_id, transferred_at DESC)`.

### 75. `ticket_cancellations`
- **Owner**: `MOD-11` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Records ticket cancellation reason, refund policy snapshot, and linked refund record.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `issued_ticket_id` | `UUID` | NO | — | `UQ`, composite `FK(tenant_id, issued_ticket_id) → issued_tickets ON DELETE RESTRICT` |
| `order_id` | `UUID` | NO | — | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `refund_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, refund_id) → refunds ON DELETE SET NULL` |
| `reason` | `VARCHAR(512)` | YES | `NULL` | — |
| `policy_snapshot_jsonb` | `JSONB` | NO | `'{}'` | — |
| `cancelled_by_actor` | `VARCHAR(64)` | NO | — | — |
| `cancelled_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ticket_cancellations_ticket (issued_ticket_id)`.

---

## 2.7 Domain 7 — Attendees, Check-In & Mobile PWA Sync (`11` tables · `MOD-12`, `MOD-13`, `MOD-40`, `MOD-41`)

### 76. `event_attendees`
- **Owner**: `MOD-12` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII]` · **Deletion**: `RESTRICT` (DSR anonymizes PII fields)
- **Purpose**: Per-event operational attendee profile linked to CRM identity and individual issued ticket.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `contact_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, contact_id) → crm_contacts ON DELETE SET NULL` |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE SET NULL` |
| `issued_ticket_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, issued_ticket_id) → issued_tickets ON DELETE SET NULL` |
| `email_normalized` | `CITEXT` | NO | — | — |
| `first_name` | `VARCHAR(100)` | NO | — | — |
| `last_name` | `VARCHAR(100)` | NO | `''` | — |
| `company` | `VARCHAR(160)` | YES | `NULL` | — |
| `job_title` | `VARCHAR(140)` | YES | `NULL` | — |
| `phone_e164` | `VARCHAR(24)` | YES | `NULL` | — |
| `tags` | `TEXT[]` | NO | `'{}'` | — |
| `custom_fields_jsonb` | `JSONB` | NO | `'{}'` | — |
| `checkin_status` | `VARCHAR(20)` | NO | `'NOT_CHECKED_IN'` | `CHK` IN (`NOT_CHECKED_IN`,`CHECKED_IN`,`CHECKED_OUT`,`CANCELLED`) |
| `is_vip` | `BOOLEAN` | NO | `false` | — |
| `dietary_notes` | `VARCHAR(255)` | YES | `NULL` | `[PII]` sensitive |
| `accessibility_needs` | `VARCHAR(255)` | YES | `NULL` | `[PII]` sensitive |
| `search_tsv` | `TSVECTOR` | YES | `NULL` | FTS vector |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_event_attendees_tenant_id (tenant_id, id)`, `uq_event_attendees_ticket (event_id, email_normalized, issued_ticket_id)` partial `WHERE issued_ticket_id IS NOT NULL`.
- **Indexes**: `idx_event_attendees_event_status (tenant_id, event_id, checkin_status)`, `idx_event_attendees_contact (tenant_id, contact_id) WHERE contact_id IS NOT NULL`, `gin_event_attendees_tsv (search_tsv)`, `gin_event_attendees_name_trgm ((first_name || ' ' || last_name) gin_trgm_ops)`.

### 77. `attendee_groups`
- **Owner**: `MOD-12` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Static or dynamic operational attendee cohorts/segments (VIPs, Speakers, Table #4).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `group_type` | `VARCHAR(16)` | NO | `'STATIC'` | `CHK` IN (`STATIC`,`DYNAMIC`) |
| `filter_ast_jsonb` | `JSONB` | YES | `NULL` | Predicate AST if `DYNAMIC` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_attendee_groups_tenant_id (tenant_id, id)`, `uq_attendee_groups_event_slug (event_id, slug)`.

### 78. `attendee_group_members`
- **Owner**: `MOD-12` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: M:N static membership linking attendees to groups.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `group_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, group_id) → attendee_groups ON DELETE CASCADE` |
| `attendee_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, attendee_id) → event_attendees ON DELETE CASCADE` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `added_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_attendee_group_members_att (tenant_id, attendee_id)`.

### 79. `badge_templates`
- **Owner**: `MOD-13` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Print-accurate `mm`/`inch` 300 DPI attendee badge design templates.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `width_mm` | `NUMERIC(7,2)` | NO | `101.60` | `CHK > 0` |
| `height_mm` | `NUMERIC(7,2)` | NO | `152.40` | `CHK > 0` |
| `orientation` | `VARCHAR(16)` | NO | `'PORTRAIT'` | `CHK` IN (`PORTRAIT`,`LANDSCAPE`) |
| `layout_jsonb` | `JSONB` | NO | `'{}'` | Canvas objects & merge tokens |
| `is_default` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_badge_templates_default (event_id) WHERE is_default = true`.

### 80. `checkin_logs`
- **Owner**: `MOD-13` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Append-only QR gate scan and `UNDO_CHECK_IN` ledger supporting offline client deduplication (`BR-028`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE RESTRICT` |
| `issued_ticket_id` | `UUID` | YES | `NULL` | `NULL` when QR was unrecognized/invalid |
| `staff_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `device_session_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, device_session_id) → checkin_device_sessions ON DELETE SET NULL` |
| `client_scan_id` | `UUID` | NO | — | Offline-generated idempotency UUID |
| `action` | `VARCHAR(24)` | NO | — | `CHK` IN (`CHECK_IN`,`UNDO_CHECK_IN`,`DENIED_DUPLICATE`,`DENIED_REVOKED`,`DENIED_INVALID`) |
| `gate_name` | `VARCHAR(80)` | YES | `NULL` | — |
| `scan_mode` | `VARCHAR(16)` | NO | `'ONLINE'` | `CHK` IN (`ONLINE`,`OFFLINE_SYNC`,`MANUAL`) |
| `reason` | `VARCHAR(255)` | YES | `NULL` | Mandatory for `UNDO_CHECK_IN` |
| `scanned_at` | `TIMESTAMPTZ(3)` | NO | — | Device scan timestamp |
| `synced_at` | `TIMESTAMPTZ(3)` | NO | `now()` | Server receive timestamp |

- **Unique**: `uq_checkin_logs_client_scan (tenant_id, client_scan_id)`.
- **Indexes**: `idx_checkin_logs_event_time (tenant_id, event_id, scanned_at DESC)`, `idx_checkin_logs_ticket (tenant_id, issued_ticket_id, scanned_at DESC)`.

### 81. `session_attendance_logs`
- **Owner**: `MOD-13` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Breakout room scans, entry/exit tracking, and CE credit verification.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | — |
| `session_id` | `UUID` | NO | — | Composite `FK(tenant_id, session_id) → event_sessions ON DELETE RESTRICT` |
| `attendee_id` | `UUID` | NO | — | Composite `FK(tenant_id, attendee_id) → event_attendees ON DELETE RESTRICT` |
| `issued_ticket_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, issued_ticket_id) → issued_tickets ON DELETE SET NULL` |
| `client_scan_id` | `UUID` | NO | — | Offline dedupe ID |
| `direction` | `VARCHAR(8)` | NO | `'IN'` | `CHK` IN (`IN`,`OUT`) |
| `verified_duration_minutes` | `INTEGER` | YES | `NULL` | `CHK >= 0` |
| `scanned_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_session_attendance_dedupe (session_id, attendee_id, client_scan_id)`.
- **Indexes**: `idx_session_attendance_session (tenant_id, session_id, scanned_at DESC)`, `idx_session_attendance_attendee (tenant_id, attendee_id)`.

### 82. `checkin_device_sessions`
- **Owner**: `MOD-41` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE` from `events`)
- **Purpose**: Event-pinned Staff Mobile PWA authentication session (`expires_at` = event end + `48h`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `staff_user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `device_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `device_label` | `VARCHAR(120)` | NO | — | e.g., `Gate A iPad #2` |
| `last_sync_cursor` | `VARCHAR(128)` | YES | `NULL` | Delta pull cursor |
| `last_seen_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `revoked_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | Event end + 48h |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_checkin_dev_tenant_id (tenant_id, id)`, `uq_checkin_dev_token_hash (device_token_hash)`.
- **Indexes**: `idx_checkin_dev_event_active (tenant_id, event_id) WHERE revoked_at IS NULL`.

### 83. `checkin_sync_batches`
- **Owner**: `MOD-41` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `checkin_device_sessions`)
- **Purpose**: Idempotent offline delta sync upload header from Staff PWA.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | — |
| `device_session_id` | `UUID` | NO | — | Composite `FK(tenant_id, device_session_id) → checkin_device_sessions ON DELETE CASCADE` |
| `batch_idempotency_key` | `VARCHAR(128)` | NO | — | — |
| `scan_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `accepted_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `conflict_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `synced_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_checkin_sync_tenant_id (tenant_id, id)`, `uq_checkin_sync_idem (device_session_id, batch_idempotency_key)`.

### 84. `checkin_conflicts`
- **Owner**: `MOD-41` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `checkin_sync_batches`)
- **Purpose**: Multi-gate offline duplicate scan conflict queue awaiting supervisor resolution.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | — |
| `issued_ticket_id` | `UUID` | NO | — | Composite `FK(tenant_id, issued_ticket_id) → issued_tickets ON DELETE CASCADE` |
| `sync_batch_id` | `UUID` | NO | — | Composite `FK(tenant_id, sync_batch_id) → checkin_sync_batches ON DELETE CASCADE` |
| `conflict_type` | `VARCHAR(32)` | NO | — | `DUPLICATE_GATE_SCAN`/`REVOKED_AFTER_PULL` |
| `details_jsonb` | `JSONB` | NO | `'{}'` | Competing scan timestamps/gates |
| `resolution_status` | `VARCHAR(16)` | NO | `'OPEN'` | `CHK` IN (`OPEN`,`RESOLVED`,`IGNORED`) |
| `resolved_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `resolved_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_checkin_conflicts_open (tenant_id, event_id, created_at) WHERE resolution_status = 'OPEN'`.

### 85. `push_subscriptions`
- **Owner**: `MOD-40` · **Scope**: `TENANT-RLS` · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE` / DSR erasure)
- **Purpose**: Web Push VAPID keys & mobile push notification tokens.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE CASCADE` |
| `contact_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, contact_id) → crm_contacts ON DELETE CASCADE` |
| `endpoint_hash` | `TEXT` | NO | — | `UQ`, SHA-256 of push URL |
| `endpoint_url` | `TEXT` | NO | — | — |
| `p256dh_key` | `TEXT` | NO | — | — |
| `auth_secret_ciphertext` | `BYTEA` | NO | — | KMS envelope encrypted |
| `kms_key_id` | `VARCHAR(255)` | NO | — | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_push_sub_endpoint_hash (endpoint_hash)`.
- **Indexes**: `idx_push_sub_user (tenant_id, user_id) WHERE is_active = true`, `idx_push_sub_contact (tenant_id, contact_id) WHERE is_active = true`.

### 86. `attendee_bookmarks`
- **Owner**: `MOD-40` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Personal agenda saved sessions inside Attendee Mobile PWA.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `event_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `attendee_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, attendee_id) → event_attendees ON DELETE CASCADE` |
| `session_id` | `UUID` | NO | — | `PK`, composite `FK(tenant_id, session_id) → event_sessions ON DELETE CASCADE` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_attendee_bookmarks_att (tenant_id, attendee_id)`.

---

## 2.8 Domain 8 — Event Websites & Custom Domains (`4` tables · `MOD-09`)

### 87. `site_themes`
- **Owner**: `MOD-09` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Microsite design token theme presets with white-label capabilities.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = platform starter theme |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `palette_jsonb` | `JSONB` | NO | `'{}'` | — |
| `fonts_jsonb` | `JSONB` | NO | `'{}'` | — |
| `spacing_jsonb` | `JSONB` | NO | `'{}'` | — |
| `is_white_label_enabled` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_site_themes_scope_slug ((COALESCE(tenant_id, ZERO_UUID)), slug)`.

### 88. `event_sites`
- **Owner**: `MOD-09` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `SOFT`
- **Purpose**: Published event microsites bound to live events, themes, and optional verified custom domains (`BR-032`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `theme_id` | `UUID` | YES | `NULL` | `FK → site_themes(id) ON DELETE SET NULL` |
| `custom_domain_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, custom_domain_id) → tenant_domains ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | Partial `UQ(tenant_id, slug) WHERE deleted_at IS NULL` |
| `title` | `VARCHAR(160)` | NO | — | — |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`PUBLISHED`,`UNPUBLISHED`) |
| `seo_meta_jsonb` | `JSONB` | NO | `'{}'` | Title, desc, OG image, robots |
| `header_footer_jsonb` | `JSONB` | NO | `'{}'` | Nav links, logo, legal footer |
| `hide_platform_badge` | `BOOLEAN` | NO | `false` | Entitlement-gated (`BR-032`) |
| `published_snapshot_jsonb` | `JSONB` | YES | `NULL` | Frozen public payload for CDN |
| `published_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_event_sites_tenant_id (tenant_id, id)`, `uq_event_sites_tenant_slug_active (tenant_id, slug) WHERE deleted_at IS NULL`, `uq_event_sites_event (event_id) WHERE event_id IS NOT NULL AND deleted_at IS NULL`.
- **Indexes**: `idx_event_sites_domain (custom_domain_id) WHERE custom_domain_id IS NOT NULL`.

### 89. `site_pages`
- **Owner**: `MOD-09` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `event_sites`)
- **Purpose**: Individual microsite pages storing sanitized block trees (agenda, speakers, tickets, form embeds).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `site_id` | `UUID` | NO | — | Composite `FK(tenant_id, site_id) → event_sites ON DELETE CASCADE` |
| `path` | `VARCHAR(160)` | NO | `'/'` | Normalized route path |
| `title` | `VARCHAR(160)` | NO | — | — |
| `blocks_jsonb` | `JSONB` | NO | `'[]'` | Sanitized block AST |
| `seo_override_jsonb` | `JSONB` | NO | `'{}'` | — |
| `is_home` | `BOOLEAN` | NO | `false` | — |
| `sort_order` | `INTEGER` | NO | `0` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_site_pages_site_path (site_id, path)`, `uq_site_pages_home (site_id) WHERE is_home = true`.

### 90. `site_preview_tokens`
- **Owner**: `MOD-09` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH]` · **Deletion**: `TTL`
- **Purpose**: Signed expiring tokens granting read-only preview access to unpublished event site drafts.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `site_id` | `UUID` | NO | — | Composite `FK(tenant_id, site_id) → event_sites ON DELETE CASCADE` |
| `token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_site_preview_tokens_hash (token_hash)`.
- **Indexes**: `idx_site_preview_tokens_ttl (expires_at)`.

---

## 2.9 Domain 9 — Workflows, Automation & Human Approvals (`12` tables · `MOD-19`–`MOD-21`)

### 91. `workflows`
- **Owner**: `MOD-19` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[OPT-LOCK]` · **Deletion**: `SOFT`
- **Purpose**: Visual node-based DAG workflow definition header (`≤50` nodes, Kahn cycle-checked).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | Composite `FK(tenant_id, workspace_id) → workspaces ON DELETE RESTRICT` |
| `active_version_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, active_version_id) → workflow_versions ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`ACTIVE`,`PAUSED`,`ARCHIVED`) |
| `draft_dag_jsonb` | `JSONB` | NO | `'{}'` | Live editor DAG (`nodes[]`, `edges[]`) |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_workflows_tenant_id (tenant_id, id)`, `uq_workflows_ws_slug_active (tenant_id, workspace_id, slug) WHERE deleted_at IS NULL`.
- **Indexes**: `idx_workflows_ws_status (tenant_id, workspace_id, status)`.

### 92. `workflow_versions`
- **Owner**: `MOD-19` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE` (`RESTRICT`)
- **Purpose**: Frozen immutable workflow DAG snapshot; in-flight runs stay pinned to starting version.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_id) → workflows ON DELETE RESTRICT` |
| `version_number` | `INTEGER` | NO | — | `CHK > 0` |
| `dag_jsonb` | `JSONB` | NO | — | Frozen DAG |
| `dag_hash` | `CHAR(64)` | NO | — | SHA-256 digest |
| `published_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `published_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_wf_versions_tenant_id (tenant_id, id)`, `uq_wf_versions_num (workflow_id, version_number)`.

### 93. `workflow_triggers`
- **Owner**: `MOD-20` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Indexed active trigger subscriptions (domain events, IANA cron schedules, inbound webhooks).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_id) → workflows ON DELETE CASCADE` |
| `workflow_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_version_id) → workflow_versions ON DELETE CASCADE` |
| `trigger_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`DOMAIN_EVENT`,`CRON`,`INBOUND_WEBHOOK`,`MANUAL`) |
| `event_type` | `VARCHAR(80)` | YES | `NULL` | e.g., `form.submitted`, `ticket.issued` |
| `filter_ast_jsonb` | `JSONB` | NO | `'{}'` | Event payload filter AST |
| `cron_expr` | `VARCHAR(64)` | YES | `NULL` | Standard 5-field cron |
| `timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `webhook_path_token_hash` | `TEXT` | YES | `NULL` | Partial `UQ` when set |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_wf_triggers_hook_hash (webhook_path_token_hash) WHERE webhook_path_token_hash IS NOT NULL`.
- **Indexes**: `idx_wf_triggers_event_match (tenant_id, event_type) WHERE is_active = true AND trigger_type = 'DOMAIN_EVENT'`, `idx_wf_triggers_cron (is_active) WHERE trigger_type = 'CRON'`.

### 94. `workflow_actions`
- **Owner**: `MOD-20` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `workflow_versions`)
- **Purpose**: Normalized catalog of action and control-flow nodes inside a published workflow version.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_version_id) → workflow_versions ON DELETE CASCADE` |
| `node_key` | `VARCHAR(80)` | NO | — | — |
| `node_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`CONDITION`,`SWITCH`,`DELAY`,`SPLIT`,`JOIN`,`EMAIL`,`SMS`,`WA`,`HTTP`,`DOC`,`ESIGN`,`CRM`,`AI`,`APPROVAL`,`TICKET`,`TAG`) |
| `label` | `VARCHAR(160)` | NO | — | — |
| `config_sanitized_jsonb` | `JSONB` | NO | `'{}'` | Secret refs only (no raw tokens) |

- **Unique**: `uq_wf_actions_version_node (workflow_version_id, node_key)`.

### 95. `workflow_conditions`
- **Owner**: `MOD-20` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `workflow_versions`)
- **Purpose**: Declarative branching edge predicates between DAG nodes (zero `eval`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_version_id) → workflow_versions ON DELETE CASCADE` |
| `source_node_key` | `VARCHAR(80)` | NO | — | — |
| `target_node_key` | `VARCHAR(80)` | NO | — | — |
| `branch_label` | `VARCHAR(64)` | YES | `NULL` | e.g., `true`, `false`, `VIP` |
| `expression_ast_jsonb` | `JSONB` | NO | `'{}'` | Safe predicate AST |
| `priority` | `INTEGER` | NO | `0` | — |

- **Indexes**: `idx_wf_conditions_source (tenant_id, workflow_version_id, source_node_key, priority)`.

### 96. `workflow_runs`
- **Owner**: `MOD-19` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT` (retention archived after window)
- **Purpose**: Persistent runtime execution state of each triggered workflow instance with loop-depth breaker (`hop_depth <= 5`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_id) → workflows ON DELETE RESTRICT` |
| `workflow_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, workflow_version_id) → workflow_versions ON DELETE RESTRICT` |
| `idempotency_key` | `VARCHAR(128)` | NO | — | `UQ(tenant_id, idempotency_key)` |
| `trigger_event_id` | `UUID` | YES | `NULL` | Originating `outbox_events.event_id` |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | — |
| `hop_depth` | `SMALLINT` | NO | `0` | `CHK (hop_depth BETWEEN 0 AND 5)` (`ERR-050`) |
| `status` | `VARCHAR(24)` | NO | `'QUEUED'` | `CHK` IN (`QUEUED`,`RUNNING`,`WAITING_TIMER`,`WAITING_APPROVAL`,`COMPLETED`,`FAILED`,`CANCELLED`,`DLQ`) |
| `context_jsonb` | `JSONB` | NO | `'{}'` | Secret-scrubbed runtime variables |
| `error_summary` | `TEXT` | YES | `NULL` | — |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `completed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Unique**: `uq_wf_runs_tenant_id (tenant_id, id)`, `uq_wf_runs_tenant_idem (tenant_id, idempotency_key)`.
- **Indexes**: `idx_wf_runs_wf_status (tenant_id, workflow_id, status, started_at DESC)`, `idx_wf_runs_waiting (tenant_id, status) WHERE status IN ('WAITING_TIMER','WAITING_APPROVAL')`.

### 97. `workflow_execution_steps`
- **Owner**: `MOD-19` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PART]` · **Deletion**: `TTL` (90d hot partition detach)
- **Purpose**: High-volume per-node execution trace log partitioned monthly by `started_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, started_at)` |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_run_id` | `UUID` | NO | — | Logical ref → `workflow_runs(id)` |
| `node_key` | `VARCHAR(80)` | NO | — | — |
| `attempt_number` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `status` | `VARCHAR(20)` | NO | — | `CHK` IN (`RUNNING`,`COMPLETED`,`SKIPPED`,`RETRYING`,`FAILED`) |
| `input_redacted_jsonb` | `JSONB` | NO | `'{}'` | — |
| `output_redacted_jsonb` | `JSONB` | NO | `'{}'` | — |
| `error_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `duration_ms` | `INTEGER` | YES | `NULL` | `CHK >= 0` |
| `finished_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Indexes**: `idx_wf_steps_run (tenant_id, workflow_run_id, started_at)`.

### 98. `workflow_jobs`
- **Owner**: `MOD-20` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `workflow_runs`)
- **Purpose**: Persistent mirror of delayed/retryable BullMQ jobs ensuring crash/Redis-wipe recovery (`NFR-05`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workflow_run_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workflow_run_id) → workflow_runs ON DELETE CASCADE` |
| `bullmq_job_id` | `VARCHAR(160)` | NO | — | `UQ` |
| `queue_name` | `VARCHAR(64)` | NO | — | `q:workflows`, `q:notifications`, etc. |
| `job_type` | `VARCHAR(64)` | NO | — | — |
| `status` | `VARCHAR(16)` | NO | `'SCHEDULED'` | `CHK` IN (`SCHEDULED`,`ACTIVE`,`COMPLETED`,`RETRYING`,`FAILED`,`DLQ`) |
| `attempts` | `SMALLINT` | NO | `0` | — |
| `max_attempts` | `SMALLINT` | NO | `5` | — |
| `next_run_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `last_error` | `TEXT` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_wf_jobs_tenant_id (tenant_id, id)`, `uq_wf_jobs_bullmq_id (bullmq_job_id)`.
- **Indexes**: `idx_wf_jobs_schedule (status, next_run_at) WHERE status IN ('SCHEDULED','RETRYING')`.

### 99. `workflow_dlq_entries`
- **Owner**: `MOD-20` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (manual discard/replay)
- **Purpose**: Visible dead-letter queue for exhausted workflow/background jobs supporting operator replay.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workflow_run_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workflow_run_id) → workflow_runs ON DELETE SET NULL` |
| `workflow_job_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workflow_job_id) → workflow_jobs ON DELETE SET NULL` |
| `queue_name` | `VARCHAR(64)` | NO | — | — |
| `event_type` | `VARCHAR(80)` | NO | — | — |
| `payload_redacted_jsonb` | `JSONB` | NO | `'{}'` | — |
| `error_summary` | `TEXT` | NO | — | — |
| `status` | `VARCHAR(16)` | NO | `'OPEN'` | `CHK` IN (`OPEN`,`REPLAYED`,`DISCARDED`) |
| `replayed_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `replayed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_wf_dlq_open (tenant_id, status, created_at DESC) WHERE status = 'OPEN'`.

### 100. `approval_tasks`
- **Owner**: `MOD-21` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Human-in-the-loop approval tasks supporting single, sequential, any-one, all, and quorum voting (`APPROVAL-FR-001`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `workflow_run_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workflow_run_id) → workflow_runs ON DELETE RESTRICT` |
| `resource_type` | `VARCHAR(32)` | YES | `NULL` | e.g., `EVENT`,`EXPENSE`,`FORM_SUBM` |
| `resource_id` | `UUID` | YES | `NULL` | — |
| `requester_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `title` | `VARCHAR(200)` | NO | — | — |
| `approval_mode` | `VARCHAR(16)` | NO | `'SINGLE'` | `CHK` IN (`SINGLE`,`SEQUENTIAL`,`ANY_ONE`,`ALL`,`QUORUM`) |
| `quorum_count` | `SMALLINT` | YES | `NULL` | Required if `approval_mode='QUORUM'` |
| `block_self_approval` | `BOOLEAN` | NO | `true` | — |
| `eligible_principal_ids_jsonb` | `JSONB` | NO | `'[]'` | Eligible user/role/team IDs |
| `payload_snapshot_jsonb` | `JSONB` | NO | `'{}'` | Decision context snapshot |
| `status` | `VARCHAR(20)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`APPROVED`,`REJECTED`,`ESCALATED`,`EXPIRED`,`CANCELLED`) |
| `due_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | SLA escalation deadline |
| `resolved_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_approval_tasks_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_approval_tasks_pending_due (tenant_id, status, due_at) WHERE status = 'PENDING'`, `idx_approval_tasks_run (tenant_id, workflow_run_id) WHERE workflow_run_id IS NOT NULL`.

### 101. `approval_decisions`
- **Owner**: `MOD-21` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Append-only vote record enforcing one vote per voter per task.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `approval_task_id` | `UUID` | NO | — | Composite `FK(tenant_id, approval_task_id) → approval_tasks ON DELETE RESTRICT` |
| `voter_user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE RESTRICT` |
| `delegated_from_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `decision` | `VARCHAR(20)` | NO | — | `CHK` IN (`APPROVE`,`REJECT`,`REQUEST_CHANGES`) |
| `comment` | `TEXT` | YES | `NULL` | — |
| `step_up_mfa_verified` | `BOOLEAN` | NO | `false` | — |
| `decided_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_approval_decisions_vote (approval_task_id, voter_user_id)`.
- **Indexes**: `idx_approval_decisions_voter (tenant_id, voter_user_id, decided_at DESC)`.

### 102. `approval_delegations`
- **Owner**: `MOD-21` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Out-of-office approval forwarding rules preventing self-delegation.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `delegator_user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `delegate_user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE`, `CHK (delegator_user_id <> delegate_user_id)` |
| `scope_jsonb` | `JSONB` | NO | `'{}'` | Optional workspace/resource restriction |
| `starts_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `ends_at` | `TIMESTAMPTZ(3)` | NO | — | `CHK (ends_at > starts_at)` |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_approval_delegations_active (tenant_id, delegator_user_id, starts_at, ends_at) WHERE is_active = true`.

---

## 2.10 Domain 10 — Centralized AI Infrastructure & 8 Assistants (`17` tables · `MOD-22`–`MOD-24`)

### 103. `ai_provider_configs`
- **Owner**: `MOD-22` · **Scope**: `HYBRID` (`tenant_id NULL` = platform provider; UUID = Enterprise BYOK) · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Multi-provider AI gateway credentials (Gemini primary, OpenAI, Anthropic, Custom ZDR) with circuit-breaker state.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = platform key; `FK → tenants(id) ON DELETE CASCADE` |
| `provider_code` | `VARCHAR(32)` | NO | — | `CHK` IN (`GEMINI`,`OPENAI`,`ANTHROPIC`,`CUSTOM_ZDR`) |
| `env_name` | `VARCHAR(24)` | NO | `'production'` | — |
| `api_key_ciphertext` | `BYTEA` | NO | — | KMS envelope ciphertext |
| `kms_key_id` | `VARCHAR(255)` | NO | — | — |
| `encryption_version` | `SMALLINT` | NO | `1` | — |
| `endpoint_url` | `TEXT` | YES | `NULL` | Override for ZDR/VPC endpoints |
| `is_zdr` | `BOOLEAN` | NO | `false` | Zero data retention guarantee |
| `priority_order` | `SMALLINT` | NO | `10` | Lower = preferred failover rank |
| `circuit_state` | `VARCHAR(16)` | NO | `'CLOSED'` | `CHK` IN (`CLOSED`,`OPEN`,`HALF_OPEN`) |
| `is_enabled` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ai_providers_scope_code ((COALESCE(tenant_id, ZERO_UUID)), provider_code, env_name)`.

### 104. `ai_model_configs`
- **Owner**: `MOD-22` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Model tier routing (`FAST`/`BALANCED`/`REASONING`/`EMBEDDING`) and versioned `microusd` pricing rate card.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `provider_config_id` | `UUID` | NO | — | `FK → ai_provider_configs(id) ON DELETE RESTRICT` |
| `tier_class` | `VARCHAR(20)` | NO | — | `CHK` IN (`FAST`,`BALANCED`,`REASONING`,`EMBEDDING`) |
| `model_id` | `VARCHAR(120)` | NO | — | Exact provider model identifier |
| `display_name` | `VARCHAR(120)` | NO | — | — |
| `input_cost_per_1m_microusd` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `output_cost_per_1m_microusd` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `cached_cost_per_1m_microusd` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `max_output_tokens` | `INTEGER` | NO | `8192` | `CHK > 0` |
| `embedding_dim` | `INTEGER` | YES | `NULL` | Populated for `EMBEDDING` tier |
| `effective_from` | `TIMESTAMPTZ(3)` | NO | `now()` | Rate-card effective date |
| `is_active` | `BOOLEAN` | NO | `true` | — |

- **Unique**: `uq_ai_model_configs_tier_model (tier_class, model_id)`.

### 105. `ai_assistant_definitions`
- **Owner**: `MOD-23` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Registry for all 8 specialized assistants with explicit tool allowlists (zero mutating financial tools `BR-040`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = platform default assistant |
| `assistant_key` | `VARCHAR(48)` | NO | — | `EVENT_PLANNER`,`FORM_GEN`,`FORM_OPTIMIZER`,`WORKFLOW_GEN`,`REG_ASSISTANT`,`ATTENDEE_SUPPORT`,`BI_ANALYTICS`,`REPORTS_MARKETING` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `description` | `TEXT` | YES | `NULL` | — |
| `default_model_config_id` | `UUID` | NO | — | `FK → ai_model_configs(id) ON DELETE RESTRICT` |
| `allowed_tool_keys` | `TEXT[]` | NO | `'{}'` | Strict allowlist (`BR-040`) |
| `temperature` | `NUMERIC(3,2)` | NO | `0.30` | `CHK BETWEEN 0 AND 2` |
| `is_enabled` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ai_assistants_scope_key ((COALESCE(tenant_id, ZERO_UUID)), assistant_key)`.

### 106. `ai_prompt_versions`
- **Owner**: `MOD-22` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: SemVer prompt control with staging/prod promotion stages & eval pass-rate tracking (`AC-071`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | — |
| `assistant_id` | `UUID` | NO | — | `FK → ai_assistant_definitions(id) ON DELETE CASCADE` |
| `semver` | `VARCHAR(32)` | NO | — | e.g., `1.2.0` |
| `stage` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`STAGING`,`PROD`,`ARCHIVED`) |
| `system_prompt` | `TEXT` | NO | — | — |
| `input_schema_jsonb` | `JSONB` | NO | `'{}'` | JSON Schema validation |
| `output_schema_jsonb` | `JSONB` | NO | `'{}'` | Structured output contract |
| `eval_pass_rate` | `NUMERIC(5,2)` | YES | `NULL` | `0.00`–`100.00` |
| `promoted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ai_prompt_versions_semver (assistant_id, (COALESCE(tenant_id, ZERO_UUID)), semver)`.
- **Indexes**: `idx_ai_prompt_prod (assistant_id, tenant_id) WHERE stage = 'PROD'`.

### 107. `ai_tenant_configs`
- **Owner**: `MOD-22` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Per-tenant AI budget caps (`microusd`), PII redaction mode, ZDR enforcement, and BYOK opt-in.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `UQ`, `FK → tenants(id) ON DELETE CASCADE` |
| `monthly_budget_microusd` | `BIGINT` | NO | `50000000` | `$50.00` default (`CHK >= 0`) |
| `hard_stop_enabled` | `BOOLEAN` | NO | `true` | Blocks non-critical calls at cap |
| `pii_redaction_mode` | `VARCHAR(16)` | NO | `'STRICT'` | `CHK` IN (`STRICT`,`BALANCED`,`OFF_ZDR_ONLY`) |
| `is_zdr_only` | `BOOLEAN` | NO | `false` | Forces zero-data-retention models |
| `allowed_assistant_keys` | `TEXT[]` | NO | `'{}'` | Empty = plan default |
| `is_byok_enabled` | `BOOLEAN` | NO | `false` | Enterprise plan gate |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ai_tenant_configs_tenant (tenant_id)`.

### 108. `ai_knowledge_bases`
- **Owner**: `MOD-22` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` deletes documents & vector chunks)
- **Purpose**: Scoped RAG knowledge bases with explicit `PUBLIC_EVENT` vs `INTERNAL` visibility isolation.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `visibility_scope` | `VARCHAR(16)` | NO | `'INTERNAL'` | `CHK` IN (`PUBLIC_EVENT`,`INTERNAL`) |
| `embedding_model` | `VARCHAR(120)` | NO | `'text-embedding-004'` | Tracks active vector space (`UDM-09`) |
| `embedding_dim` | `INTEGER` | NO | `1536` | — |
| `status` | `VARCHAR(16)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`INDEXING`,`DISABLED`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ai_kb_tenant_id (tenant_id, id)`, `uq_ai_kb_ws_slug (tenant_id, workspace_id, slug)`.

### 109. `ai_kb_documents`
- **Owner**: `MOD-22` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` deletes `ai_kb_chunks` immediately `BR-041`)
- **Purpose**: Source documents ingested into RAG knowledge bases (uploads, synced events, FAQs, URLs).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `kb_id` | `UUID` | NO | — | Composite `FK(tenant_id, kb_id) → ai_knowledge_bases ON DELETE CASCADE` |
| `source_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, source_file_id) → file_objects ON DELETE SET NULL` |
| `title` | `VARCHAR(240)` | NO | — | — |
| `source_type` | `VARCHAR(20)` | NO | `'UPLOAD'` | `CHK` IN (`UPLOAD`,`EVENT_SYNC`,`URL`,`FAQ_MANUAL`) |
| `visibility_scope` | `VARCHAR(16)` | NO | `'INTERNAL'` | `CHK` IN (`PUBLIC_EVENT`,`INTERNAL`) |
| `checksum` | `CHAR(64)` | NO | — | SHA-256 dedupe/re-ingest trigger |
| `ingestion_status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`CHUNKING`,`READY`,`FAILED`) |
| `chunk_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `error_detail` | `VARCHAR(512)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_ai_kb_docs_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_ai_kb_docs_kb_status (tenant_id, kb_id, ingestion_status)`.

### 110. `ai_kb_chunks`
- **Owner**: `MOD-22` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (**atomic `CASCADE`** from `ai_kb_documents` — `BR-041`)
- **Purpose**: `pgvector` dense embeddings + `tsvector` hybrid BM25 chunks strictly isolated by `FORCE RLS` and `visibility_scope`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `kb_id` | `UUID` | NO | — | Composite `FK(tenant_id, kb_id) → ai_knowledge_bases ON DELETE CASCADE` |
| `document_id` | `UUID` | NO | — | Composite `FK(tenant_id, document_id) → ai_kb_documents ON DELETE CASCADE` |
| `chunk_index` | `INTEGER` | NO | — | `CHK >= 0` |
| `content_text` | `TEXT` | NO | — | Sanitized chunk text |
| `embedding` | `vector(1536)` | YES | `NULL` | `pgvector` cosine HNSW |
| `embedding_model` | `VARCHAR(120)` | NO | — | Prevents mixing vector spaces (`UDM-09`) |
| `tsv` | `TSVECTOR` | YES | `NULL` | Generated FTS vector for RRF hybrid search |
| `visibility_scope` | `VARCHAR(16)` | NO | `'INTERNAL'` | `CHK` IN (`PUBLIC_EVENT`,`INTERNAL`) |
| `token_count` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `metadata_jsonb` | `JSONB` | NO | `'{}'` | Source heading, page, citation URL |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ai_kb_chunks_doc_idx (document_id, chunk_index)`.
- **Indexes**: `hnsw_ai_kb_chunks_emb (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64)`, `gin_ai_kb_chunks_tsv (tsv)`, `idx_ai_kb_chunks_filter (tenant_id, kb_id, visibility_scope, embedding_model)`.

### 111. `ai_conversations`
- **Owner**: `MOD-23` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` / DSR erasure)
- **Purpose**: Persistent chat thread headers across Portal assistants, public Event Support widget, and PWA.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `assistant_id` | `UUID` | NO | — | `FK → ai_assistant_definitions(id) ON DELETE RESTRICT` |
| `user_id` | `UUID` | YES | `NULL` | `NULL` for anonymous public attendee widget |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE SET NULL` |
| `session_kind` | `VARCHAR(20)` | NO | `'PORTAL'` | `CHK` IN (`PORTAL`,`PUBLIC_WIDGET`,`PWA`) |
| `title` | `VARCHAR(200)` | YES | `NULL` | — |
| `status` | `VARCHAR(16)` | NO | `'OPEN'` | `CHK` IN (`OPEN`,`ESCALATED`,`CLOSED`) |
| `message_count` | `INTEGER` | NO | `0` | — |
| `last_message_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ai_conv_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_ai_conv_user_recent (tenant_id, user_id, last_message_at DESC)`, `idx_ai_conv_event (tenant_id, event_id, created_at DESC)`.

### 112. `ai_messages`
- **Owner**: `MOD-23` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII]` · **Deletion**: `HARD` (`CASCADE` from `ai_conversations`)
- **Purpose**: PII-redacted conversation turn history including RAG citations & tool invocation metadata.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `conversation_id` | `UUID` | NO | — | Composite `FK(tenant_id, conversation_id) → ai_conversations ON DELETE CASCADE` |
| `role` | `VARCHAR(16)` | NO | — | `CHK` IN (`USER`,`ASSISTANT`,`TOOL`) |
| `content_redacted` | `TEXT` | NO | — | Redacted prior to persistence |
| `citations_jsonb` | `JSONB` | NO | `'[]'` | Source chunk IDs & scores |
| `tool_calls_jsonb` | `JSONB` | NO | `'[]'` | Structured tool args/results |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_ai_messages_conv_time (tenant_id, conversation_id, created_at)`.

### 113. `ai_execution_logs`
- **Owner**: `MOD-22` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (90–180d hot partition detach)
- **Purpose**: Gateway latency, failover, PII redaction, and guardrail trace log partitioned monthly.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, created_at)` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `conversation_id` | `UUID` | YES | `NULL` | Logical ref |
| `prompt_version_id` | `UUID` | YES | `NULL` | Logical ref |
| `model_config_id` | `UUID` | YES | `NULL` | Logical ref |
| `provider_code` | `VARCHAR(32)` | NO | — | — |
| `model_id` | `VARCHAR(120)` | NO | — | — |
| `failover_from` | `VARCHAR(120)` | YES | `NULL` | — |
| `ttft_ms` | `INTEGER` | YES | `NULL` | Time to first token |
| `total_ms` | `INTEGER` | YES | `NULL` | — |
| `guardrail_status` | `VARCHAR(24)` | NO | `'PASS'` | `CHK` IN (`PASS`,`REDACTED`,`BLOCKED`) |
| `pii_redaction_count` | `INTEGER` | NO | `0` | — |
| `status` | `VARCHAR(16)` | NO | `'SUCCEEDED'` | `CHK` IN (`SUCCEEDED`,`FAILED`,`TIMEOUT`,`RATE_LIMITED`) |
| `error_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | — |

- **Indexes**: `idx_ai_exec_tenant_time (tenant_id, created_at DESC)`, `idx_ai_exec_status (status, created_at DESC) WHERE status <> 'SUCCEEDED'`.

### 114. `ai_usage_ledger`
- **Owner**: `MOD-22` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (18m hot PG → 7y billing archive)
- **Purpose**: Exact append-only token & `microusd` billing ledger reconciling `±1%` (`AC-072`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, created_at)` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `assistant_id` | `UUID` | YES | `NULL` | — |
| `model_config_id` | `UUID` | YES | `NULL` | — |
| `prompt_tokens` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `completion_tokens` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `cached_tokens` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `embedding_tokens` | `INTEGER` | NO | `0` | `CHK >= 0` |
| `cost_microusd` | `BIGINT` | NO | `0` | Exact micro-USD (`CHK >= 0`) |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `is_byok` | `BOOLEAN` | NO | `false` | Separates platform-billed vs BYOK usage |
| `execution_log_id` | `UUID` | YES | `NULL` | Logical ref |

- **Indexes**: `idx_ai_usage_tenant_month (tenant_id, created_at DESC)`, `idx_ai_usage_tenant_ws (tenant_id, workspace_id, created_at DESC)`.

### 115. `ai_eval_runs`
- **Owner**: `MOD-22` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Golden-set regression & groundedness evaluation gates blocking bad prompt/model promotions.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = CI platform eval |
| `prompt_version_id` | `UUID` | NO | — | `FK → ai_prompt_versions(id) ON DELETE CASCADE` |
| `model_config_id` | `UUID` | NO | — | `FK → ai_model_configs(id) ON DELETE RESTRICT` |
| `dataset_version` | `VARCHAR(64)` | NO | — | — |
| `total_cases` | `INTEGER` | NO | — | `CHK > 0` |
| `pass_rate` | `NUMERIC(5,2)` | NO | — | — |
| `groundedness_score` | `NUMERIC(5,2)` | YES | `NULL` | — |
| `schema_valid_rate` | `NUMERIC(5,2)` | YES | `NULL` | — |
| `is_passed_gate` | `BOOLEAN` | NO | `false` | — |
| `report_jsonb` | `JSONB` | NO | `'{}'` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 116. `ai_form_optimization_reports`
- **Owner**: `MOD-23` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `forms`)
- **Purpose**: Drop-off and conversion optimization suggestions generated for forms.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `form_id` | `UUID` | NO | — | Composite `FK(tenant_id, form_id) → forms ON DELETE CASCADE` |
| `baseline_conversion_rate` | `NUMERIC(5,2)` | YES | `NULL` | — |
| `findings_jsonb` | `JSONB` | NO | `'[]'` | Ranked recommendations + diff patch |
| `applied_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 117. `ai_support_escalations`
- **Owner**: `MOD-23` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Low-confidence Attendee Support Agent handoffs routed to human event staff.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | NO | — | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `conversation_id` | `UUID` | NO | — | Composite `FK(tenant_id, conversation_id) → ai_conversations ON DELETE CASCADE` |
| `reason` | `VARCHAR(160)` | NO | — | — |
| `confidence_score` | `NUMERIC(4,3)` | YES | `NULL` | `0.000`–`1.000` |
| `status` | `VARCHAR(16)` | NO | `'OPEN'` | `CHK` IN (`OPEN`,`ASSIGNED`,`RESOLVED`) |
| `assigned_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `resolved_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Indexes**: `idx_ai_escalations_open (tenant_id, event_id, status) WHERE status <> 'RESOLVED'`.

### 118. `ai_business_insights`
- **Owner**: `MOD-23` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Proactive anomaly, registration-pace, and sentiment insights backed by auditable query ASTs.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `insight_type` | `VARCHAR(32)` | NO | — | `ANOMALY`,`PACE`,`SENTIMENT`,`REVENUE` |
| `severity` | `VARCHAR(16)` | NO | `'INFO'` | `CHK` IN (`INFO`,`WARNING`,`CRITICAL`) |
| `title` | `VARCHAR(200)` | NO | — | — |
| `narrative` | `TEXT` | NO | — | — |
| `evidence_query_ast_jsonb` | `JSONB` | NO | `'{}'` | Reproducible BI query |
| `dismissed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_ai_insights_active (tenant_id, workspace_id, created_at DESC) WHERE dismissed_at IS NULL`.

### 119. `ai_content_drafts`
- **Owner**: `MOD-24` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: AI-generated marketing emails, agendas, event descriptions, and report summaries pending human approval.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE CASCADE` |
| `content_kind` | `VARCHAR(32)` | NO | — | `EMAIL`,`AGENDA`,`SOCIAL`,`REPORT_SUMMARY`,`DESCRIPTION` |
| `prompt_summary` | `VARCHAR(300)` | YES | `NULL` | — |
| `draft_text` | `TEXT` | NO | — | — |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`APPROVED`,`REJECTED`) |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

---

## 2.11 Domain 11 — Payments, Double-Entry Ledger, Invoicing & SaaS Billing (`22` tables · `MOD-25`–`MOD-29`)

### 120. `payment_accounts`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Tags**: `[KMS]` · **Deletion**: `RESTRICT`
- **Purpose**: Organizer merchant account connections (Stripe Connect, PayPal, Adyen). Zero raw PAN/CVV anywhere.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | — | `CHK` IN (`STRIPE`,`PAYPAL`,`ADYEN`) |
| `external_account_id` | `VARCHAR(160)` | NO | — | e.g., `acct_...` |
| `onboarding_status` | `VARCHAR(24)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`ACTIVE`,`RESTRICTED`,`DISABLED`) |
| `credentials_ciphertext` | `BYTEA` | YES | `NULL` | KMS encrypted tokens |
| `kms_key_id` | `VARCHAR(255)` | YES | `NULL` | — |
| `is_payouts_enabled` | `BOOLEAN` | NO | `false` | — |
| `is_default` | `BOOLEAN` | NO | `false` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_payment_accounts_tenant_id (tenant_id, id)`, `uq_payment_accounts_ext (tenant_id, provider, external_account_id)`, `uq_payment_accounts_default (tenant_id, provider) WHERE is_default = true`.

### 121. `payment_intents`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Provider-agnostic payment authorization/intent lifecycle covering both ticket commerce and SaaS billing.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `flow_scope` | `VARCHAR(20)` | NO | `'TENANT_COMMERCE'` | `CHK` IN (`TENANT_COMMERCE`,`SAAS_BILLING`) |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `subscription_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, subscription_id) → subscriptions ON DELETE RESTRICT` |
| `payment_account_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, payment_account_id) → payment_accounts ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | — | — |
| `provider_intent_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `idempotency_key` | `VARCHAR(128)` | NO | — | — |
| `amount_minor` | `BIGINT` | NO | — | `CHK > 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `status` | `VARCHAR(24)` | NO | `'CREATED'` | `CHK` IN (`CREATED`,`REQUIRES_ACTION`,`PROCESSING`,`SUCCEEDED`,`FAILED`,`CANCELLED`) |
| `client_secret_hash` | `TEXT` | YES | `NULL` | Hash only |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_payment_intents_tenant_id (tenant_id, id)`, `uq_payment_intents_idem (tenant_id, idempotency_key)`, `uq_payment_intents_provider (provider, provider_intent_id) WHERE provider_intent_id IS NOT NULL`.
- **Indexes**: `idx_payment_intents_order (tenant_id, order_id) WHERE order_id IS NOT NULL`.

### 122. `payment_attempts`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Individual gateway charge attempts (brand + last4 only — **zero PAN/CVV `SEC-07`**).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `payment_intent_id` | `UUID` | NO | — | Composite `FK(tenant_id, payment_intent_id) → payment_intents ON DELETE RESTRICT` |
| `attempt_number` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `provider_attempt_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `payment_method_brand` | `VARCHAR(32)` | YES | `NULL` | e.g., `visa`, `mastercard` |
| `last4` | `CHAR(4)` | YES | `NULL` | Last 4 digits only |
| `decline_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `status` | `VARCHAR(24)` | NO | — | `CHK` IN (`PENDING`,`SUCCEEDED`,`FAILED`,`REQUIRES_3DS`) |
| `attempted_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_payment_attempts_num (payment_intent_id, attempt_number)`.

### 123. `payment_transactions`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Finalized money movement ledger rows tracking processor fees and cumulative refunds.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `payment_intent_id` | `UUID` | NO | — | Composite `FK(tenant_id, payment_intent_id) → payment_intents ON DELETE RESTRICT` |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | — | — |
| `provider_txn_id` | `VARCHAR(160)` | NO | — | — |
| `txn_type` | `VARCHAR(20)` | NO | `'CHARGE'` | `CHK` IN (`CHARGE`,`CAPTURE`,`REFUND`,`CHARGEBACK`,`PAYOUT`) |
| `gross_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `processor_fee_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `platform_fee_minor` | `BIGINT` | NO | `0` | `0` for paid tickets (`CON-04`) |
| `net_minor` | `BIGINT` | NO | — | — |
| `refunded_minor` | `BIGINT` | NO | `0` | `CHK (refunded_minor >= 0 AND refunded_minor <= gross_minor)` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `settled_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_payment_txns_tenant_id (tenant_id, id)`, `uq_payment_txns_provider (provider, provider_txn_id)`.
- **Indexes**: `idx_payment_txns_order (tenant_id, order_id)`, `idx_payment_txns_settled (tenant_id, settled_at DESC)`.

### 124. `payment_webhook_events`
- **Owner**: `MOD-25` · **Scope**: `HYBRID` (tenant resolved post-verify) · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Deduplicated raw webhook intake table guaranteeing idempotent finality (`PAYMENT-FR-003`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | Resolved after lookup |
| `provider` | `VARCHAR(24)` | NO | — | — |
| `provider_event_id` | `VARCHAR(160)` | NO | — | `UQ(provider, provider_event_id)` |
| `event_type` | `VARCHAR(100)` | NO | — | — |
| `is_signature_verified` | `BOOLEAN` | NO | `false` | Reject unverified |
| `payload_jsonb` | `JSONB` | NO | — | `≤256 KB` |
| `processing_status` | `VARCHAR(20)` | NO | `'RECEIVED'` | `CHK` IN (`RECEIVED`,`QUEUED`,`PROCESSED`,`FAILED`,`IGNORED`) |
| `attempts` | `SMALLINT` | NO | `0` | — |
| `error_detail` | `TEXT` | YES | `NULL` | — |
| `received_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `processed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Unique**: `uq_pay_webhooks_provider_evt (provider, provider_event_id)`.
- **Indexes**: `idx_pay_webhooks_pending (processing_status, received_at) WHERE processing_status IN ('RECEIVED','FAILED')`.

### 125. `refunds`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Full and partial refunds guarded by `SUM(refunds) <= captured` (`ERR-066`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `payment_transaction_id` | `UUID` | NO | — | Composite `FK(tenant_id, payment_transaction_id) → payment_transactions ON DELETE RESTRICT` |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | — | — |
| `provider_refund_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `idempotency_key` | `VARCHAR(128)` | NO | — | — |
| `amount_minor` | `BIGINT` | NO | — | `CHK > 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `reason` | `VARCHAR(255)` | YES | `NULL` | — |
| `status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`SUCCEEDED`,`FAILED`,`CANCELLED`) |
| `requested_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_refunds_tenant_id (tenant_id, id)`, `uq_refunds_idem (tenant_id, idempotency_key)`, `uq_refunds_provider (provider, provider_refund_id) WHERE provider_refund_id IS NOT NULL`.
- **Indexes**: `idx_refunds_txn (tenant_id, payment_transaction_id)`.

### 126. `ledger_accounts`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Per-tenant double-entry Chart of Accounts (`CASH_CLEARING`, `TICKET_REVENUE`, `TAX_PAYABLE`, `PROCESSOR_FEES`, `REFUNDS_CONTRA`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `code` | `VARCHAR(48)` | NO | — | — |
| `name` | `VARCHAR(120)` | NO | — | — |
| `account_type` | `VARCHAR(16)` | NO | — | `CHK` IN (`ASSET`,`LIABILITY`,`EQUITY`,`REVENUE`,`EXPENSE`) |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `is_system` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ledger_accounts_tenant_id (tenant_id, id)`, `uq_ledger_accounts_code_curr (tenant_id, code, currency_code)`.

### 127. `ledger_journals`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE` post-`POSTED`
- **Purpose**: Double-entry journal headers; balanced `SUM(DR) = SUM(CR)` verified by deferred trigger at `COMMIT` (`ERR-068`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `journal_number` | `VARCHAR(48)` | NO | — | Gapless per tenant |
| `idempotency_key` | `VARCHAR(128)` | NO | — | — |
| `source_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`ORDER`,`REFUND`,`FEE`,`PAYOUT`,`CHARGEBACK`,`ADJUSTMENT`) |
| `source_id` | `UUID` | YES | `NULL` | — |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `description` | `VARCHAR(300)` | YES | `NULL` | — |
| `reversal_of_journal_id` | `UUID` | YES | `NULL` | Self `FK(tenant_id, reversal_of_journal_id) → ledger_journals ON DELETE RESTRICT` |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`POSTED`,`REVERSED`) |
| `posted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_ledger_journals_tenant_id (tenant_id, id)`, `uq_ledger_journals_num (tenant_id, journal_number)`, `uq_ledger_journals_idem (tenant_id, idempotency_key)`.
- **Indexes**: `idx_ledger_journals_source (tenant_id, source_type, source_id)`.

### 128. `ledger_postings`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Individual immutable debit/credit postings (`ADR-007`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `journal_id` | `UUID` | NO | — | Composite `FK(tenant_id, journal_id) → ledger_journals ON DELETE RESTRICT` |
| `account_id` | `UUID` | NO | — | Composite `FK(tenant_id, account_id) → ledger_accounts ON DELETE RESTRICT` |
| `debit_minor` | `BIGINT` | NO | `0` | `CHK ((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0))` |
| `credit_minor` | `BIGINT` | NO | `0` | Mutually exclusive positive integer minor units |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `memo` | `VARCHAR(255)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_ledger_postings_journal (tenant_id, journal_id)`, `idx_ledger_postings_account_time (tenant_id, account_id, created_at DESC)`.

### 129. `tenant_sequences`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Gapless statutory counter locked `FOR UPDATE` per tenant/series/fiscal year (`INV-2027-00001`, `CN-2027-00001`, `UDM-10`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `series_key` | `VARCHAR(32)` | NO | — | e.g., `INV`, `CN`, `ORD`, `JRN` |
| `fiscal_year` | `SMALLINT` | NO | — | e.g., `2027` |
| `last_value` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_tenant_sequences_key (tenant_id, series_key, fiscal_year)`.

### 130. `invoices`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE` post-`ISSUED` (7–10y statutory WORM)
- **Purpose**: Tenant event-commerce invoices issued to ticket buyers (strictly separated from SaaS `billing_invoices`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `journal_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, journal_id) → ledger_journals ON DELETE RESTRICT` |
| `pdf_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, pdf_file_id) → file_objects ON DELETE RESTRICT` |
| `invoice_number` | `VARCHAR(48)` | NO | — | Gapless per tenant |
| `invoice_kind` | `VARCHAR(20)` | NO | `'TENANT_ORDER'` | `CHK` IN (`TENANT_ORDER`,`SPONSOR`,`MANUAL`) |
| `status` | `VARCHAR(16)` | NO | `'ISSUED'` | `CHK` IN (`ISSUED`,`PAID`,`VOID`) |
| `subtotal_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `tax_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `total_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `snapshot_jsonb` | `JSONB` | NO | — | Frozen buyer/seller/line-items |
| `issued_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_invoices_tenant_id (tenant_id, id)`, `uq_invoices_tenant_num (tenant_id, invoice_number)`.
- **Indexes**: `idx_invoices_order (tenant_id, order_id) WHERE order_id IS NOT NULL`.

### 131. `credit_notes`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Sequential adjustment/credit note documents countering issued tenant invoices.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `invoice_id` | `UUID` | NO | — | Composite `FK(tenant_id, invoice_id) → invoices ON DELETE RESTRICT` |
| `refund_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, refund_id) → refunds ON DELETE RESTRICT` |
| `pdf_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, pdf_file_id) → file_objects ON DELETE RESTRICT` |
| `credit_note_number` | `VARCHAR(48)` | NO | — | Gapless per tenant |
| `amount_minor` | `BIGINT` | NO | — | `CHK > 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `reason` | `VARCHAR(255)` | YES | `NULL` | — |
| `issued_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_credit_notes_num (tenant_id, credit_note_number)`.
- **Indexes**: `idx_credit_notes_invoice (tenant_id, invoice_id)`.

### 132. `tax_records`
- **Owner**: `MOD-27` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Jurisdiction tax evidence snapshots (VAT/GST/sales tax rates, validated tax IDs).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `order_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, order_id) → orders ON DELETE RESTRICT` |
| `invoice_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, invoice_id) → invoices ON DELETE RESTRICT` |
| `provider` | `VARCHAR(32)` | NO | `'INTERNAL'` | e.g., `STRIPE_TAX`, `AVALARA`, `INTERNAL` |
| `country_code` | `CHAR(2)` | NO | — | ISO-3166-1 |
| `region_code` | `VARCHAR(16)` | YES | `NULL` | State/province |
| `tax_rate_bps` | `INTEGER` | NO | `0` | Basis points (`CHK >= 0`) |
| `taxable_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `tax_amount_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `is_tax_id_validated` | `BOOLEAN` | NO | `false` | Reverse-charge VAT evidence |
| `recorded_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_tax_records_order (tenant_id, order_id)`, `idx_tax_records_jurisdiction (tenant_id, country_code, recorded_at DESC)`.

### 133. `reconciliation_runs`
- **Owner**: `MOD-25` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Nightly payment processor settlement vs internal ledger reconciliation diffs.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `payment_account_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, payment_account_id) → payment_accounts ON DELETE RESTRICT` |
| `period_start` | `TIMESTAMPTZ(3)` | NO | — | — |
| `period_end` | `TIMESTAMPTZ(3)` | NO | — | `CHK (period_end > period_start)` |
| `matched_count` | `INTEGER` | NO | `0` | — |
| `mismatch_count` | `INTEGER` | NO | `0` | — |
| `diff_minor` | `BIGINT` | NO | `0` | — |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `status` | `VARCHAR(16)` | NO | `'COMPLETED'` | `CHK` IN (`RUNNING`,`COMPLETED`,`FAILED`,`ALERTED`) |
| `report_jsonb` | `JSONB` | NO | `'{}'` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 134. `plans`
- **Owner**: `MOD-28` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: SaaS pricing plan catalog (`FREE`, `STARTER`, `PRO`, `TEAM`, `AGENCY`, `ENTERPRISE`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `code` | `VARCHAR(32)` | NO | — | `UQ` |
| `name` | `VARCHAR(80)` | NO | — | — |
| `monthly_price_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `annual_price_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `entitlements_jsonb` | `JSONB` | NO | `'{}'` | Feature & quota defaults |
| `is_public` | `BOOLEAN` | NO | `true` | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `sort_order` | `SMALLINT` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_plans_code (code)`.

### 135. `feature_definitions`
- **Owner**: `MOD-28` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Canonical registry of SaaS feature flag & quota metric keys.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `key` | `VARCHAR(128)` | NO | — | `PK` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `value_type` | `VARCHAR(16)` | NO | `'BOOLEAN'` | `CHK` IN (`BOOLEAN`,`INTEGER`,`METER`) |
| `unit` | `VARCHAR(32)` | YES | `NULL` | e.g., `seats`, `bytes`, `tokens` |
| `description` | `VARCHAR(255)` | YES | `NULL` | — |

### 136. `subscriptions`
- **Owner**: `MOD-28` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Tenant SaaS subscription state synchronized with Stripe Billing (or Enterprise contract).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `plan_id` | `UUID` | NO | — | `FK → plans(id) ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | `'STRIPE'` | — |
| `provider_subscription_id` | `VARCHAR(160)` | YES | `NULL` | Partial `UQ` |
| `status` | `VARCHAR(20)` | NO | `'TRIALING'` | `CHK` IN (`TRIALING`,`ACTIVE`,`PAST_DUE`,`CANCELED`,`UNPAID`) |
| `billing_interval` | `VARCHAR(12)` | NO | `'MONTHLY'` | `CHK` IN (`MONTHLY`,`ANNUAL`,`CUSTOM`) |
| `current_period_start` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `current_period_end` | `TIMESTAMPTZ(3)` | NO | — | — |
| `trial_ends_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `cancel_at_period_end` | `BOOLEAN` | NO | `false` | — |
| `canceled_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_subscriptions_tenant_id (tenant_id, id)`, `uq_subscriptions_provider_id (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL`.
- **Indexes**: `idx_subscriptions_tenant_status (tenant_id, status)`.

### 137. `subscription_items`
- **Owner**: `MOD-28` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `subscriptions`)
- **Purpose**: Base plan seat packs and metered/flat add-on line items on a subscription.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `subscription_id` | `UUID` | NO | — | Composite `FK(tenant_id, subscription_id) → subscriptions ON DELETE CASCADE` |
| `item_code` | `VARCHAR(64)` | NO | — | — |
| `quantity` | `INTEGER` | NO | `1` | `CHK >= 0` |
| `unit_amount_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |

- **Unique**: `uq_subscription_items_code (subscription_id, item_code)`.

### 138. `usage_meter_events`
- **Owner**: `MOD-29` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (monthly partition detach post-18m)
- **Purpose**: Append-only SaaS billable consumption events partitioned monthly by `occurred_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, occurred_at)` |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `subscription_id` | `UUID` | YES | `NULL` | Logical ref |
| `metric_key` | `VARCHAR(64)` | NO | — | e.g., `sms_sent`, `ai_tokens`, `submissions` |
| `quantity` | `BIGINT` | NO | — | `CHK > 0` |
| `source_module` | `VARCHAR(32)` | NO | — | — |
| `idempotency_key` | `VARCHAR(128)` | NO | — | — |

- **Unique**: `uq_usage_meter_idem (tenant_id, idempotency_key, occurred_at)`.
- **Indexes**: `idx_usage_meter_tenant_metric (tenant_id, metric_key, occurred_at DESC)`.

### 139. `billing_invoices`
- **Owner**: `MOD-29` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: SaaS platform subscription invoices issued *to* tenants (distinct from organizer ticket `invoices`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `subscription_id` | `UUID` | NO | — | Composite `FK(tenant_id, subscription_id) → subscriptions ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | `'STRIPE'` | — |
| `provider_invoice_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `invoice_number` | `VARCHAR(64)` | YES | `NULL` | — |
| `status` | `VARCHAR(20)` | NO | `'OPEN'` | `CHK` IN (`DRAFT`,`OPEN`,`PAID`,`UNCOLLECTIBLE`,`VOID`) |
| `amount_due_minor` | `BIGINT` | NO | — | `CHK >= 0` |
| `amount_paid_minor` | `BIGINT` | NO | `0` | `CHK >= 0` |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `hosted_url` | `TEXT` | YES | `NULL` | — |
| `due_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `paid_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_billing_invoices_tenant_id (tenant_id, id)`, `uq_billing_invoices_provider (provider, provider_invoice_id) WHERE provider_invoice_id IS NOT NULL`.
- **Indexes**: `idx_billing_invoices_tenant_time (tenant_id, created_at DESC)`.

### 140. `billing_transactions`
- **Owner**: `MOD-29` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: SaaS subscription charges, refunds, and proration ledger rows.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `billing_invoice_id` | `UUID` | NO | — | Composite `FK(tenant_id, billing_invoice_id) → billing_invoices ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | `'STRIPE'` | — |
| `provider_txn_id` | `VARCHAR(160)` | NO | — | — |
| `txn_type` | `VARCHAR(20)` | NO | `'CHARGE'` | `CHK` IN (`CHARGE`,`REFUND`,`PRORATION`,`CREDIT`) |
| `amount_minor` | `BIGINT` | NO | — | — |
| `currency_code` | `CHAR(3)` | NO | `'USD'` | — |
| `status` | `VARCHAR(16)` | NO | `'SUCCEEDED'` | `CHK` IN (`PENDING`,`SUCCEEDED`,`FAILED`) |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_billing_txns_provider (provider, provider_txn_id)`.

### 141. `dunning_attempts`
- **Owner**: `MOD-29` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `billing_invoices`)
- **Purpose**: Automated past-due retry & grace-period escalation schedule (`BR-006`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `billing_invoice_id` | `UUID` | NO | — | Composite `FK(tenant_id, billing_invoice_id) → billing_invoices ON DELETE CASCADE` |
| `attempt_number` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `status` | `VARCHAR(16)` | NO | `'SCHEDULED'` | `CHK` IN (`SCHEDULED`,`SENT`,`SUCCEEDED`,`FAILED`,`EXHAUSTED`) |
| `failure_reason` | `VARCHAR(255)` | YES | `NULL` | — |
| `next_retry_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `attempted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_dunning_due (next_retry_at) WHERE status = 'SCHEDULED'`.

---

## 2.12 Domain 12 — Documents, E-Signatures, CRM, Communications & Integrations (`27` tables · `MOD-30`–`MOD-37`)

### 12A — Documents & Electronic Signatures (`6` tables · `MOD-30`, `MOD-31`)

### 142. `doc_templates`
- **Owner**: `MOD-30` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Dynamic PDF/HTML document template headers (contracts, waivers, certificates, invoices, badges, reports).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | NO | — | — |
| `active_version_id` | `UUID` | YES | `NULL` | Deferred `FK(tenant_id, active_version_id) → doc_template_versions ON DELETE SET NULL` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `doc_type` | `VARCHAR(24)` | NO | `'CONTRACT'` | `CHK` IN (`CONTRACT`,`WAIVER`,`CERTIFICATE`,`INVOICE`,`BADGE`,`REPORT`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_doc_templates_tenant_id (tenant_id, id)`, `uq_doc_templates_ws_slug (tenant_id, workspace_id, slug)`.

### 143. `doc_template_versions`
- **Owner**: `MOD-30` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE` (`RESTRICT`)
- **Purpose**: Frozen sanitized HTML/Tiptap template markup and merge-token schema.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `template_id` | `UUID` | NO | — | Composite `FK(tenant_id, template_id) → doc_templates ON DELETE RESTRICT` |
| `version_number` | `INTEGER` | NO | — | `CHK > 0` |
| `html_sanitized` | `TEXT` | NO | — | — |
| `merge_tokens` | `TEXT[]` | NO | `'{}'` | e.g., `attendee.full_name` |
| `css_styles` | `TEXT` | YES | `NULL` | — |
| `page_size` | `VARCHAR(16)` | NO | `'LETTER'` | `CHK` IN (`LETTER`,`A4`,`CUSTOM`) |
| `published_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_doc_tpl_versions_tenant_id (tenant_id, id)`, `uq_doc_tpl_versions_num (template_id, version_number)`.

### 144. `generated_docs`
- **Owner**: `MOD-30` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Rendered PDF documents pinned to exact template version and SHA-256 content hash.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `template_version_id` | `UUID` | NO | — | Composite `FK(tenant_id, template_version_id) → doc_template_versions ON DELETE RESTRICT` |
| `file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, file_id) → file_objects ON DELETE RESTRICT` |
| `source_entity_type` | `VARCHAR(32)` | NO | — | `EVENT`,`ATTENDEE`,`ORDER`,`QUIZ`,`SUBMISSION` |
| `source_entity_id` | `UUID` | NO | — | — |
| `render_status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`RENDERED`,`FAILED`) |
| `sha256_hash` | `CHAR(64)` | YES | `NULL` | PDF digest |
| `error_detail` | `VARCHAR(255)` | YES | `NULL` | — |
| `rendered_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_generated_docs_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_generated_docs_source (tenant_id, source_entity_type, source_entity_id)`.

### 145. `esign_envelopes`
- **Owner**: `MOD-31` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT` (7–10y statutory WORM)
- **Purpose**: Electronic signature envelope lifecycle supporting native and external providers (DocuSign / Dropbox Sign).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `document_id` | `UUID` | NO | — | Composite `FK(tenant_id, document_id) → generated_docs ON DELETE RESTRICT` |
| `sealed_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, sealed_file_id) → file_objects ON DELETE RESTRICT` |
| `provider` | `VARCHAR(24)` | NO | `'NATIVE'` | `CHK` IN (`NATIVE`,`DOCUSIGN`,`DROPBOX_SIGN`) |
| `external_envelope_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `routing_mode` | `VARCHAR(16)` | NO | `'SEQUENTIAL'` | `CHK` IN (`SEQUENTIAL`,`PARALLEL`) |
| `status` | `VARCHAR(20)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`SENT`,`IN_PROGRESS`,`COMPLETED`,`DECLINED`,`VOIDED`,`EXPIRED`) |
| `sealed_sha256` | `CHAR(64)` | YES | `NULL` | Tamper-evident sealed PDF hash |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `completed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_esign_envelopes_tenant_id (tenant_id, id)`, `uq_esign_envelopes_ext (provider, external_envelope_id) WHERE external_envelope_id IS NOT NULL`.
- **Indexes**: `idx_esign_envelopes_status (tenant_id, status, expires_at)`.

### 146. `esign_signers`
- **Owner**: `MOD-31` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[PII][HASH]` · **Deletion**: `HARD` (`CASCADE` from draft envelope; preserved once sealed)
- **Purpose**: Individual signers routed sequentially/parallel with hashed signing access tokens.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `envelope_id` | `UUID` | NO | — | Composite `FK(tenant_id, envelope_id) → esign_envelopes ON DELETE CASCADE` |
| `routing_order` | `SMALLINT` | NO | `1` | `CHK >= 1` |
| `full_name` | `VARCHAR(160)` | NO | — | — |
| `email_normalized` | `CITEXT` | NO | — | — |
| `role_label` | `VARCHAR(64)` | NO | `'SIGNER'` | — |
| `access_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`VIEWED`,`SIGNED`,`DECLINED`) |
| `signature_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, signature_file_id) → file_objects ON DELETE SET NULL` |
| `consent_accepted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | ESIGN/UETA electronic disclosure consent |
| `signed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Unique**: `uq_esign_signers_tenant_id (tenant_id, id)`, `uq_esign_signers_token_hash (access_token_hash)`.
- **Indexes**: `idx_esign_signers_envelope (tenant_id, envelope_id, routing_order)`.

### 147. `esign_audit_events`
- **Owner**: `MOD-31` · **Scope**: `WORKSPACE-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Hash-chained non-repudiation completion certificate event ledger (`ESIGN-FR-003`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `envelope_id` | `UUID` | NO | — | Composite `FK(tenant_id, envelope_id) → esign_envelopes ON DELETE RESTRICT` |
| `signer_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, signer_id) → esign_signers ON DELETE SET NULL` |
| `event_type` | `VARCHAR(32)` | NO | — | `CREATED`,`SENT`,`VIEWED`,`CONSENTED`,`SIGNED`,`SEALED`,`DECLINED`,`VOIDED` |
| `ip_address` | `INET` | YES | `NULL` | Statutory evidentiary IP |
| `user_agent` | `VARCHAR(512)` | YES | `NULL` | — |
| `doc_sha256` | `CHAR(64)` | NO | — | — |
| `prev_hash` | `CHAR(64)` | NO | — | Genesis zeroes or prior entry hash |
| `entry_hash` | `CHAR(64)` | NO | — | SHA-256 chain hash |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_esign_audit_envelope_time (tenant_id, envelope_id, occurred_at)`.

---

### 12B — CRM & Omnichannel Communications (`12` tables · `MOD-32`–`MOD-34`)

### 148. `crm_companies`
- **Owner**: `MOD-32` · **Scope**: `TENANT-RLS` · **Deletion**: `SOFT`
- **Purpose**: Unified tenant company/sponsor/account directory.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(200)` | NO | — | — |
| `domain` | `CITEXT` | YES | `NULL` | Partial `UQ(tenant_id, domain) WHERE deleted_at IS NULL` |
| `industry` | `VARCHAR(80)` | YES | `NULL` | — |
| `size_tier` | `VARCHAR(32)` | YES | `NULL` | e.g., `SMB`,`MID_MARKET`,`ENTERPRISE` |
| `website_url` | `TEXT` | YES | `NULL` | — |
| `custom_fields_jsonb` | `JSONB` | NO | `'{}'` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_crm_companies_tenant_id (tenant_id, id)`, `uq_crm_companies_domain_active (tenant_id, domain) WHERE domain IS NOT NULL AND deleted_at IS NULL`.
- **Indexes**: `gin_crm_companies_name_trgm (name gin_trgm_ops)`.

### 149. `crm_contacts`
- **Owner**: `MOD-32` · **Scope**: `TENANT-RLS` · **Tags**: `[PII][OPT-LOCK]` · **Deletion**: `SOFT` (DSR anonymizes PII)
- **Purpose**: Authoritative unified person graph across registrations, forms, attendees, speakers, and campaigns.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `company_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, company_id) → crm_companies ON DELETE SET NULL` |
| `email_normalized` | `CITEXT` | NO | — | Partial `UQ(tenant_id, email_normalized) WHERE deleted_at IS NULL` |
| `first_name` | `VARCHAR(100)` | NO | `''` | — |
| `last_name` | `VARCHAR(100)` | NO | `''` | — |
| `phone_e164` | `VARCHAR(24)` | YES | `NULL` | — |
| `job_title` | `VARCHAR(140)` | YES | `NULL` | — |
| `tags` | `TEXT[]` | NO | `'{}'` | — |
| `custom_fields_jsonb` | `JSONB` | NO | `'{}'` | — |
| `search_tsv` | `TSVECTOR` | YES | `NULL` | Generated FTS vector |
| `lock_version` | `INTEGER` | NO | `1` | Optimistic lock |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |
| `deleted_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | Soft delete |

- **Unique**: `uq_crm_contacts_tenant_id (tenant_id, id)`, `uq_crm_contacts_email_active (tenant_id, email_normalized) WHERE deleted_at IS NULL`.
- **Indexes**: `idx_crm_contacts_company (tenant_id, company_id) WHERE company_id IS NOT NULL`, `gin_crm_contacts_tsv (search_tsv)`, `gin_crm_contacts_email_trgm (email_normalized gin_trgm_ops)`, `gin_crm_contacts_name_trgm ((first_name || ' ' || last_name) gin_trgm_ops)`, `gin_crm_contacts_tags (tags)`.

### 150. `crm_segments`
- **Owner**: `MOD-32` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Dynamic behavioral/attribute CRM contact segments powering campaigns & exports.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(140)` | NO | — | — |
| `filter_ast_jsonb` | `JSONB` | NO | `'{}'` | Safe predicate AST |
| `cached_count` | `INTEGER` | NO | `0` | — |
| `refreshed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_crm_segments_tenant_id (tenant_id, id)`, `uq_crm_segments_slug (tenant_id, slug)`.

### 151. `consent_records`
- **Owner**: `MOD-32` / `MOD-43` · **Scope**: `TENANT-RLS` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Append-only legal opt-in/opt-out ledger satisfying GDPR/CCPA/TCPA consent proof.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `contact_id` | `UUID` | NO | — | Composite `FK(tenant_id, contact_id) → crm_contacts ON DELETE RESTRICT` |
| `channel` | `VARCHAR(24)` | NO | — | `CHK` IN (`EMAIL`,`SMS`,`WHATSAPP`,`MARKETING`,`DATA_PROCESSING`) |
| `action` | `VARCHAR(16)` | NO | — | `CHK` IN (`GRANTED`,`REVOKED`) |
| `source_type` | `VARCHAR(32)` | NO | — | e.g., `FORM`,`CHECKOUT`,`PREF_CENTER`,`ADMIN`,`SMS_STOP` |
| `source_ref_id` | `UUID` | YES | `NULL` | — |
| `source_ip_hash` | `TEXT` | YES | `NULL` | — |
| `policy_version` | `VARCHAR(32)` | NO | `'1.0'` | — |
| `recorded_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_consent_records_contact_channel (tenant_id, contact_id, channel, recorded_at DESC)`.

### 152. `communication_preferences`
- **Owner**: `MOD-34` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `crm_contacts`)
- **Purpose**: Materialized 1:1 current effective omnichannel opt-in preferences (updated strictly alongside `consent_records`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `contact_id` | `UUID` | NO | — | Composite `FK(tenant_id, contact_id) → crm_contacts ON DELETE CASCADE` |
| `email_marketing` | `BOOLEAN` | NO | `false` | — |
| `sms_enabled` | `BOOLEAN` | NO | `false` | — |
| `whatsapp_enabled` | `BOOLEAN` | NO | `false` | — |
| `event_reminders` | `BOOLEAN` | NO | `true` | Transactional event updates |
| `preferred_locale` | `VARCHAR(16)` | NO | `'en-US'` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_comm_prefs_tenant_contact (tenant_id, contact_id)`.

### 153. `message_templates`
- **Owner**: `MOD-33` / `MOD-34` · **Scope**: `HYBRID` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Unified Email/SMS/WhatsApp/In-App/Push templates (including pre-approved Meta WA template IDs).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` = starter template |
| `channel` | `VARCHAR(16)` | NO | `'EMAIL'` | `CHK` IN (`EMAIL`,`SMS`,`WHATSAPP`,`IN_APP`,`PUSH`) |
| `slug` | `CITEXT` | NO | — | — |
| `name` | `VARCHAR(140)` | NO | — | — |
| `subject` | `VARCHAR(240)` | YES | `NULL` | Email/push title |
| `body_sanitized` | `TEXT` | NO | — | — |
| `provider_template_id` | `VARCHAR(160)` | YES | `NULL` | WhatsApp approved ID |
| `approval_status` | `VARCHAR(16)` | NO | `'APPROVED'` | `CHK` IN (`DRAFT`,`PENDING`,`APPROVED`,`REJECTED`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_msg_templates_scope_ch_slug ((COALESCE(tenant_id, ZERO_UUID)), channel, slug)`.

### 154. `sender_domains`
- **Owner**: `MOD-33` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Custom per-tenant email sending domains storing DKIM/SPF/DMARC verification records.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `domain` | `CITEXT` | NO | — | — |
| `verification_status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`VERIFIED`,`FAILED`) |
| `dkim_records_jsonb` | `JSONB` | NO | `'[]'` | — |
| `spf_verified` | `BOOLEAN` | NO | `false` | — |
| `dmarc_verified` | `BOOLEAN` | NO | `false` | — |
| `verified_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_sender_domains_tenant_domain (tenant_id, domain)`.

### 155. `campaigns`
- **Owner**: `MOD-33` / `MOD-34` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `RESTRICT` (if sent)
- **Purpose**: Scheduled and bulk Email/SMS/WhatsApp broadcast campaigns targeting CRM segments.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `template_id` | `UUID` | NO | — | `FK → message_templates(id) ON DELETE RESTRICT` |
| `segment_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, segment_id) → crm_segments ON DELETE SET NULL` |
| `event_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, event_id) → events ON DELETE SET NULL` |
| `name` | `VARCHAR(160)` | NO | — | — |
| `channel` | `VARCHAR(16)` | NO | `'EMAIL'` | `CHK` IN (`EMAIL`,`SMS`,`WHATSAPP`,`PUSH`) |
| `status` | `VARCHAR(16)` | NO | `'DRAFT'` | `CHK` IN (`DRAFT`,`SCHEDULED`,`SENDING`,`PAUSED`,`COMPLETED`,`CANCELLED`) |
| `scheduled_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `recipient_count` | `INTEGER` | NO | `0` | — |
| `sent_count` | `INTEGER` | NO | `0` | — |
| `failed_count` | `INTEGER` | NO | `0` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_campaigns_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_campaigns_due (scheduled_at) WHERE status = 'SCHEDULED'`, `idx_campaigns_ws_status (tenant_id, workspace_id, status)`.

### 156. `message_logs`
- **Owner**: `MOD-33` / `MOD-34` · **Scope**: `TENANT-RLS` · **Tags**: `[PART]` · **Deletion**: `TTL` (90–180d hot partition detach)
- **Purpose**: High-volume outbound delivery, open, click, bounce, and complaint log partitioned monthly.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, created_at)` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `campaign_id` | `UUID` | YES | `NULL` | Logical ref |
| `contact_id` | `UUID` | YES | `NULL` | Logical ref |
| `template_id` | `UUID` | YES | `NULL` | Logical ref |
| `channel` | `VARCHAR(16)` | NO | — | `EMAIL`,`SMS`,`WHATSAPP`,`PUSH`,`IN_APP` |
| `provider` | `VARCHAR(32)` | NO | — | e.g., `SES`,`TWILIO`,`WEB_PUSH` |
| `provider_message_id` | `VARCHAR(160)` | YES | `NULL` | — |
| `recipient_masked` | `VARCHAR(160)` | NO | — | Masked for privacy (`j***@acme.com`) |
| `status` | `VARCHAR(20)` | NO | `'QUEUED'` | `CHK` IN (`QUEUED`,`SENT`,`DELIVERED`,`OPENED`,`CLICKED`,`BOUNCED`,`COMPLAINED`,`FAILED`) |
| `error_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_msg_logs_provider_id (provider, provider_message_id, created_at)` partial `WHERE provider_message_id IS NOT NULL`.
- **Indexes**: `idx_msg_logs_tenant_campaign (tenant_id, campaign_id, status)`, `idx_msg_logs_contact (tenant_id, contact_id, created_at DESC)`.

### 157. `suppression_list`
- **Owner**: `MOD-33` / `MOD-34` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Hard-bounce, spam-complaint, SMS `STOP`, and DSR-erasure pre-send blocklist.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `channel` | `VARCHAR(16)` | NO | — | `CHK` IN (`EMAIL`,`SMS`,`WHATSAPP`) |
| `address_hash` | `TEXT` | NO | — | SHA-256 of normalized email/phone |
| `reason` | `VARCHAR(32)` | NO | — | `HARD_BOUNCE`,`COMPLAINT`,`STOP_KEYWORD`,`DSR_ERASURE`,`MANUAL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_suppression_tenant_ch_hash (tenant_id, channel, address_hash)`.

### 158. `in_app_notifications`
- **Owner**: `MOD-33` · **Scope**: `TENANT-RLS` · **Deletion**: `TTL` (90d read cleanup)
- **Purpose**: Real-time bell-center notifications for Portal users.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE CASCADE` |
| `notification_type` | `VARCHAR(48)` | NO | — | — |
| `title` | `VARCHAR(160)` | NO | — | — |
| `body` | `VARCHAR(500)` | NO | — | — |
| `action_url` | `TEXT` | YES | `NULL` | Internal relative route |
| `read_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_in_app_notif_unread (tenant_id, user_id, created_at DESC) WHERE read_at IS NULL`.

### 159. `preference_tokens`
- **Owner**: `MOD-34` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `TTL`
- **Purpose**: Hashed single-click unsubscribe & preference-center magic tokens.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `contact_id` | `UUID` | NO | — | Composite `FK(tenant_id, contact_id) → crm_contacts ON DELETE CASCADE` |
| `token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_preference_tokens_hash (token_hash)`.
- **Indexes**: `idx_preference_tokens_ttl (expires_at)`.

---

### 12C — Integrations, Webhooks & Developer Platform (`9` tables · `MOD-35`–`MOD-37`)

### 160. `integration_definitions`
- **Owner**: `MOD-35` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Marketplace connector catalog (Salesforce, HubSpot, Zoom, Slack, QuickBooks, Google Drive, etc.).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `connector_key` | `VARCHAR(48)` | NO | — | `UQ` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `category` | `VARCHAR(32)` | NO | — | `CRM`,`VIDEO`,`CHAT`,`ACCOUNTING`,`STORAGE`,`MARKETING` |
| `auth_type` | `VARCHAR(20)` | NO | `'OAUTH2'` | `CHK` IN (`OAUTH2`,`API_KEY`,`WEBHOOK`) |
| `capabilities_jsonb` | `JSONB` | NO | `'{}'` | Supported sync directions & objects |
| `icon_url` | `TEXT` | YES | `NULL` | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |

- **Unique**: `uq_integration_defs_key (connector_key)`.

### 161. `integration_connections`
- **Owner**: `MOD-35` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE` from `tenants`)
- **Purpose**: Active/revoked third-party connector installations per tenant (zero secrets stored on this table).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `integration_id` | `UUID` | NO | — | `FK → integration_definitions(id) ON DELETE RESTRICT` |
| `external_account_id` | `VARCHAR(160)` | NO | — | — |
| `display_label` | `VARCHAR(160)` | YES | `NULL` | — |
| `status` | `VARCHAR(16)` | NO | `'CONNECTED'` | `CHK` IN (`CONNECTED`,`EXPIRED`,`ERROR`,`REVOKED`) |
| `scopes` | `TEXT[]` | NO | `'{}'` | — |
| `connected_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `last_sync_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `last_error_code` | `VARCHAR(64)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_integ_conn_tenant_id (tenant_id, id)`, `uq_integ_conn_ext (tenant_id, integration_id, external_account_id)`.

### 162. `integration_credentials`
- **Owner**: `MOD-35` · **Scope**: `TENANT-RLS` · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE` from `integration_connections`)
- **Purpose**: Isolated KMS envelope-encrypted OAuth/API credential vault (`INTEG-FR-002`). Never projected to API DTOs.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `connection_id` | `UUID` | NO | — | `UQ`, composite `FK(tenant_id, connection_id) → integration_connections ON DELETE CASCADE` |
| `access_token_ciphertext` | `BYTEA` | YES | `NULL` | — |
| `refresh_token_ciphertext` | `BYTEA` | YES | `NULL` | — |
| `api_secret_ciphertext` | `BYTEA` | YES | `NULL` | — |
| `kms_key_id` | `VARCHAR(255)` | NO | — | — |
| `encryption_version` | `SMALLINT` | NO | `1` | — |
| `token_expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_integ_creds_connection (connection_id)`.

### 163. `integration_sync_records`
- **Owner**: `MOD-35` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Per-run inbound/outbound synchronization cursor and failure audit log.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `connection_id` | `UUID` | NO | — | Composite `FK(tenant_id, connection_id) → integration_connections ON DELETE CASCADE` |
| `object_type` | `VARCHAR(48)` | NO | — | e.g., `CONTACT`,`ATTENDEE`,`INVOICE` |
| `direction` | `VARCHAR(12)` | NO | — | `CHK` IN (`INBOUND`,`OUTBOUND`) |
| `status` | `VARCHAR(16)` | NO | `'RUNNING'` | `CHK` IN (`RUNNING`,`COMPLETED`,`PARTIAL`,`FAILED`) |
| `records_processed` | `INTEGER` | NO | `0` | — |
| `records_failed` | `INTEGER` | NO | `0` | — |
| `cursor_token` | `VARCHAR(512)` | YES | `NULL` | — |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `finished_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Indexes**: `idx_integ_sync_conn_time (tenant_id, connection_id, started_at DESC)`.

### 164. `webhook_endpoints`
- **Owner**: `MOD-36` · **Scope**: `TENANT-RLS` · **Tags**: `[KMS]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Outbound SSRF-validated customer webhook subscriptions with KMS-encrypted HMAC signing secrets.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `target_url` | `TEXT` | NO | — | HTTPS only; SSRF-checked on create & delivery |
| `description` | `VARCHAR(240)` | YES | `NULL` | — |
| `signing_secret_ciphertext` | `BYTEA` | NO | — | KMS envelope encrypted |
| `kms_key_id` | `VARCHAR(255)` | NO | — | — |
| `subscribed_events` | `TEXT[]` | NO | `'{}'` | e.g., `{ticket.issued,form.submitted}` |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `consecutive_failures` | `SMALLINT` | NO | `0` | Auto-circuit-breaker disable |
| `disabled_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_webhook_endpoints_tenant_id (tenant_id, id)`.
- **Indexes**: `idx_webhook_endpoints_active (tenant_id) WHERE is_active = true`, `gin_webhook_endpoints_events (subscribed_events)`.

### 165. `webhook_deliveries`
- **Owner**: `MOD-36` · **Scope**: `TENANT-RLS` · **Tags**: `[PART]` · **Deletion**: `TTL` (90d hot partition detach)
- **Purpose**: Outbound webhook delivery & retry attempt ledger partitioned monthly by `attempted_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, attempted_at)` |
| `attempted_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `endpoint_id` | `UUID` | NO | — | Logical ref → `webhook_endpoints(id)` |
| `event_id` | `UUID` | NO | — | — |
| `event_type` | `VARCHAR(80)` | NO | — | — |
| `attempt_number` | `SMALLINT` | NO | `1` | — |
| `http_status` | `SMALLINT` | YES | `NULL` | — |
| `latency_ms` | `INTEGER` | YES | `NULL` | — |
| `status` | `VARCHAR(16)` | NO | — | `CHK` IN (`SUCCEEDED`,`RETRYING`,`FAILED`) |
| `response_excerpt_sanitized` | `VARCHAR(1024)` | YES | `NULL` | Truncated, redacted |

- **Indexes**: `idx_webhook_deliv_endpoint_time (tenant_id, endpoint_id, attempted_at DESC)`.

### 166. `inbound_webhooks`
- **Owner**: `MOD-36` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Authenticated inbound webhook receiver endpoints mapping external events into workflows.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workflow_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, workflow_id) → workflows ON DELETE SET NULL` |
| `source_name` | `VARCHAR(80)` | NO | — | — |
| `endpoint_token_hash` | `TEXT` | NO | — | `UQ`, SHA-256 hash |
| `hmac_header_name` | `VARCHAR(64)` | YES | `NULL` | e.g., `X-Hub-Signature-256` |
| `signing_secret_ciphertext` | `BYTEA` | YES | `NULL` | KMS encrypted |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_inbound_webhooks_token_hash (endpoint_token_hash)`.

### 167. `api_keys`
- **Owner**: `MOD-37` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`revoked_at` keeps brief audit trail)
- **Purpose**: Scoped machine-to-machine Public API bearer keys (`sk_live_...` / `sk_test_...`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `environment` | `VARCHAR(8)` | NO | `'LIVE'` | `CHK` IN (`LIVE`,`TEST`) |
| `key_prefix` | `VARCHAR(20)` | NO | — | Visible prefix e.g. `sk_live_abc12` |
| `key_hash` | `TEXT` | NO | — | SHA-256 hash |
| `scopes` | `TEXT[]` | NO | `'{}'` | Least-privilege API scopes |
| `ip_allowlist_cidrs` | `TEXT[]` | NO | `'{}'` | Optional CIDR allowlist |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `last_used_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `revoked_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_api_keys_prefix_hash (key_prefix, key_hash)`.
- **Indexes**: `idx_api_keys_tenant_active (tenant_id) WHERE revoked_at IS NULL`.

### 168. `developer_apps`
- **Owner**: `MOD-37` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: OAuth2 partner/marketplace client applications for the Developer Portal (`DEVPORTAL-FR-001`–`004`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `name` | `VARCHAR(120)` | NO | — | — |
| `client_id` | `VARCHAR(80)` | NO | — | `UQ` global client ID |
| `client_secret_hash` | `TEXT` | NO | — | Argon2id/SHA-256 hash |
| `redirect_uris` | `TEXT[]` | NO | `'{}'` | Strict exact-match URIs |
| `scopes` | `TEXT[]` | NO | `'{}'` | — |
| `status` | `VARCHAR(16)` | NO | `'ACTIVE'` | `CHK` IN (`ACTIVE`,`SUSPENDED`,`REVOKED`) |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_developer_apps_client_id (client_id)`.

---

## 2.13 Domain 13 — Analytics, Privacy, Security, Platform Admin & Infra (`18` tables · `MOD-38`, `MOD-39`, `MOD-42`–`MOD-46`)

### 169. `analytics_events`
- **Owner**: `MOD-38` · **Scope**: `TENANT-RLS` · **Tags**: `[PART]` · **Deletion**: `TTL` (90–180d detach → S3 Parquet)
- **Purpose**: High-volume behavioral & funnel telemetry partitioned monthly by `occurred_at`.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, occurred_at)` |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `event_id` | `UUID` | YES | `NULL` | — |
| `event_name` | `VARCHAR(64)` | NO | — | e.g., `form.viewed`, `checkout.step` |
| `entity_type` | `VARCHAR(32)` | YES | `NULL` | — |
| `entity_id` | `UUID` | YES | `NULL` | — |
| `actor_anon_id` | `VARCHAR(64)` | YES | `NULL` | Privacy-safe session hash |
| `properties_jsonb` | `JSONB` | NO | `'{}'` | — |

- **Indexes**: `idx_analytics_events_tenant_name_time (tenant_id, event_name, occurred_at DESC)`, `idx_analytics_events_event_time (tenant_id, event_id, occurred_at DESC) WHERE event_id IS NOT NULL`.

### 170. `analytics_rollups`
- **Owner**: `MOD-38` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Pre-aggregated hourly/daily BI metric rollups powering sub-second dashboards (`PERF-07`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `workspace_id` | `UUID` | YES | `NULL` | — |
| `event_id` | `UUID` | YES | `NULL` | — |
| `metric_key` | `VARCHAR(64)` | NO | — | e.g., `registrations`, `gross_revenue_minor` |
| `bucket_granularity` | `VARCHAR(12)` | NO | `'DAY'` | `CHK` IN (`HOUR`,`DAY`,`MONTH`) |
| `bucket_start` | `TIMESTAMPTZ(3)` | NO | — | — |
| `dimension_hash` | `CHAR(32)` | NO | — | MD5/SHA-256 prefix of `dimensions_jsonb` |
| `dimensions_jsonb` | `JSONB` | NO | `'{}'` | — |
| `metric_value` | `NUMERIC(20,4)` | NO | `0` | — |
| `sample_count` | `BIGINT` | NO | `0` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_analytics_rollups_bucket (tenant_id, metric_key, bucket_granularity, bucket_start, dimension_hash)`.
- **Indexes**: `idx_analytics_rollups_lookup (tenant_id, event_id, metric_key, bucket_start DESC)`.

### 171. `custom_reports`
- **Owner**: `MOD-39` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Saved BI custom report query ASTs and chart layouts.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `name` | `VARCHAR(160)` | NO | — | — |
| `query_ast_jsonb` | `JSONB` | NO | `'{}'` | Safe typed query AST (zero raw SQL) |
| `chart_config_jsonb` | `JSONB` | NO | `'{}'` | — |
| `visibility` | `VARCHAR(16)` | NO | `'WORKSPACE'` | `CHK` IN (`PRIVATE`,`WORKSPACE`,`ORG`) |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_custom_reports_tenant_id (tenant_id, id)`.

### 172. `scheduled_reports`
- **Owner**: `MOD-39` · **Scope**: `WORKSPACE-RLS` · **Deletion**: `HARD` (`CASCADE` from `custom_reports`)
- **Purpose**: Automated cron export distribution for saved reports.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | — |
| `workspace_id` | `UUID` | NO | — | — |
| `report_id` | `UUID` | NO | — | Composite `FK(tenant_id, report_id) → custom_reports ON DELETE CASCADE` |
| `cron_expr` | `VARCHAR(64)` | NO | — | — |
| `timezone` | `VARCHAR(64)` | NO | `'UTC'` | IANA timezone |
| `format` | `VARCHAR(8)` | NO | `'CSV'` | `CHK` IN (`CSV`,`XLSX`,`PDF`) |
| `recipient_emails` | `TEXT[]` | NO | `'{}'` | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `last_run_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 173. `async_exports`
- **Owner**: `MOD-39` · **Scope**: `TENANT-RLS` · **Deletion**: `TTL` (7d download archive expiry)
- **Purpose**: Background streaming export tracker for 100K+ row CSV/XLSX/PDF datasets.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `requested_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `output_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, output_file_id) → file_objects ON DELETE SET NULL` |
| `export_type` | `VARCHAR(32)` | NO | — | `SUBMISSIONS`,`ATTENDEES`,`ORDERS`,`LEDGER`,`REPORT` |
| `format` | `VARCHAR(8)` | NO | `'CSV'` | `CHK` IN (`CSV`,`XLSX`,`PDF`,`JSONL`) |
| `status` | `VARCHAR(16)` | NO | `'QUEUED'` | `CHK` IN (`QUEUED`,`RUNNING`,`COMPLETED`,`FAILED`,`EXPIRED`) |
| `row_count` | `BIGINT` | YES | `NULL` | — |
| `includes_unmasked_pii` | `BOOLEAN` | NO | `false` | Requires step-up MFA & audit |
| `filters_jsonb` | `JSONB` | NO | `'{}'` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_async_exports_tenant_status (tenant_id, status, created_at DESC)`.

### 174. `data_retention_policies`
- **Owner**: `MOD-43` · **Scope**: `TENANT-RLS` · **Deletion**: `HARD` (`CASCADE`)
- **Purpose**: Enterprise tenant-configurable retention overrides bounded by statutory minimums.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `data_class` | `VARCHAR(48)` | NO | — | e.g., `FORM_SUBMISSIONS`,`MESSAGE_LOGS`,`ANALYTICS` |
| `retain_days` | `INTEGER` | NO | — | `CHK >= 30` |
| `action` | `VARCHAR(16)` | NO | `'ARCHIVE'` | `CHK` IN (`ARCHIVE`,`ANONYMIZE`,`PURGE`) |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_retention_policies_class (tenant_id, data_class)`.

### 175. `legal_holds`
- **Owner**: `MOD-43` · **Scope**: `TENANT-RLS` · **Deletion**: `RESTRICT`
- **Purpose**: Active litigation/regulatory holds blocking DSR erasure & tenant purge (`ERR-105`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `scope_type` | `VARCHAR(24)` | NO | — | `CHK` IN (`TENANT`,`SUBJECT`,`EVENT`,`ORDER`,`ENVELOPE`) |
| `scope_ref_id` | `VARCHAR(128)` | YES | `NULL` | ID or email hash |
| `matter_reference` | `VARCHAR(120)` | NO | — | External legal case ref |
| `reason` | `TEXT` | NO | — | — |
| `is_active` | `BOOLEAN` | NO | `true` | — |
| `created_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `released_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_legal_holds_active (tenant_id, scope_type) WHERE is_active = true`.

### 176. `dsr_requests`
- **Owner**: `MOD-43` · **Scope**: `TENANT-RLS` · **Tags**: `[HASH]` · **Deletion**: `RESTRICT` (compliance proof)
- **Purpose**: GDPR/CCPA Data Subject Request workflow tracker (`EXPORT`, `RECTIFY`, `ERASURE`).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `request_type` | `VARCHAR(16)` | NO | — | `CHK` IN (`EXPORT`,`RECTIFY`,`ERASURE`) |
| `subject_email_hash` | `TEXT` | NO | — | SHA-256 hash (avoids PII duplication) |
| `status` | `VARCHAR(24)` | NO | `'RECEIVED'` | `CHK` IN (`RECEIVED`,`VERIFYING`,`PROCESSING`,`BLOCKED_LEGAL_HOLD`,`COMPLETED`,`REJECTED`) |
| `is_legal_hold_blocked` | `BOOLEAN` | NO | `false` | — |
| `requested_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `proof_file_id` | `UUID` | YES | `NULL` | Composite `FK(tenant_id, proof_file_id) → file_objects ON DELETE SET NULL` |
| `due_at` | `TIMESTAMPTZ(3)` | NO | — | 30d GDPR / 45d CCPA |
| `completed_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Indexes**: `idx_dsr_requests_due (tenant_id, status, due_at)`.

### 177. `security_audit_logs`
- **Owner**: `MOD-44` · **Scope**: `TENANT-RLS` *(nullable `tenant_id` for global admin)* · **Tags**: `[IMMUTABLE][PART]` · **Deletion**: `IMMUTABLE` (12m hot PG → 7y S3 WORM)
- **Purpose**: Cryptographically SHA-256 hash-chained tamper-evident SIEM security & cross-tenant violation audit trail.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK (id, occurred_at)` |
| `occurred_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `PK`, partition key (`RANGE` monthly) |
| `tenant_id` | `UUID` | YES | `NULL` | `NULL` for platform-global events |
| `actor_user_id` | `UUID` | YES | `NULL` | — |
| `actor_type` | `VARCHAR(16)` | NO | `'USER'` | `CHK` IN (`USER`,`ATTENDEE`,`SYSTEM`,`API_KEY`,`WEBHOOK`,`ADMIN_IMPERSONATION`) |
| `impersonation_session_id` | `UUID` | YES | `NULL` | Logical ref |
| `severity` | `VARCHAR(12)` | NO | `'INFO'` | `CHK` IN (`INFO`,`LOW`,`MEDIUM`,`HIGH`,`CRITICAL`) |
| `event_category` | `VARCHAR(48)` | NO | — | e.g., `CROSS_TENANT_BLOCK`,`PRIV_ESCALATION`,`DSR_RUN` |
| `target_ref` | `VARCHAR(200)` | YES | `NULL` | — |
| `ip_hash` | `TEXT` | YES | `NULL` | — |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | — |
| `metadata_redacted_jsonb` | `JSONB` | NO | `'{}'` | — |
| `prev_hash` | `CHAR(64)` | NO | — | Hash chain link |
| `entry_hash` | `CHAR(64)` | NO | — | `SHA256(prev_hash \|\| canonical_row)` |

- **Indexes**: `idx_sec_audit_tenant_time (tenant_id, occurred_at DESC)`, `idx_sec_audit_sev_time (severity, occurred_at DESC) WHERE severity IN ('HIGH','CRITICAL')`.

### 178. `compliance_evidence_snapshots`
- **Owner**: `MOD-43` · **Scope**: `HYBRID` (`tenant_id NULL` = platform control) · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Automated SOC 2 / ISO 27001 / GDPR compliance control check evidence records.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | YES | `NULL` | — |
| `control_id` | `VARCHAR(32)` | NO | — | e.g., `SC-001`, `CT-04` |
| `result` | `VARCHAR(12)` | NO | — | `CHK` IN (`PASS`,`FAIL`,`WARN`) |
| `artifact_file_id` | `UUID` | YES | `NULL` | Logical ref → `file_objects(id)` |
| `summary_jsonb` | `JSONB` | NO | `'{}'` | — |
| `captured_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 179. `feature_flags`
- **Owner**: `MOD-45` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Global progressive rollout and per-plan/per-tenant feature flag overrides.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `flag_key` | `VARCHAR(128)` | NO | — | `UQ` |
| `description` | `VARCHAR(255)` | YES | `NULL` | — |
| `default_enabled` | `BOOLEAN` | NO | `false` | — |
| `rollout_pct` | `SMALLINT` | NO | `0` | `CHK BETWEEN 0 AND 100` |
| `target_plan_codes` | `TEXT[]` | NO | `'{}'` | — |
| `tenant_overrides_jsonb` | `JSONB` | NO | `'{}'` | `{tenant_id: bool}` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

- **Unique**: `uq_feature_flags_key (flag_key)`.

### 180. `system_settings`
- **Owner**: `MOD-45` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Platform-wide non-secret operational configuration parameters (secret values stay in Secrets Manager).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `key` | `VARCHAR(128)` | NO | — | `PK` |
| `value_jsonb` | `JSONB` | NO | `'{}'` | — |
| `is_secret_ref` | `BOOLEAN` | NO | `false` | Stores ref name only, never plaintext |
| `description` | `VARCHAR(255)` | YES | `NULL` | — |
| `updated_by_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `updated_at` | `TIMESTAMPTZ(3)` | NO | `now()` | `TRG` |

### 181. `impersonation_sessions`
- **Owner**: `MOD-45` · **Scope**: `GLOBAL` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Strictly audited time-boxed (`≤30m`) Super Admin tenant support sessions requiring hardware MFA & ticket ID.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `admin_user_id` | `UUID` | NO | — | `FK → users(id) ON DELETE RESTRICT` |
| `target_tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `support_ticket_ref` | `VARCHAR(64)` | NO | — | Mandatory ticket justification |
| `reason` | `VARCHAR(512)` | NO | — | — |
| `mfa_verified_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | `CHK (expires_at <= started_at + INTERVAL '30 minutes')` |
| `ended_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Indexes**: `idx_impersonation_admin_time (admin_user_id, started_at DESC)`, `idx_impersonation_target (target_tenant_id, started_at DESC)`.

### 182. `incident_records`
- **Owner**: `MOD-45` / `MOD-46` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Platform incident response tracking and postmortem link registry.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `incident_code` | `VARCHAR(32)` | NO | — | `UQ` (e.g., `INC-2027-004`) |
| `title` | `VARCHAR(200)` | NO | — | — |
| `severity` | `VARCHAR(8)` | NO | — | `CHK` IN (`SEV1`,`SEV2`,`SEV3`,`SEV4`) |
| `status` | `VARCHAR(16)` | NO | `'INVESTIGATING'` | `CHK` IN (`INVESTIGATING`,`IDENTIFIED`,`MONITORING`,`RESOLVED`) |
| `affected_services` | `TEXT[]` | NO | `'{}'` | — |
| `owner_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `postmortem_url` | `TEXT` | YES | `NULL` | — |
| `started_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `resolved_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |

- **Unique**: `uq_incident_records_code (incident_code)`.

### 183. `abuse_takedowns`
- **Owner**: `MOD-45` · **Scope**: `GLOBAL` · **Deletion**: `RESTRICT`
- **Purpose**: Trust & Safety phishing/spam takedown records on public forms, sites, or tenants.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `target_tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE RESTRICT` |
| `resource_type` | `VARCHAR(32)` | NO | — | `TENANT`,`FORM`,`EVENT_SITE`,`CAMPAIGN` |
| `resource_id` | `UUID` | NO | — | — |
| `reason` | `TEXT` | NO | — | — |
| `action_taken` | `VARCHAR(32)` | NO | — | `UNPUBLISH`,`SUSPEND_RESOURCE`,`SUSPEND_TENANT` |
| `actor_user_id` | `UUID` | YES | `NULL` | `FK → users(id) ON DELETE SET NULL` |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

### 184. `outbox_events`
- **Owner**: `INFRA` (`ADR-005`) · **Scope**: `TENANT-RLS` *(nullable `tenant_id` for global events)* · **Deletion**: `TTL` (7d post-`PUBLISHED`)
- **Purpose**: Transactional Outbox ensuring zero silent domain event loss between PostgreSQL ACID commits and BullMQ.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `event_id` | `UUID` | NO | `gen_random_uuid()` | `UQ` consumer dedupe ID |
| `tenant_id` | `UUID` | YES | `NULL` | Nullable strictly for global platform events |
| `event_type` | `VARCHAR(100)` | NO | — | e.g., `order.confirmed`, `form.submitted` |
| `schema_version` | `SMALLINT` | NO | `1` | — |
| `correlation_id` | `VARCHAR(64)` | YES | `NULL` | — |
| `causation_id` | `UUID` | YES | `NULL` | — |
| `hop_depth` | `SMALLINT` | NO | `0` | `CHK (hop_depth BETWEEN 0 AND 5)` |
| `idempotency_key` | `VARCHAR(160)` | YES | `NULL` | — |
| `payload_jsonb` | `JSONB` | NO | `'{}'` | — |
| `status` | `VARCHAR(16)` | NO | `'PENDING'` | `CHK` IN (`PENDING`,`PUBLISHED`,`FAILED`) |
| `attempts` | `SMALLINT` | NO | `0` | — |
| `last_error` | `TEXT` | YES | `NULL` | — |
| `next_attempt_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |
| `published_at` | `TIMESTAMPTZ(3)` | YES | `NULL` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_outbox_events_event_id (event_id)`.
- **Indexes**: `idx_outbox_relay_pending (next_attempt_at, id) WHERE status = 'PENDING'`, `idx_outbox_purge (published_at) WHERE status = 'PUBLISHED'`.

### 185. `idempotency_keys`
- **Owner**: `INFRA` · **Scope**: `TENANT-RLS` · **Deletion**: `TTL` (24h API/Form · 7d Payments)
- **Purpose**: Request-level replay protection storing request SHA-256 hash and cached JSON response.

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `tenant_id` | `UUID` | NO | — | `FK → tenants(id) ON DELETE CASCADE` |
| `scope` | `VARCHAR(48)` | NO | — | e.g., `POST_ORDER`,`FORM_SUBMIT`,`API_KEY` |
| `idempotency_key` | `VARCHAR(160)` | NO | — | — |
| `request_sha256` | `CHAR(64)` | NO | — | Detects key reuse with different body (`409`) |
| `response_status` | `SMALLINT` | YES | `NULL` | — |
| `response_body_jsonb` | `JSONB` | YES | `NULL` | — |
| `expires_at` | `TIMESTAMPTZ(3)` | NO | — | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

- **Unique**: `uq_idempotency_keys_scope (tenant_id, scope, idempotency_key)`.
- **Indexes**: `idx_idempotency_keys_ttl (expires_at)`.

### 186. `dr_drill_reports`
- **Owner**: `MOD-46` · **Scope**: `GLOBAL` · **Tags**: `[IMMUTABLE]` · **Deletion**: `IMMUTABLE`
- **Purpose**: Quarterly disaster-recovery PITR restore drill verification results (`RPO ≤5m`, `RTO ≤30m`, `CT-04` RLS check).

| Column | Data Type | Null | Default | Key / Constraints |
| :--- | :--- | :---: | :--- | :--- |
| `id` | `UUID` | NO | `gen_random_uuid()` | `PK` |
| `drill_date` | `DATE` | NO | — | — |
| `environment` | `VARCHAR(24)` | NO | `'isolated-dr'` | — |
| `rpo_achieved_sec` | `INTEGER` | NO | — | `CHK >= 0` |
| `rto_achieved_sec` | `INTEGER` | NO | — | `CHK >= 0` |
| `is_rls_check_passed` | `BOOLEAN` | NO | `false` | `CT-04` catalog check |
| `is_smoke_test_passed` | `BOOLEAN` | NO | `false` | — |
| `report_summary_jsonb` | `JSONB` | NO | `'{}'` | — |
| `created_at` | `TIMESTAMPTZ(3)` | NO | `now()` | — |

---

## 3. Complete Schema-to-Requirements Traceability Matrix (`186` Tables)

| Domain Group | Tables (`#`) | Owning Module(s) | Mapped FRS IDs (`DOC-007`) | Key Business / Security Rules |
| :--- | :--- | :--- | :--- | :--- |
| **1. Identity & Auth** | `users`–`auth_audit_logs` (`1–13`) | `MOD-01`, `MOD-02`, `MOD-44` | `AUTH-FR-001`–`005`, `007` | `EC-004`, `EC-016`, `ARGON2ID`, `SC-001`–`009` |
| **2. Tenancy, Orgs & RBAC** | `tenants`–`org_audit_logs` (`14–31`) | `MOD-03`–`06`, `MOD-44` | `TENANT-FR-001`–`006`, `ORG-FR-001`–`006`, `AUTH-FR-006` | `ADR-003`, `BR-006`, `BR-008`, `BR-009`, `BR-010`, `ERR-007`–`016` |
| **3. Events** | `event_categories`–`event_status_history` (`32–44`) | `MOD-07`, `MOD-08` | `EVENT-FR-001`–`005` | `BR-011`–`013`, `EC-018`, `ERR-019` |
| **4. Forms & File Vault** | `form_themes`–`file_objects` (`45–57`) | `MOD-14`–`17` | `FORM-FR-001`–`007`, `SUBM-FR-001`–`005` | `ADR-009`, `BR-014`, `BR-017`, `AC-029`, `PERF-04` |
| **5. Surveys, Polls & Quizzes** | `surveys`–`quiz_attempts` (`58–65`) | `MOD-18` | `SURVEY-FR-001`–`004` | `BR-020` (hidden keys), `BR-021` (anon strip), `ERR-033` |
| **6. Ticketing & Orders** | `ticket_types`–`ticket_cancellations` (`66–75`) | `MOD-10`, `MOD-11`, `MOD-26` | `TICKET-FR-001`–`006` | `CON-04` (0% fee), zero oversell `CHECK`, `token_version` revoke |
| **7. Attendees & Mobile PWA** | `event_attendees`–`attendee_bookmarks` (`76–86`) | `MOD-12`, `MOD-13`, `MOD-40`, `MOD-41` | `ATTEND-FR-001`–`006`, `MOBILE-FR-001`–`003`, `CHECKINPWA-FR-001`–`003` | `BR-028` (append-only check-in/undo), `≤200ms` p95 QR scan |
| **8. Event Websites** | `site_themes`–`site_preview_tokens` (`87–90`) | `MOD-09` | `SITE-FR-001`–`005` | `BR-032` (white-label gate), `NEG-044` (domain hijack block) |
| **9. Workflows & Approvals** | `workflows`–`approval_delegations` (`91–102`) | `MOD-19`–`21` | `WORKFLOW-FR-001`–`007`, `APPROVAL-FR-001`–`004` | `hop_depth ≤ 5` (`ERR-050`), quorum lock, zero `eval` |
| **10. AI Infrastructure & 8 Assistants** | `ai_provider_configs`–`ai_content_drafts` (`103–119`) | `MOD-22`–`24` | `AI-FR-001`–`006`, `AIEVENT-FR-001`–`003`, `AIFORM-FR-001`–`003`, `AIWF-FR-001`–`002`, `AIATT-FR-001`–`003`, `AIBIZ-FR-001`–`003` | `ADR-006`, `BR-040`, `BR-041` (`CASCADE` vectors), `AC-071`, `AC-072` |
| **11. Payments, Ledger & Billing** | `payment_accounts`–`dunning_attempts` (`120–141`) | `MOD-25`, `MOD-27`–`29` | `PAYMENT-FR-001`–`004`, `LEDGER-FR-001`–`004`, `BILLING-FR-001`–`004` | `ADR-007`, `SEC-07` (no PAN/CVV), `ERR-066`, `ERR-068` (`DR=CR`) |
| **12A. Docs & E-Sign** | `doc_templates`–`esign_audit_events` (`142–147`) | `MOD-30`, `MOD-31` | `DOC-FR-001`–`003`, `ESIGN-FR-001`–`003` | Hash-chained legal certificate, WORM vault |
| **12B. CRM & Comms** | `crm_companies`–`preference_tokens` (`148–159`) | `MOD-32`–`34` | `CRM-FR-001`–`004`, `EMAIL-FR-001`–`003`, `MSG-FR-001`–`004` | Immutable `consent_records`, suppression gate |
| **12C. Integrations & Dev Platform** | `integration_definitions`–`developer_apps` (`160–168`) | `MOD-35`–`37` | `INTEG-FR-001`–`003`, `WEBHOOK-FR-001`–`003`, `DEVPORTAL-FR-001`–`004` | Isolated KMS credential vault, SSRF guard |
| **13. Analytics, Privacy, Admin & Infra** | `analytics_events`–`dr_drill_reports` (`169–186`) | `MOD-38`, `MOD-39`, `MOD-42`–`46`, `INFRA` | `ANALYTICS-FR-001`–`004`, `SEC-FR-001`–`003`, `PRIVACY-FR-001`–`003`, `ADMIN-FR-001`–`004`, `PERF-FR-001`–`005`, `QA-FR-001`–`004`, `DEPLOY-FR-001`–`004` | `ADR-005` (Outbox), `ERR-104`/`105`, hash-chained `security_audit_logs` |

---

## 4. Missing Schema Requirements & Pre-Implementation Gap Analysis

Auditing the `186` Prompt 023 baseline tables against `DOC-007`, `DOC-012`, `DOC-015`, and `DOC-023` surfaced **8 concrete schema gaps** to ratify before (or in additive follow-up migrations after) `PROMPT 025`:

| Gap ID | Missing / Deferred Table or Column | Source Reference | Severity | Recommendation |
| :--- | :--- | :--- | :---: | :--- |
| **`GAP-01`** | **`tenant_user_notification_prefs`** *(per-tenant override of personal `user_preferences.notification_prefs_jsonb`)* | `23_DOMAIN_DATA_MODEL.md` line 29, `MOD-02` | Low | Add in Phase 09 (`P036`) when org notifications ship. |
| **`GAP-02`** | **`analytics_form_field_stats`** *(pre-aggregated choice histograms/averages per form field)* | `23_DATABASE_ARCHITECTURE.md` lines 59, 253 | Medium | Add in Phase 13/24 (`P061`/`P122`) alongside survey cross-tab UI. |
| **`GAP-03`** | **`promo_code_redemptions`** *(tracks `(promo_code_id, buyer_email_hash, order_id)` to enforce `promo_codes.per_buyer_limit` atomically)* | `promo_codes.per_buyer_limit` (`TICKET-FR-002`) | **High** | Add **prior to `P063` (Promo Codes)** — prevents race-condition bypass of `per_buyer_limit` beyond scanning `orders`. |
| **`GAP-04`** | **`session_registrations` / `session_waitlist_entries`** *(pre-registered breakout seat reservations)* | `event_sessions.capacity` & `allow_waitlist` (`EVENT-FR-002`) | Medium | Add in Phase 10/15 (`P041`/`P072`) if attendees pre-book capped workshops prior to event day. |
| **`GAP-05`** | **`crm_contact_notes` / `crm_contact_activities`** *(organizer internal notes & unified CRM timeline view)* | `CRM-FR-001` (`MOD-32`) | Low | Add in Phase 22 (`P110`) as materialized/timeline table. |
| **`GAP-06`** | **`webhook_event_catalog`** *(versioned schema catalog of outbound webhook event names for Developer Portal)* | `DEVPORTAL-FR-001` (`MOD-37`) | Low | Can start as static code registry (`@repo/contracts`) and promote to DB table in `P141`. |
| **`GAP-07`** | **`api_key_usage_rollups`** *(hourly request counts/429s/latency per API key for developer dashboard)* | `WEBHOOK-FR-003` / `DEVPORTAL-FR-003` | Low | Add in Phase 23/28 (`P119`/`P143`). |
| **`GAP-08`** | **`order_status_history`** *(explicit immutable transition log for orders parallel to `event_status_history`)* | `TICKET-FR-003` / `PAYMENT-FR-004` | Medium | Add in Phase 14 (`P064`) for clean support/dispute forensics. |

> **None of these 8 gaps block `PROMPT 025`** (initial schema + migration + RLS bootstrap). Core foundation, identity, tenancy, RBAC, and all `186` baseline entities are completely specified and self-consistent.

---

## 5. Prompt 025 Readiness Assessment

| Readiness Criterion | Status | Evidence / Action |
| :--- | :---: | :--- |
| All 13 domain groups + Infra (`186` tables) specified down to column level | **READY** | §2.1–§2.13 above |
| Every table assigned single-writer `MOD-xx`, RLS scope & deletion behavior | **READY** | §2 & §3 |
| Prisma 7.x compatibility & unsupported SQL features explicitly separated | **READY** | [`24_PRISMA_SCHEMA_SPECIFICATION.md`](./24_PRISMA_SCHEMA_SPECIFICATION.md) |
| Constraints, composite tenant FKs, triggers, `FORCE RLS`, & indexes specified | **READY** | [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md) |
| Zero-downtime wave order, circular dependencies & 3-tier seeds documented | **READY** | [`24_MIGRATION_PLAN.md`](./24_MIGRATION_PLAN.md) |
| **Open User Ratifications Before `PROMPT 025` Executes** | **ACTION** | Confirm **`UDM-01`** (`Prisma 7.x` pinned vs. Drizzle), **`UDM-02`** (app-layer UUIDv7), **`UDM-03`** (hybrid `form_submission_answers`), and **`UDM-04`** (composite tenant FKs) — recommended defaults are applied throughout this spec. |
| **Database Implementation Started?** | **NO (Compliant)** | Zero Prisma packages, `schema.prisma`, or SQL migrations modified in `PROMPT 024`. |

**Overall Verdict**: **READY FOR `PROMPT 025` — Database Implementation and Migration System** (upon user approval of this specification and ratification of `UDM-01`–`UDM-04`).
