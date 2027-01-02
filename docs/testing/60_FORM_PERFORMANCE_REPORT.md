# 60 — Form Builder Performance Report

**Prompt:** 060 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Date:** 2027-01-02

## 1. Measured Benchmarks (Live PostgreSQL 18, Local Dev)
Measured in `backend/tests/integration/form-security-audit-live.test.ts` on a 50-field, 5-page form with 10 conditional logic rules:

| Operation | Measured Latency |
| :--- | :--- |
| Save 50-field, 5-page draft (`PUT /draft`) | `57 ms` |
| Load 50-field form bundle (`GET /:formId`) | `15 ms` |
| Evaluate 10 conditional rules + server validation (`POST /validate-preview`) | `15 ms` |

## 2. Notes
- Rule evaluation is single-pass bounded $O(R \cdot C)$ with max AST depth `3` and max `25` conditions per rule.
- Public lookups use `fn_lookup_public_form` with `citext` slug indexes.
