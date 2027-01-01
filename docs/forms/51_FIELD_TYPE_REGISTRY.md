# 51 — Field Type Registry

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Extensible Field Registry (`form_fields.field_type`)

| Category | `field_type` | Configuration & Validation | Answer Serialization |
|---|---|---|---|
| **Text** | `SHORT_TEXT`, `LONG_TEXT` | `minLength`, `maxLength`, `regex`, `placeholder`, `defaultValue` | `value_text` |
| **Contact** | `EMAIL`, `PHONE`, `WEBSITE`, `ADDRESS` | Domain allowlist/blocklist, E.164 phone format, `https://` URL, structured address parts | `value_text` / `value_jsonb` |
| **Numeric** | `NUMBER`, `CURRENCY`, `RATING`, `SCALE` | `min`, `max`, `step`, `precision`, `currencyCode`, `scaleMin`/`scaleMax` | `value_number` |
| **Temporal** | `DATE`, `TIME`, `DATETIME` | `minDate`, `maxDate`, `disablePast`, `timezoneAware` | `value_date` / `value_text` |
| **Choice** | `DROPDOWN`, `SEARCHABLE_DROPDOWN`, `SINGLE_CHOICE`, `MULTIPLE_CHOICE`, `CHECKBOX`, `YES_NO` | `options[]` (`value`, `label`, `score`, `isOther`), `minSelect`, `maxSelect`, `randomizeOrder` | `value_text` / `value_bool` / `value_jsonb` |
| **Media & Input** | `FILE_UPLOAD`, `IMAGE_UPLOAD`, `SIGNATURE` | `allowedMimes[]`, `maxBytes`, `maxFiles`, quarantine `file_objects` reference | `value_jsonb` (`fileObjectIds[]`) |
| **Computed & Structural** | `HIDDEN`, `HEADING`, `DESCRIPTION`, `DIVIDER`, `PAGE_BREAK`, `CALCULATION`, `MATRIX` | Formula AST (`CALCULATION`), row/column definitions (`MATRIX`), URL param binding (`HIDDEN`) | `value_number` / `value_jsonb` (layout types omit answer row) |

## 2. PII & BI Classification

- `pii_classification`: `NONE`, `LOW`, `PII`, `SENSITIVE_PII` (used for masking in exports/AI/logs when caller lacks `pii.unmask`).
- `is_indexed_for_bi`: Controls whether `FormSubmissionAnswer` rows are materialized for reporting and filtering.
