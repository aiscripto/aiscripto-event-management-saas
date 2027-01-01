# 58 — Form Settings & Public Submission API

**Prompt:** 058 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Tenant-Scoped Management Endpoints
- `PATCH /api/v1/tenants/current/forms/:formId` — Updates general settings, `submissionLimit`, `closesAt`, and `settings` (`formSettingsSchema.strict()`).
- `PUT /api/v1/tenants/current/forms/:formId/access-rules` — Configures `accessMode`, Argon2id `password` (or `clearPassword`), `allowedDomains`, and `maxSubmissionsPerEmail`.

## 2. Public Access & Submission Endpoints
- `GET /api/v1/public/forms/:orgSlug/:formSlug` — Enforces `AUTHENTICATED_USER`/`AUTHENTICATED_ORG`, returns `requiresPassword: true` (with `version: null`) when locked, and reports `submissionOpen` / `closedReason`.
- `POST /api/v1/public/forms/:orgSlug/:formSlug/verify-password` — Verifies Argon2id password with 5-attempt brute-force lockout (`429`) and issues a 15-minute HMAC `formAccessToken`.
- `POST /api/v1/public/forms/:orgSlug/:formSlug/submit` — Enforces all access, limit, duplicate, event-capacity, and conditional-logic rules, returning `201 Created` with `submissionId`, `referenceCode`, and `confirmation`.
