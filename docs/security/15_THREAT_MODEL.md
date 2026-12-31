# PROMPT 015 — Threat Model (`STRIDE` + Risk Matrix)

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-015-THREAT-MODEL` |
| **Prompt Number** | `PROMPT 015` *(Companion Deliverable to [`15_SECURITY_ARCHITECTURE.md`](./15_SECURITY_ARCHITECTURE.md))* |
| **Prompt Title** | Security Architecture and Technical Controls — Threat Model |
| **Phase** | Phase 03/04 Transition — Security Architecture Blueprint *(Reconciled from roadmap placeholder "Design System")* |
| **Authoring Role** | SaaS Security Architect, Application Security Engineer & Enterprise Security Reviewer |
| **Document Version** | `1.0.0` (Design-Time Threat Model Blueprint) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 006` (`DOC-006-PRD`), `PROMPT 011` (`DOC-011` + `ADR-001`–`013`), `PROMPT 012` (`DOC-012`), `PROMPT 013` (`DOC-013`), `PROMPT 014` (`DOC-014` + `14_API_ERROR_STANDARDS.md`) |
| **Companion Deliverables** | [`15_SECURITY_ARCHITECTURE.md`](./15_SECURITY_ARCHITECTURE.md), [`15_SECURITY_CONTROL_MATRIX.md`](./15_SECURITY_CONTROL_MATRIX.md) |
| **Downstream Consumers** | `P019–P025` (Infra & Schema/RLS), `P026–P040` (Auth/Tenancy/Org), `P041–P134` (All Domains), `P135–P140` (Security/Compliance), `P139` (Penetration Testing), `P157` (RLS/RBAC Test Suite), `P167` (Independent Security Audit) |
| **Implementation Status** | **BLUEPRINT SPECIFICATION ONLY — `0` security controls implemented in code; zero application files modified** |
| **Status** | Completed — Awaiting User Approval |

---

## 1. Threat Modeling Methodology

This threat model applies **STRIDE-per-Element** combined with a **5×5 Qualitative Risk Matrix** (`Likelihood × Impact`), aligned with **NIST SP 800-30**, **OWASP Top 10 (2025/2026)**, **OWASP API Security Top 10**, and **OWASP Top 10 for LLM Applications**.

### 1.1 STRIDE Categories

| Code | Category | Security Property Violated | Typical SaaS Attack Pattern |
| :---: | :--- | :--- | :--- |
| **`S`** | **Spoofing** | Authentication | Forged JWT, hijacked session, credential stuffing, spoofed webhook or DNS domain, spoofed `X-Tenant-Id` |
| **`T`** | **Tampering** | Integrity | Price/promo manipulation, SQLi, JSON mass-assignment, workflow DAG injection, audit-log alteration, QR replay |
| **`R`** | **Repudiation** | Non-Repudiation | Missing audit trail for refund/role change/impersonation, unsigned e-sign consent, deleted billing history |
| **`I`** | **Information Disclosure** | Confidentiality | Cross-tenant RLS bypass, IDOR/BOLA, RAG vector leak, PII leakage in logs/exports, secret exposure, quiz key leak |
| **`D`** | **Denial of Service** | Availability | Flash-sale bot flood, LLM token-drain wallet attack, ReDoS/JSON bomb, PDF render OOM, noisy-neighbor queue starvation |
| **`E`** | **Elevation of Privilege** | Authorization | Custom role escalation, self-approval, SSRF to cloud metadata IAM, stored XSS to admin session, tenant→Super Admin pivot |

### 1.2 Risk Scoring Rubric (`Score = Likelihood × Impact`)

* **Likelihood (`1–5`)**: `1` Rare (requires privileged insider + chained flaws) · `2` Unlikely · `3` Possible (known class, moderate skill) · `4` Likely (automated scanners/opportunistic) · `5` Almost Certain (commodity exploit / exposed public surface).
* **Impact (`1–5`)**: `1` Negligible · `2` Minor (single-user UX issue) · `3` Moderate (single-tenant data/availability impact) · `4` Major (financial loss, multi-user PII leak, regulatory reportable) · `5` Catastrophic (cross-tenant breach, platform takeover, ledger corruption, PCI exposure).
* **Risk Tiers**: **`20–25` Critical** · **`12–19` High** · **`6–11` Medium** · **`1–5` Low**.
* **Residual Risk Target**: Every **Critical** and **High** threat **must** drop to **Medium (≤8)** or **Low (≤5)** once its mapped controls in [`15_SECURITY_CONTROL_MATRIX.md`](./15_SECURITY_CONTROL_MATRIX.md) are implemented and verified prior to GA (`Gate 4` / `P167`).

---

## 2. System Trust Boundaries & Data Flow Diagram

