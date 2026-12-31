# PROMPT 014 — API Architecture and Communication Strategy

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-014-API-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 014` |
| **Prompt Title** | API Architecture and Communication Strategy |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Authoring Role** | Principal Backend Architect & API Design Specialist |
| **Document Version** | `1.0.0` (Authoritative API & Communication Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` + `ADR-001`–`013`), `PROMPT 012` (`docs/architecture/12_SYSTEM_MODULE_DECOMPOSITION.md`), `PROMPT 013` (`docs/architecture/13_TECHNOLOGY_STACK.md`) |
| **Companion Deliverables** | [`docs/architecture/14_API_ENDPOINT_CATALOG.md`](./14_API_ENDPOINT_CATALOG.md), [`docs/architecture/14_API_ERROR_STANDARDS.md`](./14_API_ERROR_STANDARDS.md) |
| **Downstream Consumers** | `PROMPT 015–018` (UI/UX Flows), `PROMPT 019–022` (Monorepo & OpenAPI Codegen), `PROMPT 026–148` (All Domain APIs, Webhooks, Developer Portal, Admin), `PROMPT 156–159` (API Integration, Security & Load Testing) |
| **Implementation Status** | **API ARCHITECTURE SPECIFICATION ONLY — `0 / 160` FRs implemented; zero endpoints coded; zero starter files modified** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Workspace Reconciliation Disclosures**:
> 1. *Prompt Title Reconciliation*: `docs/PROJECT_STATUS.md` previously carried a placeholder label (`API Strategy / Scalability`) for `PROMPT 014`. Per the authoritative prompt issued by the user, this deliverable fulfills **PROMPT 014 — API Architecture and Communication Strategy** (Phase 03, Batch 02). Dedicated scalability/performance engineering remains scoped to `Phase 30 (Prompts 149–153)` and `DOC-011 §6`.
> 2. *Zero Implementation Scope*: Per prompt rules, **no backend endpoints, middleware, OpenAPI files, or packages were created or modified**. Starter template files (`package.json`, `vite.config.ts`, `src/`) remain untouched.
> 3. *Stack & Decision Alignment*: Aligns with `DOC-013` (**NestJS 12 Modular Monolith**, **Fastify 5** recommended adapter [`UD-03`], **Zod 4** Standard Schema, **OpenAPI 3.1 + Scalar**, **Socket.IO 4.8 + Redis Adapter**, **HTTP/2 SSE**, **PostgreSQL Transactional Outbox + BullMQ 6**).

---

## Executive Summary

The platform exposes **one cohesive, versioned, zero-trust API fabric** serving six distinct consumer classes: (1) authenticated Organizer Portal (`apps/web-portal`), (2) high-traffic public Event Websites, Form Renderer, and Checkout (`apps/web-public`), (3) mobile Attendee & offline Staff Check-In PWAs (`apps/web-pwa`), (4) external partner & developer integrations (`/ext/v1`, `/mcp/v1`), (5) signed third-party webhooks (`/hooks/v1`), and (6) isolated Platform Super Admin operations (`/admin/v1`).

**Core Design Pillars**:
1. **Strict Surface Separation**: Five isolated URL namespaces with distinct authentication, CORS, caching, rate-limit, and DTO serialization rules.
2. **Deterministic Zero-Trust Tenant Context**: Every tenant-protected request resolves identity, organization, active tenant, membership, role, and permission exclusively server-side — **never trusting client-supplied `tenant_id` or `organization_id` headers**.
3. **Contract-First OpenAPI 3.1**: Zod 4 schemas serve as the single validation & OpenAPI 3.1 source of truth, auto-generating typed frontend SDKs (`@repo/api-client`) with CI drift blocking.
4. **Canonical Error & Pagination Contracts**: Every non-2xx response conforms to **RFC 7807 Problem JSON** mapped to `ERR-001`–`ERR-118`; every unbounded collection enforces **signed opaque cursor pagination** (`limit ≤ 100`).
5. **Hybrid Communication**: Versioned REST for commands/queries, **Socket.IO 4.8** for bi-directional/multi-user fan-out, **HTTP/2 SSE** for unidirectional AI token streaming, and **Transactional Outbox → BullMQ + HMAC-SHA256 Webhooks** for guaranteed asynchronous choreography.

---

# 1. API Standards and Conventions

### 1.1 API Surface Namespaces & Base Hosts

| Surface Prefix | Primary Origin | Primary Consumers | Auth Model | Edge Cacheable? | OpenAPI Bundle |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`/api/v1/*`** | `api.<domain>` | `web-portal`, `web-pwa` (logged-in org/staff/attendee) | Bearer JWT (`EdDSA`) + Refresh Cookie | **No** (`private, no-store`) | `internal-portal.openapi.json` |
| **`/public/v1/*`** | `api.<domain>` / custom domain proxy | `web-public`, anonymous forms, checkout, polls, wallet links | Anonymous + Turnstile CAPTCHA / Signed Capability Token | **Yes** (GET schemas/sites via `Surrogate-Key`) | `public-runtime.openapi.json` |
| **`/ext/v1/*`** | `api.<domain>` | Third-party developers, Zapier/Make/n8n, enterprise ERPs | Scoped API Key (`sk_live_*`/`sk_test_*`) or OAuth2 Token | **No** | `external-partner.openapi.json` |
| **`/mcp/v1/*`** | `api.<domain>` | External AI Agents (Model Context Protocol JSON-RPC/SSE) | Scoped API Key / OAuth2 (inherits RLS + RBAC) | **No** | `mcp-tools.manifest.json` |
| **`/hooks/v1/*`** | `hooks.<domain>` | Stripe, PayPal, Twilio, Meta WA, ESP, DocuSign, inbound triggers | Raw-body HMAC / Ed25519 signature + timestamp | **No** | `webhooks-inbound.openapi.json` |
| **`/admin/v1/*`** | `admin-api.<domain>` *(isolated origin)* | Platform Super Admins (`apps/web-admin`) | Super Admin JWT + WebAuthn MFA + optional VPN/IP Allowlist | **No** | `platform-admin.openapi.json` *(private)* |
| **`/health/*`** | Internal VPC / LB only | Orchestrator probes (`ECS`/`K8s`) | Network-isolated / probe token | **No** | Excluded |

### 1.2 Resource Naming Conventions
* **Plural Nouns, `kebab-case`**: `/api/v1/events`, `/api/v1/ticket-types`, `/api/v1/workflow-runs`, `/api/v1/doc-templates`. Never use camelCase, snake_case, or verbs in resource path segments (no `/getEvents` or `/delete_form`).
* **Opaque Identifiers**: Standard **UUIDv7** (time-sortable) or UUIDv4 for primary resource IDs (`:eventId`, `:formId`). Sequential integer DB IDs are **never** exposed in URLs to prevent enumeration and volume leakage.
* **Sub-Resource Nesting Cap (`≤ 3` levels)**:
  * Allowed: `/api/v1/events/:eventId/sessions/:sessionId`
  * Avoid deep nesting: Prefer `/api/v1/sessions/:sessionId/attendance` over `/api/v1/orgs/:orgId/workspaces/:wsId/events/:eventId/tracks/:trackId/sessions/:sessionId/attendance`.
* **Non-CRUD State Transitions (Action Sub-Routes)**: Use `POST /<resource>/:id/<imperative-verb>` for atomic state transitions or domain commands:
  * `POST /api/v1/events/:eventId/publish`
  * `POST /api/v1/forms/:formId/rollback`
  * `POST /api/v1/approvals/:taskId/decide`
  * `POST /api/v1/webhooks/:webhookId/deliveries/:deliveryId/replay`
  * `POST /api/v1/payments/:paymentId/refund`
* **Singleton Resources**: Singular nouns when unique within scope: `/api/v1/org`, `/api/v1/users/me`, `/api/v1/billing/subscription`, `/api/v1/mobile/wallet`.
* **JSON Property Casing**: Strictly **`camelCase`** across all REST request bodies, query filters, response payloads, and WebSocket/webhook JSON envelopes (matching TypeScript/Zod contracts; mapped cleanly to `snake_case` PostgreSQL columns inside repositories).

### 1.3 HTTP Methods & Semantics

| Method | Purpose | Safe? | Idempotent? | Typical Success Status | Rules |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **`GET`** | Retrieve resource or collection | Yes | Yes | `200 OK` / `304` | Never mutates state; never accepts request body. |
| **`HEAD`** | Existence / header / ETag check | Yes | Yes | `200 OK` / `204` | Identical headers to `GET`, empty body. |
| **`POST`** | Create resource, trigger action, async job, search query >URL limit | No | **Only w/ `Idempotency-Key`** | `201 Created` / `200` / `202` | Return `Location` header on `201 Created`. |
| **`PUT`** | Full replacement of resource or idempotent upsert (e.g., draft schema save w/ `If-Match`) | No | Yes | `200 OK` / `204` | Requires complete validated DTO; omitted optional fields reset. |
| **`PATCH`** | Partial update (`application/merge-patch+json` or partial Zod DTO) | No | Yes *(with `If-Match`)* | `200 OK` | `null` clears nullable field; omitted field unchanged. |
| **`DELETE`** | Soft-delete / archive / revoke resource | No | Yes | `204 No Content` / `200` | Returns `204` empty body (or `200` if returning deletion job summary). Repeat delete returns `204` or `404` consistently per endpoint. |
| **`OPTIONS`** | CORS preflight | Yes | Yes | `204 No Content` | Handled by Fastify/Edge CORS plugin. |

