# 54 — Field Configuration API Contract

**Prompt:** 054 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Endpoint
`PUT /api/v1/tenants/current/forms/:formId/draft`

## 2. Request Validation (`saveFormDraftBodySchema`)
- `fields[].fieldKey`: Required, `1..80` chars, must match `/^[a-z][a-z0-9_]*$/`.
- `fields[].fieldType`: Must be one of the 32 `FORM_FIELD_TYPES`.
- `fields[].validation`: Validated by `formFieldConfigSchema.strict()` — unknown keys are rejected with `422 Unprocessable Entity`, and cross-field invariants (`minLength <= maxLength`, `min <= max`, `scaleMin < scaleMax`, `minSelect <= maxSelect`) are enforced server-side.
- `fields[].options`: Validated by `formFieldOptionSchema.strict()`.

## 3. Response
Returns `200 OK` with updated `form` (including incremented `lockVersion`), `sections`, and `fields` with persisted `validation` and `options`.