```mermaid
flowchart TB
    subgraph TB0["TB-0: Untrusted External Zone (Internet)"]
        ANON["Anonymous Visitors\n(Forms, Sites, Checkout, Polls)"]
        ATT["Attendees / Staff PWA\n(Mobile + Offline IndexedDB)"]
        USER["Org Users & Developers\n(Browser / SDK / API Key)"]
        EXT["3rd-Party Providers\n(Stripe, Twilio, IdP, LLM, Connectors)"]
        SADM["Platform Super Admin\n(Dedicated Hardware MFA + VPN)"]
    end

    subgraph TB1["TB-1: Edge Security Perimeter (Cloudflare)"]
        EDGE["CDN · WAF · Turnstile CAPTCHA\nTLS 1.3 · Custom Hostname ACME\nL7 Bot & Rate Limit"]
    end

    subgraph TB2["TB-2: Application Compute VPC (Private Subnets)"]
        WEB["web-public / web-portal /\nweb-pwa (Next.js 16)"]
        API["api-core (NestJS 12 / Fastify 5)\nAuth · Tenant · RBAC · Zod · PAN Guard"]
        ADMIN["admin-api (Isolated Origin)\nSuper Admin Only"]
        WKR["worker-* Fleet (BullMQ 6)\nCritical · Workflows · Rendering · Campaigns · Batch"]
        AIGW["modules/ai-gateway\nGuardrails · PII Redact · Tool Gate · Meter"]
        SSRF["SSRF Egress Guard\n(Blocks RFC1918 / IMDS)"]
    end

    subgraph TB3["TB-3: Data, Secrets & Storage Tier (Isolated Subnets)"]
        PG["PostgreSQL 18 + PgBouncer\nFORCE RLS · pgvector · Append-Only Audits"]
        REDIS["Dual Redis 8 Pools\nredis-cache (t:{tid}:) | redis-queue (AOF)"]
        S3["3-Bucket S3/R2\nQuarantine -> ClamAV -> Private / Public CDN"]
        KMS["Cloud KMS & Secrets Manager\nEnvelope Encryption (KEK/DEK)"]
    end

    ANON & ATT & USER --> EDGE
    SADM --> EDGE
    EXT -->|"/hooks/v1 (Raw HMAC)"| EDGE
    EDGE --> WEB & API & ADMIN
    WEB --> API
    API --> AIGW --> SSRF --> EXT
    API --> PG & REDIS & S3 & KMS
    ADMIN --> PG & KMS
    API -->|"Transactional Outbox"| PG
    WKR --> PG & REDIS & S3 & KMS & SSRF
    SSRF -->|"Webhooks / HTTP Nodes"| EXT
```

### Trust Boundary Inventory

| Boundary | Transition | Primary Security Requirement |
| :---: | :--- | :--- |
| **`TB-0 → TB-1`** | Public Internet → Edge CDN/WAF | TLS 1.3 termination, DDoS/bot mitigation, custom-domain TLS, strict request sizing, edge rate limits. |
| **`TB-1 → TB-2`** | Edge → Web/API/Admin Pods | Cryptographic auth (JWT/API key/HMAC), origin isolation (`/admin/v1`), zero trust of spoofed client headers. |
| **`TB-2 ↔ TB-2`** | API ↔ AI Gateway ↔ Workers | Canonical Outbox envelope with verified `tenantId`, `hopDepth ≤ 5`, zero direct AI SDK imports (`BR-039`). |
| **`TB-2 → TB-3`** | App Compute → DB/Redis/S3/KMS | `FORCE RLS` via `SET LOCAL`, `NOBYPASSRLS` role, `t:{tid}:` Redis prefixes, S3 quarantine + IAM scoping, KMS envelope decrypt. |
| **`TB-2 → TB-0`** | Outbound Webhooks / Connectors / PDF / AI | SSRF DNS/IP egress guard, redirect blocking, encrypted OAuth tokens, HMAC signing, ZDR LLM provider contracts. |
| **`TB-2 → Device`** | API → Offline Staff PWA (`IndexedDB`) | Event-pinned device token, Web Crypto `AES-GCM` local encryption, remote kill-switch wipe (`ERR-098`). |

---

## 3. Comprehensive Threat Catalog by Domain (All 13 Required Surfaces)

