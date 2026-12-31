# PROMPT 029 — Enterprise Authentication Readiness

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-029-ENTERPRISE-READINESS` |
| **Prompt Number** | `PROMPT 029` |
| **Prompt Title** | Multi-Factor Authentication and Account Security |
| **Phase** | Phase 07 — Authentication (Batch 03: Prompts 021–030) |
| **Date** | `2026-12-31` |
| **Companion Deliverables** | [`29_MFA_IMPLEMENTATION.md`](./29_MFA_IMPLEMENTATION.md), [`29_ACCOUNT_SECURITY.md`](./29_ACCOUNT_SECURITY.md) |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Honest Current State vs. Future Roadmap

The authentication foundation is intentionally architected to support enterprise identity requirements **without falsely claiming unbuilt enterprise features are already active**.

| Capability | Current Status (Prompt 029) | Foundation Already Prepared | Target Phase |
| :--- | :---: | :--- | :---: |
| **TOTP Authenticator MFA** | **Implemented** | End-to-end enrollment, AES-256-GCM secret storage, server-side QR SVG, anti-replay verification, challenge login, disablement. | Phase 07 (P029) |
| **Single-Use Recovery Codes** | **Implemented** | 10 CSPRNG codes, domain-separated HMAC storage, single-use login consumption, regeneration, alerts. | Phase 07 (P029) |
| **WebAuthn / FIDO2 Passkeys** | **Schema & API Ready (Not Yet Implemented)** | `user_mfa_factors` already defines `factor_type`, `credential_id`, `webauthn_public_key`, `sign_count`, `transports`; `GET /mfa/status` advertises `supportedFutureMethods: ["webauthn"]`; JWT `amr` claim and challenge store support extensible methods. | Future Phase |
| **Organization-Level MFA Enforcement** | **Schema Ready (Not Yet Implemented)** | `user_security_settings.mfa_enforced_at` and `auth_sessions.mfa_verified_at` exist; `amr` claims propagate `['pwd', 'mfa']` in JWTs for downstream org policy middleware once multi-tenancy (Phase 08) & organizations (Phase 09) are built. | Phase 08–09 |
| **Enterprise SSO (SAML 2.0 / OIDC / Google OAuth)** | **Schema & Error Ready (Not Yet Implemented)** | `sso_providers` and `user_identities` tables exist in PostgreSQL (`01_identity.prisma`); `ERR-005 AUTH_SSO_REQUIRED` is defined in `error-catalog.ts`; `GOOGLE_OAUTH_CLIENT_ID`/`SECRET` pairing is validated in `env.ts`. | Future Phase |

---

## 2. Extension Contracts Preserved

1. **Multi-Factor Extensibility**: `UserMfaFactor.factorType` is not hardcoded to a single factor in the database or `PublicMfaFactorDto`. Adding WebAuthn/Passkeys requires adding a `WEBAUTHN` verifier branch inside `verifyMfaLogin()` and enrollment endpoints without breaking TOTP or existing sessions.
2. **Step-Up & Org Policy Enforcement**: Access JWTs carry `amr` (`['pwd']`, `['pwd', 'mfa']`, `['pwd', 'recovery']`) and `auth_sessions` persists `mfa_verified_at`, allowing Phase 08/09 tenant middleware to enforce organization-wide MFA or step-up authentication for sensitive exports without re-architecting tokens.
3. **Key Rotation & Multi-Instance Readiness**: Ed25519/RS256 JWKS rotation (`JWT_PREVIOUS_PUBLIC_KEY`), Redis-backed rate limits, revocation deny-list, and MFA challenge store allow horizontal API scaling behind load balancers without sticky sessions.