### 1.4 Canonical HTTP Status Codes

| Code | Meaning | Platform Usage |
| :--- | :--- | :--- |
| **`200`** | OK | Successful `GET`, `PATCH`, `PUT`, sync action, idempotent replay (with `Idempotency-Replayed: true`). |
| **`201`** | Created | Resource created via `POST` (`Location` header set). |
| **`202`** | Accepted | Long-running async job enqueued (PDF batch, 100K+ CSV export, DSR package, bulk email send); returns `{ jobId, statusUrl }`. |
| **`204`** | No Content | Successful `DELETE`, logout, heartbeat, empty ack. |
| **`304`** | Not Modified | Conditional `GET` matched `If-None-Match` (`ETag`). |
| **`400`** | Bad Request | Malformed JSON, invalid query syntax, bad webhook signature (`ERR-064`), invalid OAuth state (`ERR-089`), sunsetted API version (`ERR-110`). |
| **`401`** | Unauthorized | Missing, expired, invalid, or revoked JWT/API key (`ERR-001`, `ERR-004`, `ERR-092`). |
| **`402`** | Payment Required | Plan entitlement / hard quota exceeded (`ERR-010`), AI budget exhausted (`ERR-055`), card declined (`ERR-065`), messaging credits empty (`ERR-086`). |
| **`403`** | Forbidden | Valid identity lacking RBAC/ACL permission (`ERR-006`), tenant suspended (`ERR-008`), MFA required (`ERR-003`), IP not allowed (`ERR-093`). |
| **`404`** | Not Found | Resource missing **OR** invisible under RLS/workspace ACL *(always return `404`, never `403`, for foreign tenant IDs to prevent ID enumeration!)*. |
| **`409`** | Conflict | State conflict, duplicate slug/email, optimistic lock mismatch (`ERR-022`), inventory sold out (`ERR-034`), idempotency payload mismatch (`ERR-109`). |
| **`410`** | Gone | Permanently closed/expired form (`ERR-026`), hold expired (`ERR-035`), expired invite (`ERR-014`), voided e-sign envelope (`ERR-074`). |
| **`413`** | Payload Too Large | Request exceeds route body limit (direct user to S3 pre-signed upload for binaries). |
| **`415`** | Unsupported Media Type | Invalid `Content-Type` or rejected uploaded file magic bytes/MIME (`ERR-028`). |
| **`422`** | Unprocessable Entity | Valid JSON violating domain/Zod/business rules (`ERR-025` with structured `fieldErrors`, formula syntax, SSRF URL block, publish gate). |
| **`423`** | Locked | Account temporarily locked after repeated failed logins (`ERR-002`). |
| **`429`** | Too Many Requests | Rate limit exceeded (`ERR-094`), chat limit (`ERR-061`), workflow depth/quota (`ERR-050`). Includes `Retry-After`. |
| **`451`** | Unavailable For Legal Reasons | Platform abuse/phishing takedown (`ERR-113`). |
| **`500`** | Internal Server Error | Scrubbed unexpected failure (`correlationId` returned, stack logged privately) or fatal `ERR-011` RLS context guard trip. |
| **`502`** | Bad Gateway | Upstream payment/connector/workflow provider error (`ERR-051`, `ERR-067`, `ERR-091`). |
| **`503`** | Service Unavailable | Shedding overload (`ERR-114`), all AI providers down (`ERR-058`), maintenance mode. Includes `Retry-After`. |
| **`504`** | Gateway Timeout | Analytics query (`ERR-063`) or PDF render (`ERR-072`) timed out. |

### 1.5 Standard Request Headers & Body Conventions

| Header | Direction | Required? | Format & Semantics |
| :--- | :---: | :---: | :--- |
| **`Authorization`** | Req | Auth routes | `Bearer <jwt>` or `Bearer <api_key>` (API keys also accepted via `X-Api-Key` only on `/ext/v1` — prefer `Authorization: Bearer`). |
| **`Content-Type`** | Req/Res | Body routes | `application/json; charset=utf-8` (errors: `application/problem+json`; SSE: `text/event-stream`). |
| **`Accept`** | Req | Recommended | `application/json` or `text/event-stream` (AI streams). |
| **`Idempotency-Key`** | Req | Critical `POST` | Client-generated UUIDv4 / opaque key (`16–128` ASCII chars). Mandatory on payments, checkouts, refunds, form submissions, ticket transfers, and offline check-in sync. |
| **`If-Match`** | Req | Optimistic lock | ETag string (e.g., `"v14-9f2a"`) on Form, Website, Workflow draft saves and Event edits; mismatch returns `409 ERR-022`. |
| **`If-None-Match`** | Req | Optional `GET` | Conditional GET returning `304 Not Modified`. |
| **`X-Correlation-Id`** | Req/Res | Always returned | Client trace ID (validated UUID/slug `≤64` chars) or server-generated UUIDv7; echoed in every response, log, audit row, and webhook. |
| **`traceparent`** | Req/Res | Standard | W3C Trace Context (`00-<trace-id>-<span-id>-<flags>`) propagated into BullMQ jobs and Outbox events. |
| **`Accept-Language`** | Req | Optional | BCP-47 locale (`en-US`, `fr-FR`, `ar-SA`, `ja-JP`) for localized validation messages and public pages. |
| **`X-Workspace-Id`** | Req | Workspace routes | *Routing hint only* — server verifies user holds active membership in that workspace inside the **JWT-bound tenant** before accepting! |
| **`X-Api-Version-Date`** | Req | Optional (`/ext/v1`) | Optional minor-behavior pin (e.g., `2026-12-30`) for enterprise external apps during additive evolutions. |
| **`Idempotency-Replayed`** | Res | On replay | `true` when response was served from prior `Idempotency-Key` record. |

* **Timestamps**: Always ISO-8601 UTC with `Z` suffix (`2026-12-30T22:57:45.000Z`). Event schedules also carry an explicit IANA timezone field (`timezone: "America/New_York"`).
* **Monetary Amounts**: Always **integer minor units** + explicit ISO-4217 currency code (`{ amountCents: 14900, currency: "USD" }`, or `{ amountMinor: 5000, currency: "JPY" }`). Floating-point money fields are strictly forbidden.
* **Empty/Null Semantics**: Explicitly nullable fields serialize as `null`; omitted properties are **not** used to signal null on reads.

### 1.6 Standard Response Envelopes

**A. Single Resource (`200 OK` / `201 Created`)**
```json
{
  "data": {
    "id": "0194f1a2-7c4e-7b90-8d2a-0123456789ab",
    "type": "event",
    "name": "Global AI Summit 2027",
    "status": "PUBLISHED",
    "timezone": "America/New_York",
    "startsAt": "2027-06-15T13:00:00.000Z",
    "endsAt": "2027-06-17T22:00:00.000Z",
    "createdAt": "2026-12-30T22:57:45.000Z",
    "updatedAt": "2026-12-30T23:05:10.000Z"
  },
  "meta": {
    "correlationId": "0194f1a2-8811-7a02-9102-aa99bb88cc77",
    "apiVersion": "v1"
  }
}
```

**B. Paginated Collection (`200 OK`)**
```json
{
  "data": [
    { "id": "0194f1a2-...", "name": "Global AI Summit 2027", "status": "PUBLISHED" }
  ],
  "pagination": {
    "limit": 25,
    "hasMore": true,
    "nextCursor": "eyJpZCI6IjAxOTRmMWEyLi4uIiwic29ydCI6IjIwMjctMDYtMTVUMTM6MDA6MDBaIn0",
    "prevCursor": null,
    "totalCount": null
  },
  "meta": {
    "correlationId": "0194f1a2-8811-7a02-9102-aa99bb88cc77",
    "apiVersion": "v1",
    "maskedPiiFields": ["email", "phone"]
  }
}
```
*(Note: `totalCount` defaults to `null` on high-volume tables to avoid expensive `COUNT(*)` full scans; pass `?includeTotal=true` only where capped/estimated counts are enabled.)*

**C. Asynchronous Job Accepted (`202 Accepted`)**
```json
{
  "data": {
    "jobId": "0194f1b0-4421-7d88-b310-776655443322",
    "jobType": "SUBMISSION_EXPORT_CSV",
    "status": "QUEUED",
    "statusUrl": "/api/v1/jobs/0194f1b0-4421-7d88-b310-776655443322",
    "estimatedSeconds": 45
  },
  "meta": {
    "correlationId": "0194f1b0-0011-7a02-9102-aa99bb88cc77",
    "apiVersion": "v1"
  }
}
```