### 3.1 User Accounts (`MOD-01`, `MOD-02`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-USR-01`** | `S` | **Credential stuffing & brute-force login** against user accounts via leaked password lists. | 5 | 4 | **20 (Crit)** | `SC-001`, `SC-005`, `SC-006` (Argon2id, HIBP screening, Redis throttle, 5-fail lockout, Turnstile) | Low (4) |
| **`TM-USR-02`** | `S` | **Session hijacking or refresh-token replay** via XSS (`localStorage` theft) or intercepted cookies. | 3 | 5 | **15 (High)** | `SC-002`, `SC-004`, `SC-008` (Memory-only JWT, `HttpOnly` cookie, `family_id` replay kill) | Low (4) |
| **`TM-USR-03`** | `S`/`E` | **MFA bypass or downgrade** during login, password reset, or SSO linking. | 3 | 5 | **15 (High)** | `SC-003`, `SC-004` (Single-use MFA challenge JWT, WebAuthn/TOTP, reset revokes sessions, verified-email link rule) | Low (4) |
| **`TM-USR-04`** | `I` | **Account enumeration** via distinct error text/timing on login, signup, or password reset. | 4 | 2 | **8 (Med)** | `SC-005` (Uniform `ERR-001`, constant-time hash pad, uniform `202` reset) | Low (2) |
| **`TM-USR-05`** | `S`/`I` | **Account takeover via OAuth linking confusion** (attacker registers unverified email, links victim Google/SSO). | 3 | 4 | **12 (High)** | `SC-003`, `SC-029` (PKCE `S256`, CSRF `state`, require verified IdP email before auto-link `NEG-004`) | Low (3) |
| **`TM-USR-06`** | `R` | **Repudiation of login, MFA removal, or password change** during forensic investigation. | 3 | 3 | **9 (Med)** | `SC-009`, `SC-038` (Immutable `auth_audit_logs` + email security alerts on MFA/password change) | Low (2) |
| **`TM-USR-07`** | `T` | **Password-reset token guessing or reuse** after password update. | 2 | 5 | **10 (Med)** | `SC-004` (256-bit CSPRNG, SHA-256 hashed, 30m TTL, single-use, invalidates prior tokens) | Low (2) |

### 3.2 Organizations (`MOD-04`, `MOD-05`, `MOD-06`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-ORG-01`** | `E` | **Privilege escalation via Custom Role composer** (Admin grants themselves permissions they don't hold). | 3 | 5 | **15 (High)** | `SC-011`, `SC-013` (Permission ceiling check `BR-009` / `ERR-013`, server-side validation) | Low (3) |
| **`TM-ORG-02`** | `T`/`D` | **Orphaned organization / denial of governance** via concurrent deletion of the last Owner. | 2 | 4 | **8 (Med)** | `SC-013` (Atomic row lock enforcing last-Owner invariant `BR-008` / `ERR-012`) | Low (2) |
| **`TM-ORG-03`** | `S`/`E` | **Expired, leaked, or forwarded team invitation replay** granting unauthorized workspace access. | 3 | 4 | **12 (High)** | `SC-010`, `SC-012` (Hashed 7d token, email-match binding, revocable, `410 ERR-014`) | Low (3) |
| **`TM-ORG-04`** | `E` | **Lateral movement across sibling Departments or Workspaces** inside an agency/university tenant. | 3 | 4 | **12 (High)** | `SC-012`, `SC-017` (`WORKSPACE-RLS`, membership check, zero wildcard workspace grants) | Low (3) |
| **`TM-ORG-05`** | `I`/`E` | **Stale resource-ACL or departed employee access** after role downgrade or offboarding. | 3 | 4 | **12 (High)** | `SC-008`, `SC-011`, `SC-012` (≤1s Redis RBAC bust, orphan ACL purge event, session kill) | Low (3) |
| **`TM-ORG-06`** | `T` | **Department hierarchy cycle / infinite recursion DoS** via reparenting API. | 2 | 3 | **6 (Med)** | `SC-027` (Server depth `≤3` & cycle check `ERR-016`) | Low (2) |

### 3.3 Tenant Data (`MOD-03`, `MOD-17`, `MOD-38`, `MOD-39`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-TEN-01`** | `I`/`T` | **Cross-tenant DB leak via PgBouncer connection reuse** (stale session variable persists across requests). | 3 | 5 | **15 (High)** | `SC-015`, `SC-016` (`FORCE RLS`, `SET LOCAL` txn-scoped `set_config(..., true)`, `NOBYPASSRLS` role, `P157`) | Low (3) |
| **`TM-TEN-02`** | `S`/`I` | **Tenant spoofing via client headers/body** (`X-Tenant-Id`, `req.body.tenantId`, foreign UUID query). | 4 | 5 | **20 (Crit)** | `SC-015`, `SC-017` (JWT/key/domain-bound resolution, reject mismatched header `403 ERR-007`, CI static lint) | Low (4) |
| **`TM-TEN-03`** | `I` | **Developer forgets RLS policy on new PostgreSQL table** during feature delivery. | 4 | 5 | **20 (Crit)** | `SC-016`, `SC-054` (CI migration RLS linter `ERR-117` blocks deploy; default-deny `FORCE RLS`) | Low (3) |
| **`TM-TEN-04`** | `I` | **Cross-tenant cache, search, or analytics leakage** via unprefixed Redis key or missing filter clause. | 3 | 5 | **15 (High)** | `SC-019`, `SC-021`, `SC-022` (`t:{tid}:` Redis wrapper, RLS FTS / OpenSearch mandatory tenant filter, Semantic BI AST) | Low (3) |
| **`TM-TEN-05`** | `I` | **Background worker executes job without tenant context** (missing/corrupted BullMQ payload). | 3 | 5 | **15 (High)** | `SC-020` (Strict UUID validator interceptor, missing `tenantId` → DLQ `ERR-011`, `withTenantContext`) | Low (3) |
| **`TM-TEN-06`** | `I` | **Cross-tenant S3 object access** via predictable path or leaked long-lived URL. | 3 | 5 | **15 (High)** | `SC-018` (`tenants/{tid}/` prefix, UUID keys, server ACL check, `≤5m` signed GET on `files.<domain>`) | Low (3) |
| **`TM-TEN-07`** | `D` | **Noisy-neighbor resource exhaustion** (one tenant floods queues/DB/API degrading others). | 4 | 3 | **12 (High)** | `SC-020`, `SC-028` (Per-tenant BullMQ concurrency semaphores, sliding-window rate limits, `statement_timeout=5s`) | Low (4) |

