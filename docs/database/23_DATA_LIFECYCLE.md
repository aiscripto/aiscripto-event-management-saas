# PROMPT 023 — Data Lifecycle, Retention, Archiving & Recovery Specification

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-023-DATA-LIFECYCLE` |
| **Prompt Number** | `PROMPT 023` |
| **Prompt Title** | Database Architecture and Data Modeling |
| **Phase** | Phase 06 — Database Architecture (Batch 03: Prompts 021–030) |
| **Document Version** | `1.0.0` (Authoritative Data Governance & Lifecycle Spec) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `DOC-007` (`TENANT-FR-005`, `AF: SEC`, `AG: PRIVACY`), `DOC-011` §4.4, `DOC-015` (Encryption, Retention, DSR, Audit), `ADR-002`, `ADR-005`, `ADR-009` |
| **Companion Deliverables** | [`23_DATABASE_ARCHITECTURE.md`](./23_DATABASE_ARCHITECTURE.md) · [`23_DOMAIN_DATA_MODEL.md`](./23_DOMAIN_DATA_MODEL.md) · [`23_ENTITY_RELATIONSHIP_DIAGRAMS.md`](./23_ENTITY_RELATIONSHIP_DIAGRAMS.md) |

---

## 1. Lifecycle State Model Overview

Every persisted record passes through well-defined governance stages enforced by PostgreSQL constraints, triggers, application state machines, and scheduled `worker-batch` jobs:

```text
Creation (ACID + UUIDv7 + tenant_id + optional outbox_events)
   ├──► Active Updates (lock_version check + audit diff)
   │       ├──► Immutable Finalization (published versions, posted ledger, issued invoices, signed contracts)
   │       └──► Soft Delete (deleted_at — recoverable within cooling-off window)
   ├──► Archiving (status = ARCHIVED / detached monthly PG partition → compressed S3 Parquet)
   ├──► Retention Enforcement & Legal Hold Gate (blocks erasure if active hold exists)
   └──► Permanent Deletion / Anonymization (verified DSR erasure / 30d tenant purge / TTL sweep)
```

---

## 2. Creation, Update & Immutability Rules

| Stage | Mandatory Rules |
| :--- | :--- |
| **Creation** | Primary keys generated as time-ordered **UUIDv7**; `created_at` / `updated_at` always UTC `TIMESTAMPTZ` (server clock, never client); `tenant_id` bound automatically via `withTenantContext()` (`FORCE RLS WITH CHECK`); sensitive creations emit atomic `outbox_events` + audit log row inside the same transaction. |
| **Updates** | Collaborative/mutable entities (`events`, `forms`, `event_sites`, `workflows`, `organizations`, `ticket_types`, `crm_contacts`) enforce optimistic concurrency (`lock_version = expected`). Status transitions validate against explicit state-machine allowlists. `updated_at` refreshed deterministically via DB trigger or repository helper. |
| **Immutable Records** *(No `UPDATE` / `DELETE`)* | PostgreSQL `BEFORE UPDATE OR DELETE` trigger + `REVOKE UPDATE, DELETE` from `app_runtime` strictly protect: `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `ledger_journals` (post-`POSTED`), `ledger_postings`, `invoices` (post-`ISSUED`), `credit_notes`, published `form_versions`, published `workflow_versions`, `doc_template_versions`, `form_submission_revisions`, `checkin_logs`, `approval_decisions`, `consent_records`, `esign_audit_events`, `ai_usage_ledger`, `ai_execution_logs`, `tenant_lifecycle_events`, `impersonation_sessions`, `event_status_history`, `dr_drill_reports`. Corrections **must** insert compensating/reversal entries (e.g., reversal journal, `UNDO_CHECK_IN`, new form version). |

---

## 3. Soft Deletion vs. Permanent Deletion vs. Immutability Matrix

Soft deletion (`deleted_at TIMESTAMPTZ NULL`) is applied **only where operationally justified** (preventing accidental destructive loss, preserving FK integrity for orders/analytics, or supporting undo/restore). It is **never** applied blindly to ephemeral tokens, operational queues, or statutory GDPR erasure targets.

