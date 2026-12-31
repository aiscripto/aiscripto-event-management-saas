# Database Migration, Partitioning & Seed Strategy Plan (`PROMPT 024`)

> **Document ID**: `DOC-024D` · **Phase**: `06 — Database Architecture` · **Prompt**: `PROMPT 024 — Complete Database Schema Design`
> **Target Engine**: **PostgreSQL `18.x` GA** *(strict SQL compatibility down to PostgreSQL `16+`)* · **Companion Docs**: [`24_COMPLETE_DATABASE_SCHEMA.md`](./24_COMPLETE_DATABASE_SCHEMA.md), [`24_PRISMA_SCHEMA_SPECIFICATION.md`](./24_PRISMA_SCHEMA_SPECIFICATION.md), [`24_DATABASE_CONSTRAINTS_AND_INDEXES.md`](./24_DATABASE_CONSTRAINTS_AND_INDEXES.md)
> **Scope Notice**: Specification only. Zero SQL migration files, Prisma configs, or seed scripts are created or executed in `PROMPT 024`.

---

## 1. Migration Philosophy, Safety Guardrails & Tooling

### 1.1 Zero-Downtime Expand → Backfill → Contract Standard

Every production migration after initial bootstrap follows three separate releases so old and new application pods operate concurrently without outage:

1. **Expand**: Add nullable columns, new tables, companion `NOT VALID` constraints, and `CREATE INDEX CONCURRENTLY` (never blocking live reads/writes).
2. **Backfill**: Run idempotent batched worker jobs (`LIMIT 5000` with sleep jitter) populating derived values; dual-write new + legacy shapes in application code.
3. **Contract**: Validate constraints (`ALTER TABLE ... VALIDATE CONSTRAINT`), switch reads, drop legacy columns/indexes in a subsequent release.

### 1.2 Mandatory Session Safety Settings

Every migration runner script MUST open its direct session (`DIRECT_DATABASE_URL`, bypassing PgBouncer transaction pooling) using the `db_migrator` role with bounded lock/statement timeouts:

```sql
SET lock_timeout = '3s';        -- Abort quickly rather than queueing live traffic behind DDL locks
SET statement_timeout = '60s';  -- Bound accidental full-table rewrites (exempt CONCURRENTLY index builds)
SET idle_in_transaction_session_timeout = '30s';
```

### 1.3 Target `database/` Folder Layout (To Be Created in `PROMPT 025`)

```text
database/
├── prisma.config.ts               # Prisma 7.x datasource URL & multi-file schema pointer
├── prisma/
│   └── schema/                    # 13 domain .prisma files (01_identity → 13_analytics_admin_infra)
├── migrations/                    # Ordered versioned SQL migrations (Waves 1–10 bootstrap + future deltas)
│   ├── 0001_extensions_and_roles/
│   ├── 0002_global_catalogs/
│   ├── ...
│   └── 0010_concurrent_indexes/
├── seeds/
│   ├── tier1_system_reference.ts  # Idempotent, safe in ALL environments (incl. production)
│   ├── tier2_dev_demo_data.ts     # Synthetic demo orgs/events (HARD-BLOCKED when NODE_ENV=production)
│   └── tier3_test_fixtures.ts     # Deterministic ephemeral Tenant A / Tenant B isolation fixtures
└── scripts/
    ├── verify_rls_ct04.sql        # Catalog assertion: relrowsecurity & relforcerowsecurity
    └── ensure_partitions.sql      # Monthly partition pre-creation runner
```

---

## 2. Safe 10-Wave Bootstrap Implementation Order (`186` Baseline Tables)

Executing tables in the exact wave sequence below guarantees zero forward-reference errors during clean environment provisioning:

