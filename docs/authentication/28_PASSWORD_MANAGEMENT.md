# PROMPT 028 — Password Management

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-028-PASSWORD-MANAGEMENT` |
| **Prompt Number** | `PROMPT 028` |
| **Prompt Title** | Session, Token and Password Management |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 015` (`15_SECURITY_ARCHITECTURE.md`), `PROMPT 025` (`user_credentials`, `password_reset_tokens`), `PROMPT 026`, `PROMPT 027` (`backend/src/email/`) |
| **Companion Deliverable** | [`docs/authentication/28_SESSION_AND_TOKEN_MANAGEMENT.md`](./28_SESSION_AND_TOKEN_MANAGEMENT.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Password Policy & Credential Metadata

Aligned with NIST SP 800-63B and `DOC-015 §2.1` (without brittle legacy composition rules):
- **Length**: `12–128` characters (`Unicode NFC` normalized; intentional passphrase spaces preserved).
- **Strength Checks**: Rejects whitespace-only strings, control characters, common weak passwords, 5+ repeated consecutive characters, predictable sequences (`123456`, `qwerty`, etc.), and substrings matching the user's email local-part or name tokens (`≥ 4` chars).
- **Reuse Prevention**: Both `POST /api/v1/auth/password/change` and `POST /api/v1/auth/password/reset` verify the new password against the current stored Argon2id hash and reject reuse with `422` (`PASSWORD_UNCHANGED` / `PASSWORD_REUSED`).
- **Hashing & Timestamps**: Hashed with Argon2id (`64 MiB`, `t=3`, `p=4`, optional versioned HMAC pepper). Every change/reset updates `user_credentials.password_changed_at`, which is surfaced safely in `PublicUserDto.passwordChangedAt` on the Security settings screen.

---

## 2. Authenticated Password Change (`POST /api/v1/auth/password/change`)

- **Auth**: Requires valid Bearer JWT (`requireAuth`), IP rate limited.
- **Request (Zod `.strict()`)**: `{ currentPassword, newPassword, newPasswordConfirmation? }`
- **Flow**:
  1. Verifies `newPassword === newPasswordConfirmation` (when supplied).
  2. Verifies `currentPassword` against `user_credentials.password_hash` (`401` on mismatch, audited).
  3. Rejects reuse of current password (`422`) and enforces `validatePasswordPolicy`.
  4. Atomically updates `user_credentials` (`password_hash`, `pepper_version`, `password_changed_at`, `failed_login_count = 0`, `locked_until = NULL`) and revokes **all other active sessions** (keeping the caller's current session active).
  5. Places all revoked session IDs into the immediate revocation deny-list.
  6. Dispatches a **Password Changed** security notification email (`renderPasswordChangedEmail`) via `EmailService`.
  7. Logs `auth.password.changed` audit event (zero plaintext passwords).

---

## 3. Forgot Password & Password Reset Flow

Uses the approved PostgreSQL `password_reset_tokens` table (`token_hash` unique SHA-256 hex digest, `requested_ip_hash`, `expires_at`, `consumed_at`). Raw reset tokens are never stored in PostgreSQL or written to logs.

### 3.1 Request Reset (`POST /api/v1/auth/password/forgot`)
- **Public · Rate limited**: `10 req/15m` per IP and `3 req/15m` per IP+emailHash (`429 ERR-094`), plus optional Cloudflare Turnstile verification (`403 ERR-015`).
- **Per-User Cooldown & Hourly Cap**: `AUTH_PASSWORD_RESET_COOLDOWN_SECONDS` (default `60s`) and `AUTH_PASSWORD_RESET_MAX_PER_HOUR` (default `5`).
- **Anti-Enumeration**: Always returns **`202 Accepted`** with identical message:
  `"If an account exists for this email address, password reset instructions have been sent."`
  regardless of whether the email exists, is suspended, is deactivated, or is in cooldown.
- **Token Issuance**: Generates `256`-bit CSPRNG token, invalidates prior unconsumed reset tokens for that user in a transaction, persists SHA-256 `token_hash` with TTL `AUTH_PASSWORD_RESET_TTL_MINUTES` (default `60` minutes), sends HTML-escaped `password_reset` email linking to `${APP_URL}/reset-password?token=...`, and audits `auth.password.reset_requested`.

### 3.2 Complete Reset (`POST /api/v1/auth/password/reset`)
- **Public · Rate limited**: `15 req/min` per IP (`429 ERR-094`).
- **Request (Zod `.strict()`)**: `{ token, newPassword, newPasswordConfirmation }`
- **Token & Account Validation**:
  - Unknown / malformed token → `400 ERR-016 AUTH_RESET_TOKEN_INVALID`
  - Already consumed / superseded token → `409 ERR-018 AUTH_RESET_TOKEN_USED`
  - Expired token (`expires_at <= NOW()`) → `410 ERR-017 AUTH_RESET_TOKEN_EXPIRED`
  - `SUSPENDED` or `DELETED` account → `403 ERR-008 TENANT_SUSPENDED`
  - Password confirmation mismatch, policy violation, or reuse of current password → `422 ERR-025`
- **Atomic Execution (`consumePasswordResetAndRevokeAllSessions`)**:
  Inside a single PostgreSQL `$transaction`:
  1. Conditionally consumes the token (`WHERE id = $tokenId AND consumed_at IS NULL AND expires_at > $now`).
  2. Updates `user_credentials` (`password_hash`, `pepper_version`, `password_changed_at`, resets `failed_login_count = 0` and `locked_until = NULL`) and unlocks `LOCKED` accounts back to `ACTIVE`.
  3. Marks any other pending reset tokens for that user as consumed.
  4. Revokes **ALL active `auth_sessions`** (`revoke_reason = 'PASSWORD_RESET'`).
- **Post-Transaction**: Adds all revoked session IDs to the deny-list, clears any refresh cookie, sends `password_changed_notice` email, audits `auth.password.reset_completed`, and returns `200 OK` (`{ reset: true, revokedSessions }`).

---

## 4. Frontend Flows & Security Event Coverage

- **`/forgot-password`** (`frontend/src/app/forgot-password/page.tsx`): Request reset email form with uniform anti-enumeration confirmation banner; linked from `/login`.
- **`/reset-password`** (`frontend/src/app/reset-password/page.tsx`): Reads `?token=...`, validates new password & confirmation with live policy/match indicators, handles success (CTA to `/login`) and invalid/expired/used token states (CTA to `/forgot-password`).
- **`/security`** (`frontend/src/components/SecuritySettingsView.tsx`): Authenticated Change Password form displaying last password change timestamp alongside Active Sessions management.
- **Security Audit Events**: Records `auth.login.succeeded`, `auth.login.failed`, `auth.logout`, `auth.logout_all`, `auth.session.revoked`, `auth.session.revoked_others`, `auth.session.expired`, `auth.token.reuse_detected`, `auth.password.changed`, `auth.password.reset_requested`, `auth.password.reset_throttled`, `auth.password.reset_completed`, and `auth.password.reset_failed` — verified by tests to never store plaintext passwords or raw tokens.
