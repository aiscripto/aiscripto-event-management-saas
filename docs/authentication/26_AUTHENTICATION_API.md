# PROMPT 026 — Authentication API Reference

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-026-AUTH-API` |
| **Prompt Number** | `PROMPT 026` *(Companion to `26_AUTHENTICATION_ARCHITECTURE.md`)* |
| **Base Path** | `/api/v1/auth` *(plus `/.well-known/jwks.json` and `/api/v1/users/me`)* |
| **Response Standard** | `application/json` (`{ data, meta }`) · Errors: **RFC 9457 / 7807 `application/problem+json`** |
| **Caching** | All `/api/v1/auth/*` and `/api/v1/users/me` responses set `Cache-Control: no-store` |

---

## Common Headers

- **Request**:
  - `Authorization: Bearer <accessToken>` on protected routes
  - `X-Requested-With: EventFlow-Web` (or matching `Origin`/`Referer`) on cookie-authenticated `POST /refresh` and cookie-only `POST /logout`
  - `X-Correlation-Id: <optional trace ID>`
- **Response**:
  - `X-Correlation-Id` echoed on every response
  - `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` on throttled auth endpoints (`Retry-After` on `429` / `423` / `503`)
  - Refresh cookie: `ef_refresh=<opaque>; Path=/api/v1/auth; Max-Age=<ttl>; HttpOnly; Secure; SameSite=None; Partitioned`

---

## Endpoints

### 1. `GET /.well-known/jwks.json` *(Public)*
Returns active public signing keys (Ed25519 `EdDSA` or RSA `RS256`) for access token verification. Never exposes private key material.
- **Caching**: `Cache-Control: public, max-age=300`
- **200 OK**:
```json
{
  "keys": [
    {
      "kty": "OKP",
      "crv": "Ed25519",
      "x": "<base64url>",
      "kid": "<16-char-thumbprint>",
      "use": "sig",
      "alg": "EdDSA"
    }
  ]
}
```

### 2. `POST /api/v1/auth/register` *(Public · Rate limited: 30 req/min/IP)*
Creates a new user identity, Argon2id credential, profile, security settings record, and initial session. Rejects unknown fields via Zod `.strict()`.
- **Request**:
```json
{
  "email": "maya@example.com",
  "password": "Harbor!Lantern#9284",
  "fullName": "Maya Chen",
  "locale": "en-US",
  "timezone": "UTC"
}
```
- **201 Created** *(sets `ef_refresh` HttpOnly cookie)*:
```json
{
  "data": {
    "accessToken": "<EdDSA JWT>",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "activeTenantId": null,
    "requiresMfa": false,
    "user": {
      "id": "<uuid>",
      "email": "maya@example.com",
      "emailVerified": false,
      "emailVerifiedAt": null,
      "status": "ACTIVE",
      "isPlatformAdmin": false,
      "mfaEnabled": false,
      "profile": {
        "fullName": "Maya Chen",
        "displayName": null,
        "jobTitle": null,
        "locale": "en-US",
        "timezone": "UTC"
      },
      "activeTenantId": null,
      "memberships": [],
      "lastLoginAt": null,
      "createdAt": "2026-12-31T01:00:00.000Z"
    }
  },
  "meta": { "correlationId": "<uuid>", "apiVersion": "v1" }
}
```
- **Errors**: `409 Conflict` (email already exists), `422 Validation Failed` (password policy or unknown fields), `429 Too Many Requests`, `503 Service Unavailable` (DB not configured).

### 3. `POST /api/v1/auth/login` *(Public · Rate limited: 30 req/min/IP, 10 req/min/IP+email)*
Verifies email + password using Argon2id (with constant-time dummy hash check when user is absent). Issues short-lived EdDSA access JWT and HttpOnly refresh cookie.
- **Request**:
```json
{
  "email": "maya@example.com",
  "password": "Harbor!Lantern#9284"
}
```
- **200 OK** *(sets `ef_refresh` HttpOnly cookie)*: Identical envelope to `POST /register`.
- **Errors**:
  - `401 ERR-001 AUTH_INVALID_CREDENTIALS` — Generic `"Invalid email or password."` for both unknown emails and wrong passwords.
  - `423 ERR-002 AUTH_ACCOUNT_LOCKED` — Returned after 5 consecutive failed attempts (progressive 15m → 24h lock, with `Retry-After`).
  - `403 ERR-003 AUTH_MFA_REQUIRED` — Valid password on an MFA-enabled account (`meta.mfaRequired = true`); no session issued.
  - `403 ERR-008 TENANT_SUSPENDED` — Account is `SUSPENDED` or `DELETED`.
  - `422 ERR-025` — Invalid payload / unexpected fields.
  - `429 ERR-094` — Throttling triggered.
  - `503 ERR-114` — Database not configured.

### 4. `POST /api/v1/auth/refresh` *(Cookie Auth · CSRF Required · Rate limited)*
Rotates the opaque refresh token inside the session's `family_id` (`5s` multi-tab grace window) and returns a new access JWT + rotated cookie.
- **Required**: `Cookie: ef_refresh=...` AND (`X-Requested-With` header OR matching `Origin`/`Referer` host).
- **200 OK**: Same envelope as `/login` with fresh `accessToken` and rotated `ef_refresh` cookie.
- **Errors**:
  - `401 ERR-001` — Missing, expired, invalid, or revoked refresh session (clears cookie).
  - `401 ERR-004 AUTH_TOKEN_REUSE_DETECTED` — Previously rotated token replayed outside 5s grace window; **entire session family revoked** and cookie cleared.
  - `403 ERR-006` — CSRF verification failed.
  - `403 ERR-008` — Account suspended or deactivated.

### 5. `POST /api/v1/auth/logout` *(Bearer Token OR Cookie + CSRF)*
Revokes the active session, places `jti` and `sid` in the immediate revocation deny-list, and clears the `ef_refresh` cookie.
- **204 No Content**

### 6. `POST /api/v1/auth/logout-all` *(Protected — Bearer JWT)*
Revokes every active session belonging to the authenticated user and clears the `ef_refresh` cookie.
- **200 OK**: `{ "data": { "revokedCount": 3 }, "meta": { "correlationId": "...", "apiVersion": "v1" } }`

### 7. `GET /api/v1/auth/me` & `GET /api/v1/users/me` *(Protected — Bearer JWT)*
Returns the authenticated user's safe identity DTO (`PublicUserDto`), active tenant context, and memberships.
- **200 OK**: `{ "data": { ...PublicUserDto }, "meta": { "correlationId": "...", "apiVersion": "v1" } }`
- **Errors**: `401` (missing, malformed, expired, or revoked token), `403` (suspended/deactivated account).

### 8. `POST /api/v1/auth/password/change` *(Protected — Bearer JWT · Rate limited)*
Verifies current password, validates new password policy (rejecting reuse of current password), updates Argon2id hash, and revokes all other active sessions.
- **Request**:
```json
{
  "currentPassword": "Harbor!Lantern#9284",
  "newPassword": "Summit!Beacon#5521"
}
```
- **200 OK**: `{ "data": { "revokedOtherSessions": 1 }, "meta": { "correlationId": "...", "apiVersion": "v1" } }`
- **Errors**: `401` (wrong current password), `422` (weak/reused password).

### 9. `PATCH /api/v1/auth/users/:userId/status` *(Protected — Platform Admin Only)*
Transitions a target user account (`activate`, `suspend`, `deactivate`). Suspending or deactivating revokes all active sessions immediately. Administrators cannot suspend or deactivate their own account.
- **Request**:
```json
{
  "action": "suspend",
  "reason": "Policy investigation"
}
```
- **200 OK**: `{ "data": { ...updated PublicUserDto }, "meta": { "correlationId": "...", "apiVersion": "v1" } }`
- **Errors**: `400` (self-suspension), `403` (non-admin), `404` (user not found), `409` (invalid transition, e.g. reactivating `DELETED` account), `422` (invalid UUID or payload).

---

## Error Response Format (RFC 7807)

All error responses return `Content-Type: application/problem+json; charset=utf-8`:
```json
{
  "type": "https://errors.local.invalid/ERR-001",
  "title": "Unauthorized",
  "status": 401,
  "errId": "ERR-001",
  "code": "AUTH_INVALID_CREDENTIALS",
  "detail": "Invalid email or password.",
  "instance": "/api/v1/auth/login",
  "correlationId": "<uuid>",
  "timestamp": "2026-12-31T01:00:00.000Z",
  "retryable": false
}
```