| Wave | Name | Scope & Objects Created | Rationale / Dependency Gate |
| :---: | :--- | :--- | :--- |
| **Wave 1** | **Extensions, Roles & Base Functions** | `pgcrypto`, `citext`, `pg_trgm`, `vector` (`infrastructure/docker/init-postgres.sql`); roles `db_migrator`, `app_runtime` (`NOBYPASSRLS`), `app_readonly`, `app_audit_writer`; base helpers `fn_set_updated_at()`, `fn_block_mutation()`, `fn_block_published_mutation()`, `fn_compute_chain_hash()` | Required before any `CITEXT`, `vector(1536)`, `digest()`, or trigger definitions. |
| **Wave 2** | **Foundation & Global Catalogs** | `permissions`, `plans`, `feature_definitions`, `event_categories`, `site_themes`, `form_themes`, `ai_provider_configs`, `ai_model_configs`, `ai_assistant_definitions`, `integration_definitions`, `feature_flags`, `system_settings`, `incident_records`, `dr_drill_reports` | Pure global/hybrid reference anchors with zero tenant dependencies. |
| **Wave 3** | **Identity & Authentication Core** | `users`, `user_identities`, `user_preferences`, `user_mfa_methods`, `user_backup_codes`, `auth_sessions`, `password_reset_tokens`, `email_verification_tokens`, `magic_link_tokens`, `oauth_authorization_codes`, `passkey_credentials` *(circular FKs to `tenants`/`workspaces`/`sso_providers` omitted until Wave 8)* | Global user identities precede tenant membership bindings. |
| **Wave 4** | **Tenancy, Orgs, Teams & RBAC** | `tenants`, `tenant_domains`, `tenant_settings`, `tenant_lifecycle_events`, `sso_providers`, `workspaces`, `departments`, `department_memberships`, `tenant_memberships`, `invitations`, `roles`, `role_permissions`, `member_roles`, `resource_grants`, `team_groups`, `team_group_members`, `api_keys` | Establishes `tenants(id)` and `(tenant_id, id)` anchor unique keys required by every downstream composite FK. |
| **Wave 5** | **Core Business Domains** | `file_objects`, `event_venues`, `event_speakers`, `event_sponsors`, `event_templates`, `events`, `event_tracks`, `event_sessions`, `event_team_members`, `event_status_history`, `form_templates`, `forms`, `form_versions`, `form_sections`, `form_fields`, `form_logic_rules`, `form_calculations`, `form_validation_rules`, `form_drafts`, `surveys`, `survey_questions`, `polls`, `poll_options`, `quizzes`, `quiz_questions`, `event_sites`, `event_site_pages`, `site_preview_tokens`, `crm_companies`, `crm_contacts`, `crm_segments` *(circular `events.registration_form_id`, `forms.active_version_id` omitted until Wave 8)* | All core tenant workspaces, events, forms, sites, and CRM roots. |
| **Wave 6** | **Dependent Business Domains** | `form_submission_files`, `form_submission_revisions`, `survey_responses`, `poll_votes`, `quiz_attempts`, `ticket_types`, `promo_codes`, `orders`, `order_items`, `inventory_holds`, `waitlist_entries`, `issued_tickets`, `ticket_transfers`, `ticket_cancellations`, `event_attendees`, `checkin_devices`, `checkin_logs`, `checkin_conflicts`, `badge_templates`, `session_attendance`, `push_subscriptions`, `attendee_bookmarks`, `workflows`, `workflow_versions`, `workflow_nodes`, `workflow_edges`, `workflow_executions`, `approval_policies`, `approval_requests`, `approval_decisions`, `approval_delegations`, `ai_prompt_versions`, `ai_tenant_configs`, `ai_knowledge_bases`, `ai_kb_documents`, `ai_kb_chunks`, `ai_conversations`, `ai_messages`, `ai_tool_definitions`, `ai_eval_runs`, `ai_content_drafts`, `payment_accounts`, `payment_intents`, `payment_transactions`, `payment_webhook_events`, `refunds`, `ledger_accounts`, `ledger_journals`, `ledger_postings`, `invoices`, `invoice_line_items`, `credit_notes`, `subscriptions`, `billing_invoices`, `billing_transactions`, `dunning_attempts`, `doc_templates`, `doc_template_versions`, `generated_docs`, `esign_envelopes`, `esign_signers`, `esign_audit_events`, `consent_records`, `communication_preferences`, `message_templates`, `sender_domains`, `campaigns`, `suppression_list`, `in_app_notifications`, `preference_tokens`, `integration_connections`, `integration_credentials`, `integration_sync_records`, `webhook_endpoints`, `inbound_webhooks`, `developer_apps`, `analytics_rollups`, `custom_reports`, `scheduled_reports`, `async_exports`, `data_retention_policies`, `legal_holds`, `dsr_requests`, `compliance_evidence_snapshots`, `impersonation_sessions`, `abuse_takedowns`, `outbox_events`, `idempotency_keys` | Remaining non-partitioned domain tables respecting intra-domain parent-before-child ordering. |
| **Wave 7** | **All `12` Monthly Partitioned Tables** | Parent `PARTITION BY RANGE` DDL + `fn_ensure_monthly_partitions()` + pre-created partitions (`current - 1m` through `current + 3m` + `DEFAULT` safety partition) for all **12** high-volume tables (`§2.1` below). | Isolates partition DDL, composite PKs `(id, <partition_key>)`, and retention lifecycle. |
| **Wave 8** | **Deferred Circular FKs & Composite Checks** | All `12` deferred circular `FOREIGN KEY` constraints (`24_DATABASE_CONSTRAINTS_AND_INDEXES.md` §1.3) + deferred constraint trigger `trg_ledger_postings_balanced` (`DEFERRABLE INITIALLY DEFERRED`). | Every referenced table exists before closing circular edges cleanly. |
| **Wave 9** | **Triggers, `SECURITY DEFINER`, `FORCE RLS` & Grants** | `updated_at` triggers, `fn_block_mutation()` triggers on append-only tables, `fn_block_published_mutation()`, 5 `SECURITY DEFINER` pre-tenant routing helpers, **`ENABLE` + `FORCE ROW LEVEL SECURITY` + `CREATE POLICY`** on every `TENANT-RLS`, `WORKSPACE-RLS`, and `HYBRID` table, and `REVOKE UPDATE, DELETE` from `app_runtime` on immutable tables. | Hardens tenant isolation and immutability prior to exposing DB to application traffic. |
| **Wave 10** | **Non-Blocking Indexes & Verification Gate** | Partial uniques, `COALESCE(tenant_id, ZERO_UUID)` functional uniques, partial B-tree indexes, `GIN` (`tsvector`, `gin_trgm_ops`, `jsonb_path_ops`, `array_ops`), `HNSW` (`vector_cosine_ops`), covering `INCLUDE` index `idx_issued_tickets_qr_cover`, followed by **`CT-04` RLS catalog audit**. | Must run outside transactional block for `CREATE INDEX CONCURRENTLY`. |

