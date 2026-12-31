# 50 — Event Regression Test Report

**Prompt**: 050 — Event Management Security, Testing and Validation

---

## Full Regression Suite Results

| Layer | Command | Observed Result |
|---|---|---|
| **Backend Typecheck** | `cd backend && npm run type-check` | Passed (`0` errors) |
| **Backend Code Boundaries** | `cd backend && npm run check:boundaries` | Passed (`75` server files, `7` rules enforced) |
| **Backend Bundle** | `cd backend && npm run build` | Passed (`dist/server.js`, `dist/worker.js`) |
| **Backend Unit Suite** | `cd backend && npm run test:unit` | Passed (`22/22` files, `112/112` tests) |
| **Backend Integration Suite** | `cd backend && npm run test:integration` | Passed (`20` passed, `1` skipped of `21` files; `36` passed, `6` skipped tests across Auth, Tenancy, RBAC, and all Batch 05 Event modules on live PostgreSQL 18) |
| **Prisma Migration Status** | `cd backend && npx prisma migrate status` | `18` migrations found, database schema up to date |
| **Frontend Typecheck & Build** | `cd frontend && npm run type-check && npm run build` | Passed (`30` Next.js App Router routes compiled cleanly) |
