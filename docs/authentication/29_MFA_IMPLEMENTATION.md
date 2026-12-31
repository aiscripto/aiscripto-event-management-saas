# PROMPT 029 — Multi-Factor Authentication (MFA) Implementation

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-029-MFA-IMPLEMENTATION` |
| **Prompt Number** | `PROMPT 029` |
| **Prompt Title** | Multi-Factor Authentication and Account Security |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Upstream Dependencies** | `PROMPT 015`, `PROMPT 017`, `PROMPT 025` (`user_mfa_factors`, `user_recovery_codes`, `user_security_settings`), `PROMPT 026`, `PROMPT 027`, `PROMPT 028` |
| **Companion Deliverables** | [`29_ACCOUNT_SECURITY.md`](./29_ACCOUNT_SECURITY.md), [`29_ENTERPRISE_AUTHENTICATION_READINESS.md`](./29_ENTERPRISE_AUTHENTICATION_READINESS.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. MFA Architecture

Built directly on the approved PostgreSQL schema (`user_mfa_factors`, `user_recovery_codes`, `user_security_settings`, `auth_sessions.mfa_verified_at`) with zero third-party QR or secret leakage:

| Module | Responsibility |
| :--- | :--- |
| `backend/src/auth/mfa.ts` | RFC 6238 TOTP generation/verification (`HMAC-SHA1`, `6` digits, `30s` period, `±1` step skew, anti-replay `lastUsedTimestep`), `160`-bit Base32 secret generation, AES-256-GCM envelope encryption with HKDF-SHA256 derived key and AAD binding (`userId:factorId:TOTP`), and `10` single-use `XXXX-XXXX` CSPRNG recovery codes with domain-separated HMAC-SHA256 hashing. |
| `backend/src/auth/qr.ts` | Zero-dependency ISO/IEC 18004 server-side QR code SVG data URI generator (`data:image/svg+xml;base64,...`) so `otpauth://` secrets never leave the server to external chart/QR services. |
| `backend/src/auth/mfa-challenge-store.ts` | Dual-mode Redis + bounded in-memory short-lived (`5 min`) single-use login challenge store (`SHA-256` hashed challenge tokens, max `5` failed attempts before invalidation). |
| `backend/src/auth/repository.ts` | Transactional PostgreSQL persistence for pending/verified TOTP factors, atomic recovery code consumption, regeneration, and MFA disablement. |

---

## 2. Secret Protection Strategy

- **At Rest**: TOTP secrets are encrypted with **AES-256-GCM** (`version(1B) || iv(12B) || authTag(16B) || ciphertext`) keyed via HKDF-SHA256 from `ENCRYPTION_MASTER_KEY` and bound via Authenticated Associated Data (AAD) `"{userId}:{factorId}:TOTP"`. Ciphertext cannot be transplanted across users or factors. In `staging`/`production`, missing `ENCRYPTION_MASTER_KEY` fails closed.
- **In Transit & API Responses**: Raw TOTP secrets are returned **only once** during `POST /api/v1/auth/mfa/totp/enroll`. Normal status endpoints (`GET /api/v1/auth/mfa/status`, `GET /api/v1/auth/me`) return only factor metadata (`id`, `factorType`, `label`, `verifiedAt`, `lastUsedAt`) and remaining recovery code count.
- **In Logs**: Neither TOTP secrets, encrypted payloads, challenge tokens, nor plaintext recovery codes are ever written to Pino logs or `auth_audit_logs`.

---

## 3. MFA API Endpoints

| Method | Path | Auth | Behavior |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/auth/mfa/status` | Bearer JWT | Returns MFA status, verified factor metadata, remaining recovery code count, and extensible future methods (`["webauthn"]`). |
| `POST` | `/api/v1/auth/mfa/totp/enroll` | Bearer JWT + Password | Re-authenticates current password, creates encrypted pending `TOTP` factor, returns `factorId`, `manualEntryKey`, `otpauthUri`, and `qrCodeSvgDataUri`. |
| `POST` | `/api/v1/auth/mfa/totp/activate` | Bearer JWT | Verifies 6-digit TOTP code, atomically activates MFA, stores 10 hashed recovery codes, revokes all other active sessions, sends security alert email, and returns plaintext recovery codes **once**. |
| `POST` | `/api/v1/auth/mfa/verify` | Public (`mfaChallengeToken`, `15/min/IP`) | Verifies TOTP (with `last_used_timestep` anti-replay) or single-use recovery code, consumes single-use challenge, issues full session (`amr: ['pwd','mfa']` or `['pwd','recovery']`, `auth_sessions.mfa_verified_at`), and sets HttpOnly refresh cookie. |
| `POST` | `/api/v1/auth/mfa/recovery-codes/regenerate` | Bearer JWT + Password + TOTP | Replaces all recovery codes with 10 fresh hashed codes, revokes other sessions, sends security alert email, and returns new codes **once**. |
| `POST` | `/api/v1/auth/mfa/disable` | Bearer JWT + Password + TOTP/Recovery | Deletes factors & recovery codes, disables MFA, revokes other sessions, sends security alert email, and audits `auth.mfa.disabled`. |

---

## 4. Login Verification Flow (Zero Bypass)

1. User submits email + password to `POST /api/v1/auth/login`.
2. After verifying email, account eligibility, password hash, and verified-email policy, if `user_security_settings.is_mfa_enabled = true`:
   - Server creates a single-use `300s` challenge in `MfaChallengeStore`.
   - Server returns `403 ERR-003 AUTH_MFA_REQUIRED` with `meta: { mfaRequired: true, mfaChallengeToken, expiresIn: 300, allowedMethods: ['totp', 'recovery_code'] }`.
   - **No access JWT and no `ef_refresh` cookie are issued.**
3. Frontend (`LoginView.tsx`) renders the two-factor verification prompt allowing either a 6-digit authenticator code or a single-use backup recovery code, submitting to `POST /api/v1/auth/mfa/verify`.
4. Invalid codes return `401 ERR-020` and increment the challenge's failure counter (invalidating the challenge on attempt #5). Expired or reused challenges return `401 ERR-019`.
