# 60 — Form Builder Security Audit Report

**Prompt:** 060 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Date:** 2027-01-02

## 1. Security Controls Verified on Live PostgreSQL 18
- **Tenant Isolation (RLS + App Layer)**: All form tables (`forms`, `form_sections`, `form_fields`, `form_versions`, `form_logic_rules`, `form_access_rules`, `form_collaborators`, `form_themes`, `form_templates`, `form_submissions`, `form_submission_answers`) enforce `FORCE ROW LEVEL SECURITY` and `withTenantContext`.
- **RBAC Enforcement**: `VIEWER` role is blocked (`403 Forbidden`) from creating, editing, publishing, duplicating, or configuring logic/themes/access rules. Unauthenticated requests are rejected (`401`).
- **Event Ownership Validation (`FM-SEC-01` Fixed)**: Both `createForm` and `createFormFromTemplate` verify `input.eventId` belongs to `ctx.tenantId` (`404` otherwise).
- **Password Protection & Brute-Force Lockout**: Argon2id hashing (`hashPassword`/`verifyPassword`), `password_hash` never returned, 5-attempt lockout (`429 Too Many Requests` for 300s), and 15-minute HMAC-signed `formAccessToken` with `timingSafeEqual`.
- **Injection & Open-Redirect Prevention**: `.strict()` Zod schemas reject unknown keys, raw CSS, and `javascript:`/`//` redirect URLs; `sanitizeThemeText` strips HTML/event handlers; magic-byte verification blocks spoofed uploads.