### 2.1 Complete List of All `12` Monthly Partitioned Tables (Wave 7)

| # | Table Name | Partition Key | PK | Hot PG Retention | Archive / Purge Strategy |
| :---: | :--- | :--- | :--- | :---: | :--- |
| 1 | `auth_audit_logs` | `occurred_at` | `(id, occurred_at)` | `12m` | Detach → S3 WORM (`7y`) |
| 2 | `org_audit_logs` | `occurred_at` | `(id, occurred_at)` | `12m` | Detach → S3 WORM (`7y`) |
| 3 | `security_audit_logs` | `occurred_at` | `(id, occurred_at)` | `12m` | Detach → S3 WORM (`7y`) |
| 4 | `form_submissions` | `created_at` | `(id, created_at)` | `24m` *(policy)* | Detach → cold archive / DSR anonymize |
| 5 | `form_submission_answers` | `created_at` | `(id, created_at)` | `24m` *(policy)* | Detach aligned with parent `form_submissions` |
| 6 | `workflow_execution_steps` | `started_at` | `(id, started_at)` | `90d` | Detach → drop post-export |
| 7 | `ai_execution_logs` | `created_at` | `(id, created_at)` | `90–180d` | Detach → cold archive |
| 8 | `ai_usage_ledger` | `created_at` | `(id, created_at)` | `18m` | Detach → billing archive (`7y`) |
| 9 | `usage_meter_events` | `occurred_at` | `(id, occurred_at)` | `18m` | Detach → billing archive (`7y`) |
| 10 | `message_logs` | `created_at` | `(id, created_at)` | `90–180d` | Detach → cold archive |
| 11 | `webhook_deliveries` | `attempted_at` | `(id, attempted_at)` | `90d` | Detach → drop |
| 12 | `analytics_events` | `occurred_at` | `(id, occurred_at)` | `90–180d` | Detach → S3 Parquet lake |

> **Operational Cron**: Schedule `fn_ensure_monthly_partitions(months_ahead := 3)` weekly via platform ops job + alert if next month's partition is missing (prevents rows falling into the `DEFAULT` partition).

---

## 3. Circular Dependency Inventory & Exact Resolution Strategy

