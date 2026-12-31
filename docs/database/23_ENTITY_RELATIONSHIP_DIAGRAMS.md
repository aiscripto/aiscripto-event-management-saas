# PROMPT 023 — Entity Relationship Diagrams (Domain-Split)

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-023-ENTITY-RELATIONSHIP-DIAGRAMS` |
| **Prompt Number** | `PROMPT 023` |
| **Prompt Title** | Database Architecture and Data Modeling |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **Document Version** | `1.0.0` |
| **Date** | `2026-12-31` |
| **Companion Deliverables** | [`23_DATABASE_ARCHITECTURE.md`](./23_DATABASE_ARCHITECTURE.md) · [`23_DOMAIN_DATA_MODEL.md`](./23_DOMAIN_DATA_MODEL.md) · [`23_DATA_LIFECYCLE.md`](./23_DATA_LIFECYCLE.md) |

> **Diagram Design Discipline**: Rather than generating one unreadable 186-table diagram, the relational model is split into **9 crisp, domain-focused Mermaid ER diagrams** plus **1 high-level Cross-Domain Hub Map** explaining how domains interconnect via tenant-scoped foreign keys and `outbox_events`.

---

## 0. Cross-Domain Hub Architecture Map

Shows the primary integration anchor entities linking all 13 domains inside PostgreSQL.

```mermaid
flowchart LR
    T["Tenancy & Org Core<br/>(tenants · workspaces · users · roles)"]
    EV["Events & Websites<br/>(events · event_sessions · event_sites)"]
    FM["Forms & Assessments<br/>(forms · form_versions · form_submissions · surveys)"]
    TK["Registration & Ticketing<br/>(ticket_types · orders · issued_tickets)"]
    AT["Attendees & Check-In<br/>(event_attendees · checkin_logs)"]
    WF["Workflows & Approvals<br/>(workflows · workflow_runs · approval_tasks)"]
    AI["AI Platform & RAG<br/>(ai_knowledge_bases · ai_kb_chunks · ai_usage_ledger)"]
    PAY["Payments, Ledger & Billing<br/>(payment_intents · ledger_journals · invoices · subscriptions)"]
    CRM["CRM, Docs, E-Sign & Comms<br/>(crm_contacts · generated_docs · esign_envelopes · campaigns)"]
    INT["Integrations, Analytics & Audit<br/>(integration_connections · webhook_endpoints · analytics_rollups · security_audit_logs)"]

    T -->|"tenant_id / workspace_id"| EV & FM & TK & AT & WF & AI & PAY & CRM & INT
    EV -->|"registration_form_id"| FM
    EV -->|"event_id"| TK & AT
    TK -->|"order_id / submission_id"| FM
    TK -->|"order_id"| PAY
    TK -->|"issued_ticket_id"| AT
    AT -->|"contact_id"| CRM
    FM -->|"contact_id / file_objects"| CRM
    PAY -->|"document_id"| CRM
    EV & FM & TK & AT & PAY -.->|"outbox_events"| WF & INT
    AI -->|"event_id / kb_documents"| EV & FM
    WF -->|"action facades"| CRM & AI
