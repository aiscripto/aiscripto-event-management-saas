# 52 — Form Database Implementation

**Prompt**: 052 — Form Data Model and Database Implementation (Batch 06, Phase 11)  
**Migration**: `backend/database/migrations/20261231001900_form_builder_settings_access_collaborators/migration.sql` (`0019`)  
**Prisma Schema**: [04_forms_files.prisma](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/backend/database/prisma/schema/04_forms_files.prisma)

---

## 1. Implemented Persistence Layer

Extended the existing 13-table `04_forms_files.prisma` baseline without duplicating tables or breaking existing Event/Registration bindings:
- **`forms`**: Added `settings_jsonb`, `visibility` (`PUBLIC | UNLISTED | PRIVATE`), `published_at`, `archived_at`, and `CHECK` constraints for `status` (`DRAFT | PUBLISHED | PAUSED | CLOSED | ARCHIVED`). Standalone forms have `event_id IS NULL`; event-linked forms reference `events(tenant_id, id)`.
- **`form_versions`**: Protected post-publish snapshots with `trg_form_versions_immutable` (`BEFORE UPDATE OR DELETE` calling `public.fn_block_mutation()`).
- **`form_access_rules`**: Tenant-isolated table (`FORCE ROW LEVEL SECURITY`) storing `access_mode`, Argon2id `password_hash`, `allowed_domains`, `require_email_verification`, and `max_submissions_per_email`.
- **`form_collaborators`**: Tenant-isolated table (`FORCE ROW LEVEL SECURITY`) storing per-form `collaborator_role` (`OWNER | EDITOR | VIEWER | SUBMISSION_REVIEWER`) linked to `forms(tenant_id, id)` and `users(id)`.

## 2. Backend Service & Routes

- [service.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/backend/src/forms/service.ts): Transactional `createForm`, `listForms`, `getFormById`, `updateForm`, `saveDraftStructure` (`form_sections` + `form_fields` + `draft_schema_jsonb` with `lock_version` concurrency), `publishForm`, `listVersions`, `getVersionById`, `transitionStatus`, `softDeleteForm`, `upsertAccessRule`, `listCollaborators`, `upsertCollaborator`, `removeCollaborator`, and `org_audit_logs` (`FORM_*`).
- [routes.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/backend/src/forms/routes.ts): Mounted at `/api/v1/tenants/current/forms` with `requireAuth`, `requireTenantContext`, `requireResourcePolicy('form', action)`, and `Cache-Control: no-store`.