| Data Category | Strategy | Justification & Restore Window | Partial Unique / Query Guard |
| :--- | :---: | :--- | :--- |
| **Events, Forms, Form Submissions, Event Sites, Workflows, CRM Contacts, CRM Companies** | **Soft Delete** (`deleted_at`) | Protects organizers against accidental deletion; supports 30-day Trash/Restore; keeps historical reporting/orders coherent. Hard delete of `events` blocked if paid orders exist (`BR-012` / `409 ERR-019`). | `UNIQUE (tenant_id, slug) WHERE deleted_at IS NULL`; standard list queries filter `deleted_at IS NULL`. |
| **Users (`users`)** | **Soft Delete → Anonymize** | Preserves historical foreign keys (e.g., audit actor IDs, approval voters, created-by fields) while wiping PII upon confirmed account deletion or DSR erasure (`email_normalized → deleted+<uuid>@anonymized.local`, credentials/sessions hard-deleted). | Hard-delete `user_credentials`, `auth_sessions`, `user_mfa_factors`, `user_recovery_codes`, `password_reset_tokens`. |
| **Workspaces (`workspaces`)** | **Archive (`status = ARCHIVED`)** | Pauses scheduled workflows and blocks new public publishing (`BR-010`) without destroying tenant event history. Hard delete only via full tenant purge or admin dependency check. | Filtered out of active workspace switcher; read-only historical view retained. |
| **Ephemeral Security & Operational Rows** (`auth_sessions`, `password_reset_tokens`, `account_verification_tokens`, `site_preview_tokens`, `preference_tokens`, `form_drafts`, `inventory_holds`, `idempotency_keys`, `outbox_events` `PUBLISHED`) | **Hard Delete (TTL Sweep)** | Zero business/audit value after expiration window; avoids unnecessary table bloat and removes usable token hashes. | Automated nightly `worker-batch` deletes in bounded `5,000`-row batches. |
| **Unfinalized Quarantine Uploads** (`file_objects` where `bucket = 'QUARANTINE'`) | **Hard Delete (7d TTL)** | S3 lifecycle rule + nightly DB cleanup removes abandoned/infected payloads automatically (`ADR-009`). | Infected file metadata retained briefly (hashed checksum only) if security incident requires evidence. |
| **AI Knowledge Base Chunks (`ai_kb_chunks`)** | **Immediate Hard Delete (`CASCADE`)** | Deleting a document or KB **must** cascade-delete vector embeddings atomically so deleted/private content is never surfaced by RAG (`BR-041`). | Foreign key `ON DELETE CASCADE` inside same PG transaction. |
| **Financial Ledger, Invoices, Tax Records, Credit Notes, E-Sign Sealed Docs, Audit Logs** | **Immutable (Never Delete During Statutory Window)** | Legal, tax, accounting, and SOC 2/ISO/ESIGN non-repudiation mandates (`ERR-104`). Exempt from DSR hard-delete; PII minimized/anonymized only after statutory floor where lawful. | DB triggers block `UPDATE`/`DELETE`; archived to S3 Object Lock (WORM). |

---

## 4. Retention & Archiving Schedule

| Data Class | Hot Online (PostgreSQL Primary) | Warm Tier (Detached PG / Rollups) | Cold Archive (Encrypted S3 / R2) | Default Retention Floor | Action at Expiry |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Core Active Business Data** (`events`, `forms`, `tickets`, `attendees`, `crm`, `sites`, `workflows`) | Active lifecycle | Read Replica | Daily snapshots + WAL PITR | Active tenant lifetime + 30d purge cooling-off | Anonymize/purge per tenant deletion or retention policy. |
| **Soft-Deleted Trash** (`deleted_at IS NOT NULL`) | 30 days | — | — | 30 days default *(Enterprise configurable)* | Hard-delete (unless referenced by orders/legal hold). |
| **Form Submissions (`form_submissions`)** | Active (monthly partitions) | 12–24m partitions + `analytics_rollups` | Optional S3 Parquet export | Tenant retention policy *(default: tenant lifetime)* | Archive or DSR-anonymize PII fields while preserving aggregate counts. |
| **Financial Ledger, Invoices, Credit Notes, Tax & Billing** | 3–5 years | Partitioned PG / Read Replica | S3 Object Lock (WORM) + CRR | **7–10 years** statutory *(jurisdiction-driven)* | Read-only legal archive; never auto-purged before floor. |
| **Signed E-Sign Contracts & Completion Certificates** | Metadata permanent | — | S3 Object Lock (WORM) + CRR | **7–10 years** *(or tenant custom higher policy)* | Retain sealed hash + PDF in cold vault. |
| **Security, Auth & Org Audit Logs** | 12 months (monthly partitions) | Detached archive | Signed JSONL/Parquet in S3 WORM | **7 years** compliance *(Enterprise configurable)* | Verify hash-chain before detach; export checksum manifest. |
| **High-Volume Operational Logs** (`analytics_events`, `workflow_execution_steps`, `webhook_deliveries`, `message_logs`, `ai_execution_logs`) | 90–180 days (monthly partitions) | Permanent rollups (`analytics_rollups`) | Compressed Parquet in S3 | 90–180d hot / 12–24m cold | Detach partition → archive to S3 → drop partition (`LOCK`-safe). |
| **AI Usage & SaaS Metering (`ai_usage_ledger`, `usage_meter_events`)** | 18 months (monthly partitions) | Monthly invoice summaries | S3 archive | 7 years (billing reconciliation) | Detached post-18m after billing reconciliation closes. |
| **`outbox_events` (`PUBLISHED`)** | 7 days | — | — | 7 days (`FAILED`/`DLQ` retained until resolved) | Bounded batch `DELETE`. |
| **`idempotency_keys`** | 24h–7 days *(per scope)* | — | — | Payment: 7d · Form/API: 24h | Bounded batch `DELETE`. |
| **`form_drafts` (Save & Continue)** | 30 days | — | — | 30 days post-last update | Hard-delete + revoke token. |
| **`inventory_holds` (`EXPIRED`/`RELEASED`)** | 7 days | — | — | 7 days | Hard-delete (summary remains on `orders`/`registration_sessions`). |
| **`auth_sessions` (revoked/expired)** | 30 days (incident triage) | — | — | 30 days post-expiry | Hard-delete. |
| **Unfinalized Quarantine Uploads** | 7 days | — | S3 lifecycle abort | 7 days | Hard-delete DB + S3 object. |

