# EventFlow OS — Audit & Remediation Plan

**Baseline Date:** 2026-12-31  
**Baseline Commit:** `43d0529` (`main`)  
**Overall Grade:** **B** (`0` Critical, `0` High, `3` Medium, `3` Low)  
**Scope:** Separated `frontend/` (Next.js `16.5.3`, React 19, TypeScript) and `backend/` (Express 4, Prisma `7.10.1`, PostgreSQL 18 + `pgvector`)  
**Source Artifacts:** [audit-report.html](./audit-report.html) · [audit-data.json](./audit-data.json) · [project-standards.md](./project-standards.md)

---

## 1. Executive Summary & Dimension Scorecard

EventFlow OS passes repository hygiene, workflow validation, separation boundary checks, Prisma schema validation, strict TypeScript type-checking, build checks, and 77 unit + Supertest integration tests (`6` environment-gated live PostgreSQL RLS tests skipped when `TEST_DATABASE_URL` is absent). Frontend production dependencies carry **0 vulnerabilities** (`Next.js 16.5.3`). No Critical or High findings remain open; **6 tracked Medium/Low items** are organized into two remediation waves aligned with the Phase 07 → Phase 33 roadmap.

| Dimension | Score (/ 5) | Assessment Summary |
| --- | ---: | --- |
| Security | 4.5 | Argon2id + EdDSA JWTs in JS memory, rotating HttpOnly refresh cookies, CSRF checks, hardened BFF proxy, 0 frontend CVEs, 0 secrets in git. |
| Architecture | 4.5 | Cleanly separated `frontend/` and `backend/` with boundary enforcement; starter UI modules await Phase 10–22 backend APIs. |
| Data & RLS | 4.0 | 186-table PostgreSQL 18 schema, `FORCE RLS`, composite FKs, 4 applied migrations; pre-tenant `auth_audit_logs` insert under `app_runtime` deferred to Phase 08. |
| Testing | 4.0 | 77 unit & Supertest integration tests pass; live PostgreSQL RLS suite requires explicit `TEST_DATABASE_URL`. |
| Dependencies | 4.0 | Frontend `0` vulnerabilities (`Next.js 16.5.3`); backend carries 4 transitive dev-CLI advisories under pinned `prisma@7.10.1`. |
| Code Health | 4.0 | Strict TypeScript checks pass on both tiers; frontend ESLint v9 flat config + `jsx-a11y` gate awaits setup. |
| CI/CD & Supply Chain | 4.5 | Separate `frontend-ci`, `backend-ci`, `hygiene-and-security`, non-root Dockerfiles, and automated secret pattern checks. |
| Documentation | 5.0 | Complete specs across `docs/` (Prompts 001–026) and synchronized `audit/` Audit Kit. |

---

## 2. Prioritized Findings Inventory

