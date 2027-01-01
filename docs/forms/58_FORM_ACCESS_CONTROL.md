# 58 — Form Access Control

**Prompt:** 058 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Supported Access Modes (`FORM_ACCESS_MODES`)
- `PUBLIC` — Open public access
- `UNLISTED` — Accessible via direct link only
- `AUTHENTICATED_USER` — Requires signed-in platform user (`401` otherwise)
- `AUTHENTICATED_ORG` — Requires active `org_memberships` record in the form's organization (`403` otherwise)
- `PASSWORD_PROTECTED` — Conceals `version.schemaJson` until verified via `POST /verify-password`
- `INVITE_ONLY` — Domain/invitation-restricted access (`allowedDomains`)
- `EVENT_REGISTRATION` — Linked event registration flow
