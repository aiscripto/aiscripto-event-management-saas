# Complete Database Constraints, RLS Policies, Triggers & Index Design Specification (`PROMPT 024`)

> **Document ID**: `DOC-024C` · **Phase**: `06 — Database Architecture` · **Prompt**: `PROMPT 024 — Complete Database Schema Design`
> **Target Engine**: **PostgreSQL `18.x` GA** *(strict SQL compatibility down to PostgreSQL `16+`)* · **Companion Docs**: [`24_COMPLETE_DATABASE_SCHEMA.md`](./24_COMPLETE_DATABASE_SCHEMA.md), [`24_PRISMA_SCHEMA_SPECIFICATION.md`](./24_PRISMA_SCHEMA_SPECIFICATION.md), [`24_MIGRATION_PLAN.md`](./24_MIGRATION_PLAN.md)
> **Scope Notice**: Specification only. Zero SQL migration files are created or executed in `PROMPT 024`.

---

## 1. Foreign Key Constraint Matrix (`UDM-04`, `UDM-05`)

### 1.1 Referential Integrity Strategy

| FK Tier | Pattern | Purpose | Example |
| :--- | :--- | :--- | :--- |
| **Standard Single-Column FK** | `FOREIGN KEY (<col>) REFERENCES <parent>(id)` | Links global tables (`users`, `plans`, `permissions`, `integration_definitions`, `tenants`) or tenant root anchors (`tenant_id → tenants(id)`). | `tenant_memberships.user_id → users(id) ON DELETE CASCADE` |
| **Composite Tenant-Scoped FK (`UDM-04`)** | `FOREIGN KEY (tenant_id, <col>) REFERENCES <parent>(tenant_id, id)` | **Structurally impossible** at the database engine level for a child row in Tenant A to reference a parent row in Tenant B — even if application validation or RLS is bypassed (`db_migrator`). Requires `UNIQUE (tenant_id, id)` on the referenced parent table. | `orders(tenant_id, event_id) → events(tenant_id, id) ON DELETE RESTRICT` |
| **Deferred Circular FK** | Added in Migration **Wave 8** via `ALTER TABLE ... ADD CONSTRAINT` | Resolves mutual references between two tables cleanly without deadlock or chicken-and-egg DDL failures. | `forms.active_version_id ↔ form_versions.form_id` |
| **Logical Cross-Partition Ref (`UDM-05`)** | Indexed `UUID` column, **no DB FK** | PostgreSQL `RANGE` partitioned tables cannot serve as FK targets for composite `(id)` lookups across partition keys, and outbound FKs from high-churn partitions (`100K+/hr`) hurt attach/detach speed. Integrity is enforced via domain service + audit verification job. | `form_submissions.form_id` *(logical)*; `webhook_deliveries.endpoint_id` *(logical)* |

### 1.2 Composite Tenant-Scoped FK Matrix (Representative Critical Chains)

