# 59 — Form Version Management

**Prompt:** 059 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Immutable Version History
- Every `publishForm` call writes a new immutable `form_versions` row (`trg_form_versions_immutable` blocks `UPDATE` and `DELETE`) with sequential `version_number`, SHA-256 `schema_hash`, `published_by_user_id`, `published_at`, and `change_summary`.
- `compareVersions` computes field-level additions, removals, modifications, and section/rule count deltas between any two published versions.
- `restoreVersionAsDraft` copies a historical `form_versions.schema_jsonb` snapshot into the editable draft (`form_sections`, `form_fields`, `form_logic_rules`, `forms.settings_jsonb`) without mutating any published version.
