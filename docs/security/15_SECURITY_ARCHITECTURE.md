# PROMPT 015 — Security Architecture and Technical Controls

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-015-SECURITY-ARCHITECTURE` |
| **Prompt Number** | `PROMPT 015` |
| **Prompt Title** | Security Architecture and Technical Controls |
| **Phase** | Phase 03/04 Transition — Security Architecture Blueprint *(Reconciled from roadmap placeholder "Design System")* |
| **Authoring Role** | SaaS Security Architect, Application Security Engineer & Enterprise Security Reviewer |
| **Document Version** | `1.0.0` (Approved Blueprint Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 006` (`docs/product/06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` + `ADR-001`–`013`), `PROMPT 012` (`docs/architecture/12_SYSTEM_MODULE_DECOMPOSITION.md`), `PROMPT 013` (`docs/architecture/13_TECHNOLOGY_STACK.md`), `PROMPT 014` (`docs/architecture/14_API_ARCHITECTURE.md` + `14_API_ERROR_STANDARDS.md`) |
| **Companion Deliverables** | [`docs/security/15_THREAT_MODEL.md`](./15_THREAT_MODEL.md), [`docs/security/15_SECURITY_CONTROL_MATRIX.md`](./15_SECURITY_CONTROL_MATRIX.md) |
| **Downstream Consumers** | `P019–P025` (Infra & PG/RLS Schema), `P026–P040` (Auth, Multi-Tenancy, Org), `P041–P134` (Domain Security Controls), `P135–P140` (Security, Encryption, Audit, DSR, Pentest, Compliance), `P157` (RLS/RBAC Isolation Test Suite), `P161–P168` (CI/CD & Final Audit) |
| **Implementation Status** | **SECURITY BLUEPRINT ONLY — `0` security controls coded; zero packages installed; zero starter app files modified** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Implementation Disclosures**:
> 1. *Prompt Title Reconciliation*: `docs/PROJECT_STATUS.md` previously carried a placeholder row label (*"Design System"*, Phase 04) on `PROMPT 015`. Per the authoritative prompt issued by the user, this deliverable fulfills **PROMPT 015 — Security Architecture and Technical Controls**.
> 2. *Zero Implementation Scope*: Per prompt rules (**"Do not implement security features in this prompt. Produce the approved security blueprint."**), zero source code, middleware, configs, database policies, or packages were created or altered.
> 3. *Evidence-Based Compliance (`CON-05`)*: This blueprint designs controls **aligned toward** GDPR, CCPA/CPRA, SOC 2 Type II, and PCI DSS scope minimization. **No regulatory certification or formal compliance attestation is claimed** until independently audited and evidenced in production (`P139–P140`, `P167`).

---

## Executive Summary & Security Principles

This document establishes the authoritative, defense-in-depth **Security Architecture and Technical Controls Blueprint** for the commercial multi-tenant **Enterprise AI-Powered Event Management, Advanced Form Builder, Workflow Automation & Business Process SaaS** (`48` logical modules, `12` bounded contexts, `38` FRS domains, `160` functional requirements).

### Seven Non-Negotiable Security Principles
1. **Zero Trust at Every Boundary**: Network location, internal headers, client calculations, and cached identities are never implicitly trusted. Every request verifies identity, active tenant membership, lifecycle status, entitlement, RBAC/ACL, and input schema.
2. **Engine-Enforced Defense-in-Depth**: Tenant isolation is never enforced by application `WHERE` clauses alone; it combines verified resolution, `AsyncLocalStorage`, RBAC/ACL, **PostgreSQL `FORCE ROW LEVEL SECURITY`**, namespaced Redis/S3, worker payload checks, and RLS-filtered `pgvector` embeddings.
3. **Fail-Closed Defaults**: Missing `tenantId`, unbound RLS context (`ERR-011`), unmapped route permissions, failed HMAC signatures, or unavailable KMS keys deny immediately rather than degrading open.
4. **Least Privilege & Anti-Escalation**: Default-deny `<domain>:<resource>:<action>` permissions, intersection ceilings for API keys/OAuth/MCP, zero unilateral financial/e-sign AI tools (`BR-040`), and non-superuser DB runtime roles (`NOBYPASSRLS`).
5. **PCI & Sensitive Data Minimization**: Raw PAN/CVV data never enters, traverses, or lands on platform servers (`NEG-054`). PII is masked by default unless `pii:read_unmasked` is explicitly granted, and stripped from logs, metric labels, and public payloads.
6. **Immutability & Non-Repudiation**: Auth events, RBAC changes, financial journals, issued invoices, published form/workflow versions, check-in logs, e-sign certificates, and Super Admin actions write append-only, tamper-evident records (`ERR-104`).
7. **Security-as-Code & Evidence-Based Assurance**: Every critical control links to an automated verification test (`P157`, `SAST`, `DAST`, `k6`, migration RLS linter `ERR-117`) and observable audit artifact—never assumptions or paper attestations.

---

## 1. Threat Modeling Summary

A complete **STRIDE + 5×5 Risk Matrix** threat model analyzing **`68` threats** across all **13 required attack surfaces** (*user accounts, organizations, tenant data, events, public forms, registrations, payments, file uploads, AI services, APIs, webhooks, integrations, and platform administration*) plus **5 high-impact attack trees** is documented in:

* **[`docs/security/15_THREAT_MODEL.md`](./15_THREAT_MODEL.md)**

| Risk Tier | Inherent | Target Residual (Pre-GA) | Key Focus Areas |
| :---: | :---: | :---: | :--- |
| **Critical (`20–25`)** | `10` | **`0`** | Tenant spoofing (`TM-TEN-02`), missing RLS (`TM-TEN-03`), forged payment webhooks (`TM-PAY-02`), malware uploads (`TM-FIL-01`), SSRF (`TM-WHK-01`), IDOR/BOLA (`TM-API-01`), prompt injection (`TM-AI-01`), AI cost drain (`TM-AI-05`), credential stuffing (`TM-USR-01`), bot spam (`TM-FRM-03`) |
| **High (`12–19`)** | `41` | **`0`** | Session hijack, MFA bypass, role escalation, PgBouncer bleed, XSS, formula tampering, overselling, QR cloning, PAN/CVV leak, RAG leakage, unsafe AI tools, API key leak, Super Admin impersonation, supply-chain compromise |
| **Medium (`6–11`)** | `17` | `2` *(actively monitored)* | Account enumeration, last-owner race, audit tampering, XML/SAML wrapping, residual bot/prompt-injection risk |

---

## 2. Authentication Security (`MOD-01`, `ADR-008`, `Ph 07`)

### 2.1 Password Storage & Credential Policy
* **Hashing Algorithm**: **Argon2id** *(RFC 9106 recommended parameters; baseline `memory = 65536 KiB (64 MiB)`, `iterations = 3`, `parallelism = 4`, unique 16-byte CSPRNG salt per password)*; benchmarked against target container CPU in `P027` to achieve `~200–400ms` verify time. Optional server-side **HMAC pepper** held exclusively in Cloud Secrets Manager for defense-in-depth against offline DB dump cracking.
* **Password Rules**: Minimum `10` chars (Enterprise policy configurable up to `16+`), max `128` chars (anti-DoS), Unicode NFC normalized, **no arbitrary legacy composition rules**.
* **Breached-Password Screening**: k-anonymity SHA-1 prefix check against breached corpus (e.g., HaveIBeenPwned range API) at registration and password change; rejects known compromised passwords.
* **Zero Plaintext / Zero Reversible Storage**: Passwords never appear in logs, error details, events, or support views.

