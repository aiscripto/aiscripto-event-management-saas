# PROMPT 030 — Authentication Test Report

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-030-AUTH-TEST-REPORT` |
| **Prompt Number** | `PROMPT 030` |
| **Date** | `2026-12-31` |
| **Execution Environment** | macOS arm64 · Node.js `v22.23.4` · PostgreSQL `18` (`127.0.0.1:5433`) · Vitest `5.1.2` · Next.js `16.5.3` |

---

## 1. Automated Test Execution Summary

| Suite | Command | Result | Passed | Failed | Skipped |
| :--- | :--- | :---: | :---: | :---: | :---: |
| Backend Unit Tests (`13` files) | `cd backend && npm run test:unit` | **PASS** | `75` | `0` | `0` |
| Backend Integration + Live PG 18 (`4` files) | `cd backend && npm run test:integration` | **PASS** | `19` | `0` | `6`* |
| Full Suite + V8 Coverage (`17` files) | `cd backend && npm run test:coverage` | **PASS** | `94` | `0` | `6`* |
| Backend TypeScript Check | `cd backend && npm run type-check` | **PASS** | — | `0` | — |
| Backend Module Boundary Check | `cd backend && npm run check:boundaries` | **PASS** | `43` files / `7` rules | `0` | — |
| Backend Production Build (`esbuild`) | `cd backend && npm run build` | **PASS** | `server.js` + `worker.js` | `0` | — |
| Frontend TypeScript Check | `cd frontend && npm run type-check` | **PASS** | — | `0` | — |
| Frontend Next.js Production Build | `cd frontend && npm run build` | **PASS** | `10` routes | `0` | — |

*\*Skipped tests: `4` multi-tenant RLS tests in `database-rls-and-constraints.test.ts` (require `TEST_DATABASE_URL` env var) and `2` health probe ping tests in `api-health.test.ts` (require explicit test-env `DATABASE_URL`/`REDIS_CACHE_URL`). Live PostgreSQL 18 auth persistence, RLS audit logging, encryption, and constraint tests in `auth-postgres-live.test.ts` **executed and passed** against PostgreSQL 18 (`501ms`).*

---

## 2. Functional & Security Scenario Coverage

| Category | Verified Scenarios | Test File(s) |
| :--- | :--- | :--- |
| **Registration & Verification** | Valid registration, email normalization, duplicate detection (`409`), invalid email (`422`), weak password (`422`), confirmation mismatch (`422`), unaccepted terms (`422`), mass-assignment rejection (`422`), hashed token storage, single-use verification (`200`), invalid (`400`), expired (`410`), reused (`409`), anti-enumeration resend (`202`), resend invalidating old token, Turnstile bot rejection (`403`). | `auth-api.test.ts`, `auth-postgres-live.test.ts`, `email-service.test.ts` |
| **Login, Sessions & Tokens** | Verified-email login gate (`403 ERR-009` post-password only), anti-enumeration invalid login (`401 ERR-001`), 5-attempt lockout (`423 ERR-002`), EdDSA JWKS & zero-downtime `JWT_PREVIOUS_PUBLIC_KEY` rotation, `alg: "none"` & tamper rejection, refresh cookie rotation, CSRF protection (`403`), replay family revocation (`401 ERR-004`), DB-backed session revocation on `/me`, idle timeout expiration, active session listing (no token hashes), IDOR-safe single-session revoke (`404`), revoke-others, logout, logout-all, expired record cleanup. | `auth-jwt.test.ts`, `auth-identity-and-cookies.test.ts`, `auth-api.test.ts`, `auth-postgres-live.test.ts` |
| **Password Management** | Password policy enforcement, authenticated password change (revoking other sessions + notification email), anti-enumeration forgot password (`202`), invalid (`400`), expired (`410`), reused (`409`) reset tokens, password reuse rejection (`422`), full session revocation on reset. | `auth-password.test.ts`, `auth-api.test.ts` |
| **MFA & Account Security** | AES-256-GCM AAD-bound secret encryption & tamper rejection, server-side SVG QR generation, TOTP `±1` skew & anti-replay timestep, enrollment password re-auth, activation + 10 single-use recovery codes + other-session revocation, secret non-exposure on `/mfa/status`, MFA challenge login (`403 ERR-003` -> `/mfa/verify`), expired & reused challenge rejection (`401 ERR-019`), recovery code login & reuse block, regeneration, disablement, MFA management rate limit (`429 ERR-094`), admin suspension/reactivation (`403 ERR-008`). | `auth-mfa.test.ts`, `auth-api.test.ts`, `auth-postgres-live.test.ts` |
| **API & DB Hardening** | CORS allowlist enforcement, security headers (`Cache-Control: no-store`, `X-Frame-Options: DENY`, `nosniff`), `413 PAYLOAD_TOO_LARGE` for `>1mb` JSON, fail-closed `503` when DB unconfigured, live PG `auth_audit_logs` persistence under `FORCE RLS`, `trg_auth_audit_logs_immutable` blocking `UPDATE`, `chk_users_status` blocking invalid status. | `auth-api.test.ts`, `auth-postgres-live.test.ts` |

---

## 3. Code Coverage Snapshot (V8)

| Scope | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: |
| **All Backend Files** | `72.94%` | `67.09%` | `72.74%` | `74.15%` |
| `src/auth/*` (aggregate) | `75.03%` | `67.17%` | `74.16%` | `75.96%` |
| `src/auth/mfa.ts` | `96.11%` | `78.00%` | `100.00%` | `96.00%` |
| `src/auth/qr.ts` | `97.12%` | `83.87%` | `100.00%` | `97.04%` |
| `src/auth/password.ts` | `91.86%` | `86.15%` | `100.00%` | `95.06%` |
| `src/auth/routes.ts` | `92.14%` | `49.25%` | `93.75%` | `92.14%` |
| `src/auth/audit.ts` | `92.85%` | `80.00%` | `100.00%` | `92.85%` |
| `src/auth/jwt.ts` | `88.23%` | `74.32%` | `100.00%` | `88.09%` |
| `src/auth/service.ts` | `83.91%` | `72.05%` | `94.11%` | `84.11%` |
| `src/email/service.ts` & `templates.ts` | `100.00%` | `64.58%` | `100.00%` | `100.00%` |
