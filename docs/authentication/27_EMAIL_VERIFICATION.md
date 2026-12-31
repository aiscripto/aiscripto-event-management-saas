# PROMPT 027 — Email Verification & Transactional Delivery

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-027-EMAIL-VERIFICATION` |
| **Prompt Number** | `PROMPT 027` |
| **Prompt Title** | User Registration, Login and Account Verification |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 014`, `PROMPT 015`, `PROMPT 017`, `PROMPT 025` (`account_verification_tokens`), `PROMPT 026` |
| **Companion Deliverable** | [`docs/authentication/27_REGISTRATION_AND_LOGIN.md`](./27_REGISTRATION_AND_LOGIN.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Token Architecture & Database Persistence

Email verification uses the approved PostgreSQL table `account_verification_tokens` (`backend/database/prisma/schema/01_identity.prisma`):
- **Generation**: `256`-bit CSPRNG opaque URL-safe token (`crypto.randomBytes(32).toString('base64url')`).
- **Storage**: Only the **SHA-256 hex digest** (`token_hash`) is persisted in PostgreSQL alongside `token_type = 'EMAIL_VERIFICATION'`, `target_email` (`citext`), `expires_at`, and `consumed_at`. Raw verification tokens are never stored in the database or written to logs.
- **Expiration**: Configurable via `AUTH_EMAIL_VERIFICATION_TTL_HOURS` (default `24` hours).
- **Single-Use Atomic Consumption**: `consumeVerificationTokenAndVerifyUser` executes inside a single PostgreSQL `$transaction` using a conditional `UPDATE`:
  ```sql
  UPDATE "account_verification_tokens"
  SET "consumed_at" = $verifiedAt
  WHERE "id" = $tokenId::uuid
    AND "user_id" = $userId::uuid
    AND "consumed_at" IS NULL
    AND "expires_at" > $verifiedAt
  ```
  Only when `updatedCount > 0` does the transaction stamp `users.email_verified_at = $verifiedAt` and mark any other pending verification tokens for that user as consumed. Concurrent replays cannot double-consume a token.
- **Superseded Token Invalidation**: Requesting a new verification token via `createVerificationToken` atomically marks prior unconsumed `EMAIL_VERIFICATION` tokens for that user as consumed before inserting the new token hash.

---

## 2. Verification API Endpoints

All endpoints set `Cache-Control: no-store`, validate payloads with Zod 4 `.strict()`, and return RFC 7807 `application/problem+json` errors.

### 2.1 `POST /api/v1/auth/verify-email` *(Public · Rate limited: 15 req/min/IP)*
- **Request**: `{ "token": "<opaque-token>" }`
- **Responses**:
  - `200 OK`: `{ "data": { "verified": true, "email": "maya@example.com", "emailVerifiedAt": "<ISO-8601>" }, "meta": { ... } }`
  - `400 ERR-012 AUTH_VERIFICATION_TOKEN_INVALID`: Unknown or malformed token (`meta.reason = "invalid"`).
  - `410 ERR-013 AUTH_VERIFICATION_TOKEN_EXPIRED`: Token has passed `expires_at` (`meta.reason = "expired"`).
  - `409 ERR-014 AUTH_VERIFICATION_TOKEN_USED`: Token was already consumed/superseded or account is already verified (`meta.alreadyVerified` indicates whether the user can proceed directly to sign-in).
  - `403 ERR-008 TENANT_SUSPENDED`: Account is `SUSPENDED` or `DELETED`.
  - `429 ERR-094`: IP rate limit exceeded (prevents token guessing).

### 2.2 `POST /api/v1/auth/verify-email/resend` *(Public · Anti-Enumeration · Rate limited)*
- **Request**: `{ "email": "maya@example.com", "turnstileToken": "<optional>" }`
- **Rate Limits & Cooldown**:
  - IP limit: `10 req / 15 min` (`429 ERR-094`).
  - IP + emailHash limit: `3 req / 15 min` (`429 ERR-094`).
  - Per-user DB cooldown: `AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS` (default `60s`) and hourly cap `AUTH_VERIFICATION_MAX_RESENDS_PER_HOUR` (default `5`).
- **Response (`202 Accepted`)**:
  ```json
  {
    "data": {
      "accepted": true,
      "message": "If an unverified account exists for this email address, a new verification email has been sent."
    },
    "meta": { "correlationId": "<uuid>", "apiVersion": "v1" }
  }
  ```
  Identical `202` payload is returned for unknown emails, already-verified accounts, suspended accounts, and cooldown-throttled requests to eliminate email enumeration.

---

## 3. Transactional Email Provider Abstraction (`backend/src/email/`)

| Module | Responsibility |
| :--- | :--- |
| `backend/src/email/types.ts` | `EmailProviderPort`, `EmailMessage`, `EmailDeliveryResult`, `EmailProviderError`. |
| `backend/src/email/templates.ts` | `renderVerificationEmail()` generating HTML-escaped responsive HTML + plain-text verification emails. |
| `backend/src/email/providers.ts` | Server-only adapters: `smtp` (native `node:net`/`node:tls` RFC 5321 client with optional `AUTH PLAIN` & SMTPS), `resend` (`api.resend.com`), `postmark` (`api.postmarkapp.com`), strict-mode fail-closed `unconfigured` guard, and non-strict dev/test `log` fallback. |
| `backend/src/email/service.ts` | `createEmailService()` with exponential backoff retries (`maxAttempts = 3` on retryable transport/429/5xx errors; zero retries on non-retryable 4xx auth errors) and PII/token-safe Pino delivery status logging (`recipientHash`, `recipientDomain`, `provider`, `messageId`, `attempts`, `latencyMs`). |

**Credential Security**: `EMAIL_API_KEY`, `SMTP_USER`, and `SMTP_PASSWORD` are validated strictly in `backend/src/config/env.ts`, blocked from `VITE_`/`NEXT_PUBLIC_` prefixes by `findPublicSecretEnvLeaks()`, and never exposed to browsers.

---

## 4. Frontend Verification Screens

- **`/verify-email/pending`** (`frontend/src/app/verify-email/pending/page.tsx`): Displays the pending verification status, 24h single-use link notice, interactive resend email form with 60-second cooldown countdown, honest status/error alerts, and link back to `/login`.
- **`/verify-email`** (`frontend/src/app/verify-email/page.tsx`): Reads `?token=...`, submits once (guarded against React StrictMode double-invocation via `useRef` to avoid false token-reuse failures), and renders dedicated **Verifying**, **Verification Success** (with direct CTA to `/login`), and **Verification Failure** states (tailored for expired, already used / already verified, invalid, missing, and suspended accounts, with inline resend form where appropriate).

---

## 5. Verification Test Coverage

Verified by automated Vitest unit (`backend/tests/unit/email-service.test.ts`) and Supertest HTTP integration (`backend/tests/integration/auth-api.test.ts`) suites covering:
1. Successful registration, email normalization, Argon2id hashing, hashed token storage, and verification email dispatch.
2. Duplicate email (`409`), invalid email (`422`), weak password (`422`), confirmation mismatch (`422`), unaccepted terms (`422`), and mass-assignment (`422`).
3. Anti-enumeration login (`401` for wrong password even on unverified account; `403 ERR-009` only after correct password on unverified account).
4. Successful verification (`200`), expired token (`410 ERR-013`), reused token (`409 ERR-014`), invalid token (`400 ERR-012`), resend invalidating prior token (`202`), anti-enumeration resend (`202`), rate-limit throttling (`429 ERR-094`), Turnstile bot rejection (`403 ERR-015`), and suspended account blocking (`403 ERR-008`).
5. Email template HTML escaping, retry backoff on transient errors, immediate failure on non-retryable errors, strict-mode fail-closed unconfigured provider, and zero token/PII leakage in logs.