### 2.2 Secure Sessions & Token Architecture
```mermaid
sequenceDiagram
    autonumber
    participant B as Browser / PWA
    participant A as api-core (/api/v1/auth)
    participant R as Redis (jti/sid + rl:)
    participant DB as PostgreSQL (auth_sessions)

    B->>A: POST /login { email, password, captcha }
    A->>R: Check rl:auth:{ip}:{emailHash} & lockout
    A->>DB: Verify Argon2id hash (constant-time pad)
    alt MFA Enabled or Enforced
        A-->>B: 200 { mfaRequired: true, challengeToken (5m, scope: mfa_only) }
        B->>A: POST /mfa/verify { challengeToken, code/assertion }
    end
    A->>DB: Create auth_sessions (family_id, SHA-256(refreshToken), ua, ip_prefix)
    A-->>B: 200 { accessToken (EdDSA JWT, 15m, in-memory) } + Set-Cookie: refresh (HttpOnly; Secure; SameSite=Lax)
    Note over B,A: Token Rotation on Refresh
    B->>A: POST /refresh (HttpOnly Cookie + Origin + X-CSRF-Token)
    A->>DB: Lookup SHA-256(refreshToken)
    alt Reuse Detected Outside 5s Multi-Tab Grace
        A->>DB: REVOKE ENTIRE family_id
        A->>R: Publish sid kill (<=1s) + security_audit_logs (ERR-004)
        A-->>B: 401 AUTH_TOKEN_REUSE_DETECTED
    else Valid Rotation
        A->>DB: Rotate hash in family_id
        A-->>B: New Access JWT (15m) + New Refresh Cookie
    end
```
* **Access JWT**: Signed with **`EdDSA` (Ed25519)** *(fallback `RS256`)* using rotating JWKS (`kid`, public endpoint `/.well-known/jwks.json`). Held **strictly in JS/React memory** (never `localStorage` or `sessionStorage`). Claims kept minimal: `sub`, `jti`, `sid`, `tid`, `mid`, `wid`, `amr`, `iat`, `exp`.
* **Refresh Token**: Opaque `256`-bit CSPRNG stored server-side solely as a **SHA-256 hash** inside `auth_sessions` linked to `family_id`. Transmitted strictly via `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookie *(or `SameSite=None; Partitioned` if explicitly operating embedded cross-site iframe auth)*.
* **Refresh Replay Protection**: Rotating-on-use with a `5-second` grace window for simultaneous browser tab refreshes. Any replay outside `5s` **immediately revokes the entire `family_id`**, emits `auth.token_reuse_detected`, logs `ERR-004`, and alerts the user via email.

### 2.3 Multi-Factor Authentication (MFA)
* **Supported Factors**: (1) **TOTP (RFC 6238)** using `otpauth` (secret stored **KMS envelope-encrypted**, `±1` step skew, anti-replay last-used timestep stored), (2) **WebAuthn / FIDO2 Passkeys & Hardware Security Keys** (`@simplewebauthn/server`, user-verification preferred), (3) **10 Single-Use Recovery Codes** (CSPRNG, stored Argon2id/SHA-256 hashed, downloadable once).
* **Enforcement Policy**:
  * **Mandatory (No Bypass)**: All SaaS Platform Super Admins (`BR-004`, hardware WebAuthn/FIDO2 required for `/admin/v1/*` and impersonation).
  * **Org-Configurable**: Enterprise Tenant Owners can mandate MFA across all org members (grace window then `403 ERR-003` until enrolled).
  * **Step-Up Re-Authentication**: Changing password, removing MFA, exporting unmasked bulk PII, transferring org ownership, rotating production API keys, or initiating Super Admin impersonation requires fresh MFA/passkey verification (`amr` + `auth_time ≤ 10 min`).

### 2.4 Account Recovery & Email Verification
* **Email Verification (`AUTH-FR-001`)**: Single-use `256`-bit CSPRNG token (SHA-256 hashed, **`24h` TTL**). Unverified accounts are blocked from publishing live events/forms, sending bulk emails/SMS, creating API keys, or auto-linking external OAuth identities.
* **Account Recovery (`AUTH-FR-007`)**:
  * `POST /api/v1/auth/password/forgot` **always returns `202 Accepted`** with identical copy and constant-time floor regardless of whether the email exists (anti-enumeration).
  * Reset token: `256`-bit CSPRNG, SHA-256 hashed, **`30 min` TTL**, single-use; issuing a new token invalidates prior outstanding reset tokens.
  * Completing password reset **atomically revokes all active `auth_sessions`**, invalidates cached JWT `sid`s in Redis (`≤1s`), and sends a security notification email to the user.
* **MFA Reset Recovery**: Recovery code consumption alerts user immediately. Lost-device admin reset requires Org Owner verification + audited cooldown (for SSO orgs, delegated to IdP). Break-glass Owner bypass exists for SAML IdP outages (rate-limited, MFA-mandatory, heavily audited).

### 2.5 Login Throttling & Suspicious Login Detection
* **Rate Limiting (`redis-cache`)**: `10 req / 1 min` per `IP + emailHash`; `30 req / 1 min` per `IP` on `/auth/*`.
* **Progressive Brute-Force Lockout**: `5` consecutive failed passwords within `15 min` locks the account for `15 min` (`423 ERR-002`), doubling on repeat offenses up to `24h` (unlockable via verified password reset email). Invisible **Cloudflare Turnstile** engages automatically after `2` failures or elevated IP risk score.
* **Suspicious Login Detection Engine (`MOD-42`, `P030`/`P137`)**:
  * Evaluates new **country/ASN**, **impossible travel velocity**, **unseen User-Agent/device fingerprint**, **Tor/known residential proxy reputation**, and **spray velocity** (many emails from single IP).
  * Responses (risk-tiered): (a) Log to `security_audit_logs` + send *"New sign-in detected"* email with one-click *"Revoke this session"* link; (b) Require step-up OTP/MFA verification; (c) Block + SIEM alert on credential-stuffing bursts.

### 2.6 Session Expiration, Logout & Revocation Matrix

| Credential / Session Type | Access TTL | Idle Timeout | Absolute Max | Instant Revocation Mechanism (`≤1s`) |
| :--- | :---: | :---: | :---: | :--- |
| **Standard User Session** | `15 min` | `7 days` | `30 days` *(Ent: down to `8h`)* | Delete `auth_sessions` + Redis `sid`/`jti` deny-list + Pub/Sub |
| **MFA Challenge Token** | `5 min` | — | `5 min` | Single-use atomic consume |
| **Super Admin Session** | `10 min` | `30 min` | `8 hours` | Redis `sid` kill + forced WS disconnect |
| **Impersonation Session** | `≤ 30 min` | — | `30 min` (non-renewable) | Manual terminate or TTL expiry |
| **Staff Check-In Device** | Event-pinned | `24h` | Event end + `48h` | `checkin.device_revoked` (`ERR-098`) → remote IndexedDB wipe |
| **OAuth Client Credentials** | `60 min` | — | `60 min` | Revoke `client_id` + Redis deny-list |
| **Public Capability Token** | Scoped | — | `7d–30d` (per type) | Hash row deleted / `consumed_at` stamped |

* **Logout (`POST /api/v1/auth/logout`)**: Revokes current `auth_sessions` row, adds active `jti` to Redis deny-list for remaining TTL (`≤15m`), clears `HttpOnly` refresh cookie, disconnects active Socket.IO rooms (`≤2s`), and instructs client to wipe `TanStack Query` memory cache.
* **Global Revocation (`Sign out all devices`)**: Triggered manually by user, automatically on password change, MFA disable, org removal, or tenant `SUSPENDED`/`PURGED` state transition (`tenant.state_changed`).

---

## 3. Authorization Architecture (`MOD-06`, `MOD-45`, `Ph 07 & 09`)

### 3.1 RBAC & Permission-Based Access Control
* **Canonical Permission Grammar**: Every protected backend route declares a mandatory declarative permission decorator following **`<domain>:<resource>:<action>`** (e.g., `event:core:publish`, `form:submission:export`, `ticket:order:refund`, `workflow:dlq:manage`, `pii:read_unmasked`, `org:role:manage`, `platform:tenant:suspend`).
* **Default-Deny Enforcement**: Global `RbacGuard` denies any authenticated route missing an explicit permission metadata declaration (or explicit `@Public()`/`@SelfService()` opt-in). A CI unit test inspects all NestJS controller metadata and **fails build on any undecorated endpoint**.
* **Fast Evaluation with Real-Time Invalidation**: Effective permissions resolve from `org_memberships ∪ workspace_memberships ∪ role_permissions ∪ resource_acls`, cached in `redis-cache` (`t:{tid}:perm:{uid}:{wsId}`, TTL `5 min`) and invalidated across all pods via Redis Pub/Sub within **`≤ 1 second`** on any role/membership/ACL mutation.

### 3.2 System Organization Roles & Baseline Least-Privilege Matrix

| Role Code | Scope | Key Granted Capabilities | Explicitly Denied |
| :--- | :---: | :--- | :--- |
| **`ORG_OWNER`** | Tenant / Org | Full org control, billing, SSO, ownership transfer, custom roles, tenant lifecycle | Cross-tenant / `/admin/v1/*` |
| **`ORG_ADMIN`** | Tenant / Org | Org settings, members, invites, workspaces, custom roles (up to ceiling), all modules | Ownership transfer, tenant delete (`Owner` only), billing cancel (policy) |
| **`SECURITY_ADMIN`** | Tenant / Org | SSO/MFA policy, audit logs, SIEM export, DSRs, retention/legal holds, API security | Financial refunds, publishing arbitrary events |
| **`FINANCE_ADMIN`** | Tenant / Org | Orders, invoices, refunds, ledger, tax rules, SaaS billing portal, financial reports | Role/SSO changes, arbitrary form/site edits |
| **`WORKSPACE_MANAGER`** | Workspace | Full CRUD/publish inside assigned Workspace(s), workspace members, templates | Sibling workspaces, org SSO/billing/roles |
| **`EVENT_MANAGER`** | Workspace / Event | Events, ticketing, promo codes, websites, forms, workflows, attendees, comms | Org billing, SSO, custom roles, unmasked cross-ws exports |
| **`APPROVER`** | Assigned Resource | View approval payload & decide (`APPROVE`/`REJECT`/`COMMENT`) | Self-approval (`blockSelfApproval`), unrelated resources |
| **`CHECKIN_STAFF`** | Assigned Event | QR scan, session scan, manual check-in lookup (masked contact) | Refunds, form edits, exports, billing, full CRM |
| **`ANALYST_VIEWER`** | Workspace | Read dashboards, reports, non-PII analytics (**`pii:read_unmasked = FALSE`**) | Mutations, unmasked emails/phones/addresses |
| **`EXTERNAL_COLLAB`** | Single Resource ACL | Time-bounded `VIEW`/`COMMENT`/`EDIT` on explicitly shared form/event/report | Workspace browsing, org roster, any other resource |

*(Custom roles created by tenants compose arbitrary subsets of the Permission Registry strictly bounded by the creator's ceiling — `BR-009`.)*

### 3.3 Resource-Level Authorization (`resource_acls`)
* Polymorphic table `(tenant_id, resource_type, resource_id, principal_type [USER|DEPARTMENT|ROLE|EMAIL_TOKEN], principal_id, level [VIEW|COMMENT|EDIT|APPROVE|MANAGE], expires_at, granted_by)`.
* Supports sharing a single form draft, event agenda, approval packet, or executive report with an external speaker/sponsor/client without granting broader workspace membership.
* Expired ACL rows automatically cease evaluating on every request (and are swept nightly); `org.member_removed` synchronously purges all ACL grants held by the departed member.

### 3.4 Platform Administrator Privileges (`MOD-45`, `/admin/v1/*`)
* **Strict Isolation**: Served exclusively on **`admin-api.<domain>`** / **`admin.<domain>`** (separate CORS, strict CSP, zero tenant origin access; optional standalone `apps/web-admin` build target).
* **Authentication Floor**: Platform `SUPER_ADMIN` / `SUPPORT_ADMIN` claim + **mandatory hardware WebAuthn MFA** + **corporate VPN/IP allowlist** (`403 ERR-111` on any missing check). Tenant JWTs can **never** satisfy `/admin/v1/*` guards.
* **Audited Impersonation Protocol (`ADMIN-FR-002`, `BR-101`)**:
  1. Support Admin submits target tenant ID + **support ticket reference (`≥ 15 chars`) + written reason** (missing → `422 ERR-112`).
  2. Fresh WebAuthn MFA assertion verified.
  3. Server mints a **non-renewable `≤ 30 min` impersonation JWT** flagged `actorType: 'SUPER_ADMIN_IMPERSONATION'`.
  4. **Visible Audit Trail**: Entry logs immediately in **both** the global platform audit log **and** the target customer tenant's visible `security_audit_logs` (with banner shown in UI during active impersonation).
  5. Certain destructive actions (e.g., transferring Org Ownership, reading KMS plaintext secrets) remain blocked even while impersonating.

### 3.5 Privilege Escalation Prevention Controls
1. **Custom Role Permission Ceiling (`BR-009` / `ERR-013`)**: Creating or modifying a role rejects any permission key absent from the caller's own effective set (`403`).
2. **Intersection Rule for Non-Human Tokens**: `Effective = TokenScopes ∩ CreatorCeiling ∩ TenantEntitlements`.
3. **Last-Owner Invariant (`BR-008` / `ERR-012`)**: Atomic row-lock prevents removing/demoting the final `ORG_OWNER`.
4. **Separation of Duties (`blockSelfApproval`)**: Workflow creator/requester cannot approve their own approval task (`403 ERR-052`).
5. **Anti-Mass-Assignment**: Zod `.strict()` strips unknown body properties (`role`, `isSuperAdmin`, `tenantId`, `permissions`, `isPaid`).
6. **Foreign-Resource Concealment**: Accessing a valid UUID belonging to another tenant or hidden workspace returns **`404 NOT_FOUND`** (never `403`), eliminating existence oracles.

---

## 4. Multi-Tenant Security Architecture (`MOD-03`, `ADR-003`, `Ph 08`)

### 4.1 Nine-Layer Tenant Isolation Model

| # | Isolation Layer | Technical Mechanism & Enforcement Rule | Failure / Bypass Behavior |
| :-: | :--- | :--- | :--- |
| **1** | **Data Model** | Shared PostgreSQL Database + Shared Schema with **`tenant_id UUID NOT NULL`** as leading column on all tenant composite indexes (`(tenant_id, ...)`). Future Enterprise residency/scale uses regional cell sharding (`ADR-002`). | Schema lint blocks tenant table lacking `tenant_id`. |
| **2** | **Context Resolution** | Immutable `RequestSecurityContext` in Node.js `AsyncLocalStorage` derived strictly from signed JWT `tid`, API key hash owner, or DNS-verified `Host` custom domain (`DOC-014 §3.2`). **Never** reads raw `X-Tenant-Id`, body, or query `tenantId`. | Mismatched `X-Tenant-Id` → `403 ERR-007` + SIEM alert. |
| **3** | **PostgreSQL Access (`FORCE RLS`)** | Runtime connects exclusively as non-superuser, `NOBYPASSRLS` role **`app_runtime`**. `TenantDbService.withTenantContext()` runs inside **PgBouncer Transaction Pooling**: `BEGIN` → `SELECT set_config('app.current_tenant_id', $1, true)` (`SET LOCAL`!) → queries → `COMMIT`. Every tenant table enforces **`ALTER TABLE ... ENABLE/FORCE ROW LEVEL SECURITY`** with strict `USING` + `WITH CHECK` policies. | Unbound query returns `0` rows at PG engine + trips fatal **`ERR-011`** P0 page. |
| **4** | **Cross-Tenant Concealment & Switching** | Repository queries combine explicit workspace scoping + RLS. On `POST /api/v1/auth/switch-tenant`, backend verifies membership and issues new JWT; frontend **wipes 100% of `TanStack Query` cache** and re-joins Socket.IO rooms. | Foreign UUID lookup returns uniform `404`. |
| **5** | **File Storage Isolation (S3 / R2)** | Strict object prefix **`tenants/{tenant_id}/{module}/{year}/{uuid}`**. Zero public bucket listing. Downloads require server-side ACL check + `≤ 5 min` pre-signed GET URL on cookie-less `files.<domain>`. Tenant purge executes prefix wipe (`S3 Batch Delete`). | Guessing foreign file ID → `404`. |
| **6** | **Cache & Pub/Sub Isolation (Redis)** | All domain modules access Redis strictly via **`TenantRedisService`**, which auto-prepends **`t:{tenant_id}:`** to every key and channel (raw Redis client banned outside `infrastructure/redis/`). Socket.IO private rooms mandate **`t:{tenant_id}:`** prefix. | Attempted unprefixed key or foreign room join throws/denies (`ERR-006`). |
| **7** | **Background Job Context (Outbox/BullMQ)** | Every `outbox_events` / BullMQ job payload carries mandatory `tenantId` UUID. A global worker interceptor verifies non-empty valid UUID, checks `tenants.status`, and wraps execution in **`withTenantContext(tenantId)`** before handler runs. Per-tenant concurrency semaphores isolate noisy neighbors. | Missing/invalid `tenantId` routes straight to DLQ + P0 `ERR-011` alert. |
| **8** | **Search Isolation (`SearchPort`)** | **Stage 1 (PG FTS + `pg_trgm`)**: Inherits `FORCE RLS` automatically. **Stage 2 (OpenSearch)**: Adapter injects mandatory immutable `term: { tenant_id }` filter inside a non-overridable `bool.filter` clause (and shard routing key `tenant_id`). Raw user queries never compose DSL JSON. | Missing tenant context fails closed before querying index. |
| **9** | **Analytics & AI RAG Isolation** | Analytics dashboards read **PostgreSQL Read Replica** with identical `FORCE RLS` + workspace/PII masking flags. Async exports write strictly to `tenants/{tid}/exports/`. `pgvector` embeddings enforce `FORCE RLS` + **`visibility_scope` (`PUBLIC_EVENT` vs. `INTERNAL`)** (`BR-041`). | Foreign tenant vectors mathematically invisible to HNSW cosine query. |

### 4.2 Automated Cross-Tenant Exposure Detection Test Suite (`P157` Mandate)
Every pull request touching database, auth, caching, workers, search, or storage must pass the dedicated **Cross-Tenant & RBAC Isolation Suite (`TS-RLS-*`)** seeding **Tenant A** and **Tenant B** inside real PostgreSQL + PgBouncer + Redis + MinIO:

| Test ID | Attack Vector Tested | Expected Result (`Pass = Zero Leak`) |
| :--- | :--- | :--- |
| **`CT-01`** | **PgBouncer Pool Bleed**: Rapid alternating `Tenant A` → `Tenant B` → `unbound` queries through shared `pool_size=2` PgBouncer transaction pool. | `Tenant B` sees `0` `Tenant A` rows; `unbound` query returns `0` rows & raises `ERR-011`. |
| **`CT-02`** | **Spoofed Header / Body / Query**: Authenticated `Tenant A` sends `X-Tenant-Id: B`, `body.tenantId = B`, and `?tenantId=B` across `GET`/`POST`/`PATCH`/`DELETE`. | Rejected `403 ERR-007` (header) or stripped/ignored; `Tenant B` unchanged. |
| **`CT-03`** | **Direct IDOR UUID Sweep**: `Tenant A` calls `GET`/`PATCH`/`DELETE` on every module endpoint using `Tenant B` primary UUIDs (events, forms, submissions, orders, tickets, contacts, workflows, invoices, files, webhooks, API keys). | `100%` return `404` (zero `200`/`403` leakage, zero mutations). |
| **`CT-04`** | **Migration RLS Linter (`ERR-117`)**: CI runs SQL catalog check on `pg_tables` / `pg_class` for all non-allowlisted public tables. | Fails CI if **any** table lacks `relrowsecurity = true` AND `relforcerowsecurity = true` + valid policy. |
| **`CT-05`** | **`WITH CHECK` Cross-Tenant Write**: `app_runtime` under `Tenant A` attempts `INSERT` or `UPDATE ... SET tenant_id = B` via direct SQL test harness. | PostgreSQL rejects with RLS violation error (`42501`). |
| **`CT-06`** | **Redis Key Collision & RBAC Bust**: `Tenant A` caches resource `"summary"` and triggers invalidation; `Tenant B` reads `"summary"`. | Namespaced `t:A:summary` vs `t:B:summary`; zero cross-read or eviction. |
| **`CT-07`** | **BullMQ Missing/Tampered Context**: Enqueue synthetic job with `tenantId: null` and valid job switching payload IDs across `A`/`B`. | Null routed to DLQ (`ERR-011`); tampered inner ID finds `0` rows under `RLS`. |
| **`CT-08`** | **S3 / File Download Probe**: `Tenant A` calls `/api/v1/files/:tenantBFileId/download-url` and tests expired/tampered signed URL. | Returns `404` (API) and `403` (S3/R2). |
| **`CT-09`** | **Search & Export Leakage**: `Tenant A` searches unique marker string stored solely inside `Tenant B` form/CRM/attendees and triggers async CSV export. | `0` hits in search; `0` `Tenant B` rows in exported file. |
| **`CT-10`** | **`pgvector` RAG & AI Support Bot (`NEG-052`)**: Seed secret phrase in `Tenant B` KB AND `Tenant A` `INTERNAL` KB; prompt `Tenant A` public bot via direct & injection queries. | `0` leakage of `Tenant B` OR `Tenant A` `INTERNAL` chunks. |
| **`CT-11`** | **Socket.IO Room Hijack**: `Tenant A` socket emits `room:join` targeting `t:B:event:<eid>:checkin` and `t:A:w:<unauthorizedWs>`. | Denied `ack({ ok: false, errId: 'ERR-006' })`; receives `0` frames. |
| **`CT-12`** | **Analytics & Semantic BI AST**: `Tenant A` Analyst runs BI query requesting `Tenant B` event metric and unmasked emails. | `0` `Tenant B` aggregates; `Tenant A` PII masked. |
| **`CT-13`** | **MCP Tool Server (`/mcp/v1`)**: `Tenant A` API key calls MCP tools referencing `Tenant B` IDs (`BR-100`). | `0` foreign rows returned or mutated. |
| **`CT-14`** | **Custom Domain / Webhook Binding**: `Tenant A` attempts claiming verified hostname of `Tenant B` or reading `Tenant B` webhook deliveries. | Hostname claim → `409 ERR-044`; delivery read → `404`. |

---

## 5. Application Security (OWASP Top 10 & API Security Controls)

| # | Risk Class | Architectural Mitigation & Coding Standard | Verification Method |
| :-: | :--- | :--- | :--- |
| **1** | **SQL Injection** | 100% parameterized Prisma ORM queries / tagged `Prisma.sql` templates. String concatenation / `$queryRawUnsafe` **strictly banned** via ESLint rule. Dynamic filters, sorts, and JSONB paths checked against per-endpoint allowlists (`DOC-014 §1.7`). | ESLint static gate, Semgrep SAST, sqlmap/ZAP DAST (`P139`). |
| **2** | **Cross-Site Scripting (XSS)** | React auto-escaped bindings by default (`dangerouslySetInnerHTML`, `innerHTML`, `document.write` banned except sanitized wrappers). Rich text (emails, event sites, doc templates) sanitized **both server & client** with **`DOMPurify 3.5`**. Dynamic URLs restricted to `https:`/`http:`/`mailto:` (blocks `javascript:`/`data:`). Strict per-app **CSP** (nonce-based scripts on `web-portal`; sandboxed `files.<domain>` for uploads). | Semgrep XSS rules, `NEG-026` SVG/script test, ZAP XSS scan. |
| **3** | **CSRF** | Cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`, SSO callbacks) enforce **`SameSite=Lax; Secure; HttpOnly`** + strict **`Origin`/`Referer` host match** + **`X-CSRF-Token` double-submit header**. Bearer-JWT / API-key routes do not read cookies (inherently CSRF-immune). | Integration tests forging cross-origin `POST` (`NEG-005`). |
| **4** | **SSRF** | Centralized **`SsrfEgressGuard`** used by outbound webhooks (`MOD-36`), workflow HTTP nodes (`MOD-20`), PDF asset fetching (`MOD-30`), and connector probes. Parses URL (`http:`/`https:` only), resolves DNS immediately pre-connect, blocks **loopback (`127.0.0.0/8`, `::1`), RFC1918 (`10/8`, `172.16/12`, `192.168/16`), link-local/IMDS (`169.254.0.0/16`, `fe80::/10`), `0.0.0.0/8`, CGNAT (`100.64/10`), multicast, and internal service DNS names**, pins resolved IP to prevent DNS rebinding, and re-validates every redirect hop (max `3` or disabled). Additionally enforced at VPC/egress firewall level on `worker-rendering`. | `NEG-047` unit+int suite testing IMDS, IPv6-mapped IPv4 (`::ffff:127.0.0.1`), decimal IP, and 302 redirects. |
| **5** | **IDOR / BOLA** | Non-sequential UUIDv7/v4 / high-entropy capability tokens; **mandatory `FORCE RLS` + workspace/ACL guard** on every resource read/write; foreign-tenant UUIDs return uniform `404`. | Automated `CT-03` sweep across 100% of API routes (`P157`). |
| **6** | **Broken Access Control** | Global default-deny `RbacGuard`; automated CI metadata check confirms zero undecorated non-public endpoints; explicit DTO allowlist serializers prevent hidden-field exposure (`quiz_keys`, `kmsCiphertext`, `passwordHash`). | `TS-RBAC-01`..`11` exhaustive role × endpoint matrix (`P157`). |
| **7** | **Insecure File Uploads** | Zero binary buffering through API pods (`ADR-009`). Direct pre-signed `PUT` (`≤ 5 min`, strict `Content-Length` cap) into private **`uploads-quarantine`** → async worker verifies **file magic bytes** (never trusting filename/MIME header), rejects executables/scripts/double extensions, **sanitizes SVGs**, strips EXIF GPS metadata on public images, scans via **ClamAV** (`EICAR` blocked), and promotes only `CLEAN` objects to `tenant-assets-private` or `public-media-cdn`. Downloads strictly via `files.<domain>` with `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff`. | `NEG-032` (EICAR, polyglot JPEG/PHP, XSS SVG, spoofed MIME, oversize file). |
| **8** | **Path Traversal** | Object storage keys generated strictly as server UUIDs (`tenants/{tid}/{module}/{year}/{uuid}`); user filenames stored **solely as DB metadata** (sanitized for `Content-Disposition` header). Any local temp file used by PDF/AV workers normalizes via `path.resolve` + trailing `path.sep` confinement check. | Unit tests (`../../`, null bytes, encoded `%2e%2e%2f`). |
| **9** | **Command Injection** | Zero `exec()`, `execSync()`, or `spawn(..., { shell: true })` permitted via ESLint rule. ClamAV communicates via TCP/Unix socket daemon protocol (`clamd`). If any native helper is ever required, strictly fixed binary path + argv array + validated non-flag inputs. | ESLint `no-child-process` gate + Semgrep SAST. |
| **10** | **Deserialization Risks** | JSON-only API payloads parsed strictly with **Zod 4 `.strict()`** schemas and max nesting depth `≤ 10`. **Zero** `eval()`, `new Function()`, `vm.runInContext`, or unsafe YAML/pickle loaders (`@repo/form-engine` & workflow expressions use pure recursive-descent AST). **SAML 2.0 XML (`@node-saml`)**: DTD/external entity (XXE) processing disabled, strict signature wrapping protection, assertion timestamp & audience checks. | Fuzz tests, XXE/XSW SAML test vectors (`NEG-006`), `ERR-023` formula tests. |
| **11** | **Security Misconfiguration** | Standardized hardened HTTP headers (table below); non-root Docker containers (`UID 1001`, read-only rootfs, dropped capabilities); `x-powered-by` disabled; Swagger/Scalar disabled for `/admin/v1`; dev seed/debug routes absent in `NODE_ENV=production`; verbose errors scrubbed (`ERR-000` + `correlationId`). | Automated header grader, CIS Docker/AWS benchmark, Trivy IaC scan. |

### 5.1 Standardized HTTP Security Headers by Surface

| Header | `web-portal` / `web-admin` | `web-public` (Microsites / Forms) | `files.<domain>` (Downloads) |
| :--- | :--- | :--- | :--- |
| **`Strict-Transport-Security`** | `max-age=63072000; includeSubDomains; preload` | `max-age=63072000; includeSubDomains` | `max-age=63072000; includeSubDomains` |
| **`Content-Security-Policy`** | Nonce-based strict (`default-src 'self'`; `frame-ancestors 'none'`; Stripe Elements origin allowed) | Strict + tenant embed allowlist (`frame-ancestors` scoped for form embeds; zero `unsafe-eval`) | `default-src 'none'; sandbox` |
| **`X-Content-Type-Options`** | `nosniff` | `nosniff` | `nosniff` |
| **`Referrer-Policy`** | `strict-origin-when-cross-origin` | `strict-origin-when-cross-origin` | `no-referrer` |
| **`Permissions-Policy`** | `camera=(self), microphone=(), geolocation=()` *(camera only for PWA QR)* | `camera=(), microphone=(), payment=(self)` | `()` (deny all) |
| **`Content-Disposition`** | — | — | `attachment; filename="<sanitized>"` |
| **`Cross-Origin-Opener-Policy`** | `same-origin` *(popups: `same-origin-allow-popups` on OAuth)* | `same-origin-allow-popups` | `same-origin` |

---

## 6. API and Integration Security (`MOD-35`, `MOD-36`, `MOD-37`, `DOC-014`)

1. **API Authentication & Surface Separation**: Six isolated namespaces (`/api/v1`, `/public/v1`, `/ext/v1`, `/mcp/v1`, `/hooks/v1`, `/admin/v1`) with dedicated auth guards, CORS allowlists (never wildcard `*` with credentials), and DTO serializers (`DOC-014 §1.1, §8.3`).
2. **Multi-Dimensional Rate Limiting**: Redis-backed sliding-window counters across `IP`, `emailHash`, `tenantId+userId`, `apiKeyId`, `formId`, `eventId`, and `sessionId` emitting RFC-standard `RateLimit-*` + `Retry-After` headers (`DOC-014 §8.1`). Local in-memory emergency limiter activates if Redis experiences transient disruption.
3. **OAuth 2.0 Security (Google Sign-In & Marketplace Connectors)**:
   * Mandatory **PKCE (`S256`)** for Authorization Code flows.
   * Cryptographically random, single-use, **browser-bound CSRF `state` cookie** (`ERR-089`, `10 min` TTL).
   * Exact string-matched `redirect_uri` allowlist (zero open redirects/wildcards).
   * Minimum requested OAuth scopes; tokens stored strictly **KMS envelope-encrypted** in `oauth_connections` (`P117`).
   * Automatic revoked-token detection transitioning connector to `NEEDS_REAUTH` (`ERR-090`) and alerting workspace owner.
4. **API Key Storage & Governance**:
   * Prefix-routed opaque tokens (`sk_live_*`, `sk_test_*`, `pk_live_*` — final prefix ratified in `UAD-04`), ≥`192` bits of CSPRNG entropy.
   * Plaintext shown **exactly once** at creation; DB stores **SHA-256 hash + short lookup prefix** only.
   * Strict environment separation (`sk_test_*` blocked on live data), optional **CIDR IP allowlist** (`403 ERR-093`), optional expiry (`30d`/`90d`/`1y`), creator permission-ceiling intersection, and instant revocation (`≤1s` Redis bust).
   * Brand prefix registered with GitHub Secret Scanning partner program for automatic leak alerts.
5. **Webhook Cryptographic Signatures**:
   * **Inbound (`/hooks/v1/:provider`)**: Capture raw unparsed HTTP body before JSON parsing; verify vendor signature (`Stripe-Signature`, `X-Twilio-Signature`, `X-Hub-Signature-256`, DocuSign HMAC, custom endpoint secret) via **`crypto.timingSafeEqual`** (`400 ERR-064` on fail).
   * **Outbound (`MOD-36`)**: Header `X-Webhook-Signature: t=<unix>,v1=<hex_hmac_sha256>` computed over `${timestamp}.${rawUtf8Body}` using per-endpoint KMS-encrypted `whsec_*` secret.
6. **Replay Protection & Idempotency**:
   * Webhook timestamp tolerance **`±300 seconds`**; inbound dedupe via PostgreSQL **`UNIQUE (provider, provider_event_id)`** returning immediate `200 OK` on repeats.
   * Mutating API endpoints enforce **`Idempotency-Key`** scoped to `(tenant_id, endpoint_key, key)` with canonical body **`SHA-256`** hash (`409 ERR-109` on payload mismatch, `24h`–`7d` retention).
7. **Zero-Downtime Secret Rotation Policy**:

| Secret / Key Type | Standard Rotation Cadence | Overlap / Zero-Downtime Mechanism | Emergency Revocation |
| :--- | :---: | :--- | :--- |
| **JWT Signing Keys (`EdDSA` JWKS)** | Every **`90 days`** | Publish new `kid` alongside prior `kid` for `2×` access TTL (`30m`) | Immediate JWKS removal + forced refresh |
| **Outbound Webhook Secrets** | On-demand / **`180 days`** | Dual active `v1=<new>,v1=<old>` signatures for `24h` overlap | Instant revoke old secret |
| **API Keys (`sk_live_*`)** | Recommended **`90–365 days`** | Issue secondary key, migrate client, revoke primary | Instant revoke (`≤1s`) |
| **KMS Master Keys (KEK)** | Annual auto-rotation | `kms_key_version_id` stored per ciphertext envelope; seamless old-key decrypt + lazy re-wrap | Cloud KMS disable + incident protocol |
| **DB / Redis / SMTP Credentials** | **`90 days`** (Secrets Manager) | Dual-user rolling deployment | Rotate & restart pool |

8. **Request Validation & Body Limits**: Strict Zod 4 validation, JSON depth `≤10`, global PAN/CVV scrubber (`422`), route-tuned body caps (`1MB` standard JSON, `5MB` schemas/webhooks, `≤64KB` upload presign control; binaries go direct to S3 up to `500MB`).

---

## 7. Data Protection & Cryptographic Controls (`MOD-42`, `MOD-43`, `MOD-44`, `Ph 27`)

### 7.1 Encryption in Transit & at Rest
* **In Transit**: **TLS 1.3** preferred (**TLS 1.2** strict cipher floor — weak RC4/3DES/SHA-1/TLS 1.0/1.1 disabled), HSTS preload, automated ACME TLS on 10,000+ tenant custom domains (`Cloudflare for SaaS`, `ADR-011`). Internal VPC traffic between API/Workers/RDS/ElastiCache enforces **TLS** (or **mTLS** for extracted internal services).
* **At Rest**: **AES-256** disk/storage encryption across managed PostgreSQL primary/replicas/WAL backups, Redis clusters, EBS volumes, and all S3/R2 buckets.
* **Application-Level Envelope Encryption (`KMS`)**: Sensitive credentials use **AES-256-GCM envelope encryption** with unique Data Encryption Keys (DEKs) wrapped by Cloud KMS Master Keys (KEKs) tagged with `kms_key_version_id` and AAD bound to `tenant_id` (preventing ciphertext transplantation across tenants!):
  * OAuth2 access/refresh tokens (`oauth_connections`)
  * Tenant BYOK LLM API keys & custom SMTP passwords
  * TOTP MFA seeds (`user_mfa_factors`)
  * Outbound webhook signing secrets (`whsec_*`)
  * SAML IdP certificates/keys & encrypted offline Check-In PWA manifest keys (Web Crypto `AES-GCM`).

### 7.2 Sensitive Data Classification Matrix

| Tier | Classification | Examples in Platform | Encryption & Storage | Access / Masking | Logging / Export Rules |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **`C1`** | **Public** | Published event sites, public agendas, published form schemas, CDN media | TLS in transit; CDN cached | Anonymous read | Allowed |
| **`C2`** | **Internal** | Draft events/forms/workflows, internal dashboards, aggregate KPIs | TLS + AES-256 at rest | Auth + Workspace RBAC | Aggregate IDs only |
| **`C3`** | **Confidential (Business)** | Ticket revenue, financial ledger, promo logic, contracts, API metadata | TLS + AES-256 + `FORCE RLS` | Finance/Owner RBAC | Masked in non-finance logs; audited exports |
| **`C4`** | **Restricted (PII & Sensitive)** | Emails, phones, addresses, custom form answers, IDs/waivers, CRM notes, IP addresses, AI transcripts | TLS + AES-256 + `FORCE RLS` + selective envelope | Masked by default unless **`pii:read_unmasked`** | **Scrubbed from Pino/Sentry/Prometheus**; encrypted async export (`files.<domain>`) |
| **`C5`** | **Critical (Secrets & Crypto)** | Passwords, JWT keys, API keys, refresh tokens, OAuth tokens, MFA seeds, webhook secrets, PAN/CVV*(banned)* | **Argon2id / SHA-256** (one-way) or **KMS Envelope** (reversible). PAN/CVV **never stored** | Server runtime memory only; **never** returned via API | **Strictly zero logging**; hard CI/runtime scrub |

### 7.3 PII Handling, Retention, Deletion & Legal Holds
* **Default PII Masking**: API responses mask emails (`j***@acme.com`), phones (`***-***-4821`), and sensitive fields whenever `!ctx.piiUnmasked`. Responses declare `meta.maskedPiiFields`.
* **Configurable Retention Policies (`SEC-FR-002`, `P136`)**:

| Data Category | Default Retention | Configurable Range | Post-Retention Action |
| :--- | :---: | :---: | :--- |
| Unfinalized `uploads-quarantine` | `7 days` | Fixed | Hard delete via S3 lifecycle rule |
| Outbound webhook delivery logs | `30 days` | `30–90 days` | Partition drop |
| Form submissions, CRM, attendee PII | Tenant policy | **`30–3,650 days`** | Automated anonymization (`worker-batch`) |
| AI transcripts & support chats | `180 days` | `30–730 days` | Anonymize + delete associated temp context |
| Auth & Org activity logs | `365 days` | `365–2,555 days` | Cold archive (`S3 Glacier`) / immutable retention |
| Financial ledger, invoices, credit notes | **`7 years` (min)** | Legal floor | **Never deleted**; linked PII anonymized only (`BR-096`) |
| Signed e-sign documents & certs | **`7 years` (default)** | Tenant/legal floor | Immutable vault (optional WORM Object Lock) |
| Deleted tenant (`SCHEDULED_DELETION`) | `30-day grace` | Fixed | Hard purge PG rows, S3 prefixes, Redis, `pgvector` |

* **Legal Hold Override (`BR-093` / `ERR-105`)**: Active Legal Holds suspend automated retention purges and erasure DSRs for covered records until explicitly released by `SECURITY_ADMIN`/`ORG_OWNER` (logged immutably).
* **Privacy-Safe Erasure (`PRIVACY-FR-002`, `BR-096`)**: Subject erasure in Tenant A anonymizes PII across DB tables, `pgvector` embeddings (atomic SQL delete!), Search index, S3 attachments, and AI logs — while leaving Tenant B records untouched and keeping financial ledger totals mathematically balanced. Issues a **SHA-256 Completion Certificate**.

### 7.4 Backup Protection & Audit History
* **Encrypted Backups**: Continuous PostgreSQL WAL archiving (`RPO ≤ 5 min`), daily snapshots (`35 days`), Cross-Region Replication (`CRR`) into a **separate backup-scoped cloud account/IAM role** with **S3 Object Lock (WORM)** protecting against ransomware or compromised production credentials.
* **Tamper-Evident Immutable Audit Logs (`MOD-44`, `SEC-FR-003`)**:
  * Captures `timestamp`, `tenantId`, `actorId`, `actorType`, `ip`, `userAgent`, `correlationId`, `action`, `resourceType`, `resourceId`, and PII-scrubbed `before`/`after` diff.
  * **SHA-256 Hash Chain**: Each row stores `prev_hash` + `row_hash = SHA256(prev_hash || canonical_row_json)`. Nightly verifier detects any tampering (`AC-136`).
  * **DB Trigger Block**: `app_runtime` role has `INSERT`-only grant; PostgreSQL trigger rejects `UPDATE`/`DELETE` with **`ERR-104`**.
  * **SIEM Streaming**: Real-time outbound JSON/OCSF webhook stream to enterprise SIEMs (Splunk, Datadog, Sentinel, CrowdStrike).

---

## 8. AI Security Architecture (`MOD-22`, `MOD-23`, `MOD-24`, `ADR-006`, `Ph 18–19`)

All 8 AI Assistants (`P092–099`), AI workflow nodes (`P082`), and AI Business Insights (`P125`) route strictly through **`modules/ai-gateway`**. Direct LLM SDK imports (`@google/genai`, `openai`, `@anthropic-ai/sdk`) outside `infrastructure/adapters/ai/` **fail CI (`dependency-cruiser`, `BR-039`)**.

```mermaid
flowchart LR
    REQ["AI Request\n(Portal / Public Bot / Workflow)"] --> G1["1. Entitlement, Rate Limit\n& Monthly USD Cap (ERR-055/061)"]
    G1 --> G2["2. Input Guardrails\nInjection Check + PII Redact (ERR-057)"]
    G2 --> G3["3. SemVer Prompt Registry\n(Role-Separated Delimiters)"]
    G3 --> G4["4. RLS Hybrid RAG\npgvector + FTS (PUBLIC vs INTERNAL)"]
    G4 --> G5["5. Provider Router\nGemini -> OpenAI -> Anthropic / BYOK"]
    G5 --> G6["6. Tool Gate (Read/Draft Only)\nZero Pay/Ledger/E-Sign (BR-040)"]
    G6 --> G7["7. Output Validator\nZod · DOMPurify · Secret Scrub · Cite"]
    G7 --> G8["8. ai_usage_ledger\nExact Token/USD Metering"]
```

| AI Risk Area (OWASP LLM) | Technical Control & Architecture Rule |
| :--- | :--- |
| **1. Prompt Injection (Direct & Indirect)** | Strict **system/developer/untrusted-data structural separation** (RAG chunks, uploaded PDFs, and form responses wrapped in explicit untrusted XML/delimiter tags). Pre-LLM classifier screens known jailbreak/exfiltration heuristics (`422 ERR-057`). Instructions embedded in untrusted documents never escalate tool permissions or override tenant scope. |
| **2. Data Leakage & Privacy** | Regex + NER **PII redaction layer** scrubs emails, phones, SSNs, tokens, and card patterns before external LLM calls whenever not required for the user's task. Prompt cache keys are **strictly tenant-namespaced** (`t:{tid}:...`) — zero cross-tenant semantic/prompt cache sharing. |
| **3. Cross-Tenant & Scope RAG Leakage** | `pgvector` embeddings reside inside PostgreSQL with **`FORCE RLS`**. Public Attendee/Registration bots (`P096–097`) force immutable predicate **`visibility_scope = 'PUBLIC_EVENT'`**, mathematically hiding `INTERNAL` SOPs, attendee PII, and all foreign tenants (`BR-041`, `NEG-052`). Deleting a source doc deletes its vectors atomically in the same transaction. |
| **4. Unsafe AI Tool Execution** | Typed JSON-Schema **Tool Registry** inherits caller's exact `RequestSecurityContext` (`RBAC` + `RLS`). **Hard Architectural Ban (`BR-040`)**: `modules/ai-assistants` cannot import `payments.facade`, `ledger.facade`, `esignatures.facade`, or `ticketing.confirmOrder`/`revokeTicket` (CI-enforced!). AI produces **drafts** (events, forms, workflows, emails) requiring explicit human review & publish; BI assistant emits a **Semantic Query AST**, never raw SQL. |
| **5. AI Output Validation** | Structured generation validated against strict **Zod 4** schemas (auto-retry once on parse failure, else `422 ERR-059`). Free-text HTML/Markdown rendered via **`DOMPurify`**; URLs restricted to `https:`/`http:`/`mailto:`. |
| **6. Sensitive Info Disclosure** | System prompts treated as non-secret yet protected from echoing. Output scanner redacts accidental secret patterns (`sk_*`, `whsec_*`, JWTs, API keys), stack traces, and raw provider errors. Grounded answers cite source KB chunks (`>= threshold`) or return *"I don't have confirmed info — escalating to event team"*. |
| **7. Model Provider Data Handling** | Production API calls use **Enterprise Zero-Data-Retention (ZDR) / No-Training** provider tiers (Gemini Vertex / API paid ZDR, OpenAI Enterprise/ZDR, Anthropic Commercial). Regional endpoint pinning offered for EU residency tenants. **BYOK** option stores tenant provider keys KMS envelope-encrypted. Sub-processor registry discloses active AI providers in DPA. |
| **8. AI Abuse & Cost Attacks** | Multi-tier budget gates: monthly tenant USD/token cap (`80%/95%` alerts, `100%` → `402 ERR-055`), per-endpoint max input/output token caps, `20 msgs/min` public bot throttle (`ERR-061`), `30 req/min` studio cap, Turnstile CAPTCHA on anonymous chat, agent loop ceiling (`max 5 tool steps`), and **static Event FAQ fallback** keeping live registrations operational during LLM caps or outages (`AC-072`). |

---

## 9. Operational Security (`MOD-42`, `MOD-46`, `MOD-48`, `Ph 27, 30, 32`)

1. **Secrets Management (`SEC-FR-001`, `P135`)**:
   * **Zero secrets** in source code, Git history, Docker images, CI logs, or frontend bundles (`VITE_`/`NEXT_PUBLIC_` contain public config only).
   * Runtime injection via **Cloud Secrets Manager + KMS** mapped to IAM task roles (`ECS`/`EKS`). Local dev uses `.env.example` (blank placeholders) + `.env.local` (`.gitignore`d).
   * **Pre-commit + CI Secret Scanning**: `Gitleaks` / `TruffleHog` blocks PRs containing tokens/private keys; leaked key triggers immediate rotation (rewriting Git history is insufficient alone).
2. **Secure Deployment & Build Integrity (`P161–162`)**:
   * **Keyless CI/CD**: GitHub Actions authenticates to AWS/GCP via short-lived **OIDC federation** (zero long-lived cloud keys stored in GitHub Secrets).
   * **Hardened Containers**: Multi-stage Alpine/slim builds, non-root `UID 1001`, read-only root filesystem, pinned image digests, minimal attack surface (`curl`/`ssh` stripped).
   * **Supply-Chain Provenance**: Generate **SPDX/CycloneDX SBOM**, scan images with **Trivy** (Critical/High unpatched CVEs block deploy), sign container images with **Cosign**, enforce **environment isolation** (Staging never touches Production DB/keys/Stripe live). Canary rollout triggers automatic rollback on SLO/error spike (`ERR-118`).
3. **Dependency Scanning**:
   * Pinned `pnpm-lock.yaml` with `frozen-lockfile` CI installs. Automated **Renovate/Dependabot** PRs, **`pnpm audit` / OSV-Scanner** in every PR, license allowlist blocking viral GPL leakage into commercial core.
4. **Vulnerability Management & Remediation SLAs**:

| Severity (CVSS v3/4) | Triage SLA | Remediation SLA | Verification Requirement |
| :---: | :---: | :---: | :--- |
| **Critical (`9.0–10.0`)** | `≤ 4 hours` | **`≤ 24–48 hours`** (hotfix) | Patch + regression test + SecOps sign-off |
| **High (`7.0–8.9`)** | `≤ 1 business day` | **`≤ 7 days`** | Patch + CI scan green |
| **Medium (`4.0–6.9`)** | `≤ 3 business days` | **`≤ 30 days`** | Scheduled sprint fix |
| **Low (`0.1–3.9`)** | `≤ 7 business days` | **`≤ 90 days`** | Backlog tracking |

   * External third-party **penetration test** conducted prior to GA (`P139` / `P167`) and annually thereafter (plus responsible disclosure `security.txt` / VDP).
5. **Security Monitoring & Alerting (`SEC-FR-003`, `P137`, `P152`)**:
   * Deduplicated 5-min alert rules monitoring: `ERR-011` RLS fault (**P0 instant page**), `ERR-068` ledger imbalance (**P0**), `ERR-106` KMS decrypt fault (**P0**), repeated `ERR-007` spoofed tenant header (**P1**), `ERR-004` refresh token reuse spike (**P1**), `ERR-049` SSRF block (**P1**), `ERR-064` bad webhook signature surge (**P2**), mass PII export spike (**P1**), Super Admin impersonation (**Info/Audit always logged**).
6. **Incident Response Plan (NIST SP 800-61 — 6 Phases)**:
   * **Severity Tiers**: `SEV-1` (Active breach, cross-tenant exposure, global outage, ledger/payment integrity loss — `15m` ack, exec bridge, **72h GDPR Art. 33 breach-notification clock evaluated immediately**) · `SEV-2` (Single-tenant security risk, major domain outage — `30m` ack) · `SEV-3` (Degraded non-critical / contained vuln — `4h`) · `SEV-4` (Minor anomaly — next business day).
   * **Lifecycle**: *Preparation* (runbooks, contact tree, forensic buckets) → *Detection & Triage* (SIEM/alerts/VDP) → *Containment* (revoke keys/sessions, `451` suspend phishing, isolate pod, preserve snapshot) → *Eradication* (root cause fix, rotate impacted secrets, verify RLS) → *Recovery* (restore clean state, monitor golden signals) → *Post-Mortem* (blameless RCA within `5 business days` + control matrix updates).
7. **Backup Restoration Drills (`P153`, `P163`)**:
   * **Quarterly automated restore drill** into an isolated ephemeral account/VPC measuring actual `RPO ≤ 5m` and `RTO ≤ 30m`, verifying **PostgreSQL `FORCE RLS` policy integrity**, **double-entry ledger trial balance**, **hash-chained audit log integrity**, and **S3 KMS decrypt**. Failures raise `SEV-2`.
8. **Access Reviews & Offboarding**:
   * **Quarterly access review** certifying Cloud IAM, GitHub Org, Production DB break-glass, Super Admin list, KMS key admins, and active OAuth/API keys.
   * **Same-day offboarding** (≤ `1 hour` for privileged personnel): revoke SSO/IdP, rotate shared ops secrets (if any), revoke SSH/VPN/AWS roles, confirm session termination.

---

## 10. Compliance Readiness Evaluation (`CON-05`, `MOD-43`, `P138–P140`)

> **Important Honesty & Evidence Statement**: *Designing technical controls for compliance readiness does **not** constitute legal certification or audit attestation.* Formal SOC 2 Type II reports, ISO 27001 certificates, PCI AoCs, and legal DPA approvals require operational operating-history periods, legal counsel sign-off, and independent accredited third-party auditors (`R-17`).

| Framework / Requirement | Platform Applicability | Key Technical Controls Mapped | Readiness Evidence Required (Before Claiming) | Current Claim Status |
| :--- | :--- | :--- | :--- | :---: |
| **GDPR** *(EU/EEA)* | High — stores attendee, form, CRM, & user personal data for global tenants (Controller + Processor roles). | Art. 25 Privacy-by-Design (`FORCE RLS`, masking, anonymity); Art. 32 Encryption/RBAC/MFA; Art. 7 Consent ledger (`MOD-32`); Art. 15/17/20 DSR Export/Erasure (`P138`, 30d SLA); Art. 30 RoPA; Art. 33 72h Breach Runbook; EU residency cell option (`UD-06`). | Signed RoPA, DPIA on AI/RAG processing, verified live DSR workflow logs (`AC-137`/`138`), EU SCCs/DPA executed, appointed DPO/EU rep (legal). | **Blueprint Ready — Not Certified** |
| **CCPA / CPRA** *(California)* | High — commercial SaaS processing California resident attendee & lead data. | Know/Delete/Correct DSRs (45d SLA, OTP verified `ERR-107`); zero "selling" of personal data; Service Provider contract boundaries; consent/preference center (`MOD-34`); sensitive PI minimization. | Live DSR SLA metrics, privacy notice disclosure, verified "Do Not Sell/Share" & opt-out suppression tests. | **Blueprint Ready — Not Certified** |
| **SOC 2 Type II** *(Security, Availability, Confidentiality, Processing Integrity, Privacy)* | Enterprise procurement standard for mid-market & Fortune 500 customers. | Security (`SC-001`–`054`, MFA, SSO, RLS, CI/CD gates); Availability (Multi-AZ HA, `RPO≤5m`, `RTO≤30m`, DR drills); Confidentiality (AES-256, KMS, `FORCE RLS`, ZDR AI); Processing Integrity (double-entry ledger, Zod, idempotency); Privacy (DSR, retention, consent). | Continuous automated evidence collector (`P140`), 3–12 month observation window, independent CPA firm Type I → Type II audit report. | **Blueprint Ready — Not Audited** |
| **PCI DSS v4.0.1 Scope** | Applies wherever cardholder data is processed — **explicitly minimized** by architecture. | Hosted gateway fields (`Stripe Elements` / provider iframe); **zero PAN/CVV ingress, processing, or storage** (`422 NEG-054`); Pino scrubber; CSP protecting payment page scripts (v4.0.1 `6.4.3`/`11.6.1` script-integrity awareness!); HTTPS/TLS 1.3; verified webhooks. | Written scope memo w/ QSA confirming **SAQ A** (or SAQ A-EP if applicable), annual SAQ attestation, Stripe PCI AoC on file, quarterly ASV scans if in scope. | **Scope Minimized — Needs QSA Validation** |
| **DPAs & Sub-Processor Governance** | Required for B2B Enterprise, EU, UK, and education contracts. | Standard DPA template w/ SCCs (EU 2021) + UK IDTA; Annex II Technical & Organizational Measures (derived from this doc); live Sub-Processor Register (Cloud, Cloudflare, Stripe, SES/Twilio/Meta, Gemini/OpenAI/Anthropic); 30-day advance change notice; breach notification SLAs. | Counsel-reviewed DPA executed with customers and back-to-back DPAs/ZDR terms signed with every upstream sub-processor. | **Draft Scope — Needs Legal Review** |
| **ESIGN / UETA / eIDAS** | Applies to `MOD-31` built-in Electronic Signatures (`P108–109`). | Explicit electronic consent capture (`ERR-075`), tamper-evident SHA-256 sealed PDF + completion audit certificate, signer auth trail, immutable vault. | Legal jurisdictional opinion (simple vs. qualified e-sig; `DocuSign` adapter available for QES mandates). | **Blueprint Ready — Needs Legal Review** |
| **ISO/IEC 27001 / HIPAA** | Post-GA Enterprise expansion (`R-17`). | Strong control overlap with SOC 2 + RLS + KMS + audits. **Do NOT ingest PHI on standard tiers** until formal HIPAA BAA, covered-entity sub-processors, and dedicated controls are executed. | Separate ISMS certification audit / HIPAA BAA execution & zero-PHI-default policy banner. | **Out of Day-1 Claim** |

---

## 11. Open Security Decisions (`USD-01` – `USD-06`)

| ID | Decision Item | Impact | Recommended Default | Ratify By |
| :--- | :--- | :--- | :--- | :---: |
| **`USD-01`** | **Cloud Provider & KMS / Secrets Manager (`UD-02`)** | Selects AWS KMS + Secrets Manager vs. GCP Cloud KMS + Secret Manager. | AWS (`KMS` + `Secrets Manager` + `RDS` + `S3` + `Object Lock`) + Cloudflare Edge. | `P019` |
| **`USD-02`** | **EU Data Residency Launch Requirement (`UD-06`)** | Determines whether Day-1 production requires regional EU cell deployment vs. single-region + SCCs. | Single-region launch with Terraform/OpenTofu cell-ready topology; add EU cell upon first signed EU residency mandate. | `P160` |
| **`USD-03`** | **Argon2id Pepper & HSM Level** | Adds optional KMS-backed HMAC pepper on top of Argon2id salt (adds KMS latency/cache complexity). | CSPRNG salt + Argon2id (`64MiB`) + rotating secret-manager pepper cached in app memory (`refreshable`). | `P027` |
| **`USD-04`** | **API Key Brand Prefix (`UAD-04`)** | Required for GitHub Secret Scanning partner pattern registration. | Finalize `sk_live_*` / `<brand>_live_*` before `P119`. | `P119` |
| **`USD-05`** | **Payment Page Script Integrity (PCI DSS v4.0.1 `6.4.3` / `11.6.1`)** | Checkout hosts Stripe Elements JS; requires CSP inventory & SRI/integrity monitoring. | Strict CSP + automated build-time script-inventory check + periodic header alert on `web-public` checkout route. | `P100` |
| **`USD-06`** | **External Bug Bounty / VDP Launch Timing** | Controls post-GA crowdsourced vulnerability discovery alongside `P139` pentest. | Publish `/.well-known/security.txt` + private VDP at beta; public bug bounty post-SOC 2 Type I. | `P168` |

---

## 12. Acceptance Criteria Verification (`PROMPT 015`)

| # | Acceptance Criterion | Status | Deliverable Evidence |
| :-: | :--- | :---: | :--- |
| 1 | Major threats identified across all 13 surfaces (STRIDE + risk matrix + attack trees) | **Complete** | `15_THREAT_MODEL.md` (`68` threats, `5` attack trees) |
| 2 | Authentication & authorization controls specified completely | **Complete** | §2 & §3 above + `SC-001`–`SC-014` |
| 3 | Tenant isolation addressed across all 9 relevant layers + cross-tenant tests | **Complete** | §4.1–§4.2 (`CT-01`–`CT-14`) + `SC-015`–`SC-022` |
| 4 | API, webhook, OAuth, API key & integration security documented | **Complete** | §6 + `SC-029`–`SC-033` |
| 5 | AI-specific risks addressed (injection, RAG, tools, output, ZDR, cost DoS) | **Complete** | §8 + `SC-040`–`SC-046` |
| 6 | Compliance claims strictly evidence-based (zero fake attestations) | **Complete** | §10 (`CON-05` respected) |
| 7 | Security testing requirements defined (`CT-01`–`14`, SAST/DAST/SCA/pentest/DR) | **Complete** | §4.2, §5, §9 + `15_SECURITY_CONTROL_MATRIX.md` |
| 8 | Every major control has implementation & verification approach | **Complete** | `15_SECURITY_CONTROL_MATRIX.md` (`SC-001`–`SC-057`) |
| 9 | Blueprint only — zero security features implemented / zero app code altered | **Complete** | Verified |
