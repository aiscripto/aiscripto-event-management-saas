# 58 — Submission Limits & Policies

**Prompt:** 058 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Server-Side Enforcement (`submitPublicForm`)
Every restriction is enforced transactionally on the backend:
- `acceptSubmissions`: Rejects submissions with `403` when disabled.
- `opensAt` & `closesAt`: Rejects early or expired submissions with `403`.
- `submissionLimit`: Enforces `total_submissions_count < submission_limit` (`403`).
- `duplicatePolicy` (`ALLOW`, `BLOCK_BY_EMAIL`, `BLOCK_BY_USER`), `oneTimeSubmission`, & `maxSubmissionsPerEmail`: Queries `form_submissions` and rejects duplicates with `409 Conflict`.
- `eventIntegration.checkEventCapacity`: Verifies linked event status and remaining capacity (`occupied_capacity < capacity`).
- Persists validated answers to `form_submissions` + `form_submission_answers` (partitioned by `created_at`) and returns `SUB-...` reference codes.
