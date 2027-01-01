# 59 — Template, Duplication & Version API

**Prompt:** 059 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Endpoints (`/api/v1/tenants/current/forms`)
- `GET /templates` — List platform + organization templates (with `q` and `category` filters).
- `POST /from-template/:templateId` — Instantiate a new `DRAFT` form from a template.
- `POST /templates/:templateId/duplicate` — Clone a template into the organization's library.
- `DELETE /templates/:templateId` — Delete an organization template (`403` for platform templates).
- `POST /:formId/save-as-template` — Save an existing form as an organization template.
- `POST /:formId/duplicate` — Safely duplicate a form as a new `DRAFT`.
- `GET /:formId/versions` — List immutable published versions.
- `GET /:formId/versions/compare?from=:v1&to=:v2` — Compare two published versions.
- `POST /:formId/versions/:versionId/restore` — Restore a published version into the editable draft.