```

---

## 1. Identity, Tenancy, Organizations & RBAC

Global identity (`users`) sits outside tenant isolation so a single verified human can hold memberships across multiple organizations (`EC-016`), while `tenants` anchors strict `FORCE RLS` across `organizations`, `departments` (max depth 3), `workspaces`, `teams`, custom `roles`, and `resource_acls`.

```mermaid
erDiagram
    users ||--o| user_credentials : "has password"
    users ||--|| user_profiles : "has profile"
    users ||--|| user_preferences : "has prefs"
    users ||--|| user_security_settings : "configures"
    users ||--o{ user_identities : "links oauth/saml"
    users ||--o{ user_mfa_factors : "enrolls mfa"
    users ||--o{ user_recovery_codes : "holds codes"
    users ||--o{ auth_sessions : "opens sessions"
    users ||--o{ account_verification_tokens : "verifies email"
    users ||--o{ password_reset_tokens : "resets password"

    tenants ||--o{ tenant_domains : "claims hostnames"
    tenants ||--o{ tenant_entitlements : "enforces features"
    tenants ||--o{ tenant_quota_counters : "meters usage"
    tenants ||--o{ tenant_lifecycle_events : "audits state"
    tenants ||--o{ sso_providers : "configures idp"
    tenants ||--o{ organizations : "owns"
    tenants ||--o{ auth_sessions : "active_tenant"

    organizations ||--o{ departments : "nests <= 3"
    departments ||--o{ departments : "parent_department"
    organizations ||--o{ workspaces : "scopes"
    departments ||--o{ workspaces : "groups optional"
    organizations ||--o{ teams : "forms squads"
    teams ||--o{ team_memberships : "includes"
    users ||--o{ team_memberships : "joins team"

    organizations ||--o{ org_memberships : "employs"
    workspaces ||--o{ workspace_memberships : "grants access"
    users ||--o{ org_memberships : "member of"
    users ||--o{ workspace_memberships : "assigned to"
    roles ||--o{ org_memberships : "assigns role"
    roles ||--o{ workspace_memberships : "assigns role"
    roles ||--o{ role_permissions : "grants"
    permissions ||--o{ role_permissions : "defines"

    organizations ||--o{ invitations : "invites"
    roles ||--o{ invitations : "pre-assigns"
    tenants ||--o{ resource_acls : "shares single item"
    tenants ||--o{ auth_audit_logs : "logs auth"
    tenants ||--o{ org_audit_logs : "logs org diffs"
    sso_providers ||--o{ user_identities : "authenticates"
```

---

## 2. Events, Venues, Schedules & Event Websites

Each `workspace` scopes `events` (linking optionally to reusable `venues`, `event_templates`, and a registration `forms` record). Every event owns its 1:1 `event_settings`, agenda hierarchy (`event_tracks` → `event_sessions` ↔ `event_speakers`), `event_sponsors`, `event_collaborators`, immutable `event_status_history`, and optional white-label `event_sites`.

```mermaid
erDiagram
    workspaces ||--o{ venues : "catalogs"
    workspaces ||--o{ events : "hosts"
    event_templates ||--o{ events : "instantiates"
    venues ||--o{ events : "locates optional"
    venues ||--o{ event_sessions : "rooms optional"

    events ||--|| event_settings : "configures"
    events ||--o{ event_category_links : "tagged"
    event_categories ||--o{ event_category_links : "classifies"
    event_categories ||--o{ event_categories : "parent optional"

    events ||--o{ event_tracks : "organizes"
    events ||--o{ event_sessions : "schedules"
    event_tracks ||--o{ event_sessions : "groups optional"
    events ||--o{ event_speakers : "features"
    event_sessions ||--o{ event_session_speakers : "hosts"
    event_speakers ||--o{ event_session_speakers : "presents"

    events ||--o{ event_sponsors : "partnered by"
    crm_companies ||--o{ event_sponsors : "links company optional"
    crm_contacts ||--o{ event_speakers : "links contact optional"

    events ||--o{ event_collaborators : "assigns team"
    roles ||--o{ event_collaborators : "scopes perms"
    events ||--o{ event_status_history : "audits transitions"

    events ||--o| event_sites : "publishes microsite"
    site_themes ||--o{ event_sites : "styles"
    tenant_domains ||--o{ event_sites : "binds custom domain"
    event_sites ||--o{ site_pages : "contains pages"
    event_sites ||--o{ site_preview_tokens : "authorizes previews"
```

---

## 3. Forms, Versions, Logic, Submissions & File Vault

Authoring metadata (`forms`, `form_sections`, `form_fields`, `form_logic_rules`) compiles into immutable published `form_versions`. High-throughput `form_submissions` (monthly partitioned) pin strictly to `form_version_id`, store authoritative `answers_jsonb` + optional indexed `form_submission_answers`, track inline edits in immutable `form_submission_revisions`, and reference scanned uploads in `file_objects`.

```mermaid
erDiagram
    workspaces ||--o{ forms : "authors"
    events ||--o{ forms : "links registration optional"
    form_themes ||--o{ forms : "styles"
    form_templates ||--o{ forms : "clones optional"

    forms ||--o{ form_versions : "snapshots immutable"
    forms ||--o{ form_sections : "structures"
    form_sections ||--o{ form_sections : "nests repeating"
    form_sections ||--o{ form_fields : "contains"
    forms ||--o{ form_fields : "defines >=35 types"
    forms ||--o{ form_logic_rules : "evaluates ast"
    forms ||--o{ form_field_crm_mappings : "maps crm"

    forms ||--o{ form_drafts : "save & continue"
    form_versions ||--o{ form_drafts : "pins draft version"
    forms ||--o{ form_submissions : "collects partitioned"
    form_versions ||--o{ form_submissions : "pins immutable schema"
    crm_contacts ||--o{ form_submissions : "links if non-anon"

    form_submissions ||--o{ form_submission_answers : "projects bi fields"
    form_submissions ||--o{ form_submission_revisions : "audits inline edits"
    form_submissions ||--o{ file_objects : "attaches scanned"
```

---

## 4. Surveys, Live Polls & Graded Quizzes

Surveys and quizzes extend `forms` via a 1:1 `surveys` extension record. `quiz_keys` are strictly isolated from public DTO projections (`BR-020`). High-concurrency live `polls` flush Redis atomic counters into `poll_votes`.

```mermaid
erDiagram
    forms ||--o| surveys : "extends as survey/quiz"
    events ||--o{ surveys : "collects feedback optional"
    surveys ||--o{ survey_questions : "defines items"
    surveys ||--o{ survey_responses : "summarizes"
    form_submissions ||--o| survey_responses : "wraps response"

    surveys ||--o| quiz_configs : "configures timer/rubric"
    survey_questions ||--o| quiz_keys : "hides answer key"
    surveys ||--o{ quiz_attempts : "records attempts"

    events ||--o{ polls : "runs live polls"
    event_sessions ||--o{ polls : "scopes session optional"
    polls ||--o{ poll_votes : "tallies deduplicated"
```

---

## 5. Registration, Ticketing, Orders, Attendees & Offline Check-In

`ticket_types` enforce `CHECK (sold_qty + held_qty <= capacity)`. Expiring `inventory_holds` convert into `orders` → `order_items` → `issued_tickets` (with cryptographic `qr_token_hash` & `token_version`). Each ticket links to `event_attendees`, append-only `checkin_logs`, and offline Staff PWA sync batches (`checkin_device_sessions` → `checkin_sync_batches` → `checkin_conflicts`).

```mermaid
erDiagram
    events ||--o{ ticket_types : "offers tiers"
    events ||--o{ promo_codes : "discounts"
    events ||--o{ registration_sessions : "initiates checkout"
    registration_sessions ||--o{ inventory_holds : "reserves seats"
    ticket_types ||--o{ inventory_holds : "locks capacity"
    ticket_types ||--o{ waitlist_entries : "queues fifo"

    events ||--o{ orders : "receives"
    promo_codes ||--o{ orders : "applies optional"
    crm_contacts ||--o{ orders : "purchased by"
    orders ||--o{ order_items : "details lines"
    ticket_types ||--o{ order_items : "prices tier"
    orders ||--o{ issued_tickets : "issues"
    order_items ||--o{ issued_tickets : "mints"

    issued_tickets ||--o{ ticket_transfers : "revokes old qr"
    issued_tickets ||--o| ticket_cancellations : "cancels"

    events ||--o{ event_attendees : "registers"
    crm_contacts ||--o{ event_attendees : "links identity"
    event_attendees ||--o| issued_tickets : "holds pass"
    events ||--o{ attendee_groups : "segments"
    attendee_groups ||--o{ attendee_group_members : "contains"
    event_attendees ||--o{ attendee_group_members : "belongs to"

    events ||--o{ badge_templates : "prints 300dpi"
    issued_tickets ||--o{ checkin_logs : "records append-only"
    event_sessions ||--o{ session_attendance_logs : "tracks room"
    event_attendees ||--o{ session_attendance_logs : "attends"
    event_attendees ||--o{ attendee_bookmarks : "saves agenda"

    events ||--o{ checkin_device_sessions : "pins staff pwa"
    checkin_device_sessions ||--o{ checkin_sync_batches : "uploads deltas"
    checkin_sync_batches ||--o{ checkin_conflicts : "flags duplicates"
```

---

## 6. Workflows, Automation & Human Approvals

`workflows` publish immutable `workflow_versions` containing normalized `workflow_triggers`, `workflow_actions`, and `workflow_conditions`. Runtime executions (`workflow_runs`) record partitioned `workflow_execution_steps`, mirrored `workflow_jobs`, exhausted `workflow_dlq_entries`, and human-in-the-loop `approval_tasks` with append-only `approval_decisions`.

```mermaid
erDiagram
    workspaces ||--o{ workflows : "owns"
    workflows ||--o{ workflow_versions : "snapshots immutable"
    workflows ||--o{ workflow_triggers : "binds events/cron/hook"
    workflow_versions ||--o{ workflow_actions : "defines nodes"
    workflow_versions ||--o{ workflow_conditions : "defines branch edges"

    workflow_versions ||--o{ workflow_runs : "pins runtime version"
    workflow_runs ||--o{ workflow_execution_steps : "traces partitioned"
    workflow_runs ||--o{ workflow_jobs : "schedules retries"
    workflow_runs ||--o{ workflow_dlq_entries : "routes exhausted"
    workflow_jobs ||--o{ workflow_dlq_entries : "originates"

    workflow_runs ||--o{ approval_tasks : "pauses for human"
    approval_tasks ||--o{ approval_decisions : "collects append-only"
    users ||--o{ approval_decisions : "votes"
    users ||--o{ approval_delegations : "delegates ooo"
```

---

## 7. Centralized AI Gateway, RAG (`pgvector`) & 8 Assistants

All 8 AI assistants (`ai_assistant_definitions`) route through `ai_provider_configs` + `ai_model_configs` + SemVer `ai_prompt_versions`, strictly gated by `ai_tenant_configs` budgets. `ai_kb_chunks` enforce both `FORCE RLS` and `visibility_scope` (`PUBLIC_EVENT` vs `INTERNAL`) and cascade-delete with `ai_kb_documents` (`BR-041`). Every invocation writes immutable `ai_execution_logs` and `ai_usage_ledger`.

```mermaid
erDiagram
    ai_provider_configs ||--o{ ai_model_configs : "serves models"
    ai_model_configs ||--o{ ai_assistant_definitions : "defaults model"
    ai_assistant_definitions ||--o{ ai_prompt_versions : "versions semver"
    ai_prompt_versions ||--o{ ai_eval_runs : "gates promotion"
    ai_model_configs ||--o{ ai_eval_runs : "evaluates model"

    tenants ||--|| ai_tenant_configs : "sets budget/zdr"
    workspaces ||--o{ ai_knowledge_bases : "owns kb"
    events ||--o{ ai_knowledge_bases : "grounds event optional"
    ai_knowledge_bases ||--o{ ai_kb_documents : "ingests"
    file_objects ||--o{ ai_kb_documents : "sources optional"
    ai_kb_documents ||--o{ ai_kb_chunks : "embeds pgvector cascade"

    ai_assistant_definitions ||--o{ ai_conversations : "handles"
    ai_conversations ||--o{ ai_messages : "stores turns"
    ai_conversations ||--o{ ai_execution_logs : "traces partitioned"
    ai_conversations ||--o{ ai_support_escalations : "escalates human"
    ai_assistant_definitions ||--o{ ai_usage_ledger : "meters microusd"

    forms ||--o{ ai_form_optimization_reports : "analyzes conversion"
    workspaces ||--o{ ai_business_insights : "surfaces anomalies"
    workspaces ||--o{ ai_content_drafts : "drafts content"
```

---

## 8. Payments, Double-Entry Ledger, Invoicing & SaaS Billing

Tenant event commerce (`payment_accounts` → `payment_intents` → `payment_attempts` / `payment_transactions` → `refunds` → `ledger_journals`/`ledger_postings` → `invoices`/`credit_notes`) is cleanly separated from SaaS subscription billing (`plans` → `subscriptions` → `billing_invoices` → `billing_transactions` → `dunning_attempts`). Zero raw PAN/CVV anywhere.

```mermaid
erDiagram
    payment_accounts ||--o{ payment_intents : "routes merchant"
    orders ||--o{ payment_intents : "settles order"
    payment_intents ||--o{ payment_attempts : "tracks attempts"
    payment_intents ||--o{ payment_transactions : "records settlement"
    payment_transactions ||--o{ refunds : "reverses <= captured"
    payment_accounts ||--o{ reconciliation_runs : "reconciles payouts"

    ledger_accounts ||--o{ ledger_postings : "classifies"
    ledger_journals ||--o{ ledger_postings : "balances DR=CR"
    ledger_journals ||--o| ledger_journals : "reverses"
    ledger_journals ||--o{ invoices : "evidences"
    orders ||--o{ invoices : "bills buyer"
    invoices ||--o{ credit_notes : "adjusts"
    refunds ||--o{ credit_notes : "counters"
    orders ||--o{ tax_records : "taxes"
    tenants ||--o{ tenant_sequences : "issues gapless numbers"

    plans ||--o{ subscriptions : "tiers"
    subscriptions ||--o{ subscription_items : "adds seats/addons"
    subscriptions ||--o{ usage_meter_events : "meters partitioned"
    subscriptions ||--o{ billing_invoices : "bills tenant"
    billing_invoices ||--o{ billing_transactions : "collects saas fee"
    billing_invoices ||--o{ dunning_attempts : "retries past due"
```

---

## 9. Documents, E-Sign, CRM, Communications, Integrations & Governance

Unified `crm_contacts` anchor consent (`consent_records`), preferences, and omnichannel `campaigns`/`message_logs`. `integration_credentials` isolate KMS ciphertext from `integration_connections`. Platform governance tracks `dsr_requests`, `legal_holds`, hash-chained `security_audit_logs`, `outbox_events`, and `impersonation_sessions`.

```mermaid
erDiagram
    doc_templates ||--o{ doc_template_versions : "versions immutable"
    doc_template_versions ||--o{ generated_docs : "renders pdf"
    file_objects ||--o| generated_docs : "stores pdf"
    generated_docs ||--o| esign_envelopes : "seals"
    esign_envelopes ||--o{ esign_signers : "routes"
    esign_envelopes ||--o{ esign_audit_events : "certifies chain"

    crm_companies ||--o{ crm_contacts : "employs optional"
    crm_contacts ||--o{ consent_records : "records immutable"
    crm_contacts ||--|| communication_preferences : "materializes"
    crm_contacts ||--o{ preference_tokens : "self-serves"
    crm_segments ||--o{ campaigns : "targets"
    message_templates ||--o{ campaigns : "formats"
    campaigns ||--o{ message_logs : "dispatches partitioned"
    crm_contacts ||--o{ message_logs : "receives"

    integration_definitions ||--o{ integration_connections : "installs"
    integration_connections ||--|| integration_credentials : "isolates kms vault"
    integration_connections ||--o{ integration_sync_records : "audits sync"
    webhook_endpoints ||--o{ webhook_deliveries : "logs partitioned"
    tenants ||--o{ inbound_webhooks : "exposes"
    tenants ||--o{ api_keys : "authenticates machines"
    tenants ||--o{ developer_apps : "oauth clients"

    tenants ||--o{ data_retention_policies : "configures"
    tenants ||--o{ legal_holds : "blocks erasure"
    tenants ||--o{ dsr_requests : "processes gdpr/ccpa"
    tenants ||--o{ security_audit_logs : "chains sha256"
    tenants ||--o{ impersonation_sessions : "audits admin support"
    tenants ||--o{ outbox_events : "dispatches async"
```
