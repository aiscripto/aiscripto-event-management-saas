# 47 — Capacity & Waitlist Test Report

**Prompt**: 047 — Event Capacity, Availability and Waitlists

---

## 1. Automated Test Execution Summary

| Suite | Command | Result |
|---|---|---|
| **Backend Typecheck** | `cd backend && npm run type-check` | Passed (`0` errors) |
| **Backend Boundaries** | `cd backend && npm run check:boundaries` | Passed (`73` server files, `7` rules enforced) |
| **Backend Build** | `cd backend && npm run build` | Passed (`dist/server.js`, `dist/worker.js`) |
| **Backend Unit Suite** | `cd backend && npm run test:unit` | Passed (`21/21` files, `109/109` tests incl. `8` in `event-capacity.test.ts`) |
| **Backend Integration Suite (Live PG 18)** | `cd backend && npm run test:integration` | Passed (`17` passed, `1` skipped of `18` files; `33` passed, `6` skipped tests incl. `event-capacity-live.test.ts`) |
| **Frontend Typecheck & Build** | `cd frontend && npm run type-check && npm run build` | Passed (`25` routes compiled cleanly) |

## 2. Verified Scenarios (`event-capacity.test.ts` & `event-capacity-live.test.ts`)

1. Availability engine across `AVAILABLE`, `LIMITED_AVAILABILITY` (`<= 15%`), `FULL`, `WAITLIST_AVAILABLE`, `NOT_YET_OPEN`, and `CLOSED`.
2. Unlimited and fixed event, category, and session capacity snapshots.
3. Parallel concurrent allocation race (`6` simultaneous `Promise.all` requests against capacity `3` -> `3` created `201`, `3` rejected `409 Conflict`, zero overbooking).
4. Idempotent allocation replay (`200 OK`, `deduplicated: true`, no double counting).
5. Unsafe capacity decrease below committed allocations rejected (`409 Conflict`).
6. Allocation release restoring remaining capacity.
7. Waitlist deterministic `positionSeq` ordering (`1`, `2`), duplicate active email rejection (`409 Conflict`), offer expiration (`expire-overdue`), and acceptance transitions.
8. RBAC (`VIEWER` rejected with `403 Forbidden`) and cross-tenant isolation (`404 Not Found` on both `/capacity` and `/waitlist`).
