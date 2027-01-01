# 52 — Form Indexes and Constraints

**Prompt**: 052 — Form Data Model and Database Implementation

---

## 1. Constraints Enforced in PostgreSQL 18

- **Status & Visibility Checks**: `chk_forms_status` (`DRAFT | PUBLISHED | PAUSED | CLOSED | ARCHIVED`), `chk_forms_visibility` (`PUBLIC | UNLISTED | PRIVATE`), `chk_form_access_mode`, `chk_form_access_max_per_email`, `chk_form_collaborator_role`.
- **Composite Tenant Foreign Keys**: `(tenant_id, form_id)` on `form_versions`, `form_sections`, `form_fields`, `form_access_rules`, and `form_collaborators` prevent cross-tenant linking.
- **Uniqueness**: `(tenant_id, form_id)` on `form_access_rules`; `(tenant_id, form_id, user_id)` on `form_collaborators`; `(form_id, version_number)` on `form_versions`; `(form_id, section_key)` on `form_sections`; `(form_id, field_key)` on `form_fields`.
- **Immutability**: `trg_form_versions_immutable` blocks `UPDATE` and `DELETE` on published `form_versions`.

## 2. Indexes

- `idx_form_collaborators_user` on `form_collaborators ("tenant_id", "user_id")`
- Existing indexes preserved on `forms ("tenant_id", "workspace_id", "status", "updated_at")`, `form_submissions ("tenant_id", "form_id", "created_at")`, and `form_drafts ("expires_at")`.