| ID | Severity | Urgency | Effort | Repo | Finding | Primary Citation | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `TST-001` | Medium | `U1` | `S` (~2h) | `backend` | Live PostgreSQL RLS integration test skips by default and seeds via `app_runtime` | [database-rls-and-constraints.test.ts:52](../backend/tests/integration/database-rls-and-constraints.test.ts#L52) | Open |
| `DATA-001` | Medium | `U2` | `S` (~2h) | `backend` | Pre-tenant `auth_audit_logs` inserts fail RLS under `app_runtime` | [migration.sql:719](../backend/database/migrations/20261231000300_checks_triggers_rls_and_grants/migration.sql#L719), [repository.ts:609](../backend/src/auth/repository.ts#L609) | Open |
| `QLT-001` | Low | `U2` | `S` (~1.5h) | `frontend` | Frontend ESLint runner configured without installed ESLint dependencies | [frontend/package.json:15](../frontend/package.json#L15) | Open |
| `SEC-001` | Medium | `U2` | `M` (~4h) | `frontend` | Frontend CSP includes `unsafe-inline` and `unsafe-eval` | [next.config.ts:14-15](../frontend/next.config.ts#L14-L15) | Open |
| `DEP-001` | Low | `U3` | `M` (~4h) | `backend` | Backend transitive Prisma 7 CLI dependencies flag 4 `npm audit` advisories | [backend/package.json:61](../backend/package.json#L61) | Deferred |
| `ARC-001` | Low | `U4` | `L` (~40h) | `frontend` | Starter workspace views still persist demo data in browser `localStorage` | [EventFlowApp.tsx:105-111](../frontend/src/components/EventFlowApp.tsx#L105-L111) | Open |

### Dependency Chain (`CHAIN-1`)
- **Pre-tenant auth visibility gap (`DATA-001` + `TST-001`):** Pre-tenant registration/login events (`tenant_id IS NULL`) trigger `42501` under `pol_auth_audit_logs_hybrid_insert` when running as `app_runtime` (caught gracefully by Pino dual-sink logging in `createAuthAuditLogger`), while `database-rls-and-constraints.test.ts` skips by default unless `TEST_DATABASE_URL` is supplied. Breaking the chain at **`DATA-001`** (SECURITY DEFINER audit writer) and wiring **`TST-001`** into CI ensures both persistence and automated verification.

---

## 3. Remediation Waves

### Wave 1 (`W1`) — Testing, Lint & RLS Audit Trail Hardening (~1 day)
**Goal:** Enable live RLS tests in CI, add the frontend ESLint + `jsx-a11y` gate, and prepare the Phase 08 audit writer.

1. **`TST-001` — Split seed vs. runtime DB roles in RLS integration tests**
   - Update [database-rls-and-constraints.test.ts](../backend/tests/integration/database-rls-and-constraints.test.ts#L52) to execute `seedTier1SystemReference` with `DIRECT_DATABASE_URL` while running all tenant isolation assertions against `app_runtime` (`DATABASE_URL`).
   - Add a PostgreSQL 18 service container step to backend CI so all 4 live RLS tests execute automatically without skipping.
   - **Verify:** `TEST_DATABASE_URL=... npm --prefix backend run test:integration` passes all 4 RLS & constraint tests.

2. **`DATA-001` — Pre-tenant `auth_audit_logs` writer under `app_runtime`**
   - In Phase 08 (Prompt 033 / PostgreSQL RLS), introduce a constrained `SECURITY DEFINER` PostgreSQL insert function or controlled `app_audit_writer` role so pre-tenant auth events (`tenant_id IS NULL`) persist to `auth_audit_logs` without relaxing `FORCE RLS` on `app_runtime`.
   - **Verify:** Integration test confirming `POST /api/v1/auth/register` persists a row into `auth_audit_logs` under `app_runtime`.

3. **`QLT-001` — Install ESLint v9 flat config & accessibility checks in `frontend/`**
   - Install `eslint`, `eslint-config-next`, and `eslint-plugin-jsx-a11y` in `frontend/` devDependencies and add `eslint.config.mjs`.
   - Enforce `npm --prefix frontend run lint` inside `.github/workflows/ci.yml`.
   - **Verify:** `npm --prefix frontend run lint` exits `0` with zero warnings.

**Wave 1 Exit Criteria:**
- `database-rls-and-constraints.test.ts` passes all 4 tests against live PostgreSQL.
- Frontend lint passes with zero warnings in CI.
- Pre-tenant `auth_audit_logs` inserts persist cleanly under `app_runtime` or `SECURITY DEFINER`.

---

### Wave 2 (`W2`) — Production CSP & Sequential Domain Persistence (Phased)
**Goal:** Upgrade frontend CSP to per-request cryptographic nonces prior to staging/production release, migrate starter `localStorage` views to real PostgreSQL APIs across Phases 10–22, and track the Prisma CLI dependency upgrade gate.

1. **`SEC-001` — Per-request Nonce CSP in Next.js Middleware**
   - Generate a per-request cryptographic nonce in `frontend/src/middleware.ts` for production builds and remove `'unsafe-eval'` and `'unsafe-inline'` from `script-src` in [next.config.ts](../frontend/next.config.ts#L14-L15).
   - **Verify:** Production Next.js HTTP response headers omit `'unsafe-eval'` and enforce `'nonce-<...>'` in `script-src`.

2. **`ARC-001` — Replace starter `localStorage` stores across Phases 10–22**
   - Sequentially replace `ef_events_v1`, `ef_form_fields_v1`, `ef_submissions_v1`, `ef_workflows_v1`, `ef_approvals_v1`, `ef_contacts_v1`, and `ef_ledger_v1` in [EventFlowApp.tsx](../frontend/src/components/EventFlowApp.tsx#L105-L111) with authenticated `/api/v1/*` PostgreSQL endpoints as each prompt phase (Events, Forms, Submissions, Workflows, CRM, Payments/Ledger) is implemented.
   - **Verify:** End-to-end tests confirm created events, forms, and bookings persist across browser sessions in PostgreSQL.

3. **`DEP-001` — Prisma 7 CLI transitive advisories (`Deferred`)**
   - Keep `prisma@7.10.1` pinned per `DOC-013` until Prisma 7 minor patches or an audited Prisma 8 migration gate resolves the transitive `effect` / `mysql2` advisories inside `@prisma/config` (not used at runtime; runtime connects strictly to PostgreSQL via `@prisma/adapter-pg`).
   - **Verify:** `npm --prefix backend audit --omit=dev` and `npm --prefix backend test` after future upgrade.

**Wave 2 Exit Criteria:**
- Production Next.js responses enforce nonce-based `script-src` without `'unsafe-eval'`.
- All domain UI views read and write PostgreSQL via `/api/v1/*` endpoints with zero `localStorage` domain persistence.