### Monthly Partition Maintenance Protocol
1. **`worker-batch` Pre-Creation Job** (runs daily): Ensures monthly child partitions exist **3 months ahead** (`current + 1`, `+ 2`, `+ 3`) and automatically applies **`ENABLE/FORCE ROW LEVEL SECURITY`** + policies + indexes on every newly created partition before any writes land.
2. **Retention Detach Procedure**:
   - Export expired partition to compressed Parquet in S3 (`tenants/` segmented or global ops bucket with manifest SHA-256 checksum).
   - Verify row count & checksum match source partition.
   - Run `ALTER TABLE <parent> DETACH PARTITION <child> CONCURRENTLY;` (zero blocking DDL on active partitions!).
   - Drop detached child after safety grace window (`7 days`) unless referenced by an active `legal_holds` row.

---

## 5. Tenant Offboarding & Purge Lifecycle (`TENANT-FR-005`)

| State | DB Read/Write Behavior | Automated Transitions & Actions |
| :--- | :--- | :--- |
| **`PROVISIONING`** | Atomic bootstrap txn only. | Transitions immediately to `TRIAL` or `ACTIVE` on commit. |
| **`TRIAL` / `ACTIVE`** | Full read/write within entitlements & quotas. | Normal operations; progressive alerts at 80%/95%/100% quotas. |
| **`PAST_DUE_GRACE`** | Full read/write (live public checkouts preserved `BR-006`). | Automated dunning retries (`dunning_attempts`); banners in Portal. |
| **`SUSPENDED`** | Read-only export permitted; **mutations & publishes blocked (`403 ERR-008`)**; active sessions revoked. | Reached via billing exhaustion or abuse takedown. Reversible by Owner payment or Super Admin. |
| **`SCHEDULED_DELETION`** | **30-day cooling-off window** (read-only + full data export allowed; cancellation restores `ACTIVE` 100%). | Countdown emails sent at `T-30d`, `T-7d`, `T-24h`. Public sites/forms disabled. |
| **`PURGED`** | Irreversible. Only anonymized statutory invoice/ledger metadata & immutable `tenant_lifecycle_events` / compliance proof remain. | Blocked if **any active `legal_holds`** row exists (`409 ERR-105`). Purges S3 prefix `tenants/{tid}/`, deletes `ai_kb_chunks`, wipes Redis `t:{tid}:*`, anonymizes PII in PG, records completion timestamp & proof checksum. |

---

## 6. GDPR / CCPA Data Subject Request (DSR) Pipeline (`MOD-43`)

Executed asynchronously via `dsr_requests` inside `worker-batch`:

1. **Identity Verification & Intake**: Verify requester ownership of `subject_email`; store `subject_email_hash` (avoid duplicating raw PII unnecessarily); compute statutory `due_at` (`30 days` GDPR / `45 days` CCPA).
2. **Legal Hold Check**: Query `legal_holds` matching tenant/subject/order scope. If active → set `legal_hold_blocked = true`, pause erasure (`ERR-105`), notify Security Admin.
3. **DSR `EXPORT` (Portability / Access)**:
   - Gather subject records across `users` (if applicable), `crm_contacts`, `event_attendees`, `form_submissions` (non-anonymous only), `orders`, `issued_tickets`, `consent_records`, `message_logs`, `ai_conversations`, and `esign_signers`.
   - Package structured JSON/CSV + linked attachments into encrypted ZIP in `tenant-assets-private` → deliver short-lived signed `files.<domain>` download link (`≤5m` link expiry, 7d archive availability).
