# PROMPT 025 — Database Implementation Guide

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-025-DATABASE-IMPLEMENTATION` |
| **Prompt Number** | `PROMPT 025` |
| **Prompt Title** | Database Implementation and Migration System |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **ORM / Driver** | **Prisma `7.10.1`** + **`@prisma/adapter-pg` `7.10.1`** + **`pg` `^8.23.1`** |
| **Database Target** | PostgreSQL `18.x` GA *(compatible with `16+`)* |
| **Companion Doc** | [`25_MIGRATION_OPERATIONS.md`](./25_MIGRATION_OPERATIONS.md) |
| **Upstream Specs** | `PROMPT 023` (`23_*.md`) · `PROMPT 024` (`24_*.md`) · `PROMPT 019–022` |

---

## 1. Implemented Repository Structure

```text
database/
├── prisma.config.ts                                    # Prisma 7 CLI config (DIRECT_DATABASE_URL → DATABASE_URL)
├── prisma/schema/                                      # 14 files: 00_base + 13 domains (186 models total)
│   ├── 00_base.prisma
│   ├── 01_identity.prisma                              # 13 models
│   ├── 02_tenancy_rbac.prisma                          # 18 models
│   ├── 03_events.prisma                                # 13 models
│   ├── 04_forms_files.prisma                           # 13 models
│   ├── 05_surveys.prisma                               #  8 models
│   ├── 06_ticketing.prisma                             # 10 models
│   ├── 07_attendees.prisma                             # 11 models
│   ├── 08_websites.prisma                              #  4 models
│   ├── 09_workflows.prisma                             # 12 models
│   ├── 10_ai.prisma                                    # 17 models
│   ├── 11_payments_billing.prisma                      # 22 models
│   ├── 12_docs_crm_integ.prisma                        # 27 models
│   └── 13_analytics_admin_infra.prisma                 # 18 models
├── migrations/
│   ├── migration_lock.toml                             # provider = "postgresql"
│   ├── 20261231000100_extensions_roles_and_helpers/
│   ├── 20261231000200_baseline_schema_186_tables/
│   ├── 20261231000300_checks_triggers_rls_and_grants/
│   └── 20261231000400_specialized_indexes/
├── rls/
│   └── tenant_rls_policies.sql                         # Canonical FORCE RLS policies (163+ tables + tenants root)
├── scripts/
│   ├── verify_rls_ct04.sql                             # Post-migration CT-04 RLS, partition, role & FK audit
│   └── ensure_partitions.sql                           # Idempotent weekly partition pre-creation runner
└── seeds/
    ├── run-seed.ts                                     # CLI runner (--tier=system|demo|test|all-dev)
    ├── tier1_system_reference.ts                       # Safe in ALL environments (zero PII/secrets)
    ├── tier2_dev_demo_data.ts                          # HARD-BLOCKED in staging/production
    └── tier3_test_fixtures.ts                          # HARD-BLOCKED outside NODE_ENV=test

server/database/
├── connection.ts                                       # Existing pg.Pool manager (preserved untouched)
├── prisma.ts                                           # Prisma 7 + @prisma/adapter-pg lazy client manager
├── tenant-context.ts                                   # Mandatory withTenantContext() transaction-local GUC wrapper
├── repository.ts                                       # mapPrismaError(), runInTransaction(), cursor pagination helper
├── uuid.ts                                             # RFC 9562 UUIDv7 generator + strict validator + ZERO_UUID
├── index.ts                                            # Public module barrel
└── generated/prisma/                                   # Generated Prisma 7.10.1 TypeScript client

