# 51 — Form Versioning Strategy

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Draft vs. Published Snapshot Separation

1. **Draft Workspace**: All builder edits (`form_sections`, `form_fields`, `form_logic_rules`, `forms.draft_schema_jsonb`) mutate only the draft state, protected by `forms.lock_version` optimistic concurrency.
2. **Publishing (`POST /forms/:formId/publish`)**:
   - Validates all sections, fields, logic rules (no circular references), and theme references.
   - Compiles an immutable canonical JSON snapshot (`pages`, `sections`, `fields`, `logicRules`, `theme`, `settings`) and computes a SHA-256 `schema_hash`.
   - Inserts a new row in `form_versions` (`version_number = MAX + 1`, `is_published = true`) and updates `forms.active_version_id` and `forms.status = 'PUBLISHED'`.
3. **Immutability Guarantee**: `form_versions` rows are never updated or deleted post-publish (`onDelete: Restrict` from `form_submissions` / `form_drafts`).
4. **Rollback**: Organizers can restore a prior `FormVersion` into the draft (`POST /forms/:formId/versions/:versionId/restore-draft`) or re-publish a previous snapshot as a new monotonic `version_number` (`vN+1`).
