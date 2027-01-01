# 51 — Form Security Model

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Tenant & Access Isolation

- **Database Layer**: All tenant-owned form tables (`forms`, `form_versions`, `form_sections`, `form_fields`, `form_logic_rules`, `form_field_crm_mappings`, `form_drafts`, `form_submissions`, `form_submission_answers`, `form_submission_revisions`, `form_access_rules`, `form_collaborators`) enforce PostgreSQL 18 `FORCE ROW LEVEL SECURITY` under `app_runtime` (`NOBYPASSRLS`) via `withTenantContext()`.
- **Hybrid Tables**: `form_themes` and `form_templates` use hybrid RLS (`tenant_id IS NULL OR tenant_id = current_setting('app.current_tenant_id')::uuid`).
- **RBAC**: Organizer endpoints enforce `requireResourcePolicy('form', action)` (`forms.read` / `forms.write`). `form_collaborators` can grant scoped per-form access within the organization without escalating org-wide roles.

## 2. Submission & Input Security

- **Server-Side Re-Validation**: Public submissions are validated strictly against the pinned immutable `FormVersion.schema_jsonb` and shared conditional logic evaluator on the backend — never trusting client-side validation or hidden-field tampering.
- **Anti-Spam & Replay**: `requires_captcha` integrates Turnstile verification (`TurnstileVerifier`), rate limiting, and `idempotency_key` deduplication.
- **File Uploads**: Form file/image uploads land in `file_objects` (`QUARANTINE` bucket) with MIME magic-byte verification and size limits before linking to submissions.
- **PII Protection**: `FormField.pii_classification` governs export/API redaction for roles without `pii.unmask`.
- **XSS / CSS Injection**: Rich descriptions and `FormTheme.custom_css_sanitized` are strictly sanitized (or token-driven via `tokens_jsonb` without raw `<script>` / `expression()` / `@import`).
