# ADR-002: PostgreSQL 16+ with Prisma ORM as Sole Primary System of Record

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-002` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-04`) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `CON-02`, `DOC-007` (All DB Persistence specs), `DOC-010` §6, `AR-07`, `AR-13` |
| **Scope** | Primary Database Engine, ORM, Extensions, Partitioning & Migrations |

---

## Decision
Standardize on **PostgreSQL 16+** (with `pgvector`, `pg_trgm`, `citext`, and `pgcrypto` extensions) accessed through **Prisma ORM** as the **sole primary transactional database** for all business state. **Firestore or any NoSQL document database must never replace PostgreSQL** for core business data.

## Context
Commercial event, form, workflow, AI, and payment operations demand strict ACID invariants:
* Zero-oversell flash-sale ticket inventory (`CHECK (sold_qty + held_qty <= capacity)` + atomic updates).
* Balanced double-entry financial ledger journals (`SUM(debit) = SUM(credit)` in integer minor units).
* Approval quorum concurrency locks (granting strictly 1 winner on simultaneous `ANY_ONE` votes).
* Versioned dynamic form schemas and submissions (`JSONB` with GIN indexing).
* Engine-enforced multi-tenant isolation (`FORCE ROW LEVEL SECURITY`).
* Transactional RAG embedding deletion consistency (`pgvector` inside the same DB).

## Alternatives
1. **Cloud Firestore / MongoDB (NoSQL Document DB)**:
   * *Rejected*: Violates `CON-02`, lacks native relational foreign keys, mature double-entry SQL constraints, `CHECK` inventory guards, complex cross-tab BI SQL joins, and native PostgreSQL `FORCE RLS`.
2. **MySQL 8+**:
   * *Rejected*: Lacks native `FORCE ROW LEVEL SECURITY`, inferior `JSONB`/GIN indexing, no native `pgvector` equivalent ecosystem, weaker DDL transaction safety for migrations.
3. **Polyglot Persistence Day-1 (PostgreSQL + MongoDB for Forms + Pinecone for Vectors)**:
   * *Rejected*: Splits transactional consistency (e.g., form delete vs. submission vs. vector chunk), triples operational cost and backup/DR complexity, breaks unified RLS governance.

## Selected Approach
* **Database Engine**: Managed PostgreSQL 16+ HA (Multi-AZ synchronous standby + streaming Read Replicas for BI/analytics/exports).
* **Extensions**: `pgvector` (RAG embeddings), `pg_trgm` (fuzzy search), `citext` (case-insensitive emails/slugs where needed), `uuid`/`pgcrypto` (UUIDv7/v4 + hash helpers).
* **ORM Layer**: Prisma ORM with strict **custom Prisma Client Extension** wrapping `withTenantContext(tenantId, tx => ...)`. Raw/unwrapped Prisma client injection into domain services is prohibited via CI lint rules (`AR-07`).
* **Hybrid Relational + JSONB**: Core identifiers, foreign keys, statuses, timestamps, and monetary amounts live in strongly typed SQL columns; variable structures (form ASTs, dynamic answers, website block trees, workflow DAG definitions, audit diffs) live in validated `JSONB` columns with targeted GIN indexes.
* **Connection Pooling**: **PgBouncer in Transaction Pooling Mode** sitting between all API/worker pods and PostgreSQL.
* **Partitioning & Immutability**: Monthly declarative range partitioning on high-growth append tables (`form_submissions`, `analytics_events`, `workflow_execution_steps`, `webhook_deliveries`, `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `ai_usage_ledger`). Append-only DB triggers block `UPDATE`/`DELETE` on audit logs, posted ledger entries, issued invoices, published `form_versions`, and `checkin_logs`.
* **Migration Discipline**: Prisma Migrate following strict **Expand → Backfill → Contract** zero-downtime rules; CI migration linter rejects destructive locks and missing `CREATE INDEX CONCURRENTLY` or missing `FORCE RLS` statements on new tenant tables.

## Advantages
* Ironclad ACID consistency, referential integrity, and engine-level `FORCE RLS`.
* Unified transactional backup/PITR (`RPO ≤5m`), single compliance audit surface, and zero dual-write sync bugs.
* Strong TypeScript end-to-end type safety via Prisma generated clients.
* Native `JSONB`, FTS, and `pgvector` dramatically reduce Day-1 infrastructure footprint.

## Disadvantages
* Prisma does not natively model PostgreSQL RLS policies, partial/GIN indexes, triggers, or partitioning in `schema.prisma`—these must be managed cleanly in custom SQL migration files.
* Prisma interactive transactions under heavy concurrency require careful tuning to avoid holding connections too long.
* Vertical write scaling ceiling on a single primary node above extreme throughput levels.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Prisma + PgBouncer pool bleed (`AR-07`) | Enforce `SET LOCAL` exclusively inside `$transaction` (never session `SET`); verify with concurrent Tenant A/B pool-reuse tests (`P157`). |
| Blocking DDL migrations lock live tables (`AR-13`) | Expand → Backfill → Contract + `lock_timeout` + `statement_timeout` + CI migration linter + staging rehearsal. |
| Large JSONB payloads bloat TOAST tables | Enforce payload size limits (`VAL-015`), store binary uploads in S3 only, avoid `SELECT *` on JSONB columns in list queries. |

## Future Migration Considerations
* **Stage 1 (Launch–Growth)**: Single HA Primary + 1–2 Read Replicas + Monthly Table Partitioning.
* **Stage 2 (High BI Volume)**: Offload append-only `analytics_events` rollups to ClickHouse / TimescaleDB / OLAP replica while keeping PostgreSQL authoritative for all OLTP state.
* **Stage 3 (Enterprise Cell Sharding)**: Route largest Fortune 500 or regional-residency tenants (EU/US/APAC) to dedicated PostgreSQL shard clusters via a tenant-to-shard directory lookup without altering domain logic.
