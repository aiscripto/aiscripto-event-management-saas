# PROMPT 030 — Authentication Security Remediation Log

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-030-AUTH-REMEDIATION-LOG` |
| **Prompt Number** | `PROMPT 030` |
| **Date** | `2026-12-31` |

---

## Remediated Defects

### 1. `VULN-01` — Access Token Acceptance After DB-Side Session Revocation / Redis Restart
- **Severity**: **High**
- **Affected Code**: `backend/src/auth/service.ts` (`verifyAccessToken`)
- **Vulnerability**: `verifyAccessToken()` checked the Redis/in-memory deny-list (`revocationStore`) and user status, but did not verify the backing `auth_sessions` row in PostgreSQL. If Redis restarted or a session was revoked directly in PostgreSQL (or on another API replica without Redis), an active 15-minute access JWT remained accepted until `exp`.
- **Fix**: Updated `verifyAccessToken()` to fetch `repository.findSessionById(claims.sid)` in parallel with `findUserById(claims.sub)` and reject (`401`) if the session is missing, belongs to a different user, has `revokedAt !== null`, is past `expiresAt`, or exceeded `sessionIdleTimeoutMs` (also caching the revoked `sid` in `revocationStore`).
- **Regression Test**: `backend/tests/integration/auth-api.test.ts` (revokes session directly via repository bypassing `revocationStore` and asserts `GET /api/v1/auth/me` returns `401`).
- **Status**: **Fixed & Verified**

---

### 2. `VULN-02` — Missing `User-Agent` Forwarding in Next.js BFF Proxy
- **Severity**: **Medium**
- **Affected Code**: `frontend/src/app/api/v1/[...path]/route.ts` (`FORWARDED_REQUEST_HEADERS`)
- **Vulnerability**: The Next.js `/api/v1/[...path]` proxy allowlist omitted `user-agent`, causing all browser-originated sessions to record Node's internal fetch agent (`API Client`) instead of the real client browser/OS. This degraded Active Sessions device visibility and undermined new-device anomaly detection.
- **Fix**: Added `'user-agent'` to `FORWARDED_REQUEST_HEADERS`.
- **Status**: **Fixed & Verified** (`frontend` type-check and production build passed)

---

### 3. `VULN-03` — Unthrottled Authenticated MFA Management Endpoints
- **Severity**: **Medium**
- **Affected Code**: `backend/src/auth/routes.ts`, `backend/src/auth/constants.ts`, `backend/src/auth/service.ts`
- **Vulnerability**: `POST /mfa/totp/enroll`, `POST /mfa/totp/activate`, `POST /mfa/recovery-codes/regenerate`, and `POST /mfa/disable` enforced authentication and password/TOTP checks, but did not enforce IP rate limiting, allowing rapid brute-force attempts with a stolen Bearer token.
- **Fix**: Added `mfa_manage` IP rate limit (`15 req/min`) and enforced `checkIpRateLimit('mfa_manage', ...)` + `setRateLimitHeaders` on all four MFA management endpoints.
- **Regression Test**: `backend/tests/integration/auth-api.test.ts` (asserts `429 ERR-094` after repeated requests to `POST /api/v1/auth/mfa/totp/enroll`).
- **Status**: **Fixed & Verified**

---

### 4. `VULN-04` — Oversized JSON Payloads Returned `500` Instead of RFC 7807 `413`
- **Severity**: **Low / Medium**
- **Affected Code**: `backend/src/errors/error-catalog.ts`, `backend/src/errors/app-error.ts` (`normalizeError`)
- **Vulnerability**: `express.json({ limit: '1mb' })` threw a body-parser `PayloadTooLargeError` (`status: 413`, `type: 'entity.too.large'`) that fell through `normalizeError()` to `500 Internal Server Error`, producing noisy server errors instead of a clean RFC 7807 `413`.
- **Fix**: Added `ERROR_CATALOG.PAYLOAD_TOO_LARGE` (`413`, `ERR-028`) and explicit handling in `normalizeError()`.
- **Regression Test**: `backend/tests/integration/auth-api.test.ts` (submits `1.2MB` JSON payload to `/api/v1/auth/login` and asserts `413` `application/problem+json` with `code: 'PAYLOAD_TOO_LARGE'`).
- **Status**: **Fixed & Verified**

---

### 5. `VULN-05` — PostgreSQL `FORCE RLS` Insert Policy Silently Dropped Pre-Tenant `auth_audit_logs`
- **Severity**: **High**
- **Affected Code**: `backend/database/migrations/20261231000500_auth_audit_pre_tenant_rls_fix/migration.sql`
- **Vulnerability**: `pol_auth_audit_logs_hybrid_insert` checked `WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)`. Because SQL `NULL = NULL` evaluates to `UNKNOWN`, every pre-tenant authentication event (`tenant_id IS NULL`) inserted by `app_runtime` was rejected by RLS and silently dropped (caught by the non-blocking audit wrapper).
- **Fix**: Added forward migration `20261231000500_auth_audit_pre_tenant_rls_fix` updating `pol_auth_audit_logs_hybrid_insert` to permit `"tenant_id" IS NULL OR "tenant_id" = current_tenant_id` (matching `pol_auth_audit_logs_hybrid_select`), and deployed it via `prisma migrate deploy` to PostgreSQL 18.
- **Regression Test**: `backend/tests/integration/auth-postgres-live.test.ts` (executes real register, verify, login, and MFA activation via `app_runtime` against live PostgreSQL 18 and asserts `auth.register.succeeded`, `auth.email_verification.verified`, `auth.login.succeeded`, and `auth.mfa.enabled` rows exist in `auth_audit_logs`, and that `UPDATE` is blocked by `trg_auth_audit_logs_immutable`).
- **Status**: **Fixed & Verified on Live PostgreSQL 18**
