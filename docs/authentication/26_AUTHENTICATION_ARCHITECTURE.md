# PROMPT 026 — Authentication System Architecture

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-026-AUTH-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 026` |
| **Prompt Title** | Authentication System Architecture and Implementation |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 014` (`14_API_ARCHITECTURE.md`, `14_API_ERROR_STANDARDS.md`), `PROMPT 015` (`15_SECURITY_ARCHITECTURE.md`), `PROMPT 023`–`025` (PostgreSQL schema `01_identity.prisma`, `02_tenancy_rbac.prisma`, migrations `0001`–`0004`) |
| **Companion Deliverable** | [`docs/authentication/26_AUTHENTICATION_API.md`](./26_AUTHENTICATION_API.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Overview & Security Strategy

This module implements the core authentication foundation (`server/auth/*`) and frontend authentication gate (`src/auth/AuthContext.tsx`, `src/components/LoginView.tsx`) aligned with **DOC-014**, **DOC-015**, and the approved PostgreSQL schema (`users`, `user_credentials`, `user_profiles`, `user_security_settings`, `auth_sessions`, `auth_audit_logs`).

### Key Architectural Decisions
1. **Password Hashing (`server/auth/password.ts`)**: Uses **Argon2id** (`@node-rs/argon2`) with RFC 9106 baseline parameters (`memoryCost = 65536 KiB`, `timeCost = 3`, `parallelism = 4`, `outputLen = 32`) plus optional server-side **HMAC-SHA256 pepper** (`PASSWORD_PEPPER`, versioned via `AUTH_PEPPER_VERSION` / `user_credentials.pepper_version`).
2. **Access Tokens (`server/auth/jwt.ts`)**: Short-lived compact JWTs (`15m` default) signed with **EdDSA (Ed25519)** via native Node.js `node:crypto` (also supporting `RS256` PEM keys). Public verification keys are served at `GET /.well-known/jwks.json`. Access tokens carry minimal claims (`sub`, `jti`, `sid`, `tid`, `mid`, `wid`, `amr`, `adm`, `iss`, `aud`, `iat`, `exp`) and are held **strictly in React memory** on the client—never `localStorage` or `sessionStorage`.
3. **Refresh Sessions (`server/auth/cookies.ts`, `server/auth/service.ts`)**: Opaque `256`-bit CSPRNG refresh tokens stored solely as **SHA-256 hashes** in PostgreSQL `auth_sessions`. Transmitted exclusively via `HttpOnly; Secure; SameSite=None; Partitioned; Path=/api/v1/auth` cookies for cross-site iframe/preview and top-level browser compatibility. Rotating-on-use with a `5-second` multi-tab grace window; replay outside grace revokes the entire `family_id` (`401 ERR-004`).
4. **Honest Fail-Closed Persistence (`server/auth/repository.ts`)**: Production uses `createPrismaAuthRepository` backed by PostgreSQL/Prisma 7. When `DATABASE_URL` is unconfigured, auth endpoints return **`503 Service Unavailable`** (`application/problem+json`) with zero mock users or fake login success.
5. **Dual-Layer Revocation & Throttling (`server/auth/token-store.ts`, `server/auth/rate-limiter.ts`)**: Uses Redis (`redis-cache`) when connected and falls back cleanly to bounded in-memory stores (`ERR-115` pattern) for single-node environments.

---

## 2. Module Structure

| Module | Responsibility |
| :--- | :--- |
| `server/auth/constants.ts` | Canonical user statuses (`ACTIVE`, `LOCKED`, `SUSPENDED`, `DELETED`), password policy bounds (`12–128`), lockout policy (`5` failures / `15m` doubling to `24h`), rate limits, session policy, and audit event types. |
| `server/auth/identity.ts` | Email normalization (`NFC → trim → lowercase`), RFC 5322 validation, authentication eligibility checks, account lifecycle transitions (`activate`, `suspend`, `deactivate`), and strict allowlist `toPublicUserDto()` projection. |
| `server/auth/password.ts` | Argon2id hashing/verification, optional HMAC peppering, policy validator, constant-time dummy verification (anti-enumeration), progressive lockout calculator, CSPRNG token generation, SHA-256 hashing, IP truncation & hashing. |
| `server/auth/jwt.ts` | Zero-dependency EdDSA (Ed25519) / RS256 JWT signing & verification with strict algorithm/issuer/audience/expiry checks, JWK thumbprint `kid`, ephemeral dev/test fallback, and JWKS output. |
| `server/auth/cookies.ts` | Zero-dependency RFC 6265 cookie parser, `Set-Cookie` writer/clearer, and CSRF verification (`Origin`/`Referer` host match or `X-Requested-With`). |
| `server/auth/rate-limiter.ts` | Redis-backed rate limiter (`30 req/min` per IP, `10 req/min` per IP+emailHash) with bounded in-memory fallback. |
| `server/auth/token-store.ts` | Immediate JWT `jti` and session `sid` revocation deny-list backed by Redis TTL keys with bounded in-memory fallback. |
| `server/auth/repository.ts` | `AuthRepository` contract + `createPrismaAuthRepository` implementing parameterized PostgreSQL/Prisma queries (including `citext` raw casts for `users.email_normalized`). |
| `server/auth/audit.ts` | Dual-sink security event logger emitting redacted Pino JSON logs and persisting immutable rows to `auth_audit_logs`. |
| `server/auth/service.ts` | Core `AuthService` orchestrating register, login, refresh rotation & reuse detection, logout, logout-all, current user, password change, account status transitions, and access-token verification. |
| `server/auth/middleware.ts` | Express route guards: `optionalAuth`, `requireAuth`, `requirePlatformAdmin`, `requireVerifiedEmail`, `requireCsrfProtection`. |
| `server/auth/routes.ts` | Express router mounting `/.well-known/jwks.json`, `/api/v1/auth/*`, and `/api/v1/users/me` with Zod 4 `.strict()` validation and `Cache-Control: no-store`. |
| `src/auth/AuthContext.tsx` | React provider storing access tokens strictly in memory, restoring sessions via `POST /api/v1/auth/refresh`, exposing `login`, `register`, `logout`, `authFetch`, and honest error states. |
| `src/components/LoginView.tsx` | Sign-in and account registration interface aligned with EventFlow OS styling and client-side SPA routing (`/login`, `/register`). |

---

## 3. Identity & Account Lifecycle Model

Matches the approved PostgreSQL schema (`chk_users_status`):
- **`ACTIVE`**: Permitted to sign in and maintain sessions (subject to temporary `user_credentials.locked_until`).
- **`LOCKED`**: Automatically set on the 5th consecutive failed sign-in attempt; lockout starts at `15 min` and doubles per subsequent breach cycle up to `24 h`. Successful login after expiry or admin activation resets `failed_login_count = 0` and restores `ACTIVE`.
- **`SUSPENDED`**: Administrative hold; blocks sign-in and revokes all active sessions immediately. Can be restored to `ACTIVE` by a platform administrator.
- **`DELETED`**: Soft-deactivated account (`deleted_at` stamped); blocks sign-in, revokes all active sessions immediately, and cannot be reactivated via standard lifecycle transitions.

### Note on Email Normalization & `citext`
Because `users.email_normalized` is defined as PostgreSQL `citext` (`Unsupported("citext")` in Prisma), reads and inserts execute via strictly parameterized `prisma.$queryRaw` / `$executeRaw` tagged templates casting `::citext`, while application logic normalizes input (`NFC → trim → lowercase`) beforehand.

---

## 4. Security Controls Summary

- **Anti-Enumeration**: Unknown emails and wrong passwords return identical `401 ERR-001` responses after running a real Argon2id dummy verification to equalize timing.
- **Anti-Mass-Assignment**: All auth request schemas use Zod 4 `.strict()` — unknown fields such as `isPlatformAdmin`, `role`, `status`, or `tenantId` are rejected with `422`.
- **CSRF Defense**: Cookie-authenticated mutations (`POST /refresh`, cookie-only `POST /logout`) require either matching `Origin`/`Referer` host against `X-Forwarded-Host`/`Host`/`CORS_ALLOWED_ORIGINS` or a custom `X-Requested-With` header.
- **MFA Readiness**: Accounts with `user_security_settings.is_mfa_enabled = true` are blocked before session issuance with `403 ERR-003` (`{ mfaRequired: true }`); full MFA enrollment/verification arrives in **PROMPT 029**.
- **Audit Logging & RLS**: Security events are logged via Pino (with existing `redaction.ts` scrubbing secrets/tokens/PII and hashing IP addresses) and written to `auth_audit_logs`. When `tenant_id` is set, the repository binds `app.current_tenant_id` inside a transaction to satisfy `pol_auth_audit_logs_hybrid_insert`. Pre-tenant events (`tenant_id IS NULL`) require a privileged writer/policy adjustment on live PostgreSQL (documented for Phase 08 RLS rollout); failures never leak internal details or break auth responses.

---

## 5. Key Management & Production Configuration

- **`JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY`**: Must be configured as a matching Ed25519 (preferred) or RSA PEM pair in staging/production so all API replicas share the same signing identity. When unset in single-instance dev/test, an ephemeral in-memory Ed25519 keypair is generated with a warning log.
- **`PASSWORD_PEPPER`**: Optional server-side secret mixed via HMAC-SHA256 prior to Argon2id hashing (`AUTH_PEPPER_VERSION` tracks rotation). Stored strictly in server `process.env` / Secrets Manager.
- **Live PostgreSQL Status**: Database runtime schema and `createPrismaAuthRepository` are implemented and type-checked. Live PostgreSQL end-to-end auth execution remains gated on provisioning a PostgreSQL instance with migrations `0001`–`0004` applied.

---

## 6. Deferred to Subsequent Phase 07 Prompts
- **PROMPT 027**: Account verification email delivery, token confirmation endpoint (`/verify-email`), Turnstile CAPTCHA integration, and initial tenant bootstrap during signup.
- **PROMPT 028**: Full session management UI/list/revoke endpoints, forgot/reset password email flow, and breached-password k-anonymity API check.
- **PROMPT 029**: TOTP / WebAuthn FIDO2 MFA enrollment, challenge verification, recovery codes, and Google OAuth/SSO.
- **PROMPT 030**: Full authentication security test matrix and suspicious-login anomaly detection.