### 1.7 Pagination, Filtering, Sorting & Search
* **Pagination (Cursor-First Standard)**:
  * Query params: `?limit=25&cursor=<opaque_token>&direction=next|prev`.
  * Defaults: `limit=25`, hard ceiling **`limit=100`** (`limit=500` allowed only on internal sync endpoint `/checkin-pwa/.../sync`).
  * Cursor encodes `(lastSortKey, lastId)` encrypted/HMAC-signed (URL-safe Base64) so clients cannot tamper with or forge cross-tenant cursors.
  * **No unbounded `OFFSET`**: Deep `OFFSET > 1000` is rejected (`400`) to prevent PostgreSQL linear scan degradation (`PERF-07`).
* **Filtering (Allowlisted Operators)**:
  * Syntax: `?filter[status][eq]=PUBLISHED&filter[createdAt][gte]=2026-01-01T00:00:00Z&filter[tag][in]=vip,speaker`.
  * Supported operators (per-endpoint allowlist): `eq`, `neq`, `in` (max `50` values), `nin`, `gt`, `gte`, `lt`, `lte`, `contains` (case-insensitive prefix/trigram), `isNull`.
  * Dynamic form JSONB field filters: `?filter[answers.dietary][eq]=vegan` (restricted to indexed/allowed keys, max `5` compound predicates).
  * Unknown filter fields return `400 VALIDATION_ERROR` (never silently ignored).
* **Sorting (Allowlisted Columns)**:
  * Syntax: `?sort=-startsAt,name` (`-` prefix = `DESC`, otherwise `ASC`; max `3` sort keys).
  * Deterministic tie-breaker: Server always appends `,id ASC|DESC` internally so cursor pages never skip or duplicate rows.
* **Search**:
  * Syntax: `?q=ai+summit` (max `200` chars, trimmed, control chars stripped).
  * Routed through `SearchPort` (**Stage 1**: PostgreSQL `tsvector` FTS + `pg_trgm` GIN inside `FORCE RLS`; **Stage 2**: OpenSearch behind identical contract).
  * Never interpolates raw user text into SQL or regexes (prevents SQLi and ReDoS).
* **Sparse Fieldsets & Bounded Includes**:
  * `?fields=id,name,status` shrinks mobile/PWA payloads.
  * `?include=ticketTypes,venue` (max `2` allowlisted relations, zero arbitrary deep GraphQL-like nesting).

### 1.8 Error Response Format & Validation Errors
All non-2xx responses strictly emit **RFC 7807 Problem Details (`application/problem+json`)** mapped to the canonical `ERR-001`–`ERR-118` catalog (`DOC-007`). Complete schema, validation error array structure, retry semantics, and full `ERR-001`–`ERR-118` lookup table live in companion deliverable **[`14_API_ERROR_STANDARDS.md`](./14_API_ERROR_STANDARDS.md)**.

### 1.9 API Versioning & Deprecation Lifecycle
* **URI Major Versioning**: `/api/v1/*`, `/public/v1/*`, `/ext/v1/*`, `/hooks/v1/*`, `/admin/v1/*`. Breaking changes (removing fields, changing types, tightening required fields, altering status codes) **require** a new major path (`/v2`).
* **Additive Minor Changes**: Adding optional request fields, new response properties, new enum values (clients must tolerate unknown enums), or new endpoints stays within `v1`.
* **Deprecation Headers (RFC 8594)**:
  * `Deprecation: true` (or Unix timestamp `@1830297600`)
  * `Sunset: Wed, 30 Dec 2027 23:59:59 GMT`
  * `Link: <https://developers.<domain>/docs/migrations/v2>; rel="deprecation"; type="text/html"`
* **Deprecation Windows**:
  * `/ext/v1` (external partners): Minimum **12 months** notice before sunset.
  * `/api/v1` (first-party apps): Minimum **90 days** after frontend upgrade rollout.
  * Sunsetted version requests return `400 ERR-110 API_VERSION_DEPRECATED`.
  * Automated CI gate (`oasdiff`) fails PRs introducing unapproved breaking diffs inside `v1`.

---

# 2. API Authentication and Authorization Strategy

### 2.1 Authentication Mechanisms

