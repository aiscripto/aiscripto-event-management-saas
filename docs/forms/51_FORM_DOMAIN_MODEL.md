# 51 — Form Domain Model

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Existing Baseline Entities (`04_forms_files.prisma`)

| Entity | Table | Ownership | Key Role |
|---|---|---|---|
| **Form** | `forms` | Tenant + Workspace (`event_id` optional) | Aggregate root; holds `status`, `form_kind`, `active_version_id`, `draft_schema_jsonb`, `lock_version` |
| **FormVersion** | `form_versions` | Tenant + Form | Immutable published JSON snapshot + SHA-256 `schema_hash` |
| **FormSection** | `form_sections` | Tenant + Form | Hierarchical pages (`PAGE`) and sections (`SECTION`, `parent_section_id`) |
| **FormField** | `form_fields` | Tenant + Form (+ Section) | Typed field definition, `validation_jsonb`, `options_jsonb`, `pii_classification`, `is_indexed_for_bi` |
| **FormLogicRule** | `form_logic_rules` | Tenant + Form | Conditional logic AST (`condition_ast_jsonb`) and action (`action_jsonb`) |
| **FormTheme** | `form_themes` | Hybrid (Platform or Tenant) | Design tokens (`tokens_jsonb`), `logo_file_id`, `custom_css_sanitized` |
| **FormTemplate** | `form_templates` | Hybrid (Platform or Tenant) | Reusable starter blueprints (`schema_jsonb`, `category`, `form_kind`) |
| **FormDraft** | `form_drafts` | Tenant + FormVersion | Save-and-continue partial submissions (`resume_token_hash`, `expires_at`) |
| **FormSubmission** | `form_submissions` | Tenant + FormVersion | Range-partitioned (`created_at`) submissions (`answers_jsonb` GIN, `computed_jsonb`) |
| **FormSubmissionAnswer** | `form_submission_answers` | Tenant + Submission | Typed BI columns (`value_text`, `value_number`, `value_bool`, `value_date`, `value_jsonb`) |
| **FormSubmissionRevision** | `form_submission_revisions` | Tenant + Submission | Immutable audit trail of post-submit edits |
| **FormFieldCrmMapping** | `form_field_crm_mappings` | Tenant + Form | Upsert mapping to CRM contacts |

## 2. Planned Additive Extensions (Prompt 052)

1. **`form_settings_jsonb`** on `forms` (or dedicated `form_settings` table) — structured notification, confirmation page, redirect URL, embed policy, and post-close behavior.
2. **`form_access_rules`** — tenant-isolated access control (`PUBLIC`, `UNLISTED`, `AUTHENTICATED_ORG`, `PASSWORD_PROTECTED` w/ Argon2id hash, `INVITE_ONLY`, IP/domain allowlist).
3. **`form_collaborators`** — per-form collaborator overrides (`OWNER`, `EDITOR`, `VIEWER`, `SUBMISSION_REVIEWER`) scoped to `(tenant_id, form_id, user_id)`.
4. **Form Audit Events** — reuse `org_audit_logs` (`action LIKE 'FORM_%'`) with `target_type = 'FORM'` so all form audit records share the immutable organization audit ledger.
