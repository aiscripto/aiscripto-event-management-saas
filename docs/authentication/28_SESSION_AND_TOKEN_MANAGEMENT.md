# PROMPT 028 — Session and Token Management

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-028-SESSION-TOKEN-MANAGEMENT` |
| **Prompt Number** | `PROMPT 028` |
| **Prompt Title** | Session, Token and Password Management |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 015` (`15_SECURITY_ARCHITECTURE.md`), `PROMPT 025` (`01_identity.prisma`), `PROMPT 026` (`26_AUTHENTICATION_ARCHITECTURE.md`), `PROMPT 027` (`27_REGISTRATION_AND_LOGIN.md`) |
| **Companion Deliverable** | [`docs/authentication/28_PASSWORD_MANAGEMENT.md`](./28_PASSWORD_MANAGEMENT.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Approved Architecture Preserved

This implementation continues the approved **Prompt 026 / ADR-008** hybrid token + server-side session architecture without introducing competing session mechanisms:
- **Access Tokens**: Short-lived compact JWTs (`15m` default via `AUTH_ACCESS_TOKEN_TTL_SECONDS`) signed with **EdDSA (Ed25519)** (or `RS256` PEM pair), held strictly in React/JS memory on the client (never `localStorage` or `sessionStorage`).
- **Refresh Sessions**: Opaque `256`-bit CSPRNG tokens persisted in PostgreSQL `auth_sessions` solely as **SHA-256 hex digests**, transmitted exclusively via `HttpOnly; Secure` cookies.
- **Immediate Revocation (`≤ 1s`)**: Dual-layer Redis (`auth:jti_deny:{jti}` / `auth:sid_deny:{sid}`) + bounded in-memory TTL deny-list (`backend/src/auth/token-store.ts`).

---

## 2. Session Lifecycle

| Stage | Behavior |
| :--- | :--- |
| **Creation** | On verified login, generates a UUIDv7 `family_id`, `256`-bit opaque refresh token (SHA-256 hashed before insert), privacy-preserving `ip_prefix` (`/24` IPv4 or `/48` IPv6), truncated `user_agent` (`≤ 512` chars), and absolute `expires_at` (`AUTH_REFRESH_TOKEN_TTL_DAYS`, default `30d`). |
| **Validation & Expiration** | `POST /api/v1/auth/refresh` checks revocation, absolute expiration (`expires_at <= NOW()`), and **idle timeout** (`NOW() - last_seen_at > AUTH_SESSION_IDLE_TIMEOUT_DAYS`, default `7d`). Expired or idle sessions are revoked (`EXPIRED` / `IDLE_TIMEOUT`), added to the deny-list, and audited as `auth.session.expired`. |
| **Rotation & Reuse Detection** | Every refresh rotates `refresh_token_hash`, stores `previous_token_hash` with a `5-second` multi-tab grace window (`previous_token_grace_until`), and updates `last_seen_at`. Any replay of a rotated token outside the `5s` grace window immediately revokes the entire `family_id`, emits `auth.token.reuse_detected`, and returns `401 ERR-004`. |
| **Single-Session Revocation** | `DELETE /api/v1/auth/sessions/:sessionId` verifies ownership (`session.userId === auth.userId`, returning `404` for foreign UUIDs to prevent IDOR), revokes the session in PostgreSQL and the deny-list, clears the cookie if it is the current session, and audits `auth.session.revoked`. |
| **Revoke Other Sessions** | `POST /api/v1/auth/sessions/revoke-others` revokes all active sessions for the user except the current `auth.sessionId` and audits `auth.session.revoked_others`. |
| **Logout & Logout All** | `POST /api/v1/auth/logout` revokes the active session + `jti` (`204 No Content`); `POST /api/v1/auth/logout-all` revokes every active session across all devices and clears the refresh cookie. |
| **Scheduled Cleanup** | `authService.cleanupExpiredAuthRecords(retentionDays)` executes a single PostgreSQL transaction pruning expired/revoked `auth_sessions`, `account_verification_tokens`, and `password_reset_tokens` older than the retention cutoff. |

---

## 3. Signing Key Configuration & Zero-Downtime Rotation

Implemented in `backend/src/auth/jwt.ts` and `backend/src/config/env.ts`:
- **Active Key Pair**: Configured via `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY` (Ed25519 PKCS#8/SPKI PEM preferred; RS256 supported). Key identifier (`kid`) is derived deterministically from the RFC 7638 JWK SHA-256 thumbprint.
- **Zero-Downtime Key Rotation (`JWT_PREVIOUS_PUBLIC_KEY`)**:
  1. Generate a new Ed25519 key pair.
  2. Set `JWT_PREVIOUS_PUBLIC_KEY` to the outgoing public key PEM and update `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` to the new key pair.
  3. `GET /.well-known/jwks.json` publishes **both** active and previous public JWKs so downstream verifiers validate tokens seamlessly.
  4. New access tokens are signed with the new `kid`; `verifyAccessToken()` accepts tokens matching either the active or previous `kid` while strictly rejecting unknown `kid`s, `alg: "none"`, or algorithm mismatches.
  5. Once `AUTH_ACCESS_TOKEN_TTL_SECONDS` (`15m`) + clock skew has elapsed, remove `JWT_PREVIOUS_PUBLIC_KEY`.

---

## 4. Cookie Security & CSRF Protection

Implemented in `backend/src/auth/cookies.ts`:
- Attributes on `ef_refresh`:
  - `HttpOnly` (invisible to client-side JavaScript)
  - `Secure` (HTTPS-only transport)
  - `Path=/api/v1/auth` (scoped strictly to auth endpoints)
  - `SameSite` configurable via `AUTH_COOKIE_SAME_SITE` (`none` with `Partitioned` for cross-site previews, or `lax`/`strict` for same-site production)
  - Optional `Domain` via `AUTH_COOKIE_DOMAIN`
  - `Max-Age` matched to `AUTH_REFRESH_TOKEN_TTL_DAYS` on set, and `Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT` with identical attributes on clear.
- **CSRF Defense**: All cookie-authenticated state mutations (`POST /api/v1/auth/refresh`, cookie-only `POST /api/v1/auth/logout`) enforce `requireCsrfProtection` (`Origin`/`Referer` host match against `Host`/`X-Forwarded-Host`/`CORS_ALLOWED_ORIGINS`, or explicit `X-Requested-With` header).

---

## 5. User-Facing Device & Session Management UI

Implemented in:
- `GET /api/v1/auth/sessions` — returns `PublicSessionDto[]` containing `id`, `isCurrent`, parsed `deviceLabel`, `ipPrefix`, `createdAt`, `lastSeenAt`, `expiresAt`, and `activeTenantId` (zero token hashes or `familyId` exposed).
- `frontend/src/components/SecuritySettingsView.tsx` & `frontend/src/app/security/page.tsx` (also accessible via **Security & Sessions** in the authenticated workspace sidebar):
  - Displays all active sessions with a **Current session** badge, parsed device/browser label, IP prefix, last active timestamp, and expiration.
  - Provides one-click **Revoke** per session, **Revoke other sessions**, and **Sign out all devices** actions.