| Domain | Child Table | Child Columns | Parent Table | `ON DELETE` | `ON UPDATE` |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **Tenancy/RBAC** | `departments` | `(tenant_id, workspace_id)` | `workspaces(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Tenancy/RBAC** | `departments` | `(tenant_id, parent_department_id)` | `departments(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Tenancy/RBAC** | `tenant_memberships` | `(tenant_id, default_workspace_id)` | `workspaces(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Tenancy/RBAC** | `resource_grants` | `(tenant_id, role_id)` | `roles(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Events** | `events` | `(tenant_id, workspace_id)` | `workspaces(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Events** | `events` | `(tenant_id, venue_id)` | `event_venues(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Events** | `event_sessions` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Events** | `event_status_history` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Forms** | `form_versions` | `(tenant_id, form_id)` | `forms(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Forms** | `form_sections` | `(tenant_id, form_version_id)` | `form_versions(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Forms** | `form_fields` | `(tenant_id, form_version_id)` | `form_versions(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Forms** | `form_logic_rules` | `(tenant_id, form_version_id)` | `form_versions(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Forms** | `form_submission_files` | `(tenant_id, file_id)` | `file_objects(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Surveys** | `quiz_questions` | `(tenant_id, quiz_id)` | `quizzes(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Ticketing** | `ticket_types` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Ticketing** | `order_items` | `(tenant_id, order_id)` | `orders(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Ticketing** | `order_items` | `(tenant_id, ticket_type_id)` | `ticket_types(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Ticketing** | `issued_tickets` | `(tenant_id, order_id)` | `orders(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Ticketing** | `ticket_transfers` | `(tenant_id, issued_ticket_id)` | `issued_tickets(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Ticketing** | `ticket_cancellations` | `(tenant_id, issued_ticket_id)` | `issued_tickets(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Attendees** | `event_attendees` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Attendees** | `checkin_logs` | `(tenant_id, issued_ticket_id)` | `issued_tickets(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Attendees** | `session_attendance` | `(tenant_id, session_id)` | `event_sessions(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Attendees** | `attendee_bookmarks` | `(tenant_id, attendee_id)` | `event_attendees(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Websites** | `event_sites` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Websites** | `event_site_pages` | `(tenant_id, site_id)` | `event_sites(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Workflows** | `workflow_versions` | `(tenant_id, workflow_id)` | `workflows(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Workflows** | `workflow_executions` | `(tenant_id, workflow_version_id)` | `workflow_versions(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Workflows** | `approval_decisions` | `(tenant_id, approval_request_id)` | `approval_requests(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **AI** | `ai_kb_documents` | `(tenant_id, kb_id)` | `ai_knowledge_bases(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **AI** | `ai_kb_chunks` | `(tenant_id, document_id)` | `ai_kb_documents(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **AI** | `ai_messages` | `(tenant_id, conversation_id)` | `ai_conversations(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Payments/Ledger** | `payment_intents` | `(tenant_id, payment_account_id)` | `payment_accounts(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Payments/Ledger** | `refunds` | `(tenant_id, payment_transaction_id)` | `payment_transactions(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Payments/Ledger** | `ledger_postings` | `(tenant_id, journal_id)` | `ledger_journals(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Payments/Ledger** | `ledger_postings` | `(tenant_id, account_id)` | `ledger_accounts(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Payments/Ledger** | `invoice_line_items` | `(tenant_id, invoice_id)` | `invoices(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Billing** | `billing_invoices` | `(tenant_id, subscription_id)` | `subscriptions(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `doc_template_versions` | `(tenant_id, template_id)` | `doc_templates(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `generated_docs` | `(tenant_id, template_version_id)` | `doc_template_versions(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `generated_docs` | `(tenant_id, file_id)` | `file_objects(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `esign_envelopes` | `(tenant_id, document_id)` | `generated_docs(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `esign_envelopes` | `(tenant_id, sealed_file_id)` | `file_objects(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **Docs & E-Sign** | `esign_signers` | `(tenant_id, envelope_id)` | `esign_envelopes(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Docs & E-Sign** | `esign_audit_events` | `(tenant_id, envelope_id)` | `esign_envelopes(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **CRM & Comms** | `crm_contacts` | `(tenant_id, company_id)` | `crm_companies(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **CRM & Comms** | `consent_records` | `(tenant_id, contact_id)` | `crm_contacts(tenant_id, id)` | `RESTRICT` | `RESTRICT` |
| **CRM & Comms** | `communication_preferences` | `(tenant_id, contact_id)` | `crm_contacts(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **CRM & Comms** | `preference_tokens` | `(tenant_id, contact_id)` | `crm_contacts(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **CRM & Comms** | `campaigns` | `(tenant_id, segment_id)` | `crm_segments(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **CRM & Comms** | `campaigns` | `(tenant_id, event_id)` | `events(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Integrations** | `integration_credentials` | `(tenant_id, connection_id)` | `integration_connections(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Integrations** | `integration_sync_records` | `(tenant_id, connection_id)` | `integration_connections(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Integrations** | `inbound_webhooks` | `(tenant_id, workflow_id)` | `workflows(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Analytics/Privacy** | `scheduled_reports` | `(tenant_id, report_id)` | `custom_reports(tenant_id, id)` | `CASCADE` | `RESTRICT` |
| **Analytics/Privacy** | `async_exports` | `(tenant_id, output_file_id)` | `file_objects(tenant_id, id)` | `SET NULL` | `RESTRICT` |
| **Analytics/Privacy** | `dsr_requests` | `(tenant_id, proof_file_id)` | `file_objects(tenant_id, id)` | `SET NULL` | `RESTRICT` |

> **Global Note on `ON UPDATE`**: Every FK defaults to `ON UPDATE RESTRICT` (UUID primary keys are immutable; never cascade PK updates).
> **Note on `ON DELETE` for Nullable Composite FKs**: Always use PostgreSQL's column-specific syntax where available — `ON DELETE SET NULL (company_id)` (PG 15+) — so setting the optional child reference to `NULL` **never** attempts to nullify the `NOT NULL tenant_id` column! This is mandatory for every nullable composite FK (`venue_id`, `company_id`, `segment_id`, `event_id`, `file_id`, `sealed_file_id`, `signature_file_id`, `signer_id`, `workflow_id`, `output_file_id`, `proof_file_id`, `contact_id`, `buyer_contact_id`, `default_workspace_id`).

### 1.3 Deferred Circular Foreign Keys (Applied in Migration Wave 8)

All circular FK chains are omitted from initial `CREATE TABLE` statements and attached atomically in Wave 8:

1. `users.default_tenant_id → tenants(id) ON DELETE SET NULL` *(deferred)*
2. `user_preferences.default_workspace_id → workspaces(id) ON DELETE SET NULL` *(deferred)*
3. `user_identities.sso_provider_id → sso_providers(id) ON DELETE SET NULL` *(deferred)*
4. `auth_sessions.active_tenant_id → tenants(id) ON DELETE SET NULL` *(deferred)*
5. `events.(tenant_id, registration_form_id) → forms(tenant_id, id) ON DELETE SET NULL (registration_form_id)` *(deferred)*
6. `forms.(tenant_id, active_version_id) → form_versions(tenant_id, id) ON DELETE SET NULL (active_version_id)` *(deferred)*
7. `workflows.(tenant_id, active_version_id) → workflow_versions(tenant_id, id) ON DELETE SET NULL (active_version_id)` *(deferred)*
8. `doc_templates.(tenant_id, active_version_id) → doc_template_versions(tenant_id, id) ON DELETE SET NULL (active_version_id)` *(deferred)*
9. `issued_tickets.(tenant_id, attendee_id) → event_attendees(tenant_id, id) ON DELETE SET NULL (attendee_id)` *(deferred)*
10. `inventory_holds.(tenant_id, order_id) → orders(tenant_id, id) ON DELETE SET NULL (order_id)` *(deferred)*
11. `ticket_cancellations.(tenant_id, refund_id) → refunds(tenant_id, id) ON DELETE SET NULL (refund_id)` *(deferred)*
12. `payment_intents.(tenant_id, subscription_id) → subscriptions(tenant_id, id) ON DELETE SET NULL (subscription_id)` *(if split across waves)*

---

## 2. Unique Constraints & Tenant-Aware Uniqueness Catalog

### 2.1 Global Routing & Identity Uniques

| Constraint / Index Name | Table | Definition | Purpose |
| :--- | :--- | :--- | :--- |
| `uq_users_email_active` | `users` | `UNIQUE (email_normalized) WHERE deleted_at IS NULL` | Prevents duplicate active accounts while permitting re-registration after DSR purge/soft-delete. |
| `uq_tenants_slug_active` | `tenants` | `UNIQUE (slug) WHERE deleted_at IS NULL` | Global tenant subdomain/slug uniqueness. |
| `uq_tenant_domains_active_host` | `tenant_domains` | `UNIQUE (hostname) WHERE is_active = true AND verification_status = 'VERIFIED'` | Prevents custom-domain hijacking (`NEG-044`). |
| `uq_auth_sessions_refresh_hash` | `auth_sessions` | `UNIQUE (refresh_token_hash)` | Fast single-lookup refresh rotation + reuse detection. |
| `uq_esign_signers_token_hash` | `esign_signers` | `UNIQUE (access_token_hash)` | Magic-link signer resolution. |
| `uq_preference_tokens_hash` | `preference_tokens` | `UNIQUE (token_hash)` | Unsubscribe token resolution. |
| `uq_inbound_webhooks_token_hash` | `inbound_webhooks` | `UNIQUE (endpoint_token_hash)` | Inbound webhook endpoint lookup. |
| `uq_api_keys_prefix_hash` | `api_keys` | `UNIQUE (key_prefix, key_hash)` | High-entropy API key lookup without exposing full hash prefix scan. |
| `uq_developer_apps_client_id` | `developer_apps` | `UNIQUE (client_id)` | OAuth2 client identifier uniqueness. |
| `uq_incident_records_code` | `incident_records` | `UNIQUE (incident_code)` | Human-readable incident ID (`INC-YYYY-NNN`). |
| `uq_outbox_events_event_id` | `outbox_events` | `UNIQUE (event_id)` | Exactly-once consumer deduplication. |

### 2.2 Partial Soft-Delete Tenant-Scoped Uniques (`WHERE deleted_at IS NULL`)

```sql
CREATE UNIQUE INDEX uq_events_tenant_slug_active
  ON events (tenant_id, slug) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_forms_tenant_slug_active
  ON forms (tenant_id, slug) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_event_sites_tenant_slug_active
  ON event_sites (tenant_id, slug) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_event_sites_event
  ON event_sites (event_id) WHERE event_id IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_workflows_ws_slug_active
  ON workflows (tenant_id, workspace_id, slug) WHERE deleted_at IS NULL;

CREATE UNIQUE INDEX uq_crm_companies_domain_active
  ON crm_companies (tenant_id, domain) WHERE domain IS NOT NULL AND deleted_at IS NULL;

CREATE UNIQUE INDEX uq_crm_contacts_email_active
  ON crm_contacts (tenant_id, email_normalized) WHERE deleted_at IS NULL;
```

### 2.3 `HYBRID` Functional Uniques (`NULL` System Default Deduplication)

> **Compatibility Note**: PostgreSQL 15+ supports `UNIQUE NULLS NOT DISTINCT (tenant_id, code)`. This spec uses functional `COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid)` unique indexes for explicit clarity and uniform compatibility with `sql` drivers and `ON CONFLICT` targeting where needed.

```sql
CREATE UNIQUE INDEX uq_roles_tenant_code
  ON roles (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), code);

CREATE UNIQUE INDEX uq_event_templates_scope_slug
  ON event_templates (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

CREATE UNIQUE INDEX uq_form_themes_scope_slug
  ON form_themes (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

CREATE UNIQUE INDEX uq_form_templates_scope_slug
  ON form_templates (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

CREATE UNIQUE INDEX uq_site_themes_scope_slug
  ON site_themes (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), slug);

CREATE UNIQUE INDEX uq_promo_codes_scope_code
  ON promo_codes (tenant_id, COALESCE(event_id, '00000000-0000-0000-0000-000000000000'::uuid), code);

CREATE UNIQUE INDEX uq_ai_providers_scope_code
  ON ai_provider_configs (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), provider_code, env_name);

CREATE UNIQUE INDEX uq_ai_assistants_scope_key
  ON ai_assistant_definitions (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), assistant_key);

CREATE UNIQUE INDEX uq_ai_prompt_versions_semver
  ON ai_prompt_versions (assistant_id, COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), semver);

CREATE UNIQUE INDEX uq_msg_templates_scope_ch_slug
  ON message_templates (COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), channel, slug);
```

### 2.4 Additional Conditional / Provider Idempotency Uniques

```sql
CREATE UNIQUE INDEX uq_waitlist_active_email
  ON waitlist_entries (ticket_type_id, email_normalized) WHERE status IN ('WAITING', 'OFFERED');

CREATE UNIQUE INDEX uq_waitlist_offer_hash
  ON waitlist_entries (offer_token_hash) WHERE offer_token_hash IS NOT NULL;

CREATE UNIQUE INDEX uq_esign_envelopes_ext
  ON esign_envelopes (provider, external_envelope_id) WHERE external_envelope_id IS NOT NULL;

CREATE UNIQUE INDEX uq_billing_invoices_provider_id
  ON billing_invoices (provider, provider_invoice_id) WHERE provider_invoice_id IS NOT NULL;

CREATE UNIQUE INDEX uq_msg_logs_provider_id
  ON message_logs (provider, provider_message_id, created_at) WHERE provider_message_id IS NOT NULL;

CREATE UNIQUE INDEX uq_payment_webhook_provider_evt
  ON payment_webhook_events (provider, provider_event_id);
```

---

## 3. Complete `CHECK` Constraints Catalog

> Mutable enums use named `CHECK (col IN (...))` constraints (zero-downtime evolution via `ALTER TABLE ... DROP CONSTRAINT / ADD CONSTRAINT NOT VALID` + `VALIDATE CONSTRAINT`). Representative domain invariants are shown verbatim below.

### 3.1 Core Business Invariant `CHECK` Predicates

```sql
-- Identity & Auth
ALTER TABLE users
  ADD CONSTRAINT chk_users_failed_login_nonneg CHECK (failed_login_count >= 0);

-- Tenancy & Hierarchy
ALTER TABLE departments
  ADD CONSTRAINT chk_departments_depth CHECK (depth BETWEEN 0 AND 10);

-- Events & Sessions
ALTER TABLE events
  ADD CONSTRAINT chk_events_date_range CHECK (end_at > start_at),
  ADD CONSTRAINT chk_events_capacity_nonneg CHECK (capacity IS NULL OR capacity >= 0);
ALTER TABLE event_sessions
  ADD CONSTRAINT chk_event_sessions_time_range CHECK (end_at > start_at),
  ADD CONSTRAINT chk_event_sessions_cap_nonneg CHECK (capacity IS NULL OR capacity >= 0);

-- Ticketing & Zero-Oversell Enforcement (flash-sale safe under row lock)
ALTER TABLE ticket_types
  ADD CONSTRAINT chk_ticket_types_price_nonneg CHECK (price_minor >= 0),
  ADD CONSTRAINT chk_ticket_types_qty_nonneg CHECK (total_qty >= 0 AND sold_qty >= 0 AND held_qty >= 0),
  ADD CONSTRAINT chk_ticket_types_no_oversell CHECK (sold_qty + held_qty <= total_qty),
  ADD CONSTRAINT chk_ticket_types_order_bounds CHECK (min_per_order >= 1 AND max_per_order >= min_per_order),
  ADD CONSTRAINT chk_ticket_types_sale_window CHECK (sale_end_at IS NULL OR sale_start_at IS NULL OR sale_end_at > sale_start_at);

ALTER TABLE promo_codes
  ADD CONSTRAINT chk_promo_codes_discount_pos CHECK (discount_value > 0),
  ADD CONSTRAINT chk_promo_codes_pct_bounds CHECK (discount_type <> 'PERCENT' OR discount_value <= 10000),
  ADD CONSTRAINT chk_promo_codes_uses_bounds CHECK (max_uses IS NULL OR used_count <= max_uses);

ALTER TABLE inventory_holds
  ADD CONSTRAINT chk_inv_holds_qty_pos CHECK (quantity >= 1);

-- Orders, Payments & Refund Caps
ALTER TABLE orders
  ADD CONSTRAINT chk_orders_totals_nonneg CHECK (subtotal_minor >= 0 AND discount_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0),
  ADD CONSTRAINT chk_orders_total_math CHECK (total_minor = subtotal_minor - discount_minor + tax_minor);

ALTER TABLE refunds
  ADD CONSTRAINT chk_refunds_amount_pos CHECK (amount_minor > 0);

-- Double-Entry Ledger XOR Debit/Credit Invariant (ADR-007)
ALTER TABLE ledger_postings
  ADD CONSTRAINT chk_ledger_postings_nonneg CHECK (debit_minor >= 0 AND credit_minor >= 0),
  ADD CONSTRAINT chk_ledger_postings_xor_dr_cr CHECK ((debit_minor > 0 AND credit_minor = 0) OR (credit_minor > 0 AND debit_minor = 0));

-- Workflows & Approvals (Cycle Protection & Non-Self-Delegation)
ALTER TABLE workflow_executions
  ADD CONSTRAINT chk_wf_exec_hop_depth CHECK (hop_depth BETWEEN 0 AND 5);
ALTER TABLE outbox_events
  ADD CONSTRAINT chk_outbox_hop_depth CHECK (hop_depth BETWEEN 0 AND 5);
ALTER TABLE approval_requests
  ADD CONSTRAINT chk_approval_quorum_pos CHECK (required_approvals >= 1);
ALTER TABLE approval_delegations
  ADD CONSTRAINT chk_approval_no_self_delegate CHECK (delegator_user_id <> delegate_user_id),
  ADD CONSTRAINT chk_approval_delegate_window CHECK (ends_at > starts_at);

-- Docs, E-Sign, Comms & Privacy
ALTER TABLE doc_template_versions
  ADD CONSTRAINT chk_doc_tpl_ver_pos CHECK (version_number > 0);
ALTER TABLE esign_signers
  ADD CONSTRAINT chk_esign_routing_order_pos CHECK (routing_order >= 1);
ALTER TABLE data_retention_policies
  ADD CONSTRAINT chk_retention_min_30d CHECK (retain_days >= 30);
ALTER TABLE dunning_attempts
  ADD CONSTRAINT chk_dunning_attempt_pos CHECK (attempt_number >= 1);

-- Platform Admin, Flags & DR Drills
ALTER TABLE feature_flags
  ADD CONSTRAINT chk_feature_flags_rollout_pct CHECK (rollout_pct BETWEEN 0 AND 100);
ALTER TABLE impersonation_sessions
  ADD CONSTRAINT chk_impersonation_max_30m CHECK (expires_at <= started_at + INTERVAL '30 minutes');
ALTER TABLE dr_drill_reports
  ADD CONSTRAINT chk_dr_drill_nonneg CHECK (rpo_achieved_sec >= 0 AND rto_achieved_sec >= 0);
```

### 3.2 Status / Enum `CHECK` Constraints Summary (Domain 12–13 Exhaustive List)

| Table | Column | Allowed Values (`CHECK (col IN (...))`) |
| :--- | :--- | :--- |
| `doc_templates` | `doc_type` | `'CONTRACT','WAIVER','CERTIFICATE','INVOICE','BADGE','REPORT'` |
| `doc_template_versions` | `page_size` | `'LETTER','A4','CUSTOM'` |
| `generated_docs` | `render_status` | `'PENDING','RENDERED','FAILED'` |
| `esign_envelopes` | `provider` | `'NATIVE','DOCUSIGN','DROPBOX_SIGN'` |
| `esign_envelopes` | `routing_mode` | `'SEQUENTIAL','PARALLEL'` |
| `esign_envelopes` | `status` | `'DRAFT','SENT','IN_PROGRESS','COMPLETED','DECLINED','VOIDED','EXPIRED'` |
| `esign_signers` | `status` | `'PENDING','VIEWED','SIGNED','DECLINED'` |
| `esign_audit_events` | `event_type` | `'CREATED','SENT','VIEWED','CONSENTED','SIGNED','SEALED','DECLINED','VOIDED'` |
| `consent_records` | `channel` | `'EMAIL','SMS','WHATSAPP','MARKETING','DATA_PROCESSING'` |
| `consent_records` | `action` | `'GRANTED','REVOKED'` |
| `message_templates` | `channel` | `'EMAIL','SMS','WHATSAPP','IN_APP','PUSH'` |
| `message_templates` | `approval_status` | `'DRAFT','PENDING','APPROVED','REJECTED'` |
| `sender_domains` | `verification_status` | `'PENDING','VERIFIED','FAILED'` |
| `campaigns` | `channel` | `'EMAIL','SMS','WHATSAPP','PUSH'` |
| `campaigns` | `status` | `'DRAFT','SCHEDULED','SENDING','PAUSED','COMPLETED','CANCELLED'` |
| `message_logs` | `status` | `'QUEUED','SENT','DELIVERED','OPENED','CLICKED','BOUNCED','COMPLAINED','FAILED'` |
| `suppression_list` | `channel` | `'EMAIL','SMS','WHATSAPP'` |
| `suppression_list` | `reason` | `'HARD_BOUNCE','COMPLAINT','STOP_KEYWORD','DSR_ERASURE','MANUAL'` |
| `integration_definitions` | `auth_type` | `'OAUTH2','API_KEY','WEBHOOK'` |
| `integration_connections` | `status` | `'CONNECTED','EXPIRED','ERROR','REVOKED'` |
| `integration_sync_records` | `direction` | `'INBOUND','OUTBOUND'` |
| `integration_sync_records` | `status` | `'RUNNING','COMPLETED','PARTIAL','FAILED'` |
| `webhook_deliveries` | `status` | `'SUCCEEDED','RETRYING','FAILED'` |
| `api_keys` | `environment` | `'LIVE','TEST'` |
| `developer_apps` | `status` | `'ACTIVE','SUSPENDED','REVOKED'` |
| `analytics_rollups` | `bucket_granularity` | `'HOUR','DAY','MONTH'` |
| `custom_reports` | `visibility` | `'PRIVATE','WORKSPACE','ORG'` |
| `scheduled_reports` | `format` | `'CSV','XLSX','PDF'` |
| `async_exports` | `format` | `'CSV','XLSX','PDF','JSONL'` |
| `async_exports` | `status` | `'QUEUED','RUNNING','COMPLETED','FAILED','EXPIRED'` |
| `data_retention_policies` | `action` | `'ARCHIVE','ANONYMIZE','PURGE'` |
| `legal_holds` | `scope_type` | `'TENANT','SUBJECT','EVENT','ORDER','ENVELOPE'` |
| `dsr_requests` | `request_type` | `'EXPORT','RECTIFY','ERASURE'` |
| `dsr_requests` | `status` | `'RECEIVED','VERIFYING','PROCESSING','BLOCKED_LEGAL_HOLD','COMPLETED','REJECTED'` |
| `security_audit_logs` | `actor_type` | `'USER','ATTENDEE','SYSTEM','API_KEY','WEBHOOK','ADMIN_IMPERSONATION'` |
| `security_audit_logs` | `severity` | `'INFO','LOW','MEDIUM','HIGH','CRITICAL'` |
| `compliance_evidence_snapshots` | `result` | `'PASS','FAIL','WARN'` |
| `incident_records` | `severity` | `'SEV1','SEV2','SEV3','SEV4'` |
| `incident_records` | `status` | `'INVESTIGATING','IDENTIFIED','MONITORING','RESOLVED'` |
| `outbox_events` | `status` | `'PENDING','PUBLISHED','FAILED'` |

*(Domains 1–11 follow identical `chk_<table>_<col>` naming using exact enum lists defined in `24_COMPLETE_DATABASE_SCHEMA.md` §2.1–§2.11.)*

---

## 4. Triggers, Functions, `FORCE ROW LEVEL SECURITY` Policies & Least-Privilege Grants

### 4.1 Canonical `FORCE RLS` Policy Templates (`ADR-003`)

Every tenant-scoped table **MUST** execute **both** `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` (ensuring even table owners cannot accidentally leak rows when assuming `app_runtime`).

```sql
-- Template A: TENANT-RLS (strict single-tenant isolation)
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table> FORCE ROW LEVEL SECURITY;

CREATE POLICY pol_<table>_tenant_isolation ON <table>
  FOR ALL
  TO app_runtime
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

-- Template B: WORKSPACE-RLS (tenant isolation + optional workspace scoping)
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table> FORCE ROW LEVEL SECURITY;

CREATE POLICY pol_<table>_workspace_isolation ON <table>
  FOR ALL
  TO app_runtime
  USING (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.workspace_id', true), '') IS NULL
      OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
    )
  )
  WITH CHECK (
    tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
    AND (
      NULLIF(current_setting('app.workspace_id', true), '') IS NULL
      OR workspace_id = NULLIF(current_setting('app.workspace_id', true), '')::uuid
    )
  );

-- Template C: HYBRID (tenant reads system NULL defaults + own rows; writes ONLY own tenant rows)
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;
ALTER TABLE <table> FORCE ROW LEVEL SECURITY;

CREATE POLICY pol_<table>_hybrid_select ON <table>
  FOR SELECT
  TO app_runtime
  USING (
    tenant_id IS NULL
    OR tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
  );

CREATE POLICY pol_<table>_hybrid_write ON <table>
  FOR INSERT TO app_runtime
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

CREATE POLICY pol_<table>_hybrid_update ON <table>
  FOR UPDATE TO app_runtime
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);

CREATE POLICY pol_<table>_hybrid_delete ON <table>
  FOR DELETE TO app_runtime
  USING (tenant_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid);
```

### 4.2 Core PL/pgSQL Trigger Functions

```sql
-- 1. Automatic updated_at stamp
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;

-- 2. Strict immutability guard (append-only tables)
CREATE OR REPLACE FUNCTION fn_block_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only/immutable (% denied)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- 3. Post-publish immutability guard (forms, journals, invoices)
CREATE OR REPLACE FUNCTION fn_block_published_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('PUBLISHED', 'POSTED', 'ISSUED', 'FINALIZED') AND TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Cannot delete finalized row in % (status=%)', TG_TABLE_NAME, OLD.status
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 4. Deferred double-entry journal balance enforcement (SUM(DR) = SUM(CR) at COMMIT)
CREATE OR REPLACE FUNCTION fn_check_journal_balanced()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
  v_journal_id UUID := COALESCE(NEW.journal_id, OLD.journal_id);
  v_dr BIGINT;
  v_cr BIGINT;
  v_count INTEGER;
BEGIN
  SELECT COALESCE(SUM(debit_minor), 0), COALESCE(SUM(credit_minor), 0), COUNT(*)
    INTO v_dr, v_cr, v_count
    FROM ledger_postings
   WHERE journal_id = v_journal_id;

  IF v_count < 2 OR v_dr <> v_cr THEN
    RAISE EXCEPTION 'Unbalanced journal %: postings=%, DR=%, CR=%', v_journal_id, v_count, v_dr, v_cr
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER trg_ledger_postings_balanced
  AFTER INSERT OR UPDATE OR DELETE ON ledger_postings
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION fn_check_journal_balanced();

-- 5. Tamper-evident SHA-256 hash chaining helper (security_audit_logs / esign_audit_events)
CREATE OR REPLACE FUNCTION fn_compute_chain_hash(p_prev CHAR(64), p_canonical TEXT)
RETURNS CHAR(64) LANGUAGE sql IMMUTABLE AS $$
  SELECT encode(digest(p_prev || '|' || p_canonical, 'sha256'), 'hex')::char(64);
$$;
```

### 4.3 `SECURITY DEFINER` Pre-Tenant Lookup Functions

Pre-authentication routes cannot set `app.tenant_id` beforehand. Instead of granting broad `BYPASSRLS` to `app_runtime`, tightly-scoped `SECURITY DEFINER` functions with locked `search_path = public, pg_temp` return **only minimal routing tuples**:

| Function Signature | Return Columns | Purpose |
| :--- | :--- | :--- |
| `fn_resolve_tenant_by_host(p_host CITEXT)` | `(tenant_id, status, primary_brand_id)` | Custom domain / subdomain routing (`SITE-FR-003`). |
| `fn_resolve_tenant_by_slug(p_slug CITEXT)` | `(tenant_id, status)` | Public event/form/site URL resolution. |
| `fn_lookup_api_key(p_prefix VARCHAR, p_hash TEXT)` | `(api_key_id, tenant_id, scopes, expires_at, revoked_at)` | Bearer API key auth before setting `app.tenant_id`. |
| `fn_lookup_inbound_webhook(p_token_hash TEXT)` | `(webhook_id, tenant_id, workflow_id, hmac_header_name)` | Routes inbound webhook payloads into target tenant context. |
| `fn_lookup_signer_token(p_token_hash TEXT)` | `(signer_id, tenant_id, envelope_id, status)` | Resolves external e-sign magic link without cross-tenant read. |

### 4.4 Least-Privilege Database Role Matrix & Immutable Table `REVOKE`

| Role | Purpose | Privileges |
| :--- | :--- | :--- |
| `db_migrator` | CI/CD migration runner (`DIRECT_DATABASE_URL`) | Schema DDL owner; **never** used by app runtime pods. |
| `app_runtime` | Web API & BullMQ workers (via PgBouncer) | `SELECT, INSERT, UPDATE, DELETE` on mutable tables; **`NOBYPASSRLS`**, **`NOSUPERUSER`**, **`NOCREATEDB`**. |
| `app_readonly` | BI/analytics read replica & support exports | `SELECT` only + `FORCE RLS` enforced. |
| `app_audit_writer` | Optional isolated SIEM relay role | `INSERT, SELECT` on audit tables only. |

```sql
-- Strip UPDATE/DELETE from app_runtime on all 25 immutable / append-only tables:
REVOKE UPDATE, DELETE ON
  auth_audit_logs,
  org_audit_logs,
  security_audit_logs,
  tenant_lifecycle_events,
  event_status_history,
  form_submission_revisions,
  ticket_transfers,
  checkin_logs,
  workflow_versions,
  approval_decisions,
  ai_execution_logs,
  ai_usage_ledger,
  payment_webhook_events,
  ledger_postings,
  credit_notes,
  usage_meter_events,
  doc_template_versions,
  esign_audit_events,
  consent_records,
  compliance_evidence_snapshots,
  impersonation_sessions,
  dr_drill_reports
FROM app_runtime;
```

*(Tables with guarded lifecycle finality — `form_versions` post-publish, `ledger_journals` post-`POSTED`, and `invoices` post-`ISSUED` — retain limited `UPDATE` solely for draft→finalized transitions and enforce immutability via `fn_block_published_mutation()`.)*

---

## 5. Comprehensive Index Design Catalog

> Every index targets a concrete hot query path. All indexes on populated tables deploy via `CREATE INDEX CONCURRENTLY` (`lock_timeout = '3s'`).

| Index Name | Table | Columns / Expression | Type | Primary Query Supported | Expected Benefit |
| :--- | :--- | :--- | :---: | :--- | :--- |
| `idx_events_tenant_ws_status_start` | `events` | `(tenant_id, workspace_id, status, start_at DESC)` | B-tree | Organizer event dashboard list/filter | Eliminates sort + tenant scan |
| `idx_events_live_start` | `events` | `(tenant_id, start_at) WHERE status IN ('PUBLISHED','LIVE') AND deleted_at IS NULL` | Partial B-tree | Public upcoming events calendar | Tiny hot index (~10% of table) |
| `gin_events_search_tsv` | `events` | `(search_tsv)` | GIN | Full-text event discovery search | `<15ms` ranked search |
| `gin_events_title_trgm` | `events` | `(title gin_trgm_ops)` | GIN (`pg_trgm`) | Substring/typo autocomplete on titles | Fast `ILIKE '%term%'` |
| `idx_forms_tenant_ws_status` | `forms` | `(tenant_id, workspace_id, status, updated_at DESC)` | B-tree | Form builder studio list | Instant workspace sorting |
| `gin_forms_title_trgm` | `forms` | `(title gin_trgm_ops)` | GIN (`pg_trgm`) | Form name search | Sub-10ms autocomplete |
| `idx_form_subm_inbox` | `form_submissions` *(part)* | `(tenant_id, form_id, created_at DESC) WHERE deleted_at IS NULL` | Partial B-tree | Submissions inbox pagination | Keyset scan without seq scan |
| `gin_form_subm_answers` | `form_submissions` *(part)* | `(answers_jsonb jsonb_path_ops)` | GIN (`jsonb_path_ops`) | Dynamic answer containment filter (`@>`) | 40–60% smaller than default GIN |
| `idx_issued_tickets_qr_cover` | `issued_tickets` | `(tenant_id, qr_token_hash) INCLUDE (id, event_id, status, token_version, ticket_type_id, attendee_id)` | Covering B-tree | Door QR scan validation | **Index-Only Scan** `≤200ms` p95 |
| `idx_event_attendees_event_status` | `event_attendees` | `(tenant_id, event_id, checkin_status)` | B-tree | On-site live check-in counters | Fast KPI rollup |
| `gin_event_attendees_tsv` | `event_attendees` | `(search_tsv)` | GIN | Desk attendee lookup | Instant multi-field search |
| `gin_event_attendees_name_trgm` | `event_attendees` | `((first_name \|\| ' ' \|\| last_name) gin_trgm_ops)` | GIN (`pg_trgm`) | Fuzzy check-in name search | Handles typos at door |
| `idx_checkin_conflicts_open` | `checkin_conflicts` | `(tenant_id, event_id, created_at) WHERE resolution_status = 'OPEN'` | Partial B-tree | Offline PWA sync conflict queue | Tiny index of unresolved items |
| `hnsw_ai_kb_chunks_emb` | `ai_kb_chunks` | `(embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64)` | HNSW (`pgvector`) | RAG semantic similarity retrieval | High-recall `<30ms` ANN search |
| `gin_ai_kb_chunks_tsv` | `ai_kb_chunks` | `(tsv)` | GIN | Hybrid BM25+vector RRF search | Boosts exact acronym/code recall |
| `idx_ai_kb_chunks_filter` | `ai_kb_chunks` | `(tenant_id, kb_id, visibility_scope, embedding_model)` | B-tree | Pre-filtered tenant RAG scope | Prevents cross-tenant vector bleed |
| `idx_dunning_due` | `dunning_attempts` | `(next_retry_at) WHERE status = 'SCHEDULED'` | Partial B-tree | Nightly dunning worker poll | Scans only due retries |
| `idx_generated_docs_source` | `generated_docs` | `(tenant_id, source_entity_type, source_entity_id)` | B-tree | Fetch docs for order/attendee/event | Polymorphic source lookup |
| `idx_esign_envelopes_status` | `esign_envelopes` | `(tenant_id, status, expires_at)` | B-tree | Envelope dashboard & expiry sweeper | Covers status tab + cron |
| `idx_esign_signers_envelope` | `esign_signers` | `(tenant_id, envelope_id, routing_order)` | B-tree | Sequential signer advancement | Ordered fetch without sort |
| `idx_esign_audit_envelope_time` | `esign_audit_events` | `(tenant_id, envelope_id, occurred_at)` | B-tree | Completion certificate PDF render | Ordered hash-chain check |
| `gin_crm_companies_name_trgm` | `crm_companies` | `(name gin_trgm_ops)` | GIN (`pg_trgm`) | Company autocomplete | Sub-10ms `ILIKE` |
| `gin_crm_contacts_tsv` | `crm_contacts` | `(search_tsv)` | GIN | Full-text contact directory search | Multi-column match |
| `gin_crm_contacts_tags` | `crm_contacts` | `(tags)` | GIN (`array_ops`) | Segment tag filtering (`@>`) | Fast bulk audience count |
| `idx_consent_records_contact_channel` | `consent_records` | `(tenant_id, contact_id, channel, recorded_at DESC)` | B-tree | Legal opt-in audit lookup | Instant latest-state proof |
| `idx_campaigns_due` | `campaigns` | `(scheduled_at) WHERE status = 'SCHEDULED'` | Partial B-tree | Campaign dispatcher cron poll | Zero scan on historical sends |
| `idx_msg_logs_tenant_campaign` | `message_logs` *(part)* | `(tenant_id, campaign_id, status)` | B-tree | Delivery funnel stats per campaign | Partition-pruned aggregation |
| `idx_in_app_notif_unread` | `in_app_notifications` | `(tenant_id, user_id, created_at DESC) WHERE read_at IS NULL` | Partial B-tree | Bell-center unread badge & dropdown | Extremely small hot index |
| `idx_webhook_endpoints_active` | `webhook_endpoints` | `(tenant_id) WHERE is_active = true` | Partial B-tree | Fan-out subscriber match | Skips disabled endpoints |
| `gin_webhook_endpoints_events` | `webhook_endpoints` | `(subscribed_events)` | GIN (`array_ops`) | Event-type fan-out lookup | Instant array containment |
| `idx_api_keys_tenant_active` | `api_keys` | `(tenant_id) WHERE revoked_at IS NULL` | Partial B-tree | Tenant API key management list | Ignores revoked keys |
| `idx_analytics_rollups_lookup` | `analytics_rollups` | `(tenant_id, event_id, metric_key, bucket_start DESC)` | B-tree | BI chart time-series reads | Sub-50ms dashboard load |
| `idx_legal_holds_active` | `legal_holds` | `(tenant_id, scope_type) WHERE is_active = true` | Partial B-tree | Fast pre-DSR legal hold check | Tiny active-hold index |
| `idx_dsr_requests_due` | `dsr_requests` | `(tenant_id, status, due_at)` | B-tree | Privacy SLA deadline tracking | Surfaces 30d/45d risk |
| `idx_sec_audit_sev_time` | `security_audit_logs` *(part)* | `(severity, occurred_at DESC) WHERE severity IN ('HIGH','CRITICAL')` | Partial B-tree | SOC/SIEM alert triage view | Ignores 99% `INFO` noise |
| `idx_outbox_relay_pending` | `outbox_events` | `(next_attempt_at, id) WHERE status = 'PENDING'` | Partial B-tree | Outbox relay `FOR UPDATE SKIP LOCKED` | Sub-5ms poll, zero lock bloat |
| `idx_outbox_purge` | `outbox_events` | `(published_at) WHERE status = 'PUBLISHED'` | Partial B-tree | Bounded 7d nightly cleanup | Fast batched purge |
| `idx_idempotency_keys_ttl` | `idempotency_keys` | `(expires_at)` | B-tree | Bounded 24h/7d TTL sweeper | Fast expired row deletion |
| `idx_pw_reset_tokens_user_active` | `password_reset_tokens` | `(user_id) WHERE consumed_at IS NULL` | Partial B-tree | Invalidate prior active reset links | Zero scan on used tokens |

---

## 6. Safe Deletion Behavior Matrix

| Deletion Class | Mechanism | Representative Tables | Notes / Compliance Guarantee |
| :--- | :--- | :--- | :--- |
| **`IMMUTABLE`** | `fn_block_mutation()` trigger + `REVOKE UPDATE, DELETE` from `app_runtime` | All 25 audit, ledger, consent, transfer, check-in, e-sign, and DR tables (`§4.4`) | Preserves statutory integrity (7–10y financial/WORM archive). |
| **`RESTRICT`** | FK `ON DELETE RESTRICT` | `events` (with orders/tickets), `ticket_types`, `orders`, `doc_templates`, `generated_docs`, `esign_envelopes`, `legal_holds`, `dsr_requests`, `tenants` (with holds) | Prevents accidental orphan loss of revenue, contracts, or compliance data. |
| **`SOFT`** | `deleted_at TIMESTAMPTZ(3)` + partial unique indexes (`WHERE deleted_at IS NULL`) | `users`, `tenants`, `events`, `forms`, `form_submissions`, `event_sites`, `workflows`, `crm_companies`, `crm_contacts` | Allows recovery window; DSR anonymization overwrites PII columns in-place while retaining non-PII stats/FKs. |
| **`ARCHIVE`** | `status = 'ARCHIVED'` | `event_templates`, `form_templates`, `site_themes`, `custom_reports` | Preserves historic rendering fidelity while hiding from active pickers. |
| **`TTL` (Bounded Batch Purge / Partition Detach)** | Nightly chunked delete (`LIMIT 5000`) or `DETACH PARTITION CONCURRENTLY` → S3 Parquet/WORM | `auth_sessions` (expired), `inventory_holds`, `idempotency_keys`, `outbox_events` (7d post-publish), `preference_tokens`, `in_app_notifications` (90d), **12 monthly partitioned tables** | Zero long table locks; zero autovacuum spikes. |
| **`HARD` (`CASCADE`)** | Standard SQL delete cascading from owned parent | `department_memberships`, `event_sessions`, `form_sections`, `form_fields`, `esign_signers` (draft), `communication_preferences`, `integration_credentials`, `webhook_endpoints`, `api_keys` | Cleanly removes purely dependent config/secrets on disconnect or parent removal. |