| Mechanism | Primary Surface(s) | Format & Crypto | Storage (Client / Server) | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Session + Refresh Cookie** | `web-portal`, `web-pwa` | Opaque `256`-bit CSPRNG token | Client: `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookie. Server: **SHA-256 hash** in `auth_sessions` | Immune to XSS token theft; bound to `family_id` for replay detection (`ADR-008`). |
| **Access Token (JWT)** | `web-portal`, `web-pwa`, `web-admin` | Compact JWT signed **`EdDSA` (Ed25519)** *(fallback `RS256`)*; rotated JWKS (`kid`) | Client: **In-memory JS variable ONLY** (never `localStorage`/`sessionStorage`). Server: Stateless verify + Redis `jti` deny-list | Claims: `sub`, `jti`, `sid`, `tid` (`active_tenant_id`), `mid` (`membership_id`), `wid` (optional), `amr` (`["pwd","totp"]`), `iat`, `exp`. **Zero sensitive PII or huge permission arrays in JWT.** |
| **API Keys** | `/ext/v1/*`, `/mcp/v1/*` | Prefix-routed opaque secret: `sk_live_<id>_<rand>`, `sk_test_<id>_<rand>`, `pk_live_*` *(public embed read only)* | Server: **SHA-256 hash + prefix** stored in `api_keys` (plaintext shown **exactly once** at creation) | Environment-isolated (`test` never accesses `live`); optional CIDR IP allowlist (`ERR-093`); explicit scope list bounded by creator's permission ceiling. |
| **OAuth 2.0 (Auth Code + PKCE)** | Google Sign-In, Marketplace Apps (`MOD-35`) | OAuth 2.0 + `S256` PKCE + browser-bound CSRF `state` cookie | Server: KMS envelope-encrypted tokens in `oauth_connections` | Verified email mandatory before linking accounts (`NEG-004`). |
| **OAuth 2.0 (Client Credentials)** | Enterprise B2B `/ext/v1/*` | `POST /ext/v1/oauth/token` (`client_id` + `client_secret`) → short-lived JWT (`1h`) | Server: hashed `client_secret` | Preferred over static long-lived API keys for automated server integrations. |
| **Enterprise SSO (SAML 2.0 / OIDC)** | `web-portal` login | Signed SAMLResponse (dual X.509 cert rollover) / OIDC ID Token | Server: KMS-encrypted IdP metadata + DNS TXT domain claim proof | Issues standard platform Access JWT + Refresh Cookie after JIT role mapping. |
| **Service-to-Service Auth** | Internal Workers / Future Extracted Services | Modular monolith uses **in-process facades** (`ADR-001`). Any cross-process internal HTTP call uses **mTLS** or short-lived (`5m`) Workload Identity JWT (`aud: "internal"`) | Zero hardcoded shared static secrets | Signed `outbox_events` / BullMQ payloads carry `tenantId` validated before worker execution. |
| **Signed Capability Tokens** | Public save-and-continue, e-sign signer, preference center, draft preview, shared report | HMAC-SHA256 or opaque `256`-bit CSPRNG token scoped to **single `(tenantId, resourceId, action)`** | Server: SHA-256 hash + expiry timestamp | Passwordless low-friction access with zero broader account permissions. |
| **Staff Check-In Device Token** | `checkin.<domain>` offline PWA | Event-pinned JWT (`tid`, `eid`, `did` device ID, `scope: checkin:pwa:sync`) | Client: memory + encrypted IndexedDB key handle; Server: `checkin_device_sessions` | Remote revoke triggers `403 ERR-098` instructing immediate local manifest wipe! |

### 2.2 Token Expiration, Rotation & Revocation Matrix

| Credential | Access TTL | Idle Timeout | Absolute Max Lifetime | Rotation Rule | Revocation Mechanism & Max Latency |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **User Access JWT** | **`15 min`** | — | `15 min` | Re-minted silently via refresh cookie | Redis `jti` deny-list + `sid` check (`≤ 1s` cluster-wide) |
| **User Refresh Token** | — | **`7 days`** | **`30 days`** *(configurable down to `8h` Enterprise)* | **Rotate-on-use** inside `family_id` (`5s` multi-tab grace window). Reuse outside grace revokes **entire family** (`ERR-004`). | Delete/flag `auth_sessions` row + Redis pub/sub (`≤ 1s`) |
| **MFA Challenge Token** | **`5 min`** | — | `5 min` | Single-use (`scope: mfa_only`) | Consumed atomically on verify |
| **Super Admin JWT** | **`10 min`** | `30 min` | **`8 hours`** | Fresh WebAuthn MFA required for impersonation / destructive ops | Immediate Redis `sid` kill (`≤ 1s`) |
| **Impersonation Token** | **`≤ 30 min`** | — | **`30 min`** (non-renewable) | None — must open new ticket-justified session | Immediate manual or TTL termination (`security_audit_logs`) |
| **OAuth2 Client Credentials JWT** | **`60 min`** | — | `60 min` | Client re-requests token | Revoke `client_id` / Redis deny-list (`≤ 1s`) |
| **API Key (`sk_live_*`/`sk_test_*`)** | Configurable (`30d` / `90d` / `1y` / non-expiring Enterprise opt-in) | — | Optional expiry | Dual active key overlap supported during manual rotation | Soft-revoke DB + Redis pub/sub cache bust (`≤ 1s`) |
| **Password Reset / Email Verify** | `30 min` / `24h` | — | Single-use | Invalidated immediately on use or new request | Hashed row marked `consumed_at` |
| **Pre-Signed S3 Upload / Download URL** | **`5 min`** | — | `5 min` | Re-issued on request | Bucket/object key scope bound; expired URL returns S3 `403` |

### 2.3 Scope Management & RBAC Permission Alignment
* Canonical permission format (shared by `MOD-06`, API keys, OAuth apps, and MCP tools):
  **`<domain>:<resource>:<action>`** (e.g., `event:core:read`, `event:core:publish`, `form:submission:export`, `ticket:order:refund`, `pii:read_unmasked`, `workflow:dlq:manage`).
* **Intersection (Least Privilege) Rule**: When an API key or OAuth app executes a request:
  `EffectivePermissions = TokenScopes ∩ CreatorMaxAllowedCeiling ∩ TenantEntitlements`
* **Zero Escalation (`BR-009`)**: No user or API key can mint a role, API key, or OAuth grant possessing permissions the caller does not currently hold.
* **PII Unmasking Gate**: Responses containing attendee/CRM PII (email, phone, physical address, government IDs) automatically mask values (`j***@acme.com`, `***-***-4821`) unless `EffectivePermissions` contains **`pii:read_unmasked`** (recorded in `meta.maskedPiiFields`).

---

# 3. Tenant Context Resolution & Zero-Trust Enforcement

### 3.1 Authoritative Request Security Context Tuple
Before **any** tenant-protected domain controller executes, the backend constructs an immutable `RequestSecurityContext` stored in Node.js **`AsyncLocalStorage`**:

```ts
export interface RequestSecurityContext {
  correlationId: string;
  traceId: string;
  actorType: 'USER' | 'API_KEY' | 'OAUTH_APP' | 'ATTENDEE_TOKEN' | 'SYSTEM' | 'SUPER_ADMIN_IMPERSONATION';
  userId: string | null;                // Verified human actor (users.id)
  tenantId: string;                     // Authoritative tenant (tenants.id) -> SET LOCAL app.current_tenant_id
  organizationId: string;               // Root organization within tenant (organizations.id)
  workspaceId: string | null;           // Scoped workspace (verified membership inside tenant)
  membershipId: string | null;          // Active org_memberships.id
  roles: string[];                      // System + custom role codes
  permissions: Set<string>;             // Effective resolved permission set (Redis cached <= 1s invalidation)
  piiUnmasked: boolean;                 // permissions.has('pii:read_unmasked')
  environment: 'LIVE' | 'SANDBOX';      // Enforces sk_test_* isolation
  tenantStatus: TenantLifecycleState;   // ACTIVE | TRIAL | PAST_DUE_GRACE | SUSPENDED | ...
  impersonationSessionId: string | null;
}
```

### 3.2 How Every Request Identifies Tenant Context (Never Trusting Client Headers)

| Surface / Consumer | Authoritative Tenant Source | Server-Side Validation Executed | On Mismatch / Tampering |
| :--- | :--- | :--- | :--- |
| **`/api/v1/*` (User JWT)** | Signed JWT claim **`tid`** (`active_tenant_id`) | Queries/cached `org_memberships(user_id, tenant_id, status='ACTIVE')` + checks `tenants.status`. *If `X-Tenant-Id` header is sent and differs from `tid`, request is **rejected immediately**.* | `403 ERR-007` + `security_audit_logs` alert |
| **`/api/v1/*` (Workspace-scoped)** | URL `:workspaceId` or `X-Workspace-Id` *validated inside* `tid` | Verifies `workspaces.tenant_id = tid` AND user holds `workspace_memberships` (or org-wide admin role). | `404` (conceals existence) or `403 ERR-006` |
| **`/ext/v1/*` & `/mcp/v1/*` (API Key / OAuth)** | `api_keys.tenant_id` (derived from SHA-256 hash lookup) | Validates key not revoked/expired, IP matches CIDR allowlist, env (`LIVE`/`SANDBOX`) matches workspace. | `401 ERR-092` / `403 ERR-093` |
| **`/public/v1/*` (Custom Domain)** | Verified `Host` header matched against `tenant_domains` (`status='VERIFIED'`) | Cache/DB lookup returns single owning `(tenant_id, site_id)`. Unverified or unknown host rejected. | `404` (no fallback to default tenant!) |
| **`/public/v1/*` (Slug / Capability Token)** | `forms.slug` / `events.slug` / signed token payload | Resolves published `resource → tenant_id` on server; verifies `status = 'PUBLISHED'`. | `404` / `410` |
| **`/hooks/v1/:provider`** | Provider signature + `:endpointRef` / `provider_account_id` lookup | Resolves single tenant owning merchant/webhook account **after** raw-body HMAC verification. | `400 ERR-064` |
| **`/admin/v1/*` (Super Admin)** | Explicit target `:tenantId` inside audited Super Admin bypass port | Verifies `platform:admin:*` claim + WebAuthn MFA + optional ticket-ref impersonation session (`≤30m`). | `403 ERR-111` / `422 ERR-112` |

> **Absolute Security Rule**: Any route reading `req.body.tenantId`, `req.query.tenantId`, or raw `req.headers['x-tenant-id']` directly to construct a database query **fails code review and CI static lint (`NEG-010`)**.

### 3.3 Zero-Trust Request Execution Pipeline
```mermaid
sequenceDiagram
    autonumber
    participant C as Client
    participant E as Edge WAF / Rate Limit
    participant G as NestJS Guards & Pipes
    participant R as Redis Cache (t:{id}:)
    participant DB as PostgreSQL (PgBouncer + FORCE RLS)

    C->>E: HTTPS Request + Bearer JWT + Idempotency-Key + X-Correlation-Id
    E->>E: TLS 1.3 · WAF · Edge Rate Limit · Body Size Cap
    E->>G: Forward to api-core (Fastify 5)
    G->>G: 1. CorrelationId + W3C traceparent
    G->>G: 2. PAN/CVV Scrubber (reject raw card fields -> 422)
    G->>G: 3. AuthGuard (Verify EdDSA JWT / SHA-256 API Key / Public Token)
    G->>R: 4. Check jti/key revocation + fetch membership, roles & RBAC (<=1s TTL invalidation)
    G->>G: 5. TenantContextResolver (Reject spoofed X-Tenant-Id -> 403 ERR-007)
    G->>G: 6. Entitlement & Lifecycle Guard (Block SUSPENDED mutations -> 403 ERR-008)
    G->>G: 7. Default-Deny RBAC + Workspace + resource_acls Guard (403 ERR-006)
    G->>G: 8. IdempotencyGuard (Replay cached response or 409 ERR-109)
    G->>G: 9. Zod 4 Validation Pipe (Strip unknown mass-assignment fields -> 422 ERR-025)
    G->>DB: 10. BEGIN; SELECT set_config('app.current_tenant_id', tid, true); set_config('app.current_user_id', uid, true);
    DB-->>G: Scoped rows (FORCE RLS) + audit row + outbox_events -> COMMIT
    G-->>C: 200/201 JSON (Output DTO allowlist + PII masking) OR RFC 7807 Problem JSON
```

### 3.4 Multi-Tenant Context Switching
Users belonging to multiple organizations (e.g., an event agency managing 12 client tenants) hold **one** `users` identity and switch via:
* `POST /api/v1/auth/switch-tenant` `{ "tenantId": "<target-uuid>" }`
* Server verifies active `org_memberships` in `<target-uuid>`, revokes old short-lived workspace context, writes `auth_audit_logs`, rotates session/mints new `Access JWT` with `tid = <target-uuid>`.
* Frontend **immediately clears** the entire `TanStack Query` cache and closes/re-joins `Socket.IO` rooms so zero stale Tenant A data remains visible in memory.

---

# 4. Module API Design Overview

All **23 required module endpoint groups** map cleanly to the **48 logical modules** (`DOC-012`), **28 NestJS packages** (`DOC-011`), and **RFC 7807 error catalog** (`14_API_ERROR_STANDARDS.md`).

> **Full Endpoint Definitions**: Representative endpoints, complete HTTP request/response JSON examples, Zod validation rules, idempotency requirements, and exact `<domain>:<resource>:<action>` RBAC permissions for all **23 module groups** are specified in companion deliverable **[`docs/architecture/14_API_ENDPOINT_CATALOG.md`](./14_API_ENDPOINT_CATALOG.md)**:
> 1. Authentication (`MOD-01`) · 2. Users & Profiles (`MOD-02`) · 3. Organizations, Tenancies & Hierarchy (`MOD-03`, `MOD-04`) · 4. Teams, Memberships & ACLs (`MOD-05`, `MOD-06`) · 5. Events & Templates (`MOD-07`, `MOD-08`) · 6. Forms (`MOD-14`) · 7. Form Submissions & Files (`MOD-15`, `MOD-16`, `MOD-17`) · 8. Surveys, Polls & Quizzes (`MOD-18`) · 9. Registrations & Checkout (`MOD-10`) · 10. Tickets, Promos & Waitlists (`MOD-11`) · 11. Attendees, Check-In & Badges (`MOD-12`, `MOD-13`, `MOD-40`, `MOD-41`) · 12. Event Websites & Domains (`MOD-09`) · 13. Workflows, Triggers, DLQ & Approvals (`MOD-19`, `MOD-20`, `MOD-21`) · 14. AI Services & 8 Copilots (`MOD-22`, `MOD-23`, `MOD-24`) · 15. Payments & Refunds (`MOD-25`) · 16. Orders, Invoices & Ledger (`MOD-26`, `MOD-27`) · 17. Documents & E-Signatures (`MOD-30`, `MOD-31`) · 18. CRM (`MOD-32`) · 19. Communications — Email, SMS, WhatsApp & Notifications (`MOD-33`, `MOD-34`) · 20. Integrations, Webhooks & Developer Platform (`MOD-35`, `MOD-36`, `MOD-37`) · 21. Analytics, Reports & Exports (`MOD-38`, `MOD-39`) · 22. Subscriptions & Billing (`MOD-28`, `MOD-29`) · 23. Platform Administration, Security & Privacy (`MOD-42`, `MOD-43`, `MOD-44`, `MOD-45`).

---

# 5. Public APIs & Abuse Protection

### 5.1 Safe Public Endpoints (`/public/v1/*`)

| Public Capability | Endpoints | Cache Policy | Abuse / Enumeration Defense |
| :--- | :--- | :--- | :--- |
| **Published Event Pages & Info** | `GET /public/v1/sites/by-host`, `GET /public/v1/events/:slug`, `GET /public/v1/events/:slug/agenda`, `GET /public/v1/events/:slug/calendar.ics`, `GET /public/v1/sites/:slug/sitemap.xml` | CDN `s-maxage=60, stale-while-revalidate=300` + `Surrogate-Key: site:<id> event:<id>` | Only returns `status='PUBLISHED'` DTOs; zero draft leakage; zero internal org IDs or private attendee counts. |
| **Public Forms & Save-and-Continue** | `GET /public/v1/forms/:slug`, `POST /public/v1/forms/:slug/drafts`, `GET /public/v1/forms/:slug/drafts/:resumeToken`, `POST /public/v1/forms/:slug/submissions`, `POST /public/v1/uploads/presign`, `POST /public/v1/uploads/:fileId/finalize` | Schema GET cached (`s-maxage=300`); mutations `no-store` | Strips internal CRM field mappings & quiz answer keys; Turnstile CAPTCHA; hidden honeypot; `Idempotency-Key`; server-side formula recompute; 5-min pre-signed S3 quarantine (`ClamAV` scan). |
| **Event Registration & Checkout** | `GET /public/v1/events/:slug/tickets`, `POST /public/v1/checkout/holds`, `POST /public/v1/checkout/preview`, `POST /public/v1/checkout/submit`, `GET /public/v1/checkout/sessions/:sessionToken`, `POST /public/v1/events/:slug/waitlist` | Ticket availability `s-maxage=5` *(soft)*; checkout `no-store` | Atomic PG hold lock (`0` oversells); optional Redis **virtual waiting room** on flash sales; Turnstile CAPTCHA; server recalculates price/promo/tax (never trusts client totals); global PAN/CVV reject (`NEG-054`). |
| **Ticket Verification & Self-Serve** | `GET /public/v1/tickets/:qrToken/verify` *(minimal status only)*, `POST /public/v1/tickets/:ticketAccessToken/transfer`, `POST /public/v1/tickets/:ticketAccessToken/cancel`, `GET /public/v1/orders/:receiptToken/receipt` | `no-store` | Public verify returns **boolean valid/tier/first initial only** (zero email/phone/PII!); high-entropy signed access token required for transfer/cancel/receipt. |
| **Live Polls, Quizzes & Public AI** | `POST /public/v1/polls/:pollId/vote`, `POST /public/v1/quizzes/:quizId/start`, `POST /public/v1/quizzes/:quizId/submit`, `POST /public/v1/ai/support/stream`, `POST /public/v1/ai/registration/stream` | `no-store` | Per-IP+device dedupe cookie/fingerprint on polls; server strips `quiz_keys`; public AI strictly constrained to `visibility_scope='PUBLIC_EVENT'` (`BR-041`), `20 msgs/min` limit (`ERR-061`), static FAQ fallback on cap. |
| **Signed Self-Serve Flows** | `GET/POST /public/v1/esign/sign/:token`, `GET/PATCH /public/v1/preferences/:token`, `GET /public/v1/reports/shared/:token`, `POST /public/v1/privacy/dsr/verify` | `no-store` | Time-bounded single-purpose signed tokens; invalid/expired tokens return uniform `410` without revealing record metadata. |

### 5.2 Anti-Abuse, Anti-Enumeration & Anti-Bot Controls
1. **Zero Sequential IDs**: Public routes use non-guessable UUIDv4/v7, custom public slugs, or `≥128`-bit signed capability tokens.
2. **Uniform Error Responses**: Failed logins (`ERR-001`), password resets (`202` always regardless of email existence), and foreign tenant UUID lookups (`404`) leak zero account/resource existence.
3. **Invisible Bot Mitigation (`CaptchaPort`)**: Cloudflare Turnstile token (`X-Captcha-Token`) required on anonymous registration/signup, public form submission (configurable per form; auto-enforced under suspicious burst), waitlist join, and anonymous checkout hold creation.
4. **Honeypot & Timing Signals**: Form payloads accept optional silent `_hp` honeypot field and minimum fill-time heuristic to drop automated spam silently before hitting quota counters.
5. **WAF & L7 Edge Defenses**: Automated block on known bad ASNs/credential-stuffing signatures, HTTP/2 rapid-reset protection, TLS fingerprinting, and per-IP burst throttling before origin pods are touched.
6. **Zero Raw Secret / Answer-Key Leakage**: Dedicated **Public DTO Serializers** (allowlist projection, never `SELECT *` spread) ensure draft flags, CRM mappings, internal notes, staff emails, quiz keys, and unmasked PII cannot escape `/public/v1/*`.

---

# 6. Real-Time Communication Architecture

### 6.1 Protocol Selection
* **Socket.IO `4.8.x` + `@socket.io/redis-adapter`** (`wss://rt.<domain>/socket.io`): Selected for bi-directional and high-fan-out multi-pod room updates, automatic exponential reconnection, heartbeats, and HTTP long-polling fallback through strict corporate/venue Wi-Fi firewalls (`DOC-013 §2`).
* **HTTP/2 Server-Sent Events (SSE)** (`text/event-stream`): Selected for **unidirectional AI token streaming** (`/api/v1/ai/*/stream`, `/public/v1/ai/*/stream`) and live workflow execution log tailing — lower overhead, native `fetch` streaming, clean abort cancellation (finalizing exact token billing in `ai_usage_ledger`).

### 6.2 Real-Time Channels & Event Specifications

| Channel / Use Case | Transport | Room Name Pattern | Auth Scope | Event Names (Server → Client) | Delivery SLA & Volume |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **1. Live Form Submissions** | Socket.IO | `t:{tid}:form:{formId}:inbox` | `form:submission:read` | `submission.created`, `submission.updated`, `submission.deleted` | `≤ 500ms` p95 (redacted PII if `!piiUnmasked`) |
| **2. Event Updates** | Socket.IO | `t:{tid}:event:{eventId}` & `public:event:{eventId}` | Auth member OR public viewer *(separate rooms!)* | `event.status_changed`, `session.updated`, `ticket.availability_changed` | Coalesced `1s` bursts for hot ticket counters |
| **3. Workflow Execution Status** | Socket.IO *(+ SSE tail)* | `t:{tid}:wf:{workflowId}` / `t:{tid}:wf_run:{runId}` | `workflow:run:read` | `workflow.run_started`, `workflow.step_completed`, `workflow.run_finished`, `workflow.dlq_routed` | Secret-scrubbed step metadata only |
| **4. Notifications & Approvals** | Socket.IO | `t:{tid}:user:{userId}` | Authenticated owner `userId` only | `notification.created`, `approval.requested`, `approval.decided`, `export.ready` | Persisted in PG first; WS is best-effort push |
| **5. Attendee Check-In & Live Polls** | Socket.IO | `t:{tid}:event:{eventId}:checkin` & `public:poll:{pollId}` | Staff `checkin:scan:execute` OR public poll viewer | `checkin.recorded`, `checkin.headcount_updated`, `checkin.conflict_alert`, `checkin.device_revoked`, `poll.tally_updated` | Polls throttled `500ms` snapshots (`5,000 votes/3s`); device revoke immediate |
| **6. Dashboard Updates** | Socket.IO | `t:{tid}:w:{wsId}:analytics` | `analytics:dashboard:read` | `dashboard.kpi_tick` (sales, reg count, check-in %, conversion) | Aggregated/throttled every `2s–5s` (never per-row firehose) |
| **7. AI Assistant Streaming** | HTTP/2 SSE | Request-bound stream | Per-assistant RBAC or public token | `event: delta`, `event: tool_call`, `event: citation`, `event: done`, `event: error` | TTFT `≤1.5s` Flash / `≤3.5s` Reasoning (`PERF-09`) |

### 6.3 Real-Time Authorization, Security & Lifecycle Rules
```mermaid
sequenceDiagram
    autonumber
    participant CL as Client (Portal / PWA / Public)
    participant IO as Socket.IO Gateway Pod A
    participant RD as Redis Pub/Sub Adapter
    participant DB as PG / Outbox Worker

    CL->>IO: WSS Connect { auth: { token: AccessJWT } } (no token in URL query string!)
    IO->>IO: Verify EdDSA JWT + check Redis jti/sid revocation
    IO->>IO: Bind socket.data = { tenantId, userId, permissions }
    CL->>IO: emit('room:join', { channel: 'event:checkin', resourceId: eventId })
    IO->>RD: Verify membership + resource ownership (t:{tid}) + RBAC permission
    alt Authorized
        IO-->>CL: ack({ ok: true, serverCursor })
    else Denied / Cross-Tenant
        IO-->>CL: ack({ ok: false, errId: 'ERR-006' }) (no existence leak!)
    end
    DB->>RD: Publish { room: 't:{tid}:event:{eid}:checkin', event: 'checkin.headcount_updated', cursor, payload }
    RD->>IO: Fan-out to all pods holding subscribed sockets
    IO-->>CL: emit('checkin.headcount_updated', { cursor, data })
    Note over CL,IO: On Disconnect / Reconnect
    CL->>IO: Reconnect (exponential backoff + jitter, fresh JWT if expired)
    CL->>IO: emit('room:join', { ..., sinceCursor })
    IO-->>CL: ack({ catchUpRequired: true }) -> Client calls REST ?since=<cursor> for zero missed state
```
* **No JWT in Query Strings**: Clients pass tokens strictly via Socket.IO `handshake.auth.token` (prevents token leakage into proxy/CDN access logs).
* **Mandatory Tenant Room Prefix**: Every private room name **must** begin with `t:{tenantId}:`; a helper wrapper rejects any room join omitting the verified `socket.data.tenantId`.
* **Token Expiry & Revocation**: Background timer / Redis pub-sub listener checks revoked `sid`/`jti`, `tenant.state_changed` (`SUSPENDED`), or `checkin.device_revoked` (`ERR-098`) and **force-disconnects** affected sockets within `≤ 2 seconds`.
* **Reconnection & Gap Recovery**: Clients reconnect with jittered backoff (`500ms → 1s → 2s → 5s → 15s max`). Because WebSockets are **at-most-once delivery**, critical views (Check-In headcount, Approval Inbox, Live Form Inbox, Notifications) perform a lightweight REST catch-up (`GET ...?updatedAfter=<lastCursor>`) after reconnect.
* **Backpressure**: Max `10` rooms/client (configurable for venue dashboards), max inbound frame `64 KB`, per-socket message rate cap (`20 msgs/s`), slow consumers dropped gracefully to reconnect rather than exhausting pod RAM.

---

# 7. Webhooks and Event Communication

### 7.1 Outbound Webhook Registration & Management (`MOD-36`)
* Customers register HTTPS endpoints via `POST /api/v1/webhooks` (HTTP plaintext URLs rejected outside local dev; requires `webhook:endpoint:create`).
* **Subscriptions**: Exact event names (`order.confirmed`) or namespace wildcards (`ticket.*`, `*`).
* **Signing Secret Lifecycle**: Server generates a `256`-bit CSPRNG secret (`whsec_<random>`), shown **once** at creation and stored KMS envelope-encrypted. **Zero-downtime rotation** (`POST /api/v1/webhooks/:id/rotate-secret`) activates a secondary signing secret alongside the primary for a configurable overlap window (`24h` default) so receivers update cleanly with zero failed deliveries.
* **Strict SSRF Egress Protection (`NEG-047`)**: Both at registration **and** immediately before every outbound HTTP connection (and on every redirect hop, max `3` hops — or disallow redirects), the DNS-resolved IP is checked against a strict denylist: `127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16` (cloud metadata!), `0.0.0.0/8`, IPv6 loopback/ULA/link-local. Blocked targets fail with `ERR-049` and log a security event.

### 7.2 Canonical Outbound Event Types Taxonomy

| Domain | Published Event Types (`eventType`) |
| :--- | :--- |
| **Events** | `event.created`, `event.updated`, `event.published`, `event.cancelled`, `event.completed`, `event.session_updated` |
| **Forms & Submissions** | `form.published`, `form.rolled_back`, `form.submitted`, `form.submission_edited`, `form.submission_deleted`, `file.scan_completed` |
| **Surveys & Quizzes** | `survey.completed`, `poll.opened`, `poll.closed`, `quiz.graded`, `quiz.passed` |
| **Registration & Ticketing** | `registration.completed`, `order.created`, `order.confirmed`, `order.cancelled`, `ticket.issued`, `ticket.transferred`, `ticket.cancelled`, `waitlist.joined`, `waitlist.promoted` |
| **Attendees & Check-In** | `attendee.created`, `attendee.updated`, `attendee.checked_in`, `attendee.checkin_undone`, `session.attended`, `checkin.sync_conflict_detected` |
| **Websites & Domains** | `site.published`, `site.unpublished`, `domain.verified`, `domain.suspended` |
| **Workflows & Approvals** | `workflow.run_completed`, `workflow.run_failed`, `workflow.dlq_routed`, `approval.requested`, `approval.decided`, `approval.escalated` |
| **Payments & Ledger** | `payment.succeeded`, `payment.failed`, `payment.refunded`, `chargeback.opened`, `invoice.issued`, `credit_note.issued` |
| **Documents & E-Sign** | `document.generated`, `esign.sent`, `esign.signed`, `esign.completed`, `esign.declined`, `esign.voided` |
| **CRM & Communications** | `crm.contact_upserted`, `crm.contact_merged`, `crm.consent_changed`, `email.bounced`, `email.complained`, `msg.delivered`, `msg.opted_out`, `msg.inbound_received` |
| **Org, Security & Billing** | `org.member_joined`, `org.member_removed`, `billing.subscription_updated`, `billing.dunning_started`, `dsr.export_ready`, `privacy.erasure_completed` |

*(Minimum PII principle: Webhook payloads carry structured IDs and essential event summaries; sensitive unmasked fields obey endpoint permission scope and workspace config.)*

### 7.3 Outbound Delivery Payload & HMAC Signature
**Headers**:
```http
POST https://partner.example.com/webhooks/events HTTP/1.1
Content-Type: application/json; charset=utf-8
User-Agent: EventSaaS-Webhooks/1.0
X-Webhook-Id: wh_evt_0194f1a27c4e7b908d2a0123456789ab
X-Webhook-Event: order.confirmed
X-Webhook-Attempt: 1
X-Webhook-Timestamp: 1798699845
X-Webhook-Signature: t=1798699845,v1=6a9f3e2c...hex_hmac_sha256...
```
**Canonical Payload Envelope**:
```json
{
  "id": "wh_evt_0194f1a27c4e7b908d2a0123456789ab",
  "type": "order.confirmed",
  "apiVersion": "2026-12-30",
  "createdAt": "2026-12-30T22:57:45.000Z",
  "tenantId": "0194e001-...",
  "workspaceId": "0194e002-...",
  "idempotencyKey": "order.confirmed:0194f199-...",
  "data": {
    "orderId": "0194f199-...",
    "eventId": "0194f110-...",
    "orderNumber": "ORD-2026-000842",
    "status": "CONFIRMED",
    "totalCents": 14900,
    "currency": "USD",
    "ticketCount": 2
  }
}
```
**Signing Formula**:
`signedPayload = "${timestamp}.${rawUtf8Body}"`
`v1 = HMAC-SHA256(secret, signedPayload)` (hex-encoded lowercase; during dual-secret rotation header appends `,v1=<secondarySig>`).
Receivers verify using **constant-time comparison** (`crypto.timingSafeEqual`) and reject timestamps older/newer than **`±300 seconds`** to defeat replay attacks.

### 7.4 Delivery Attempts, Retries, Idempotency & Failure Handling
```mermaid
stateDiagram-v2
    [*] --> QUEUED: Outbox Relay -> q:workflows
    QUEUED --> DELIVERING: worker-workflows (SSRF check + 10s timeout)
    DELIVERING --> SUCCEEDED: HTTP 2xx (<= 10s)
    DELIVERING --> RETRY_WAIT: Timeout / Network Error / 408 / 429 / 5xx
    DELIVERING --> FAILED_TERMINAL: Non-retryable 4xx (except 408/429) or SSRF Block
    RETRY_WAIT --> DELIVERING: Exp. Backoff + Jitter (8 attempts / ~24h)
    RETRY_WAIT --> EXHAUSTED: Attempt 8 Failed
    FAILED_TERMINAL --> [*]
    EXHAUSTED --> [*]
    note right of EXHAUSTED: 50 consecutive fails -> AUTO_DISABLED + Owner Alert
    EXHAUSTED --> QUEUED: Manual Replay (Same Event ID, New Timestamp & Sig)
```

| Attempt | Target Delay *(+ ±20% jitter)* | Cumulative Elapsed |
| :---: | :---: | :---: |
| 1 | Immediate | `0s` |
| 2 | `30s` | `~30s` |
| 3 | `2 min` | `~2.5m` |
| 4 | `10 min` | `~12.5m` |
| 5 | `30 min` | `~42.5m` |
| 6 | `2 hours` | `~2.7h` |
| 7 | `6 hours` | `~8.7h` |
| 8 *(Final)* | `12 hours` | `~20.7h` |

* **Timeout**: `3s` TCP/TLS connect, `10s` total request deadline; response body read capped at `64 KB` (logged truncated).
* **Idempotency**: `X-Webhook-Id` (`id`) stays **identical** across all automatic retries and manual replays so receivers can deduplicate reliably.
* **Respecting `Retry-After`**: On HTTP `429` or `503`, worker honors `Retry-After` clamped between `10s` and `2h`.
* **Circuit / Auto-Disable**: After **`50` consecutive failed deliveries** (no `2xx` within window), endpoint transitions to `AUTO_DISABLED`, stops generating outbound noise, and notifies workspace admins via email + in-app alert.
* **Delivery History & Replay**: Monthly-partitioned `webhook_deliveries` retains request/response status, latency, masked headers, and payload for **`30 days`**. Authorized users can trigger single or bulk replay from UI/API (`POST /api/v1/webhooks/:id/deliveries/:delId/replay`) preserving the original historical JSON body with a fresh timestamp & HMAC signature.

### 7.5 Inbound Provider Webhooks (`/hooks/v1/:provider`)
* Captures **raw unparsed body** inside Fastify pre-parser hook (re-serializing JSON breaks HMAC checks!).
* Verifies provider cryptographic signature (Stripe-Signature, Twilio `X-Twilio-Signature`, Meta `X-Hub-Signature-256`, DocuSign HMAC, custom inbound endpoint HMAC/Bearer). Invalid signature → **`400 ERR-064`** + audit log.
* Inserts `(provider, provider_event_id)` into PostgreSQL `UNIQUE` dedupe table (`payment_webhook_events` etc.). Duplicate delivery returns **`200 OK` immediately** with zero re-processing.
* Enqueues async settlement/processing job onto **`q:critical`** (payments/refunds) or `q:workflows` (inbound custom triggers) and returns **`200 OK` in `≤ 500ms`**.

---

# 8. API Security, Reliability and Governance

### 8.1 Multi-Dimensional Rate Limiting Matrix
Backed by distributed **Redis 8 (`redis-cache`)** sliding-window counters (with local in-memory emergency fallback if Redis blips) emitting standard headers (`RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, plus `Retry-After` on `429`):

| Endpoint Class | Key Dimension | Default Limit | Burst / Special Rule | Error on Limit |
| :--- | :--- | :--- | :--- | :--- |
| **Auth Login / Password Reset / MFA** | `IP + emailHash` | `10 req / 1 min` | Account locks after `5` bad passwords / `15m` (`423 ERR-002`) | `429 ERR-094` |
| **Public Event/Site Reads** | `IP` (edge CDN first) | `300 req / 1 min` | Cached HTML/JSON rarely hits origin | `429 ERR-094` |
| **Public Form Submission** | `IP + formId` | `30 req / 1 min` | Per-form configurable ceiling + Turnstile CAPTCHA | `429 ERR-029` |
| **Public Checkout Holds** | `IP + eventId` | `20 req / 1 min` | Optional Redis virtual waiting room for flash sales | `429 ERR-094` |
| **Public Poll Voting** | `IP + device + pollId` | `5 req / 10 sec` | Single vote enforced atomically (`409 ERR-030`) | `429 ERR-094` |
| **Public AI Attendee Bot** | `IP + session + eventId` | **`20 msgs / 1 min`** | Static FAQ fallback when capped (`BR-049`) | `429 ERR-061` |
| **Authenticated Portal (`/api/v1`)** | `tenantId + userId` | `300 req / 1 min` *(burst `60/5s`)* | Studio auto-saves debounced client-side | `429 ERR-094` |
| **External Developer API (`/ext/v1`)** | `apiKeyId` + `tenantId` | Plan-tiered: Starter `60/m`, Pro `300/m`, Business `1,200/m`, Ent `5,000/m+` | `10%` burst allowance | `429 ERR-094` |
| **AI Studio Copilots (`/api/v1/ai`)** | `tenantId + userId` | `30 req / 1 min` | Plus hard monthly USD/token cap (`402 ERR-055`) | `429 ERR-094` |
| **File Upload Presign** | `IP + tenantId` | `60 presigns / 1 min` | Storage GB quota checked | `429 ERR-094` |
| **Inbound Provider Webhooks** | `provider` | High (`10,000/m+`) | Protected by HMAC signature verification | `429` only on unsigned flood |
| **Admin API (`/admin/v1`)** | `adminUserId` | `120 req / 1 min` | Strict VPN/IP allowlist + WebAuthn MFA | `429 ERR-094` |

### 8.2 Input Validation, Output Filtering & Payload Safety
* **Input Validation**: Every route binds a **Zod 4** strict schema (`.strict()` / unknown-key stripping preventing mass-assignment `NEG-030`). Enforces max string lengths, UUID format, E.164 phone, BCP-47 locale, IANA timezone, valid URL protocols (`https:` only for webhooks/redirects), JSON max nesting depth **`≤ 10`**, and safe regex length/ReDoS guard.
* **Global PAN/CVV Scrubber**: Middleware inspects incoming JSON keys/patterns and **rejects raw card numbers/CVV** (`422`) globally before controllers execute (`NEG-054` PCI minimization).
* **Output Filtering**: Every response passes through an explicit **DTO response serializer** (never leaking raw Prisma entity fields like `passwordHash`, `refreshHash`, `kmsCiphertext`, `quizKeys`, `internalNotes`, or `tenantId` on public surfaces) + automatic PII masking when `!ctx.piiUnmasked`.
* **XSS / Injection Hygiene**: Rich text/HTML (email templates, event descriptions, site blocks) sanitized with **DOMPurify** server-side; SQL strictly parameterized via Prisma; zero `eval()` / `new Function()` in formulas/workflows (`@repo/form-engine`).

### 8.3 CORS & CSRF Protection
* **CORS Policy**:
  * `/api/v1/*`: Strict allowlist matching configured origins (`https://app.<domain>`, `https://m.<domain>`, `https://checkin.<domain>`, staging/local dev). **`credentials: true`** never paired with wildcard `*`.
  * `/public/v1/*`: Allows verified custom event domains + form embed origins dynamically (validated against `tenant_domains`); `credentials: false` on public reads.
  * `/ext/v1/*`: Opt-in CORS disabled by default (server-to-server preferred; explicit opt-in only for `pk_*` public keys).
  * `/admin/v1/*`: Strictly `https://admin.<domain>` **only** — zero tenant origin access.
* **CSRF Protection**:
  * Cookie-authenticated browser mutations (`/api/v1/auth/refresh`, `/api/v1/auth/logout`, SSO callbacks) enforce **`SameSite=Lax; Secure; HttpOnly`**, strict **`Origin` / `Referer` header verification**, and a **`X-CSRF-Token` double-submit header** (non-HttpOnly signed token cookie echoed by frontend).
  * Pure `Authorization: Bearer <jwt>` or API-key requests (not automatically sent by browsers) are inherently CSRF-immune.

### 8.4 Request Size Limits
| Route Category | Max Request Body Size | Rationale |
| :--- | :---: | :--- |
| Standard JSON API (`/api/v1`, `/ext/v1`, `/public/v1`) | **`1 MB`** | Blocks memory-DoS JSON bombs |
| Form / Website / Workflow Schema Save (`PUT`) | **`5 MB`** | Supports large 100+ field schemas / multi-page blocks |
| Inbound Webhooks (`/hooks/v1/*`) | **`5 MB`** | Accommodates large ESP/Stripe/custom batch payloads |
| CSV Imports (Members / Contacts) | **`25 MB`** *(streaming / S3)* | Direct S3 upload preferred above `5 MB` |
| Binary File Attachments / Media / Badges | **Direct S3 Pre-Signed `PUT`** *(API body `≤ 64 KB`)* | Up to **`500 MB`** per file without touching API pod RAM (`ADR-009`) |

### 8.5 Idempotency Key Architecture
* Required on: Checkout submit, Inventory hold, Refund initiation, Form submission, Order cancellation, Ticket transfer, Offline check-in batch sync, Workflow manual replay, and `/ext/v1` resource creation `POST`s.
* **Storage & Lifecycle**: Composite key `(tenant_id, endpoint_key, idempotency_key)` stored in PostgreSQL (`idempotency_keys`, hot-cached in Redis) for **`24 hours`** (financial/webhook keys retained `7 days`).
* **Behavior**:
  1. New key → acquire atomic `IN_PROGRESS` lock → execute → store HTTP status + JSON body + `SHA-256(canonicalRequestBody)`.
  2. Duplicate key + **identical** body hash + completed → return stored response with header **`Idempotency-Replayed: true`**.
  3. Duplicate key + **different** body hash → **`409 ERR-109 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH`** (`EC-046`).
  4. Duplicate key while first request still `IN_PROGRESS` → wait briefly (`≤2s`) or return `409` with `Retry-After: 1` (`retryable: true`).

### 8.6 Timeout Budget Ladder & Retry Strategy
Inner timeouts **always** expire strictly before outer timeouts to prevent cascading zombie connections:

| Layer | Timeout Budget | Notes |
| :--- | :---: | :--- |
| Client Fetch / SDK | `30s` *(AI SSE: `120s` idle `30s`)* | Aborts gracefully on network stall |
| Edge / Load Balancer | `60s` *(SSE route: `300s`)* | Prevents premature edge 504 during streaming |
| API Handler Deadline (`api-core`) | `25s` standard · `10s` analytics/public | Heavy ops offload to `202` async jobs |
| PostgreSQL `statement_timeout` (OLTP) | **`5s`** *(Read Replica BI: `15s`)* | `lock_timeout = 2s`, `idle_in_transaction = 5s` |
| External Provider HTTP Calls | Stripe `10s` · Email/SMS `8s` · Webhook out `10s` · AI TTFT `10s` | **Never executed inside an open DB transaction!** |

* **Safe Client Retries**: Retry **only** `GET`/`HEAD`/`PUT`/`DELETE` (or `POST` carrying an `Idempotency-Key`) on network failure, `429`, `502`, `503`, `504` using exponential backoff + jitter (`500ms`, `1s`, `2s`, max `3` attempts), honoring `Retry-After`. **Never** auto-retry `400`, `401`, `402`, `403`, `404`, `409`, `422`, or non-idempotent `POST` without `Idempotency-Key`.

### 8.7 Audit Logging & Observability Spine
* Every API call stamps **`X-Correlation-Id`**, **`traceparent`**, `tenantId`, `userId`/`apiKeyPrefix`, route template (never raw path IDs in Prometheus metric labels!), status code, duration ms, and `errId` into **Pino JSON structured logs**.
* **Automated Secret/PII Redaction**: Pino redaction paths strip `authorization`, `cookie`, `set-cookie`, `password`, `apiKey`, `secret`, `token`, `card`, `cvv`, `ssn`, and unmasked request bodies before log shipping.
* **Immutable Compliance Audit (`MOD-44`)**: State-changing operations on Auth, RBAC, Memberships, SSO, API Keys, Webhooks, Payments/Refunds, Legal Holds, DSRs, Feature Flags, and Super Admin Impersonation synchronously insert append-only rows (SHA-256 hash-chained inside `security_audit_logs`) inside the same PostgreSQL transaction.

---

# 9. API Documentation & Developer Lifecycle

### 9.1 OpenAPI 3.1 Specification Structure
Auto-generated directly from **Zod 4** schemas (`z.toJSONSchema()` / `@nestjs/swagger` in CI — zero handwritten YAML drift):
```text
docs/openapi/                           # Generated CI artifacts (committed or published per release)
├── internal-portal.openapi.json        # /api/v1/* (authenticated Portal & PWA)
├── public-runtime.openapi.json         # /public/v1/* (public microsites, forms, checkout)
├── external-partner.openapi.json       # /ext/v1/* (public developer API — Scalar portal!)
├── webhooks-inbound.openapi.json       # /hooks/v1/* (provider callbacks & inbound schema)
├── webhooks-outbound.asyncapi.json     # AsyncAPI 3.0 spec for outbound webhook event types
└── mcp-tools.manifest.json             # MCP JSON-Schema tool catalog (/mcp/v1/*)
```

### 9.2 Developer Portal (`developers.<domain>` — `MOD-37`)
* **Interactive Explorer**: **Scalar** UI rendering `external-partner.openapi.json` with live **Try-It Sandbox** pointing against isolated `sk_test_*` Sandbox workspaces (zero real charges, emails, or SMS).
* **Mandatory Endpoint Metadata**: Every OpenAPI operation must declare `operationId`, `tags`, `summary`, `security` scheme, required RBAC scope(s), `Idempotency-Key` flag, rate-limit tier, complete request/response examples, and **exact linked `ERR-###` problem responses**.
* **Auth & Quickstart Guides**: Copy-paste **cURL**, **TypeScript (`@platform/sdk`)**, and **Python** snippets covering OAuth2 Client Credentials, API Key Bearer headers, cursor pagination loop, webhook HMAC verification, and idempotency handling.
* **Auto-Generated Artifacts**: Internal **`@repo/api-client`** TS package (regenerated in CI; build fails on uncommitted diff), downloadable **OpenAPI 3.1 JSON/YAML**, and **Postman Collection**.
* **Lifecycle Governance**: `DRAFT → BETA (x-beta) → GA → DEPRECATED (RFC 8594 Sunset headers) → SUNSET (400 ERR-110)`. Every PR runs `oasdiff` breaking-change checks and validates `100%` of public examples against Zod schemas.

---

# 10. Unresolved API Decisions (`UAD-01` – `UAD-07`)

| ID | Decision Item | Impact | Recommended Default | Target Prompt |
| :--- | :--- | :--- | :--- | :--- |
| **`UAD-01`** | **HTTP Adapter (`Fastify 5` vs `Express`)** *(linked to `UD-03`)* | Raw-body webhook plugin, Pino speed, and SAML middleware compat. | Fastify `5.12.x` (verify raw-body + `@node-saml` in `P019`). | `P019` |
| **`UAD-02`** | **Zod 4 + OpenAPI Bridge (`nestjs-zod` vs Native Standard Schema)** *(linked to `UD-09`)* | Determines decorator ergonomics for auto-generating OpenAPI 3.1. | Verify NestJS 12 peer deps in `P019`; fallback to Zod 4 `z.toJSONSchema()`. | `P019` |
| **`UAD-03`** | **Exact External API Rate-Limit Tiers & Overage Policy** | Governs `429` limits per SaaS subscription tier (`Starter`–`Enterprise`). | Baseline in §8.1; finalize commercial numerics with pricing model. | `P130` (`UD-05`) |
| **`UAD-04`** | **API Key Prefix Convention (`sk_live_*` vs `ev_live_*` brand prefix)** | Public developer ergonomics & secret-scanner regex recognition. | Decide brand prefix before `P119` so GitHub secret scanning partner pattern registers cleanly. | `P119` |
| **`UAD-05`** | **UUIDv7 vs UUIDv4 for Public Resource IDs** | UUIDv7 optimizes PG B-tree index locality but embeds creation millisecond timestamp. | **UUIDv7** internally & on private APIs; evaluate opaque short token/UUIDv4 on privacy-sensitive anonymous surveys/tickets if timestamp leakage matters. | `P023` |
| **`UAD-06`** | **GraphQL Federation Layer (Future Enterprise Request)** | Not needed for v1 (`DOC-013` chooses REST OpenAPI 3.1). | Deferred — revisit only if enterprise BI customers explicitly demand GraphQL. | Post-GA |
| **`UAD-07`** | **Real-Time Multi-Region Sticky / Edge Routing** *(linked to `UD-06`)* | Single-region Socket.IO + Redis adapter suffices at launch; multi-region requires geo-pinned Redis/Socket routing. | Single-region HA at launch; US/EU cell pinning if day-1 residency required. | `P160` |

---

# 11. Prompt 014 Acceptance Criteria Verification

| # | Acceptance Criterion | Status | Location |
| ---: | :--- | :--- | :--- |
| 1 | API conventions are consistent (REST, naming, methods, status, headers, envelopes, pagination, filter/sort/search, versioning) | Complete | §1.1–§1.9 |
| 2 | Every major module (all 23 groups) has API boundaries, examples, validation & permissions | Complete | §4 + `14_API_ENDPOINT_CATALOG.md` |
| 3 | Tenant context is securely enforced (never trusting client-supplied IDs) | Complete | §3.1–§3.4 |
| 4 | Public and private APIs are cleanly separated with anti-abuse protections | Complete | §1.1, §5.1–§5.2 |
| 5 | Real-time communication (WebSockets/SSE) specified with auth & reconnection | Complete | §6.1–§6.3 |
| 6 | Webhook delivery, signatures, SSRF, retries, idempotency & history documented | Complete | §7.1–§7.5 |
| 7 | API errors (RFC 7807 + `ERR-001`–`118`) and pagination are standardized | Complete | §1.7–§1.8 + `14_API_ERROR_STANDARDS.md` |
| 8 | API versioning and OpenAPI 3.1 documentation lifecycle strategy defined | Complete | §1.9, §9.1–§9.2 |
| 9 | Zero endpoints implemented & zero starter source code modified | Complete | Verified |