| Cycle | Tables Involved | Resolution Strategy |
| :--- | :--- | :--- |
| **User ↔ Tenant/Workspace Defaults** | `users.default_tenant_id` → `tenants`; `user_preferences.default_workspace_id` → `workspaces` | Create `users`/`user_preferences` in Wave 3 without FK; attach FKs in **Wave 8**. |
| **Auth Identity ↔ SSO Provider** | `user_identities.sso_provider_id` → `sso_providers`; `auth_sessions.active_tenant_id` → `tenants` | Create auth tables in Wave 3, `sso_providers`/`tenants` in Wave 4; attach FKs in **Wave 8**. |
| **Event ↔ Registration Form** | `events.registration_form_id` ↔ `forms.event_id` | Create both in Wave 5 with `forms.event_id` FK inline; attach `events.registration_form_id` FK in **Wave 8**. |
| **Versioned Headers ↔ Versions** | `forms.active_version_id` ↔ `form_versions.form_id`; `workflows.active_version_id` ↔ `workflow_versions.workflow_id`; `doc_templates.active_version_id` ↔ `doc_template_versions.template_id` | Child version carries inline FK to header; header's nullable `active_version_id` FK attached in **Wave 8**. |
| **Issued Ticket ↔ Attendee** | `issued_tickets.attendee_id` ↔ `event_attendees.issued_ticket_id` | Both created in Wave 6 (`event_attendees.issued_ticket_id` inline); attach `issued_tickets.attendee_id` FK in **Wave 8**. |
| **Inventory Hold ↔ Order** | `inventory_holds.order_id` ↔ `orders` (`registration_session_id`) | Create `inventory_holds` nullable `order_id` inline without FK; attach in **Wave 8**. |
| **Ticket Cancellation ↔ Refund** | `ticket_cancellations.refund_id` ↔ `refunds` | Attach `ticket_cancellations.refund_id` FK in **Wave 8** after `refunds` exists. |
| **Payment Intent ↔ Subscription** | `payment_intents.subscription_id` ↔ `subscriptions` | Attach FK in **Wave 8** if ordered separately. |
| **Self-Referential Trees** | `departments.parent_department_id`, `event_categories.parent_id`, `form_sections.parent_section_id`, `ledger_journals.reversal_of_journal_id` | Supported natively by PostgreSQL inline self-referencing FKs (composite `(tenant_id, parent_id)` where tenant-scoped); cycle/depth checks (`depth BETWEEN 0 AND 10`) enforced in app + `CHECK`. |

---

## 4. Three-Tier Seed Strategy (`database/seeds/`)

| Tier | File | Environments Allowed | Idempotency Key & Safety Rules | Contents |
| :--- | :--- | :---: | :--- | :--- |
| **Tier 1: System Reference Data** | `tier1_system_reference.ts` | **Dev, Test, Staging, Production** | `INSERT ... ON CONFLICT DO UPDATE/NOTHING` on natural keys (`key`, `code`, `slug`). Runs via `db_migrator` or audited bootstrap job. Zero PII or demo records. | `permissions`, system `roles` (`tenant_id IS NULL`) + `role_permissions`, `plans`, `feature_definitions`, `integration_definitions`, `ai_provider_configs` (non-secret metadata only), `ai_model_configs`, `ai_assistant_definitions` (8 assistants), starter `event_templates` / `form_templates` / `form_themes` / `site_themes` / `message_templates`, `system_settings`, baseline `feature_flags`. |
| **Tier 2: Development Demo Data** | `tier2_dev_demo_data.ts` | **Local Dev & Preview ONLY** | **Hard runtime guard**: `if (process.env.NODE_ENV === 'production') throw new Error('Blocked');`. Uses clearly synthetic `@example.test` emails and non-routable Stripe test IDs. | 2 sample tenants (`Acme Events`, `Summit Corp`), workspaces, sample conferences/workshops, published registration form + submissions, ticket tiers, demo promo code, sample website theme, mock non-sensitive workflow graph. |
| **Tier 3: Test Fixtures** | `tier3_test_fixtures.ts` | **Automated CI / Test DB ONLY** | Deterministic UUIDv7 fixture IDs; reset per suite inside isolated test schema/transaction. | **Tenant A & Tenant B** isolation pair (`CT-01`–`CT-14` cross-tenant read/write/delete rejection), flash-sale oversell concurrency fixture (`sold_qty + held_qty <= total_qty`), approval quorum & non-self-delegation fixture, double-entry unbalanced journal rejection fixture, DSR legal-hold block fixture (`ERR-105`). |

