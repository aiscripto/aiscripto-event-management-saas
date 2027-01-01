# 58 — Form Access & Submission Security

**Prompt:** 058 of 168  
**Batch:** 06 — Advanced Form Builder and Form Management  
**Status:** Implemented and Verified

## 1. Security Controls
- **Argon2id Password Hashing**: Form passwords are hashed via `hashPassword` and verified via `verifyPassword`; `password_hash` is never returned in any API response.
- **Brute-Force Protection**: `verifyPublicFormPassword` locks out after `5` failed attempts per `formId + ip` for `300s` (`429 Too Many Requests`).
- **Schema Concealment**: Password-protected forms return `version: null` until unlocked with a valid HMAC-signed `formAccessToken` (`timingSafeEqual` + 15m expiry).
- **Open-Redirect Prevention**: `redirectUrl` only permits `https://` URLs or safe relative paths (`^\/(?!\/)`), rejecting `javascript:`, `data:`, and protocol-relative `//evil.com`.
- **Cache-Control**: Restricted and password-protected responses set `Cache-Control: no-store`.
