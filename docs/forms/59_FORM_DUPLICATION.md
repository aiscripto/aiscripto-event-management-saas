# 59 — Form Duplication

**Prompt:** 059 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Safe Duplication Rules (`duplicateForm`)
When duplicating a form inside a tenant transaction:
- **Copied with new UUIDs**: Form metadata, `themeId`, `templateId`, `settingsJson`, `sections` (with remapped `parentSectionId`), `fields` (with remapped `sectionId`), and `logicRules`.
- **Explicitly Excluded**: `form_submissions`, `form_access_rules` (passwords/credentials), `org_audit_logs`, `eventId` (reset to `null`), `activeVersionId`, `publishedAt`, and `totalSubmissionsCount` (reset to `0`, `status = 'DRAFT'`).