scripts/
├── db-status.ts                                        # Redacted DB & migration inspector
└── db-reset-guard.ts                                   # Hard safety guard for isolated dev/test resets
```

---

## 2. Spec Reconciliations Applied During Implementation

| Area | Prompt 024 Spec | Implemented Resolution | Reason |
| :--- | :--- | :--- | :--- |
| **Generator output path** | `../../server/database/generated/prisma` | `../../../server/database/generated/prisma` | Relative to `database/prisma/schema/`, three levels up reaches repository root `server/database/generated/prisma`. |
| **1:1 composite FK uniqueness** | `QuizConfig`, `QuizKey`, `TicketCancellation` single-column `@unique` | Added `@@unique([tenantId, surveyId])`, `@@unique([tenantId, questionId])`, `@@unique([tenantId, issuedTicketId])` | Required by Prisma 7 validator for 1:1 composite `(tenantId, fkId)` relations. |
| **Composite `SET NULL` FKs** | Bare `ON DELETE SET NULL` in Prisma DSL | Upgraded all **42** composite tenant FKs in Migration `0002` to PG 15+ **`ON DELETE SET NULL ("<col>")`** | Prevents PostgreSQL from attempting to nullify `NOT NULL tenant_id`. |
| **RLS session GUC name** | `DOC-024-PRISMA-SCHEMA-SPEC` used `app.current_tenant_id`; `DOC-024C` used `app.tenant_id` | Unified everywhere on **`app.current_tenant_id`**, **`app.current_workspace_id`**, **`app.current_user_id`**, **`app.current_actor_type`** | Eliminates silent zero-row or cross-doc RLS mismatch bugs. |
| **CHECK constraint column names** | Drafted `total_qty`, `sale_start_at`, `max_uses`, `workflow_executions.hop_depth`, `approval_requests.required_approvals` | Aligned to actual schema columns: `ticket_types.capacity`, `sales_start_at`/`sales_end_at`, `promo_codes.max_redemptions`, `workflow_runs.hop_depth`, `approval_tasks.quorum_count` | All **73** `CHECK` constraints verified against exact generated columns. |
| **Tenant soft-delete index** | Drafted `tenants.deleted_at` | Added `idx_tenants_slug_active` on `WHERE "purged_at" IS NULL` | Matches actual `Tenant.purgedAt` column. |

---

## 3. Environment Variables

No credentials are hardcoded in source code. Configure `.env` locally (never commit `.env`):

| Variable | Required In | Purpose |
| :--- | :--- | :--- |
| `DATABASE_URL` | Runtime (`staging`/`production` require TLS `?sslmode=require`) | Pooled PostgreSQL URL (PgBouncer transaction pooling in prod) using `app_runtime`. |
| `DIRECT_DATABASE_URL` | Migrations / CLI / Seed | Direct PostgreSQL URL bypassing PgBouncer using `db_migrator`. |
| `READ_REPLICA_URL` | Optional | Read-only replica pool (`app_readonly`). |
| `DATABASE_POOL_MAX` | Optional (default `10`) | Max connections per pool. |
| `DATABASE_STATEMENT_TIMEOUT_MS` | Optional (default `5000`) | Per-statement execution timeout. |

---

## 4. Database Client Layer & Tenant Isolation Foundation

1. **Lazy Connectivity**: `createPrismaClientManager(config, logger)` wraps the existing `pg.Pool` via `@prisma/adapter-pg` with **zero eager startup probes**. Unconfigured local environments stay honest (`configured: false`).
2. **Mandatory Transaction-Local RLS**: Every tenant-scoped operation uses `withTenantContext(prisma, ctx, fn)`, which strictly validates non-zero UUIDs before issuing `set_config(..., true)` inside a single transaction. Transaction-local settings automatically clear on `COMMIT`/`ROLLBACK` so pooled PgBouncer connections never leak across tenants.
3. **Structural Cross-Tenant Prevention**: Composite FKs `(tenant_id, <fk_id>) → <parent>(tenant_id, id)` prevent cross-tenant linking even if RLS were disabled, complemented by `FORCE ROW LEVEL SECURITY` on all **163** tenant/workspace/hybrid tables (plus `tenants` root) and application-layer `assertTenantOwnership()` / `assertConsistentTenantOwnership()`.
4. **Safe Error Mapping**: `mapPrismaError()` converts Prisma `P1xxx`/`P2xxx` and PostgreSQL SQLSTATE codes into sanitized RFC 7807 `AppError` instances without leaking table names, constraint names, or SQL statements.
5. **Module Boundary Enforcement**: `scripts/check-boundaries.ts` restricts direct `pg` and `@prisma/adapter-pg` imports strictly to `server/database/`.

---

## 5. Seed Infrastructure

Run via `npm` scripts (all seeds require a configured PostgreSQL instance):

```bash
npm run db:seed:system   # Tier 1: Permissions, system roles, plans, features, integrations, flags (safe in ALL envs)
npm run db:seed:demo     # Tier 2: Synthetic demo tenants/events (HARD-BLOCKED in staging & production)
npm run db:seed:test     # Tier 3: Deterministic Tenant A/B fixtures (HARD-BLOCKED unless NODE_ENV=test)
```

All Tier 1 and Tier 2 operations are strictly idempotent and never overwrite customer records.

---

## 6. Verification Status & Honest Environment Notes

- **Verified offline in this workspace**: Prisma 7.10.1 installation, `prisma validate` (`186` models), `prisma generate`, deterministic baseline DDL generation (`186` tables, `12` partitioned tables, `42` upgraded PG15+ column-specific `ON DELETE SET NULL` FKs, `73` `CHECK` constraints, `79` `updated_at` triggers, `22` immutable tables, `5` `SECURITY DEFINER` helpers, `50+` specialized indexes), TypeScript strict/non-strict checks, unit/static tests, and production build.
- **Requires a live PostgreSQL instance**: Executing `prisma migrate deploy`, `prisma migrate status`, `database/scripts/verify_rls_ct04.sql`, running the 3 seed scripts live, and running `tests/integration/database-rls-and-constraints.test.ts` (which cleanly skips when `DATABASE_URL` / `TEST_DATABASE_URL` is absent). This container does not include `psql`, `postgres`, or `docker`, and no hosted Cloud SQL instance was enabled during this turn.