---

## 5. Rollback, Drift Detection & Post-Migration Verification Queries

### 5.1 Rollback Policy

- **Never run destructive `down` migrations blindly in production.** For Expand-phase migrations, rollback is simply reverting the application image while leaving nullable/additive columns dormant.
- For data-corrupting defects, execute a targeted forward fix migration or restore via PITR (`RPO ≤5m`, `RTO ≤30m` verified in `dr_drill_reports`).
- In local/CI environments, full rebuild from empty database (`Wave 1 → Wave 10`) MUST succeed deterministically on every PR.

### 5.2 Mandatory Post-Migration Verification Queries

```sql
-- 1. CT-04 RLS Audit Gate: MUST return 0 rows (every tenant/workspace/hybrid table forced!)
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN information_schema.columns col
    ON col.table_schema = n.nspname
   AND col.table_name = c.relname
   AND col.column_name = 'tenant_id'
 WHERE n.nspname = 'public'
   AND c.relkind IN ('r', 'p')
   AND c.relname NOT IN ('tenants')
   AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
 ORDER BY c.relname;

-- 2. Verify all 12 expected partitioned tables exist with child partitions
SELECT parent.relname AS partitioned_table,
       COUNT(child.oid) AS partition_count
  FROM pg_class parent
  JOIN pg_inherits i ON i.inhparent = parent.oid
  JOIN pg_class child ON child.oid = i.inhrelid
 WHERE parent.relkind = 'p'
 GROUP BY parent.relname
 ORDER BY parent.relname;

-- 3. Detect app_runtime dangerous privileges (MUST return 0 rows)
SELECT rolname, rolsuper, rolbypassrls, rolcreatedb
  FROM pg_roles
 WHERE rolname = 'app_runtime'
   AND (rolsuper OR rolbypassrls OR rolcreatedb);

-- 4. Detect unvalidated CHECK / FK constraints left behind after deploy (MUST return 0 rows)
SELECT conname, conrelid::regclass AS table_name, contype
  FROM pg_constraint
 WHERE NOT convalidated
 ORDER BY table_name, conname;

-- 5. Detect foreign keys lacking a supporting leading index (performance audit)
SELECT c.conrelid::regclass AS table_name,
       c.conname AS fk_name,
       string_agg(a.attname, ', ' ORDER BY k.ord) AS fk_columns
  FROM pg_constraint c
  CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
 WHERE c.contype = 'f'
   AND NOT EXISTS (
     SELECT 1 FROM pg_index i
      WHERE i.indrelid = c.conrelid
        AND i.indkey[0] = (c.conkey)[1]
   )
 GROUP BY c.conrelid, c.conname
 ORDER BY table_name, fk_name;
```

---

## 6. `PROMPT 025` Execution Readiness Checklist & Gap Disposition

| Check | Status | Notes |
| :--- | :---: | :--- |
| **`GAP-01`–`GAP-08` handling** | Documented | Do **not** mix into `PROMPT 025` initial bootstrap; track for their owning phases (`GAP-03` `promo_code_redemptions` flagged **High** before `P063`). |
| **`UDM-01` (ORM choice)** | Pending Ratification | Spec targets **Prisma `7.x`** + `@prisma/adapter-pg` + `database/prisma.config.ts`. Confirm prior to installing packages in `PROMPT 025`. |
| **`UDM-02` (PK generation)** | Pending Ratification | App-layer RFC 9562 **UUIDv7** with `gen_random_uuid()` SQL fallback. |
| **`UDM-03` (Form answers)** | Pending Ratification | Hybrid `form_submissions.answers_jsonb` + `form_submission_answers` partitioned table. |
| **`UDM-04` (Composite tenant FKs)** | Pending Ratification | `(tenant_id, id)` unique targets + composite FKs on all tenant child relations. |
| **Clean PG 18 + PG 16 compatibility** | Designed | Zero PG-18-exclusive syntax blocks PG 16 execution; `ON DELETE SET NULL (col)` requires PG 15+. |
| **Code/DB changes made in `PROMPT 024`?** | **NO (Compliant)** | Pure specification deliverables only. |