### 3.4 Events (`MOD-07`, `MOD-08`, `MOD-09`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-EVT-01`** | `I` | **Unpublished/DRAFT event data exposure** via public API slug guessing or draft preview token sharing. | 3 | 3 | **9 (Med)** | `SC-017`, `SC-027` (Public DTO allowlist filters `status='PUBLISHED'`; signed expiring preview tokens) | Low (2) |
| **`TM-EVT-02`** | `T` | **Stored XSS in Event Website Builder blocks / descriptions / rich HTML embeds**. | 4 | 4 | **16 (High)** | `SC-024`, `SC-027` (Server & client DOMPurify sanitize, reject unsafe script `ERR-046`, strict CSP) | Low (4) |
| **`TM-EVT-03`** | `S`/`T` | **Custom domain hijacking / subdomain takeover** claiming another tenant's hostname. | 3 | 4 | **12 (High)** | `SC-027`, `SC-033` (Mandatory DNS TXT ownership proof, `GLOBAL UNIQUE` active hostname `ERR-044`, re-verify sweep) | Low (3) |
| **`TM-EVT-04`** | `T`/`R` | **Malicious deletion of event with paid ticket orders** destroying financial/audit linkage. | 2 | 4 | **8 (Med)** | `SC-037` (Hard delete guard `BR-012` / `ERR-019` forces archive; append-only ledger) | Low (2) |

### 3.5 Public Forms (`MOD-14`, `MOD-15`, `MOD-16`, `MOD-18`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-FRM-01`** | `T` | **Client-side formula, conditional logic, or price tampering** submitting forged calculated fields. | 4 | 4 | **16 (High)** | `SC-027` (Shared `@repo/form-engine` re-executes 100% validation & formulas server-side; overwrites client totals `BR-017`) | Low (3) |
| **`TM-FRM-02`** | `T`/`I` | **Mass-assignment injection** injecting hidden fields (`status`, `tenantId`, `isPaid`, `score`). | 4 | 4 | **16 (High)** | `SC-027`, `SC-032` (Zod `.strict()` strips unknown fields; explicit DTO allowlist) | Low (3) |
| **`TM-FRM-03`** | `D` | **Automated bot spam, submission quota drain, & phishing form hosting** abusing public forms. | 5 | 4 | **20 (Crit)** | `SC-028`, `SC-047` (Turnstile CAPTCHA, honeypot, rate limits, anti-phishing heuristics, instant `451 ERR-113` takedown) | Med (6) |
| **`TM-FRM-04`** | `I` | **Quiz answer-key leakage or anonymous survey deanonymization** via public API payload inspection. | 3 | 4 | **12 (High)** | `SC-032`, `SC-035` (Dedicated Public DTO strips `quiz_keys`; anonymous mode sets `IP`/`user_id`/`contact_id = NULL`) | Low (2) |
| **`TM-FRM-05`** | `D` | **ReDoS or formula infinite-loop DoS** via attacker-crafted regex or circular conditional rules. | 3 | 3 | **9 (Med)** | `SC-027` (Safe regex validation/length caps, Kahn DAG cycle check `ERR-021`, zero `eval()`/`new Function()`) | Low (2) |
| **`TM-FRM-06`** | `T` | **JSONB query injection / SQLi** via dynamic submission filter or search operators. | 3 | 5 | **15 (High)** | `SC-023` (Parameterized Prisma queries, strict filter operator allowlist, max 5 predicates) | Low (3) |

