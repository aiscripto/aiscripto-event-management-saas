# 52 — Form Schema Reference

**Prompt**: 052 — Form Data Model and Database Implementation

---

## Core Tables (`04_forms_files.prisma`)

| Table | Isolation | Key Columns & Relationships |
|---|---|---|
| `forms` | `FORCE RLS` (`tenant_id`) | `id`, `tenant_id`, `workspace_id`, `event_id` (nullable), `active_version_id`, `slug` (`citext`), `form_kind`, `status`, `visibility`, `draft_schema_jsonb`, `settings_jsonb`, `lock_version`, `deleted_at` |
| `form_versions` | `FORCE RLS` + `fn_block_mutation()` | `id`, `tenant_id`, `form_id`, `version_number`, `schema_jsonb`, `schema_hash` (`char(64)`), `is_published`, `published_at` |
| `form_sections` | `FORCE RLS` (`tenant_id`) | `id`, `form_id`, `parent_section_id`, `section_key`, `section_type` (`PAGE | SECTION`), `page_index`, `sort_order` |
| `form_fields` | `FORCE RLS` (`tenant_id`) | `id`, `form_id`, `section_id`, `field_key`, `field_type`, `label`, `is_required`, `pii_classification`, `is_indexed_for_bi`, `validation_jsonb`, `options_jsonb` |
| `form_access_rules` | `FORCE RLS` (`tenant_id`) | `id`, `form_id`, `access_mode`, `password_hash`, `allowed_domains`, `require_email_verification`, `max_submissions_per_email` |
| `form_collaborators` | `FORCE RLS` (`tenant_id`) | `id`, `form_id`, `user_id`, `collaborator_role`, `added_by_user_id` |
| `form_submissions` | `FORCE RLS` + Range Partitioned | `id`, `created_at`, `form_id`, `form_version_id`, `event_id`, `idempotency_key`, `answers_jsonb` (GIN), `computed_jsonb` |
| `form_submission_answers` | `FORCE RLS` + Range Partitioned | `submission_id`, `field_key`, `row_index`, `value_text`, `value_number`, `value_bool`, `value_date`, `value_jsonb` |
