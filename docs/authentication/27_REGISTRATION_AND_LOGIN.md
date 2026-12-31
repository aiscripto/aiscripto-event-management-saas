# PROMPT 027 — User Registration and Login

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-027-REGISTRATION-LOGIN` |
| **Prompt Number** | `PROMPT 027` |
| **Prompt Title** | User Registration, Login and Account Verification |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 014` (`14_API_ARCHITECTURE.md`, `14_API_ERROR_STANDARDS.md`), `PROMPT 015` (`15_SECURITY_ARCHITECTURE.md`), `PROMPT 017` (`17_DESIGN_SYSTEM.md`), `PROMPT 025` (`01_identity.prisma`, migrations `0001`–`0004`), `PROMPT 026` (`26_AUTHENTICATION_ARCHITECTURE.md`, `26_AUTHENTICATION_API.md`) |
| **Companion Deliverable** | [`docs/authentication/27_EMAIL_VERIFICATION.md`](./27_EMAIL_VERIFICATION.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Overview

This document specifies the commercial SaaS user registration and credential login workflows built on top of the Prompt 026 authentication foundation. All operations persist real records in PostgreSQL (`users`, `user_credentials`, `user_profiles`, `user_security_settings`, `account_verification_tokens`, `auth_sessions`, `auth_audit_logs`) and fail closed (`503 Service Unavailable`) when PostgreSQL is unconfigured.

---

## 2. User Registration Workflow (`POST /api/v1/auth/register`)

### 2.1 Collected Fields (Data Minimization)
Only fields strictly required for account identity and legal compliance are collected:
- `fullName` (`string`, trimmed, `2–160` characters)
- `email` (`string`, `3–254` characters, normalized via Unicode `NFC → trim → lowercase`, RFC 5322 validated)
- `password` (`string`, `12–128` characters, NIST SP 800-63B / `DOC-015 §2.1` policy)
- `passwordConfirmation` (`string`, must exactly match `password`)
- `acceptedTerms` (`boolean`, must be `true`)
- Optional technical fields: `locale`, `timezone`, `turnstileToken`

All unknown properties (e.g., `isPlatformAdmin`, `role`, `status`, `tenantId`) are rejected with `422 Validation Failed` via Zod 4 `.strict()`.

### 2.2 Password Policy Enforcement
Enforced in `backend/src/auth/password.ts` (`validatePasswordPolicy`):
- Length between `12` and `128` characters (Unicode NFC normalized; leading/trailing spaces preserved for passphrases).
- Rejects whitespace-only strings and non-printable control characters.
- Rejects common weak passwords, 5+ repeated consecutive characters, predictable keyboard/numeric sequences (`123456`, `qwerty`, etc.), and passwords containing the user's email local-part or name tokens (`≥ 4` chars).
- Hashed with **Argon2id** (`64 MiB`, `t=3`, `p=4`, `32`-byte output) plus optional versioned server-side HMAC-SHA256 pepper (`PASSWORD_PEPPER`).

### 2.3 Transactionally Safe Account Creation
Inside a single PostgreSQL `$transaction` (`createPrismaAuthRepository.createUserWithCredential`):
1. Inserts `users` (`status = 'ACTIVE'`, `email_verified_at = NULL`, `is_platform_admin = false`, `email_normalized` cast as `::citext`).
2. Inserts `user_credentials` with the Argon2id hash and `pepper_version`.
3. Inserts `user_profiles` with `full_name`, `locale`, and `timezone`.
4. Inserts `user_security_settings` (`is_mfa_enabled = false`).
5. Inserts `account_verification_tokens` storing only the **SHA-256 hex digest** of the 256-bit CSPRNG verification token (`token_type = 'EMAIL_VERIFICATION'`, `expires_at = NOW() + 24h`).

If any step fails (including a race on the `users.email_normalized` unique constraint), the entire transaction rolls back cleanly.

### 2.4 Duplicate Account Detection & Response Behavior
- Duplicate emails (case-insensitive via `normalizeEmail` + PostgreSQL `citext`) are detected, audited (`auth.register.conflict`), and rejected with `409 Conflict`.
- On success (`201 Created`):
  - Under the default commercial policy (`AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN=true`), **no session cookie or access JWT is issued** until email verification succeeds. Response body:
    ```json
    {
      "data": {
        "requiresEmailVerification": true,
        "verificationEmailSent": true,
        "user": { "...PublicUserDto (emailVerified: false)..." }
      },
      "meta": { "correlationId": "<uuid>", "apiVersion": "v1" }
    }
    ```
  - All `/api/v1/auth/*` responses include `Cache-Control: no-store` and `Pragma: no-cache`.

---

## 3. Login Workflow (`POST /api/v1/auth/login`)

### 3.1 Verification & Policy Order (Anti-Enumeration)
1. **Rate Limiting**: Enforces per-IP (`30 req/min`) and per-IP+emailHash (`10 req/min`) throttling (`429 ERR-094` with `Retry-After` and `RateLimit-*` headers).
2. **Email Normalization & Constant-Time Lookup**: Unknown emails trigger a real Argon2id dummy verification (`verifyDummyPassword`) and return the identical `401 ERR-001` (`"Invalid email or password."`) as wrong passwords.
3. **Account Status Checks**:
   - `DELETED` or `SUSPENDED` → `403 ERR-008` (`TENANT_SUSPENDED`), audited as `auth.login.blocked_status`.
   - `LOCKED` (5 consecutive failed attempts; progressive `15m` doubling up to `24h`) → `423 ERR-002` (`AUTH_ACCOUNT_LOCKED`) with `Retry-After`.
4. **Credential Verification**: Constant-time Argon2id verification. Failure increments `failed_login_count` and locks the account on attempt #5.
5. **Verified Email Policy Check**: Evaluated **strictly after** password verification succeeds so unauthenticated callers cannot probe whether an email exists or is verified. If `AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN=true` and `email_verified_at IS NULL`, blocks login with `403 ERR-009` (`AUTH_EMAIL_NOT_VERIFIED`, `meta.emailVerificationRequired = true`) and audits `auth.login.blocked_unverified`.
6. **MFA Readiness Check**: If `user_security_settings.is_mfa_enabled = true`, halts with `403 ERR-003` (`AUTH_MFA_REQUIRED`).
7. **Session Issuance**: Resets `failed_login_count = 0`, stamps `last_login_at`, creates `auth_sessions` row with SHA-256 hashed 256-bit refresh token, sets `HttpOnly; Secure; SameSite=None; Partitioned` cookie, and returns short-lived EdDSA JWT (`15m`).

---

## 4. Abuse Prevention Controls (`DOC-015` Alignment)

| Threat | Control Implemented |
| :--- | :--- |
| Automated bot registration / resend spam | Optional fail-closed Cloudflare Turnstile server-side verification (`backend/src/auth/turnstile.ts`, `403 ERR-015` when enabled) + IP rate limits (`20 req/15m` register, `10 req/15m` resend). |
| Account / verification enumeration | Constant-time Argon2id dummy check on login (`401 ERR-001`); email verification gate runs only after valid password; `POST /verify-email/resend` returns uniform `202 Accepted` for unknown, verified, suspended, and throttled emails. |
| Brute-force credential stuffing | Dual IP + IP/emailHash rate limiting (`429 ERR-094`) + progressive account lockout (`423 ERR-002`, `15m → 24h`). |
| Mass-assignment / parameter pollution | Zod 4 `.strict()` schemas on every auth endpoint (`422 ERR-025`). |
| Token / credential leakage | Raw passwords, verification tokens, and email-provider API keys are never persisted in plaintext, never returned in API responses, and never written to Pino logs or `auth_audit_logs`. |

---

## 5. Frontend Implementation

Implemented using the approved Cool Slate & Signal Cobalt design system (`DOC-017`) in the Next.js App Router frontend:
- **`/register`** (`frontend/src/app/register/page.tsx`, `frontend/src/components/LoginView.tsx`): Full name, work email, password with show/hide toggle and live length indicator, password confirmation with live match validation, required Terms of Service & Privacy Policy checkbox, accessible RFC 7807 error alerts, and automatic redirect to `/verify-email/pending`.
- **`/login`** (`frontend/src/app/login/page.tsx`, `frontend/src/components/LoginView.tsx`): Email/password sign-in, safe error alerts, and dedicated `AUTH_EMAIL_NOT_VERIFIED` handling with inline resend action and link to `/verify-email/pending`.
- **`AuthProvider`** (`frontend/src/auth/AuthContext.tsx`): Keeps access tokens strictly in React memory (never `localStorage`/`sessionStorage`) and exposes `register`, `login`, `verifyEmail`, `resendVerificationEmail`, `logout`, and `authFetch`.