### 3.6 Registrations & Ticketing (`MOD-10`, `MOD-11`, `MOD-12`, `MOD-13`, `MOD-41`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-REG-01`** | `T`/`D` | **Overselling race condition / flash-sale hoarding** exhausting capacity without payment. | 4 | 4 | **16 (High)** | `SC-028`, `SC-032` (`CHECK (sold+held<=cap)` + sorted `FOR UPDATE`, 15m hold expiry, Turnstile, virtual waiting room) | Low (3) |
| **`TM-REG-02`** | `T` | **Promo code abuse / stacking / concurrent last-use bypass** lowering order total unfairly. | 4 | 4 | **16 (High)** | `SC-032` (Atomic row lock on `promo_codes`, server-authoritative minor-unit `@repo/pricing-math`) | Low (3) |
| **`TM-REG-03`** | `S`/`T` | **Forged, duplicated, or transferred-ticket QR code reuse** at venue check-in gates. | 4 | 4 | **16 (High)** | `SC-034`, `SC-037` (Ed25519/HMAC signed QR with `token_version`, transfer revokes old QR, append-only `checkin_logs`) | Low (4) |
| **`TM-REG-04`** | `I` | **Lost/stolen Staff Check-In PWA tablet** leaking attendee roster from offline IndexedDB. | 3 | 4 | **12 (High)** | `SC-034`, `SC-008` (Event-pinned token, Web Crypto `AES-GCM` encrypted IndexedDB, remote revoke `ERR-098` triggers wipe) | Low (3) |
| **`TM-REG-05`** | `I` | **Public QR verification endpoint exposes attendee PII** (email/phone) to casual scanners. | 3 | 3 | **9 (Med)** | `SC-032`, `SC-035` (Public verify returns valid/tier/initial only; zero email/phone/address) | Low (2) |

### 3.7 Payments & Ledger (`MOD-25`, `MOD-26`, `MOD-27`, `MOD-28`, `MOD-29`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-PAY-01`** | `I`/`T` | **Raw PAN/CVV inadvertently submitted, processed, or logged** triggering full PCI DSS Level 1 scope. | 3 | 5 | **15 (High)** | `SC-032`, `SC-035`, `SC-057` (Hosted Elements only, global PAN/CVV reject `422 NEG-054`, Pino log scrubber) | Low (3) |
| **`TM-PAY-02`** | `S`/`T` | **Forged or replayed payment webhook** marking unpaid orders as `CONFIRMED` or double-refunding. | 4 | 5 | **20 (Crit)** | `SC-030`, `SC-031` (Raw-body HMAC verify `ERR-064`, `±300s` window, `UNIQUE (provider, event_id)` dedupe) | Low (3) |
| **`TM-PAY-03`** | `T` | **Double-charge, double-refund, or refund-exceeds-captured** via concurrent API requests. | 3 | 5 | **15 (High)** | `SC-031`, `SC-032` (`Idempotency-Key` w/ payload SHA-256, `FOR UPDATE` balance check `ERR-066`) | Low (3) |
| **`TM-PAY-04`** | `T`/`R` | **Ledger tampering or unbalanced journal entries** corrupting tenant/SaaS financial truth. | 2 | 5 | **10 (Med)** | `SC-037`, `SC-038` (DB trigger enforces `SUM(debit)==SUM(credit)` `ERR-068`, append-only immutable invoices/journals) | Low (2) |
| **`TM-PAY-05`** | `E` | **Unauthorized tenant user accesses Billing Portal, downgrades plan, or issues refunds**. | 3 | 4 | **12 (High)** | `SC-011`, `SC-013` (Explicit `ticket:order:refund` / `billing:portal:manage`, `403 ERR-103`, optional approval step) | Low (3) |

### 3.8 File Uploads & Documents (`MOD-17`, `MOD-30`, `MOD-31`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-FIL-01`** | `T`/`E` | **Malware / ransomware uploaded** via public form attachment and downloaded by organizer staff. | 4 | 5 | **20 (Crit)** | `SC-025`, `SC-018` (Quarantine bucket → magic-byte check → ClamAV scan → clean promotion only) | Low (4) |
| **`TM-FIL-02`** | `T`/`E` | **Stored XSS via uploaded SVG / HTML / spoofed MIME** executed in portal origin. | 4 | 4 | **16 (High)** | `SC-024`, `SC-025` (SVG sanitize, cookie-less `files.<domain>`, `Content-Disposition: attachment`, `nosniff`) | Low (3) |
| **`TM-FIL-03`** | `T`/`I` | **Path traversal or zip-bomb DoS** using crafted filenames (`../../etc/passwd`) or oversized archives. | 3 | 4 | **12 (High)** | `SC-026`, `SC-025` (UUID object keys only; `path.resolve` + `path.sep` check on temp files; strict byte/quota caps) | Low (2) |
| **`TM-FIL-04`** | `T` | **SSRF inside Headless Chromium PDF/Badge rendering** via `<img src="http://169.254.169.254/...">` or `file://`. | 3 | 5 | **15 (High)** | `SC-024`, `SC-051` (Network-isolated `worker-rendering` pod, Playwright request interceptor + SSRF guard `ERR-073`) | Low (3) |
| **`TM-FIL-05`** | `R`/`T` | **Tampering with signed e-sign contract/waiver** after signature completion. | 2 | 5 | **10 (Med)** | `SC-034`, `SC-038` (SHA-256 tamper-evident seal + completion audit certificate + optional S3 Object Lock WORM) | Low (2) |