4. **DSR `RECTIFY`**: Update authoritative `crm_contacts`/`user_profiles` record and propagate audit log entry.
5. **DSR `ERASURE` (Right to Be Forgotten)**:
   - **Hard-Delete**: Personal drafts (`form_drafts`), `push_subscriptions`, `ai_conversations`/`ai_messages`, subject-scoped `ai_kb_documents` (cascade-deleting `ai_kb_chunks` immediately!), `file_objects` attachments (except signed e-sign legal contracts / statutory invoices), active `auth_sessions`, `user_credentials`, and `preference_tokens`.
   - **Cryptographic Anonymization** (preserves FK & financial/aggregate integrity): Replace `email`, `name`, `phone`, `address`, `ip_hash`, and custom PII fields in `crm_contacts`, `event_attendees`, `form_submissions`, and `orders` with deterministic pseudonym/tombstone tokens (`erased-<hash>@invalid`).
   - **Retained Under Statutory Exemption**: Posted `ledger_journals`/`ledger_postings`, issued `invoices`/`credit_notes`, `tax_records`, `consent_records` (proof of opt-in/erasure), `security_audit_logs`, and sealed `esign_envelopes` (annotated with DSR completion reference).
   - **Suppression Entry**: Insert `address_hash` into `suppression_list` so erased contact is never accidentally re-mailed during backup/CRM re-sync.
   - **Completion Proof**: Write signed erasure certificate PDF/JSON to `proof_file_id` and mark `dsr_requests.status = 'COMPLETED'`.

---

## 7. Audit History & Tamper-Evidence

- **Three Dedicated Immutable Audit Streams** (all monthly partitioned, append-only triggers, `REVOKE UPDATE, DELETE`):
  1. `auth_audit_logs` — Authentication, MFA, SSO assertions, password resets, token-family replay revocation.
  2. `org_audit_logs` — Hierarchy, memberships, invitations, custom roles, ACL sharing (`before_jsonb`/`after_jsonb` diffs, secrets redacted).
  3. `security_audit_logs` — Cross-tenant attempts (`ERR-007`/`ERR-011`), privilege escalation (`ERR-013`), Super Admin impersonation, API key/SSO/webhook changes, DSR executions, legal holds.
- **Cryptographic Hash Chaining**: Each `security_audit_logs` entry computes `entry_hash = SHA256(prev_hash || occurred_at || tenant_id || actor_id || event_category || canonical_metadata)`. A scheduled nightly `worker-batch` verifier checks chain continuity and alerts SIEM immediately on any gap or hash mismatch.

---

## 8. Recovery Procedures

| Recovery Scenario | Mechanism | Verification / Target |
| :--- | :--- | :--- |
| **Accidental User Deletion** (Event/Form/Submission/Contact) | Restore `deleted_at = NULL` inside 30-day Trash window (via API; logs restore event in `org_audit_logs`). | Instant recovery; zero data loss. |
| **Bad Migration / Schema Bug** | Additive Expand migration → rollback app container only. Destructive incident → isolate traffic → restore PostgreSQL PITR to pre-migration timestamp (`T - 1m`). | `RPO ≤ 5 min`, `RTO ≤ 30 min`. |
| **Tenant Accidental Deletion During Cooling-Off** | Revert `tenants.status` from `SCHEDULED_DELETION` to `ACTIVE` within 30 days; re-enable routes & cache. | 100% data preserved until cooling-off expires. |
| **Redis Queue Total Loss / Wipe** | Replay unacknowledged / `PENDING` rows from PostgreSQL `outbox_events` and resume in-flight `workflow_runs` from persisted DB state (`ADR-005`). | Zero silent job loss (`NFR-05`). |
| **Regional Database Failure** | Promote cross-region DR standby replica restored from WAL archive + CRR S3 buckets; verify `pg_class` `FORCE RLS` flags (`CT-04`) before opening traffic. | Validated via quarterly automated drill logged in `dr_drill_reports`. |
| **Historical Archive Inspection** | Re-attach archived Parquet/SQL partition to isolated read-only staging DB or query Parquet externally via Athena/DuckDB without impacting OLTP primary. | Zero production lock risk. |
