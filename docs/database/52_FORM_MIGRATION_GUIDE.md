# 52 — Form Migration Guide

**Prompt**: 052 — Form Data Model and Database Implementation

---

## 1. Forward-Only Migration Execution

Applied migration `20261231001900_form_builder_settings_access_collaborators`:
```bash
cd backend
npx prisma migrate deploy --config database/prisma.config.ts
```
Verified `19 migrations found in prisma/migrations` and `All migrations have been successfully applied`.

## 2. Rollback & Recovery Strategy

If an emergency rollback of `0019` is required in a non-production recovery drill (never dropping existing `forms` data):
1. Drop `trg_form_versions_immutable` on `form_versions`.
2. Drop `form_collaborators` and `form_access_rules` if unused.
3. Drop `chk_forms_status`, `chk_forms_visibility`, and additive columns (`settings_jsonb`, `visibility`, `published_at`, `archived_at`) only if no application code references them.
4. Mark migration rolled back via `npx prisma migrate resolve --rolled-back ...`.
