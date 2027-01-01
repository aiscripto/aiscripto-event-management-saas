# 51 — Form Lifecycle State Machine

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Explicit States

`forms.status` supports 5 active lifecycle states plus soft deletion (`deleted_at`):
- `DRAFT` — Under construction; not accepting public submissions.
- `PUBLISHED` — Active `FormVersion` bound to `active_version_id`; accepting submissions within window/limit rules.
- `PAUSED` — Temporarily suspended from accepting new submissions; existing submissions remain intact.
- `CLOSED` — Permanently or schedule-closed (`closes_at` or `submission_limit` reached); shows custom closed message.
- `ARCHIVED` — Read-only historical form (`deleted_at IS NULL`); excluded from active lists and public rendering.
- **Soft Deleted (`deleted_at IS NOT NULL`)** — Only permitted from `DRAFT` or `ARCHIVED` (or forms with `0` submissions); preserves referential integrity for audit.

## 2. Transition Matrix

- `DRAFT -> PUBLISHED` (requires >= 1 valid page/field and clean logic-rule validation; creates `FormVersion v1`)
- `PUBLISHED -> PAUSED` / `PUBLISHED -> CLOSED` / `PUBLISHED -> ARCHIVED`
- `PAUSED -> PUBLISHED` / `PAUSED -> CLOSED` / `PAUSED -> ARCHIVED`
- `CLOSED -> PUBLISHED` (reopen, if `closes_at` cleared or extended) / `CLOSED -> ARCHIVED`
- `ARCHIVED -> DRAFT` (restore; clears `active_version_id` exposure until republished)

## 3. Impact on Existing Submissions

- Editing a `DRAFT` after `PUBLISHED` modifies only `draft_schema_jsonb` / `form_fields` — **never** mutating `form_versions` or `form_submissions`.
- Closing, pausing, or archiving a form never deletes or alters historical `form_submissions` or `form_submission_answers`.