### 3.9 AI Services (`MOD-22`, `MOD-23`, `MOD-24`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-AI-01`** | `T`/`E` | **Direct or indirect prompt injection** (via uploaded PDF, form submission, or chat) hijacking assistant instructions or exfiltrating system prompt/secrets. | 5 | 4 | **20 (Crit)** | `SC-040`, `SC-044` (Delimiter isolation, input guardrail `ERR-057`, least-privilege tools, output secret scanner) | Med (6) |
| **`TM-AI-02`** | `I` | **Cross-tenant or `INTERNAL`-to-`PUBLIC` RAG vector leakage** via Attendee Support Bot. | 3 | 5 | **15 (High)** | `SC-042` (`pgvector` `FORCE RLS` + mandatory `visibility_scope='PUBLIC_EVENT'` filter `BR-041` / `NEG-052`) | Low (3) |
| **`TM-AI-03`** | `E`/`T` | **Unsafe autonomous AI tool execution** (AI issues refund, revokes ticket, alters ACL, or executes raw SQL). | 3 | 5 | **15 (High)** | `SC-043` (Hard ban on payment/ledger/e-sign/delete tools `BR-040`; read/draft-only tools; semantic BI AST only) | Low (3) |
| **`TM-AI-04`** | `I` | **Sensitive PII leaked to external LLM vendor** or retained for third-party model training. | 4 | 4 | **16 (High)** | `SC-041`, `SC-045` (Pre-LLM PII redaction, enterprise ZDR contracts, regional endpoints, BYOK KMS support) | Low (4) |
| **`TM-AI-05`** | `D` | **AI cost / wallet-drain DoS attack** exhausting tenant or platform LLM budget via rapid long prompts. | 5 | 4 | **20 (Crit)** | `SC-046` (Monthly USD/token hard cap `402 ERR-055`, max output tokens, `20 msg/m` bot cap `ERR-061`, Turnstile, FAQ fallback) | Low (4) |
| **`TM-AI-06`** | `T`/`I` | **Malicious or malformed AI output (XSS / hallucinated links / invalid JSON)** rendered in UI or saved to forms/sites. | 4 | 3 | **12 (High)** | `SC-044` (Strict Zod schema check `ERR-059`, DOMPurify on rendered HTML/markdown, URL scheme allowlist `https:`) | Low (3) |

### 3.10 APIs & Real-Time Channels (`MOD-37`, Socket.IO, SSE, `/mcp/v1`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-API-01`** | `I`/`E` | **BOLA / IDOR on `/api/v1` or `/ext/v1`** accessing another org's event, submission, or invoice by UUID. | 4 | 5 | **20 (Crit)** | `SC-017`, `SC-023` (Server-derived tenant + `FORCE RLS` + workspace ACL + uniform `404` response) | Low (3) |
| **`TM-API-02`** | `S`/`I` | **Leaked or over-scoped API key** committed to public Git repo or used from rogue IP. | 4 | 4 | **16 (High)** | `SC-029`, `SC-031` (SHA-256 hash, shown once, prefix secret scanning, CIDR allowlist `ERR-093`, scope ceiling intersection, `test`/`live` split) | Low (4) |
| **`TM-API-03`** | `I` | **Cross-tenant WebSocket room eavesdropping** or JWT leaked in WS query string logs. | 3 | 4 | **12 (High)** | `SC-019`, `SC-028` (Token in `handshake.auth` only, mandatory `t:{tid}:` room prefix + RBAC check on join, ≤2s disconnect on revoke) | Low (3) |
| **`TM-API-04`** | `D` | **API resource exhaustion** via unbounded pagination (`limit=100000`), deep JSON nesting, or slowloris. | 4 | 3 | **12 (High)** | `SC-028`, `SC-032` (Cursor `limit ≤ 100`, max body `1MB`, JSON depth `≤ 10`, timeout budget ladder) | Low (3) |
| **`TM-API-05`** | `I`/`T` | **External AI Agent via `/mcp/v1`** escapes tenant scope or invokes unauthorized mutation. | 3 | 4 | **12 (High)** | `SC-043`, `SC-029` (MCP inherits exact API key RBAC, rate limits, `FORCE RLS` `BR-100`) | Low (3) |

### 3.11 Webhooks (`MOD-36`, `MOD-20`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-WHK-01`** | `E`/`I` | **SSRF via outbound webhook URL or workflow HTTP node** probing `169.254.169.254` or internal VPC DB/Redis. | 4 | 5 | **20 (Crit)** | `SC-024`, `SC-051` (Pre-connect + redirect DNS-IP validation blocking RFC1918/loopback/link-local `ERR-049`) | Low (3) |
| **`TM-WHK-02`** | `S`/`T` | **Forged inbound webhook** triggering fake workflow run or payment status change. | 4 | 4 | **16 (High)** | `SC-030` (Raw-body HMAC-SHA256 / Ed25519 + `timingSafeEqual` + `400 ERR-064`) | Low (3) |
| **`TM-WHK-03`** | `T`/`D` | **Webhook replay attack or infinite trigger loop** (`event → webhook → inbound → event`). | 4 | 4 | **16 (High)** | `SC-031`, `SC-020` (`±300s` timestamp skew, `UNIQUE` dedupe table, `hopDepth ≤ 5` breaker `ERR-050`) | Low (3) |
| **`TM-WHK-04`** | `I` | **Over-shared PII in outbound webhook payloads** or leaked signing secrets in delivery logs. | 3 | 3 | **9 (Med)** | `SC-033`, `SC-035` (Minimal-PII event summary envelope, KMS-encrypted secrets, masked headers in 30d log) | Low (2) |

