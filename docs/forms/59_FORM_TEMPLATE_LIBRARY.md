# 59 — Form Template Library

**Prompt:** 059 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Platform Template Catalog (`PLATFORM_FORM_TEMPLATES`)
Ten built-in AIScripto templates in `backend/src/forms/template-catalog.ts`:
1. `Event Registration`
2. `Contact Form`
3. `Customer Feedback`
4. `Survey`
5. `Application`
6. `Appointment Request`
7. `Lead Generation`
8. `Employee Request`
9. `Internal Approval Request`
10. `General Data Collection`

## 2. Ownership & Permissions
- **Platform Templates** (`tenant_id IS NULL`): Read-only for all tenants; deletion/mutation is rejected (`403 Forbidden`).
- **Organization Templates** (`form_templates` with `tenant_id`): Created via `save-as-template` or `duplicateTemplate`, protected by PostgreSQL `FORCE RLS` and RBAC (`form:create`, `form:delete`).
