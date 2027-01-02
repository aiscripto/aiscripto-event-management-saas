# 60 — Form Builder Defect Register

**Prompt:** 060 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Date:** 2027-01-02

## 1. Identified & Remediated Defects

| ID | Severity | Description & Root Cause | Fix & Regression Test | Status |
| :--- | :--- | :--- | :--- | :--- |
| **FM-SEC-01** | Medium | `createFormFromTemplate` did not verify `input.eventId` belonged to `ctx.tenantId` before inserting into `forms`. | Added tenant-scoped `events` ownership check in `backend/src/forms/service.ts`; verified `404` in `form-security-audit-live.test.ts`. | **Resolved & Verified** |
| **FM-A11Y-01** | Medium | `PublicFormRenderer.tsx` field labels lacked `htmlFor`/`id` bindings and validation errors lacked `role="alert"` and `aria-invalid`. | Added `htmlFor`, `id`, `aria-invalid`, focus rings, and `role="alert"` in `PublicFormRenderer.tsx`. | **Resolved & Verified** |

## 2. Open Critical / High Defects
- **0** unresolved Critical or High defects.