### 3.12 Integrations & Credential Vault (`MOD-35`, `MOD-01` SSO)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-INT-01`** | `I` | **Exfiltration of tenant OAuth tokens / BYOK keys / SMTP creds** from DB backup or SQL dump. | 2 | 5 | **10 (Med)** | `SC-034`, `SC-048` (KMS envelope encryption w/ per-tenant DEK & key version; zero plaintext in DB/logs) | Low (2) |
| **`TM-INT-02`** | `S`/`T` | **OAuth CSRF / Authorization Code Interception** during Marketplace app connection. | 3 | 4 | **12 (High)** | `SC-029` (PKCE `S256`, browser-bound `state` cookie `ERR-089`, exact redirect URI allowlist) | Low (3) |
| **`TM-INT-03`** | `T`/`E` | **SAML 2.0 XML signature wrapping / XXE attack** forging Enterprise SSO assertions. | 2 | 5 | **10 (Med)** | `SC-026`, `SC-003` (`@node-saml` hardened config: DTD/XXE disabled, strict audience/recipient/NotOnOrAfter, dual X.509 certs) | Low (3) |
| **`TM-INT-04`** | `T` | **Deserialization / command injection via connector payload mapping or dynamic script**. | 2 | 5 | **10 (Med)** | `SC-026` (JSON-only Zod DTOs, non-`eval` AST transforms, zero shell execution) | Low (2) |

### 3.13 Platform Administration & Supply Chain (`MOD-45`, `MOD-46`, `MOD-48`)

