# 51 — Form API Specification

**Prompt**: 051 — Form Builder Architecture and Domain Model  
**Tenant Base Path**: `/api/v1/tenants/current/forms` (`requireAuth`, `requireTenantContext`, `requireResourcePolicy('form', action)`, `Cache-Control: no-store`)  
**Public Base Path**: `/api/v1/public/forms`

---

## 1. Organizer Form Management APIs

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/` | `form:read` | List workspace/event forms (paginated, filterable by `status`, `formKind`, `eventId`, `q`) |
| `POST` | `/` | `form:create` | Create new draft form (blank or from `templateId`) |
| `GET` | `/:formId` | `form:read` | Retrieve full draft definition (sections, fields, logic rules, theme, settings) |
| `PATCH` | `/:formId` | `form:update` | Update form metadata/settings (`lockVersion` checked) |
| `PUT` | `/:formId/draft` | `form:update` | Autosave studio layout (pages, sections, fields, logic rules) |
| `POST` | `/:formId/publish` | `form:publish` | Validate and mint immutable `FormVersion` |
| `POST` | `/:formId/pause` / `/close` / `/reopen` / `/archive` / `/restore` | `form:update` / `form:archive` | Lifecycle state transitions |
| `DELETE` | `/:formId` | `form:delete` | Soft-delete `DRAFT` or `ARCHIVED` form |
| `GET` | `/:formId/versions` | `form:read` | List immutable published versions |
| `POST` | `/:formId/versions/:versionId/restore-draft` | `form:update` | Restore version snapshot into draft |
| `GET` / `PUT` | `/:formId/access-rules` | `form:read` / `form:share` | Manage form access & password/org rules |
| `GET` / `POST` / `DELETE` | `/:formId/collaborators` | `form:read` / `form:share` | Manage per-form collaborators |
| `GET` / `POST` | `/templates` | `form:read` / `form:create` | Browse platform + org templates; save form as template |
| `GET` / `POST` | `/themes` | `form:read` / `form:update` | Manage reusable organization form themes |
| `GET` / `POST` | `/:formId/submissions` | `form:read` / `form:export` | List, filter, inspect, and export submissions |

## 2. Public Form Rendering & Submission APIs

| Method | Path | Cache / Security | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/public/forms/:orgSlug/:formSlug` | `public` if `PUBLIC`, `private, no-store` if `UNLISTED`/`PROTECTED` | Fetch active published `FormVersion` schema + theme |
| `POST` | `/api/v1/public/forms/:orgSlug/:formSlug/drafts` | `no-store` | Save-and-continue draft (`resumeTokenHash`) |
| `POST` | `/api/v1/public/forms/:orgSlug/:formSlug/submissions` | `no-store` + Turnstile + idempotency key | Validate against `FormVersion` + conditional logic and persist `FormSubmission` |
