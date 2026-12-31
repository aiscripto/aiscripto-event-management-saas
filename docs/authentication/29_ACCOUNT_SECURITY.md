# PROMPT 029 — Account Security & Threat Protections

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-029-ACCOUNT-SECURITY` |
| **Prompt Number** | `PROMPT 029` |
| **Prompt Title** | Multi-Factor Authentication and Account Security |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Companion Deliverables** | [`29_MFA_IMPLEMENTATION.md`](./29_MFA_IMPLEMENTATION.md), [`29_ENTERPRISE_AUTHENTICATION_READINESS.md`](./29_ENTERPRISE_AUTHENTICATION_READINESS.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Account Protection Controls

| Threat / Scenario | Control Implemented |
| :--- | :--- |
| **Repeated Failed Logins & DoS Resistance** | Dual IP (`30 req/min`) + IP/emailHash (`10 req/min`) throttling (`429 ERR-094`) combined with **progressive auto-expiring account lockout** (`5` consecutive failures → `15 min`, doubling per breach cycle up to `24 h`, `423 ERR-002`). Lockouts are **never permanent**, preventing attackers from permanently locking out legitimate users via credential stuffing; completing a verified password reset also clears `LOCKED` status. |
| **MFA Brute-Force & Replay** | `POST /api/v1/auth/mfa/verify` enforces IP rate limiting (`15 req/min`), single-use 5-minute challenges invalidated after `5` failed attempts, and TOTP `last_used_timestep` replay rejection. |
| **Suspicious / New Device Sign-Ins** | `recordKnownDeviceHash()` tracks a bounded history (last `20`) of privacy-preserving device/network hashes (`HMAC-SHA256(ipPrefix:deviceLabel)`) in `user_security_settings.known_device_hashes_jsonb`. Sign-ins from unrecognized devices emit `auth.login.new_device` and dispatch a **New device sign-in detected** security alert email. |
| **Sensitive Change Re-Authentication** | Enrolling MFA requires current password; regenerating recovery codes requires current password + live TOTP; disabling MFA requires current password + TOTP or recovery code; changing password requires current password. |
| **Post-Change Session Revocation** | Enabling MFA, disabling MFA, regenerating recovery codes, and changing passwords automatically revoke all **other** active sessions in PostgreSQL and the Redis/in-memory deny-list. Completing a password reset revokes **all** sessions. |
| **Security Notifications** | Transactional HTML-escaped security alert emails (`renderSecurityAlertEmail` / `renderPasswordChangedEmail`) are dispatched via `EmailService` on password change, password reset, MFA enablement, MFA disablement, recovery code regeneration, recovery code sign-in, and unrecognized device login. |
| **Account Recovery** | Users who lose their authenticator device can sign in using any unused single-use `XXXX-XXXX` backup recovery code (which triggers an alert displaying the remaining code count) and then disable/re-enroll MFA or regenerate codes. |

---

## 2. Frontend Security Settings Experience

Implemented in `frontend/src/components/SecuritySettingsView.tsx` (`/security` route and **Security & Sessions** sidebar item):
- **MFA Management**: Status badge, enrolled factor metadata, remaining recovery code count, password-gated QR/manual setup wizard, one-time recovery code display with copy-all action, regeneration workflow, and disablement workflow.
- **Active Sessions & Devices**: Device/browser labels, current session badge, IP prefix, last seen, expiration, single-session revoke, revoke other sessions, and sign out all devices.
- **Password Management**: Last password change timestamp and authenticated password update form.
