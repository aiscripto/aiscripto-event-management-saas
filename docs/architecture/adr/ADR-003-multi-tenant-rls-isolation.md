# ADR-003: Five-Layer Multi-Tenant Isolation with PostgreSQL `FORCE RLS`

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-003` |
| **Status** | Accepted (Aligned with `DOC-007` Domain B & `DOC-010` §6) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `R-02`, `NFR-04`, `TENANT-FR-001..004`, `AC-008..011`, `NEG-010..012`, `AR-02`, `AR-07` |
| **Scope** | Database, Cache, Storage, Search, Queue, Vector & API Tenant Isolation |

---

## Decision
Implement **shared-database, shared-schema multi-tenancy** for all commercial plans protected by a **mandatory five-layer defense-in-depth isolation architecture**, anchored at the database layer by PostgreSQL **`ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`** using transaction-local `app.current_tenant_id`.

## Context
A single cross-tenant data leak exposes customer PII, event revenue, contracts, or proprietary AI knowledge bases—representing an existential enterprise trust and regulatory failure (`R-02`). Relying solely on developers remembering `WHERE tenant_id = ?` in every ORM query fails inevitably as a codebase grows to 38 domains and 160 FRs. Conversely, provisioning a separate PostgreSQL database per tenant for self-serve Free/Starter/Pro tiers creates unsustainable migration fan-out, idle connection waste, and high COGS.

## Alternatives
1. **Database-per-Tenant (Silo Model)**: Separate PG database for every org.
   * *Rejected as default*: Operational nightmare running Prisma migrations across 10,000+ databases; high connection overhead; expensive idle compute. *(Preserved as a future Enterprise cell-shard tier option).*
2. **Schema-per-Tenant (Bridge Model)**: One PG schema per org inside one DB.
   * *Rejected*: PostgreSQL catalog bloat and poor `shared_buffers`/autovacuum/PgBouncer performance past ~1,000 schemas; painful migration orchestration.
3. **Application-Layer `WHERE` Filter Only**: No database RLS.
   * *Rejected*: Zero blast-radius protection if a single query, raw SQL report, or AI tool forgets the tenant predicate (`NEG-011`).

## Selected Approach
Five independent isolation layers—all must fail before data leaks:
1. **Layer 1 — Edge & Tenant Resolution (`TENANT-FR-002`)**: Resolve `tenant_id` strictly from signed JWT membership claims, hashed API key lookup, or DNS-verified custom domain `Host` → `tenant_id` mapping. Reject spoofed `X-Tenant-Id` headers (`403 ERR-007`).
2. **Layer 2 — Auth & Tenant Context Middleware (`AsyncLocalStorage`)**: Verify tenant lifecycle (`ACTIVE`/`TRIAL`/`PAST_DUE_GRACE`), resolve effective permissions, and bind `{tenantId, workspaceId, actorId, correlationId}` inside Node `AsyncLocalStorage` for both HTTP requests and BullMQ jobs.
3. **Layer 3 — Default-Deny RBAC + Workspace + Resource ACL Guard**: Enforce workspace boundaries and `resource_acls` inside the verified tenant scope.
4. **Layer 4 — PostgreSQL `FORCE ROW LEVEL SECURITY` (`TENANT-FR-003`)**:
   * App connects via a dedicated **non-superuser, `NOBYPASSRLS`** DB role (`app_runtime`) through PgBouncer transaction pooling.
   * Every tenant-owned table enforces `tenant_id UUID NOT NULL` as the leading column of composite indexes plus:
     ```sql
     ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
     ALTER TABLE <table> FORCE ROW LEVEL SECURITY;
     CREATE POLICY tenant_isolation ON <table>
       USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
       WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
     ```
   * Queries run strictly inside `withTenantContext(tenantId, fn)` issuing `SET LOCAL app.current_tenant_id = $1`, failing closed (0 rows) if unset.
   * Audited Super Admin cross-tenant operations use a separate restricted path/role requiring hardware MFA + support ticket reason + immutable `security_audit_logs` write.
5. **Layer 5 — Non-SQL Namespace Isolation (`TENANT-FR-004`)**:
   * Redis: Mandatory `t:{tenant_id}:` key prefix enforced by `TenantRedisService`.
   * Object Storage: Mandatory `tenants/{tenant_id}/` path prefix.
   * Search: Mandatory injected `tenant_id` filter clause.
   * Queues/Outbox: Mandatory `tenantId` header; workers fail fast to DLQ if missing (`ERR-011`).
   * `pgvector` RAG: RLS + `visibility_scope` filter (`INTERNAL` vs `PUBLIC_EVENT`).

## Advantages
* Mathematically enforced fail-closed isolation even against developer query omissions.
* Instant O(1) tenant provisioning (`P031`) and single-pass schema migrations across all tenants.
* Satisfies Fortune 500 and Higher-Ed security review questionnaires (`BO-03`).
* Dramatically lower infrastructure cost per tenant compared to DB-per-tenant.

## Disadvantages
* Slight per-transaction overhead for `SET LOCAL` (sub-millisecond) and RLS predicate evaluation (mitigated by leading `tenant_id` indexes).
* Requires careful engineering around PgBouncer pooling and Prisma `$transaction` scoping.
* Non-tenant global lookup operations (e.g., login email lookup, webhook event routing) require explicit narrowly scoped functions/policies.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Developer forgets to apply RLS on a new migration table | Automated CI migration test queries `pg_class.relrowsecurity` & `relforcerowsecurity` across every table with `tenant_id` column and fails build if missing (`P157`). |
| Unaudited platform-admin bypass misuse | Separate DB role + mandatory ticket ID, TTL, MFA, and immutable SIEM-alerted audit record (`NEG-060`). |
| Cross-tenant cache key collision | Ban raw Redis client usage outside `TenantRedisService` wrapper. |

## Future Migration Considerations
Because every table and repository already carries `tenant_id` as a partition/shard-ready leading key, migrating ultra-large Enterprise or strict data-residency tenants (EU/US/APAC) to **dedicated regional database cells (Hybrid Pool + Silo)** requires only a tenant-to-cluster connection router—zero domain query rewrites.