| Threat ID | STRIDE | Threat Description | L | I | Inherent Risk | Target Controls (`SC-*`) | Residual |
| :--- | :---: | :--- | :-: | :-: | :---: | :--- | :---: |
| **`TM-ADM-01`** | `E`/`S` | **Compromised Super Admin account or customer JWT reaching `/admin/v1/*`** enabling global tenant takeover. | 2 | 5 | **10 (Med)** | `SC-014`, `SC-003` (Isolated `admin-api.<domain>`, mandatory hardware WebAuthn MFA, VPN/IP allowlist `ERR-111`, 10m JWT) | Low (2) |
| **`TM-ADM-02`** | `R`/`I` | **Unjustified or covert tenant impersonation** by internal support engineer accessing customer PII. | 3 | 4 | **12 (High)** | `SC-014`, `SC-038` (Ticket ref `≥15 chars` `ERR-112`, `≤30m` non-renewable token, visible in target tenant's `security_audit_logs` `BR-101`) | Low (3) |
| **`TM-ADM-03`** | `T`/`R` | **Tampering with append-only audit logs** to hide unauthorized admin/security action. | 2 | 5 | **10 (Med)** | `SC-038` (DB trigger blocks `UPDATE`/`DELETE` `ERR-104`, SHA-256 hash chain, real-time SIEM stream to external vault) | Low (2) |
| **`TM-ADM-04`** | `T`/`I` | **Supply-chain compromise** (poisoned npm package, hardcoded secret in Git, unsigned container image). | 3 | 5 | **15 (High)** | `SC-048`, `SC-049`, `SC-050` (Pinned lockfile, `pnpm audit`/OSV, Trivy, Gitleaks, GitHub OIDC keyless deploy, Cosign, SBOM) | Low (4) |

---

## 4. Top 5 High-Impact Attack Tree Scenarios

### Scenario A — Cross-Tenant Data Exfiltration (Critical)
```text
Goal: Attacker in Tenant A reads Attendee PII / Submissions of Tenant B
├── [Path 1] Spoof X-Tenant-Id / body.tenantId
│   └── Blocked by: TenantContextResolver JWT-claim binding + 403 ERR-007 + CI lint
├── [Path 2] Guess UUIDv7 of Tenant B resource on /api/v1
│   └── Blocked by: PostgreSQL FORCE RLS (SET LOCAL) + uniform 404 concealment
├── [Path 3] Exploit PgBouncer pooled connection left with Tenant B context
│   └── Blocked by: Transaction-local set_config(..., true) + RESET + NOBYPASSRLS role + P157 test
├── [Path 4] Trick public AI Attendee Bot into retrieving Tenant B / INTERNAL KB chunks
│   └── Blocked by: pgvector FORCE RLS + visibility_scope='PUBLIC_EVENT' filter + NEG-052 test
└── [Path 5] Guess S3 object key or Redis cache key of Tenant B
    └── Blocked by: UUID S3 keys + IAM/ACL check + t:{tid}: Redis wrapper + ≤5m signed GET
```

### Scenario B — Unpaid Ticket Confirmation / Financial Manipulation
```text
Goal: Obtain valid QR tickets for $0 or trigger double refund
├── [Path 1] Alter totalCents/promo discount in client checkout JSON
│   └── Blocked by: Server-authoritative @repo/pricing-math recalculation
├── [Path 2] Forge POST /hooks/v1/stripe marking payment.succeeded
│   └── Blocked by: Raw-body Stripe-Signature HMAC verify (400 ERR-064)
├── [Path 3] Replay legitimate payment.succeeded webhook or race two refund POSTs
│   └── Blocked by: UNIQUE (provider, event_id) dedupe + Idempotency-Key + FOR UPDATE balance check
└── [Path 4] Race 50 concurrent checkouts on last 1 ticket / last promo use
    └── Blocked by: CHECK (sold+held<=capacity) + sorted UUID SELECT ... FOR UPDATE (0 oversells)
```

### Scenario C — Malicious File Upload → Stored XSS / Malware / SSRF
```text
Goal: Compromise organizer browser or internal VPC via public form file upload
├── [Path 1] Upload disguised HTML/SVG as image/png
│   └── Blocked by: Magic-byte verification + SVG sanitization + cookie-less files.<domain> + nosniff/attachment
├── [Path 2] Upload ransomware binary for staff download
│   └── Blocked by: Quarantine bucket -> ClamAV scan (INFECTED never promoted)
└── [Path 3] Inject file:// or 169.254.169.254 inside PDF/badge HTML template
    └── Blocked by: Network-isolated worker-rendering + SSRF egress IP/redirect blocker (ERR-073)
```

### Scenario D — Indirect Prompt Injection → Data Leak / Cost Drain
```text
Goal: Embed hidden instructions in a PDF/form entry to hijack AI assistant
├── [Path 1] Instruct AI to call refund/revoke/delete tools
│   └── Blocked by: Zero mutating financial/e-sign/delete tools registered in AI Tool Registry (BR-040)
├── [Path 2] Instruct AI to reveal system prompt, env secrets, or other attendees
│   └── Blocked by: Pre-LLM PII redaction + RLS RAG scope + delimiter isolation + output secret scanner
└── [Path 3] Flood public AI chat with 100K-token loops to spike provider bill
    └── Blocked by: 20 msgs/min cap (ERR-061) + max output tokens + USD cap (402 ERR-055) + FAQ fallback
```

### Scenario E — Privilege Escalation to Tenant Owner or Super Admin
```text
Goal: Low-privilege Analyst gains Owner or Platform Super Admin privileges
├── [Path 1] Create/edit custom role granting *:manage or pii:read_unmasked
│   └── Blocked by: Anti-escalation permission ceiling (BR-009 / 403 ERR-013)
├── [Path 2] Call /admin/v1/* using standard tenant Admin JWT
│   └── Blocked by: Isolated admin-api.<domain> + Super Admin claim + hardware MFA + IP allowlist (ERR-111)
└── [Path 3] Approve own high-value workflow request
    └── Blocked by: blockSelfApproval enforcement + quorum check (403 ERR-052)
```

---

## 5. Summary Risk Posture & Verification Gate

| Severity | Inherent Threats Count | Residual After Controls | GA Release Gate (`P139` / `P167`) |
| :---: | :---: | :---: | :--- |
| **Critical (`20–25`)** | **`10`** (`TM-USR-01`, `TM-TEN-02`, `TM-TEN-03`, `TM-FRM-03`, `TM-PAY-02`, `TM-FIL-01`, `TM-AI-01`, `TM-AI-05`, `TM-API-01`, `TM-WHK-01`) | **`0` Critical** | **Hard Block** — `0` Critical/High allowed |
| **High (`12–19`)** | **`41`** | **`0` High** | **Hard Block** — automated + pentest verified |
| **Medium (`6–11`)** | **`17`** | `2` (`TM-FRM-03`, `TM-AI-01` residual `6`, actively monitored) | Documented accepted residual w/ live alerting |
| **Low (`1–5`)** | **`0`** | All remaining | Standard ongoing monitoring |

*(Exact verified count across §§3.1–3.13: `10` Critical + `41` High + `17` Medium = **`68` catalogued threats** covering all `13` required surfaces. Every threat maps 1:1 to enforceable technical controls in [`15_SECURITY_CONTROL_MATRIX.md`](./15_SECURITY_CONTROL_MATRIX.md).)*

### Re-Assessment Cadence
* Triggered on every **major architectural change** (new external provider, new public surface, Phase 18 AI Gateway changes, Phase 20 Payment provider changes, Stage-2 OpenSearch/ClickHouse adoption).
* Formally reviewed ahead of **Prompt 139 (Threat Modeling & Penetration Testing)** and **Prompt 167 (Independent Security Audit)**.
