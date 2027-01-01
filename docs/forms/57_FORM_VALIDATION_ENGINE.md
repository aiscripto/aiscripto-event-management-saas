# 57 — Form Validation Engine

**Prompt:** 057 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Authoritative Server & Client Validation
- **Backend**: `validateFieldAnswer` (`backend/src/forms/field-adapters.ts`) and `validateSubmissionWithLogic` (`backend/src/forms/logic-engine.ts`).
- **Frontend**: `validateFieldClient` (`frontend/src/components/PublicFormRenderer.tsx`) for immediate page-level feedback.

## 2. Supported Validators
- Required / optional fields (including dynamic `REQUIRE_FIELD` / `OPTIONAL_FIELD` overrides)
- Text length (`minLength`, `maxLength`, regex `pattern`)
- Number & currency bounds (`min`, `max`)
- Email, Phone (`/^\+?[0-9\s\-().]{7,20}$/`), and Website (`http(s)://`) formats
- Date & time restrictions (`minDate`, `maxDate`, `disablePast`)
- Choice selection limits (`minSelect`, `maxSelect`)
- File upload checks (`allowedMimes`, `maxFileSizeMb`, `maxFiles`)
- Configurable `customErrorMessage` per field
