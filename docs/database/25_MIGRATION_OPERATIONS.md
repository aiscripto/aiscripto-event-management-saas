# PROMPT 025 — Migration, Partitioning, Backup & Recovery Operations

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-025-MIGRATION-OPERATIONS` |
| **Prompt Number** | `PROMPT 025` |
| **Prompt Title** | Database Implementation and Migration System |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **Companion Doc** | [`25_DATABASE_IMPLEMENTATION.md`](./25_DATABASE_IMPLEMENTATION.md) |

---

## 1. Local PostgreSQL Setup (Docker Compose)

```bash
# 1. Configure environment (never commit .env)
cp .env.example .env

# 2. Start PostgreSQL (with pgvector, pg_trgm, citext, pgcrypto) + PgBouncer
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres pgbouncer

# 3. Set DATABASE_URL (app_runtime) and DIRECT_DATABASE_URL (db_migrator) in .env

# 4. Inspect schema & migration status
npm run db:status
npm run db:migrate:status

# 5. Apply all checked-in migrations
npm run db:migrate:deploy

# 6. Verify CT-04 RLS, partitions, role privileges & FK indexes
psql "$DIRECT_DATABASE_URL" -f database/scripts/verify_rls_ct04.sql

# 7. Seed Tier 1 system reference data (+ optional Tier 2 local demo data)
npm run db:seed:system
npm run db:seed:demo
```

---

## 2. Migration System Overview

| Order | Migration Directory | Contents |
| :---: | :--- | :--- |
| `0001` | `20261231000100_extensions_roles_and_helpers` | Extensions (`pgcrypto`, `citext`, `pg_trgm`, `vector`), least-privilege roles (`db_migrator`, `app_runtime` `NOBYPASSRLS`, `app_readonly`, `app_audit_writer`), base triggers, SHA-256 chain hash helper, monthly partition helper. |
| `0002` | `20261231000200_baseline_schema_186_tables` | All **186** approved tables, **12** declarative `RANGE` monthly partitioned tables + initial partitions, indexes, and all FKs with PG 15+ column-specific `ON DELETE SET NULL ("<col>")`. |
| `0003` | `20261231000300_checks_triggers_rls_and_grants` | **73** `CHECK` constraints, deferred double-entry balance trigger (`trg_ledger_postings_balanced`), **79** `updated_at` triggers, **22** immutable append-only triggers + `REVOKE UPDATE, DELETE`, **5** `SECURITY DEFINER` pre-tenant lookup functions, **`ENABLE` + `FORCE ROW LEVEL SECURITY`**, and least-privilege `GRANT`s. |
| `0004` | `20261231000400_specialized_indexes` | Partial soft-delete uniques, `HYBRID` `COALESCE(tenant_id, ZERO_UUID)` functional uniques, provider idempotency partial uniques, covering `INCLUDE` QR scan index, `GIN` (`tsvector`, `gin_trgm_ops`, `jsonb_path_ops`, `array_ops`), and `HNSW` (`vector_cosine_ops`). |

---

## 3. Schema Change Workflow (Zero-Drift Rule)

1. Edit the owning domain file under `database/prisma/schema/`.
2. Run `npm run db:validate && npm run db:generate`.
3. Generate a **reviewable** SQL migration without blindly applying it:
   ```bash
   npm run db:migrate:dev -- --name <snake_case_description>
   ```
4. Inspect the generated `migration.sql` carefully:
   - Add session safety guards (`SET lock_timeout = '3s'; SET statement_timeout = '60s';`).
   - Add any companion `CHECK`, `FORCE RLS`, trigger, partial/GIN/HNSW index, or `ON DELETE SET NULL ("<col>")` SQL manually (never rely on Prisma DSL for unsupported PostgreSQL objects).
   - For populated production tables (`>1M` rows), follow **Expand → Backfill → Contract** and run `CREATE INDEX CONCURRENTLY` outside a transaction block.
5. Never run `prisma db push` in staging or production.
6. Test in an isolated test database (`npm run db:migrate:test`), execute `database/scripts/verify_rls_ct04.sql`, and commit both `.prisma` and `migration.sql` changes together.

### Migration Review Checklist
- [ ] Does every new tenant-scoped table include `tenant_id`, composite `UNIQUE (tenant_id, id)` if referenced, and `ENABLE` + `FORCE ROW LEVEL SECURITY` using `app.current_tenant_id`?
- [ ] Do all composite tenant FKs use PG 15+ column-specific `ON DELETE SET NULL ("<col>")`?
- [ ] Are destructive drops (`DROP TABLE`, `DROP COLUMN`) split into a Contract release after dual-read/write removal?
- [ ] Does the migration avoid `ACCESS EXCLUSIVE` locks on large tables?
- [ ] Is `verify_rls_ct04.sql` passing with `0` unforced tables and `0` elevated `app_runtime` privileges?

---

## 4. Test & Deployment Migration Commands

| Context | Command | Notes |
| :--- | :--- | :--- |
| **Validate schema offline** | `npm run db:validate` | No DB required. |
| **Regenerate Prisma Client** | `npm run db:generate` | Outputs to `server/database/generated/prisma`. |
| **Safe inspection** | `npm run db:status` | Redacts credentials; reports local migration count + live status if configured. |
| **Prisma status check** | `npm run db:migrate:status` | Requires `DIRECT_DATABASE_URL` / `DATABASE_URL`. |
| **Test DB migration** | `npm run db:migrate:test` | Runs `prisma migrate deploy` with `NODE_ENV=test`. |
| **Staging / Prod deploy** | `npm run db:migrate:deploy` | Executed by CI/CD pipeline using `DIRECT_DATABASE_URL` (`db_migrator`). Never runs automatically at app startup. |
| **Isolated dev/test reset** | `CONFIRM_DB_RESET=YES_ISOLATED_DEV_OR_TEST npm run db:reset:dev` | Guarded by `scripts/db-reset-guard.ts`; blocks `staging`, `production`, remote hosts, and non-dev/test DB names. |
| **Weekly partition upkeep** | `psql "$DIRECT_DATABASE_URL" -f database/scripts/ensure_partitions.sql` | Keeps `current - 1m` through `current + 3m` + `DEFAULT` partitions ready. |

---

## 5. Backup, Restore & Database Inspection

### Logical Backup & Restore (Staging / Dev / Audit Snapshots)
```bash
# Custom-format compressed backup (excludes secrets in output path)
pg_dump --format=custom --no-owner --no-acl --file="backup_$(date +%Y%m%d_%H%M%S).dump" "$DIRECT_DATABASE_URL"

