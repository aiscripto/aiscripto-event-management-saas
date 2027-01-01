# 51 — Form Builder Architecture

**Project**: AIScripto Unified Enterprise SaaS Platform  
**Prompt**: 051 — Form Builder Architecture and Domain Model (Batch 06, Phase 11)  
**Authoritative Baseline**: `backend/database/prisma/schema/04_forms_files.prisma`, `backend/src/tenancy/authorization.ts` (`form` domain)

---

## 1. Architectural Principles

1. **Extend Existing Foundations**: Reuse `04_forms_files.prisma` (`forms`, `form_versions`, `form_sections`, `form_fields`, `form_logic_rules`, `form_themes`, `form_templates`, `form_drafts`, `form_submissions`, `form_submission_answers`, `form_submission_revisions`, `file_objects`), PostgreSQL 18 `FORCE ROW LEVEL SECURITY` (`withTenantContext()`), `EventService`, and `requireResourcePolicy('form', action)`.
2. **Modular Bounded Context**: Implement under `backend/src/forms/` (modular monolith pattern matching `backend/src/events/` and `backend/src/tenancy/`) with no unnecessary microservices.
3. **Standalone & Event-Connected**: Standalone forms have `forms.event_id = NULL` and live independently in the organization's workspace. Event-connected forms link via `forms.event_id -> events.id` and `events.registration_form_id -> forms.id` with composite `(tenant_id, ...)` foreign keys.
4. **Definition vs. Published Snapshot vs. Submission Separation**:
   - **Draft definition**: `forms.draft_schema_jsonb` + normalized `form_sections`, `form_fields`, `form_logic_rules`.
   - **Published snapshot**: Immutable `form_versions` (`version_number`, `schema_jsonb`, `schema_hash`, `published_at`).
   - **Submissions**: Range-partitioned `form_submissions` + normalized `form_submission_answers` bound to a specific `form_version_id`.

## 2. Builder Capabilities

- **Visual Studio (`/forms/[formId]/builder`)**: Drag-and-drop field placement onto pages and sections, field configuration inspector, section/page grouping, field ordering (`sort_order`), duplication, soft-delete/undo-redo stack (client history + optimistic `lock_version` autosave), live preview mode, and responsive multi-page rendering.
- **Form Kinds**: `CLASSIC` (single/multi-page scrollable), `CARD` (one-question-at-a-time conversational), `SURVEY`, `REGISTRATION`, `APPLICATION`.
- **Save-State Handling**: Debounced autosave (`PUT /api/v1/tenants/current/forms/:formId/draft`) with `lock_version` optimistic concurrency (`409 Conflict` on stale writes) and explicit `POST /publish` to mint an immutable `FormVersion`.