# Restore into an EMPTY isolated database (NEVER restore blindly over production)
pg_restore --no-owner --no-acl --clean --if-exists --dbname="$ISOLATED_RESTORE_URL" backup_YYYYMMDD_HHMMSS.dump

# Verify post-restore integrity
psql "$ISOLATED_RESTORE_URL" -f database/scripts/verify_rls_ct04.sql
```

### Production Recovery Policy
- Continuous WAL archiving + automated daily snapshots targeting **RPO ≤ 5 minutes** and **RTO ≤ 30 minutes** (tracked in `dr_drill_reports`).
- Roll back application code rather than running destructive `down` migrations against Expand-phase changes.

### Troubleshooting

| Symptom | Likely Cause | Resolution |
| :--- | :--- | :--- |
| `invalid input syntax for type uuid` inside RLS | `withTenantContext()` not used or empty GUC cast | Ensure queries run inside `withTenantContext()`; policies guard empty strings with `NULLIF(..., '')::uuid`. |
| `null value in column "tenant_id"` on parent delete | Bare `ON DELETE SET NULL` on composite FK | Use PG 15+ column-specific `ON DELETE SET NULL ("<col>")`. |
| `Table <x> is append-only/immutable` | Direct `UPDATE`/`DELETE` on audit/ledger/consent table | Expected behavior. Append a reversing/correction record instead. |
| `Unbalanced journal ... DR != CR` | `ledger_postings` commit doesn't balance | Ensure every journal has `>= 2` postings with `SUM(debit_minor) = SUM(credit_minor)` inside one transaction. |
| `BLOCKED: Tier 2 demo seed ...` | Attempted demo seed with `NODE_ENV=staging\|production` | Expected safety guard. Only run `db:seed:system` outside dev/preview. |
| `db:migrate:deploy` hangs | PgBouncer transaction pool used | Switch CLI/CI migration runner to `DIRECT_DATABASE_URL` (port `5432`). |
