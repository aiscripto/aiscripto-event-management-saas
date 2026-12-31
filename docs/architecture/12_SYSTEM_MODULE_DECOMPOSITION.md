# PROMPT 012 — System Module Decomposition

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-012-SYSTEM-MODULE-DECOMPOSITION` |
| **Prompt Number** | `PROMPT 012` |
| **Prompt Title** | System Module Decomposition |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Authoring Role** | Senior Enterprise Software Architect & SaaS Domain-Driven Design (DDD) Specialist |
| **Document Version** | `1.0.0` (Authoritative Module Boundary & DDD Specification) |
| **Date** | `2026-12-30` |
| **Upstream Dependencies** | `PROMPT 006` (`docs/product/06_PRODUCT_REQUIREMENTS_DOCUMENT.md`), `PROMPT 007` (`docs/requirements/07_FUNCTIONAL_REQUIREMENTS.md`), `PROMPT 009` (`docs/requirements/09_ACCEPTANCE_AND_TRACEABILITY.md`), `PROMPT 010` (`docs/architecture/10_HIGH_LEVEL_ARCHITECTURE.md`), `PROMPT 011` (`docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` + `ADR-001`–`ADR-013`) |
| **Companion Deliverable** | [`docs/architecture/12_MODULE_DEPENDENCY_MAP.md`](./12_MODULE_DEPENDENCY_MAP.md) |
| **Downstream Consumers** | `PROMPT 013` (API Strategy), `PROMPT 014` (Scalability), `PROMPT 015–018` (UI/UX), `PROMPT 019–025` (Monorepo, Infra & PostgreSQL/Prisma Schema), `PROMPT 026–168` (Implementation, QA, Deployment & Final Audit) |
| **Architectural Baseline** | **NestJS Modular Monolith (`28` Backend Packages · `48` Logical Modules · `12` Bounded Contexts) + PostgreSQL 16+ / Prisma / `FORCE RLS` / `pgvector` + Redis 7+ / BullMQ + Independent Next.js Frontends** |
| **Implementation Status** | **SPECIFICATION ONLY — `0 / 160` FRs implemented; zero application code created or modified** |
| **Status** | Completed — Awaiting User Approval |

> **Roadmap Label & Workspace Reconciliation Disclosures**:
> 1. *Prompt Title Reconciliation*: `docs/PROJECT_STATUS.md` previously carried a placeholder label (`Technology Decisions`) on the `PROMPT 012` row. Per the authoritative prompt issued by the user, this deliverable fulfills **PROMPT 012 — System Module Decomposition** (Phase 03, Batch 02). Consequently, open runtime/stack decisions **`R-09` / `URR-001` and `UD-01`–`UD-04`** (starter Vite/Express vs. target Next.js/NestJS monorepo, cloud vendor, Fastify vs. Express adapter, standalone `web-admin` origin) **remain OPEN** and are **not** prematurely ratified here.
> 2. *Workspace Baseline Inspection*: Inspected workspace root and `/docs` tree on `2026-12-30`. Starter files (`package.json`, `vite.config.ts`, `src/`, `index.html`) remain completely unmodified. Zero application modules have been coded.
> 3. *Scope Fidelity*: Preserves all approved requirements (`DOC-006`–`DOC-009`), architectural style (`ADR-001`: modular monolith, zero unnecessary microservices), primary datastore (`ADR-002`: PostgreSQL 16+ + Prisma + `FORCE RLS` + `pgvector`, never Firestore), and multi-tenant isolation (`ADR-003`).

---

# 1. Complete System Module Inventory (`MOD-01` – `MOD-48`)

To satisfy both **fine-grained functional accountability** (all **39 module items** listed in Prompt 012 plus **9 additional requirement-driven & engineering modules**) and **clean physical packaging** inside the approved **NestJS Modular Monolith** (`DOC-011` §3.2 — `28` deployable NestJS module packages + `platform/` + `tests/`/`infra/`), the system is decomposed into **48 logical modules** grouped across **12 Domain-Driven Design (DDD) Bounded Contexts (`BC-01` – `BC-12`)**:

* **`MOD-01` – `MOD-46`**: Runtime SaaS Application & Platform Modules (46 modules covering 100% of business, AI, payment, integration, mobile, security, admin, and observability capabilities).
* **`MOD-47` – `MOD-48`**: Non-Runtime Engineering & Release Assurance Modules (`QA` & `DEPLOY` — included so `100%` of the `38` FRS domains `A`–`AL`, `160` FRs, and `160` ACs have explicit ownership).

| Module ID | Module Name | Bounded Context | Physical Package (`apps/api/src/` or repo) | FRS Domain(s) | Prompt 012 Item / Addition | Primary Phase(s) | Build Tier |
| :--- | :--- | :---: | :--- | :---: | :--- | :--- | :---: |
| **`MOD-01`** | **Identity & Authentication** | `BC-01` | `modules/auth` | `A: AUTH` | Prompt 012 (#1) | Ph 07 (`P026–030`) | Tier 1 |
| **`MOD-02`** | **User Profile & Preferences** | `BC-01` | `modules/auth/profile` *(sub-module)* | `A` *(+`MRG-01`)* | Prompt 012 (#2) | Ph 07, 09 | Tier 1 |
| **`MOD-03`** | **Multi-Tenancy, Isolation & Entitlements** | `BC-01` | `modules/tenancy` | `B: TENANT` | **Added** (Req: `DOC-007 B`) | Ph 08 (`P031–033, 035`) | Tier 1 |
| **`MOD-04`** | **Organizations** | `BC-01` | `modules/organization` | `C: ORG` | Prompt 012 (#3) | Ph 08–09 (`P034, 040`) | Tier 1 |
| **`MOD-05`** | **Teams & Memberships** | `BC-01` | `modules/organization/memberships` | `C: ORG` | Prompt 012 (#4) | Ph 09 (`P036–037`) | Tier 1 |
| **`MOD-06`** | **Roles, Permissions & Resource ACLs** | `BC-01` | `modules/auth/rbac` + `modules/organization/acl` | `A`, `C` | Prompt 012 (#5 + ACL) | Ph 07, 09 (`P029, 038–039`) | Tier 1 |
| **`MOD-07`** | **Event Management** | `BC-02` | `modules/events` | `D: EVENT` | Prompt 012 (#6) | Ph 10 (`P041–042, 044–045`) | Tier 2 |
| **`MOD-08`** | **Event Categories, Types & Templates** | `BC-02` | `modules/events/taxonomy` | `D: EVENT` | Prompt 012 (#7) | Ph 10 (`P043`) | Tier 2 |
| **`MOD-09`** | **Event Website Builder** | `BC-02` | `modules/websites` | `J: SITE` | Prompt 012 (#15) | Ph 16 (`P073–077`) | Tier 3 |
| **`MOD-10`** | **Registration** | `BC-02` | `modules/ticketing/registration` | `H: TICKET` | Prompt 012 (#12) | Ph 14 (`P064`) | Tier 3 |
| **`MOD-11`** | **Ticketing** | `BC-02` | `modules/ticketing` | `H: TICKET` | Prompt 012 (#13) | Ph 14 (`P062–063, 065–067`) | Tier 3 |
| **`MOD-12`** | **Attendee Management** | `BC-02` | `modules/attendees` | `I: ATTEND` | Prompt 012 (#14) | Ph 15 (`P068–069`) | Tier 3 |
| **`MOD-13`** | **On-Site Check-In & Badge Management** | `BC-02` | `modules/attendees/checkin` | `I: ATTEND` | **Added** (Req: `ATTEND-FR-003..006`) | Ph 15 (`P070–072`) | Tier 3 |
| **`MOD-14`** | **Form Builder** | `BC-03` | `modules/forms` | `E: FORM` | Prompt 012 (#8) | Ph 11 (`P046–052`) | Tier 2 |
| **`MOD-15`** | **Form Rendering** | `BC-03` | `modules/submissions/renderer` | `F: SUBM` | Prompt 012 (#9) | Ph 12 (`P053–054`) | Tier 3 |
| **`MOD-16`** | **Form Submissions** | `BC-03` | `modules/submissions` | `F: SUBM` | Prompt 012 (#10) | Ph 12 (`P055, 057`) | Tier 3 |
| **`MOD-17`** | **File Storage, Uploads & Quarantine** | `BC-03` | `modules/submissions/files` + `infra/storage` | `F: SUBM` | **Added** (Req: `SUBM-FR-004`, `ADR-009`) | Ph 12 (`P056`) | Tier 2 |
| **`MOD-18`** | **Surveys & Quizzes** | `BC-03` | `modules/surveys` | `G: SURVEY` | Prompt 012 (#11) | Ph 13 (`P058–061`) | Tier 3 |
| **`MOD-19`** | **Workflow Engine** | `BC-04` | `modules/workflows` | `K: WORKFLOW` | Prompt 012 (#16) | Ph 17 (`P078–079, 081, 085`) | Tier 4 |
| **`MOD-20`** | **Automation & Event Triggers** | `BC-04` | `modules/workflows/automation` | `K: WORKFLOW` | Prompt 012 (#17) | Ph 17 (`P080, 082–083`) | Tier 4 |
| **`MOD-21`** | **Approvals & Human Intervention** | `BC-04` | `modules/approvals` | `L: APPROVAL` | **Added** (Req: `DOC-007 L`) | Ph 17 (`P084–085`) | Tier 4 |
| **`MOD-22`** | **AI Infrastructure & Model Gateway** | `BC-05` | `modules/ai-gateway` | `M: AI` | Prompt 012 (#18) | Ph 18 (`P086–091`) | Tier 4 |
| **`MOD-23`** | **AI Assistants** | `BC-05` | `modules/ai-assistants` | `N–R` | Prompt 012 (#19) | Ph 19, 24 (`P092–098, 125`) | Tier 4 |
| **`MOD-24`** | **AI Content Generation** | `BC-05` | `modules/ai-assistants/content` | `R: AIBIZ` | Prompt 012 (#20) | Ph 19 (`P099`) | Tier 4 |
| **`MOD-25`** | **Payments** | `BC-06` | `modules/payments` | `S: PAYMENT` | Prompt 012 (#21) | Ph 20 (`P100–102, 104`) | Tier 2 |
| **`MOD-26`** | **Orders & Invoices** | `BC-06` | `modules/ticketing/orders` + `modules/ledger/invoices` | `H`, `T` | Prompt 012 (#22) | Ph 14, 20 (`P064, 103`) | Tier 3 |
| **`MOD-27`** | **Financial Ledger & Tax Engine** | `BC-06` | `modules/ledger` | `T: LEDGER` | **Added** (Req: `DOC-007 T`) | Ph 20 (`P103, 105`) | Tier 2 |
| **`MOD-28`** | **Subscription Management** | `BC-06` | `modules/billing/subscriptions` | `AE: BILLING` | Prompt 012 (#33) | Ph 26 (`P130–131`) | Tier 5 |
| **`MOD-29`** | **Billing, Metering & Dunning** | `BC-06` | `modules/billing` | `AE: BILLING` | Prompt 012 (#34) | Ph 26 (`P132–134`) | Tier 5 |
| **`MOD-30`** | **Documents** | `BC-07` | `modules/documents` | `U: DOC` | Prompt 012 (#23) | Ph 21 (`P106–107`) | Tier 3 |
| **`MOD-31`** | **E-Signatures** | `BC-07` | `modules/esignatures` | `V: ESIGN` | Prompt 012 (#24) | Ph 21 (`P108–109`) | Tier 3 |
| **`MOD-32`** | **CRM** | `BC-08` | `modules/crm` | `W: CRM` | Prompt 012 (#25) | Ph 22 (`P110–111`) | Tier 2 |
| **`MOD-33`** | **Email & Notifications** | `BC-08` | `modules/communications/email` *(+in-app)* | `X: EMAIL` *(+`MRG-02`)* | Prompt 012 (#26) | Ph 22 (`P112–113`) | Tier 5 |
| **`MOD-34`** | **SMS & Messaging Integrations** | `BC-08` | `modules/communications/messaging` | `Y: MSG` | Prompt 012 (#27) | Ph 22 (`P114–115`) | Tier 5 |
| **`MOD-35`** | **Integration Marketplace** | `BC-09` | `modules/integrations` | `Z: INTEG` | Prompt 012 (#28) | Ph 23 (`P116–117, 120`) | Tier 5 |
| **`MOD-36`** | **Webhooks** | `BC-09` | `modules/webhooks` | `AA: WEBHOOK` | Prompt 012 (#29) | Ph 23 (`P118`) | Tier 5 |
| **`MOD-37`** | **Developer Platform & Public API Keys** | `BC-09` | `modules/developer-portal` + `webhooks/api-keys` | `AA`, `AH` | Prompt 012 (#36 + API Keys) | Ph 23, 28 (`P119, 141–144`) | Tier 5 |
| **`MOD-38`** | **Analytics** | `BC-10` | `modules/analytics` | `AB: ANALYTICS` | Prompt 012 (#30) | Ph 24 (`P121–122`) | Tier 4 |
| **`MOD-39`** | **Reporting & Scheduled Exports** | `BC-10` | `modules/analytics/reporting` | `AB: ANALYTICS` | Prompt 012 (#31) | Ph 24 (`P123–124`) | Tier 4 |
| **`MOD-40`** | **Mobile Experience & Attendee PWA** | `BC-10` | `modules/mobile-sync/attendee` + `apps/web-pwa` | `AC: MOBILE` | Prompt 012 (#32) | Ph 25 (`P126–127, 129`) | Tier 5 |
| **`MOD-41`** | **Staff Offline Check-In PWA Sync** | `BC-10` | `modules/mobile-sync/checkin-sync` + `apps/web-pwa` | `AD: CHECKINPWA` | **Added** (Req: `DOC-007 AD`) | Ph 25 (`P128–129`) | Tier 5 |
| **`MOD-42`** | **Security & Secrets Management** | `BC-11` | `modules/security-privacy/security` | `AF: SEC` | Prompt 012 (#35) | Ph 27 (`P135–137`) | Tier 1/6 |
| **`MOD-43`** | **Privacy, Consent DSR & Compliance** | `BC-11` | `modules/security-privacy/privacy` | `AG: PRIVACY` | **Added** (Req: `DOC-007 AG`) | Ph 27 (`P138–140`) | Tier 6 |
| **`MOD-44`** | **Audit Logs** | `BC-11` | `modules/security-privacy/audit` | `A`, `C`, `AF` | Prompt 012 (#38) | Ph 07, 09, 27 (`P030, 040, 137`) | Tier 1 |
| **`MOD-45`** | **Platform Administration & Feature Flags** | `BC-12` | `modules/platform-admin` | `AI: ADMIN` | Prompt 012 (#37 + Flags) | Ph 29 (`P145–148`) | Tier 6 |
| **`MOD-46`** | **System Monitoring & Performance** | `BC-12` | `platform/observability-ops` | `AJ: PERF` | Prompt 012 (#39) | Ph 30 (`P149–153`) | Tier 6 |
| **`MOD-47`** | **QA & Automated Test Harness** *(Non-Runtime)* | `BC-12` | `tests/` + `platform/qa` | `AK: QA` | **Added** (Req: `DOC-007 AK`) | Ph 31 (`P154–159`) | Tier 6 |
| **`MOD-48`** | **Production Deployment, CI/CD & Final Audit** *(Non-Runtime)* | `BC-12` | `infra/` + `.github/` | `AL: DEPLOY` | **Added** (Req: `DOC-007 AL`) | Ph 32–33 (`P160–168`) | Tier 6 |

*(Note on `MOD-26 Orders & Invoices`: Logically represents the unified Order/Invoice commercial view required by Prompt 012 while respecting single-writer physical ownership: `orders`/`order_items` are written exclusively by `modules/ticketing` and `invoices`/`credit_notes` are written exclusively by `modules/ledger`. Zero dual-table writes.)*

---

# 2. Detailed Module Responsibility Specifications (`MOD-01` – `MOD-48`)

Every module below specifies all **11 mandatory attributes**: Purpose, Core Responsibilities, Features, Main Entities, API Responsibilities, Dependencies, Events Published, Events Consumed, Permission Requirements, Tenant Ownership, and Testing Requirements.

> **Legend for Tenant Ownership**:
> * **`GLOBAL`** — Platform-level root identity/catalog tables (no `tenant_id`, accessed strictly via verified membership, system scope, or admin bypass).
> * **`TENANT-RLS`** — Strictly tenant-owned (`tenant_id UUID NOT NULL` + PostgreSQL **`FORCE ROW LEVEL SECURITY`**).
> * **`WORKSPACE-RLS`** — Tenant-owned AND workspace-scoped (`tenant_id` + `workspace_id` + `FORCE RLS` + workspace/ACL guards).

---

## BC-01 — Identity, Access Control & Multi-Tenancy

### `MOD-01` — Identity & Authentication (`modules/auth` · `A: AUTH`)
* **Purpose**: Establish verified human identity, cryptographic authentication, federated enterprise SSO, and session lifecycle across the entire platform.
* **Core Responsibilities**: Registration, Argon2id password auth, email verification, rotating JWT/refresh cookie issuance, TOTP/WebAuthn MFA, OAuth2/Google Sign-In, SAML 2.0/OIDC SSO with DNS TXT domain claim & JIT provisioning, password recovery, and token-family replay revocation.
* **Features**: `AUTH-FR-001`–`005`, `AUTH-FR-007`; progressive lockout (5 fails/15m); 5s multi-tab refresh grace window; dual X.509 SAML cert rollover; break-glass Owner bypass.
* **Main Entities**: `users`, `user_identities`, `user_mfa_factors`, `user_recovery_codes`, `auth_sessions`, `password_reset_tokens`, `sso_providers`.
* **API Responsibilities**: `/api/v1/auth/{register,verify-email,login,refresh,logout,mfa/*,sso/*,password/*,sessions/*}`, JWKS public key endpoint.
* **Dependencies**: `common`, `infrastructure` (KMS, Redis, EmailPort, IdentityProviderPort), `MOD-03` (read-only tenant lookup), `MOD-44` (auth audit writer).
* **Events Published**: `auth.user_registered`, `auth.email_verified`, `auth.mfa_changed`, `auth.session_revoked`, `auth.token_reuse_detected`, `auth.sso_login_succeeded`.
* **Events Consumed**: `tenant.state_changed` (revoke active sessions on `SUSPENDED`/`PURGED`).
* **Permission Requirements**: Public auth endpoints (rate-limited); self: `auth:session:manage_own`, `auth:mfa:manage_own`; org admin: `auth:sso:configure`, `auth:policy:manage`.
* **Tenant Ownership**: `GLOBAL` (`users`, `user_identities`, `user_mfa_factors`, `user_recovery_codes`, `auth_sessions`, `password_reset_tokens`); `TENANT-RLS` (`sso_providers`).
* **Testing Requirements**: `UNIT` (token/TOTP/lockout/hash), `INT` (OAuth PKCE, SAML ACS, refresh rotation, reset invalidation), `RLS-SEC` (anti-enumeration, replay attack, unverified OAuth link `NEG-001`–`008`), `E2E` (signup/login/MFA).

### `MOD-02` — User Profile & Preferences (`modules/auth/profile` · `MRG-01` Supplemental)
* **Purpose**: Manage authenticated user display profile, localization preferences, and personal in-app/email notification preferences distinct from tenant security identity and external CRM contact preferences.
* **Core Responsibilities**: Profile CRUD (display name, avatar upload ref, job title, phone), UI locale/language, IANA timezone & date/time format, accessibility preferences (reduced motion, high contrast), and personal notification digest toggles.
* **Features**: Avatar upload via `MOD-17`, default active workspace preference, personal email/in-app notification matrix. *(Note: Standalone FRs flagged as `MRG-01` in §9).*
* **Main Entities**: `user_profiles`, `user_preferences` *(proposed extension to `users` in `P023`)*; `user_notification_prefs`.
* **API Responsibilities**: `/api/v1/users/me`, `/api/v1/users/me/preferences`, `/api/v1/users/me/avatar`.
* **Dependencies**: `common`, `infrastructure`, `MOD-01`, `MOD-17` (avatar upload).
* **Events Published**: `user.profile_updated`, `user.preferences_updated`.
* **Events Consumed**: `auth.user_registered` (initialize default prefs), `privacy.erasure_completed` (anonymize profile fields).
* **Permission Requirements**: Authenticated self (`user:profile:manage_own`).
* **Tenant Ownership**: `GLOBAL` (per-user); tenant-specific notification overrides `TENANT-RLS`.
* **Testing Requirements**: `UNIT` (IANA TZ & locale validation), `INT` (CRUD + avatar signed URL), `RLS-SEC` (no user reads/edits another user's private preferences).

### `MOD-03` — Multi-Tenancy, Isolation & Entitlements (`modules/tenancy` · `B: TENANT`)
* **Purpose**: Guarantee zero-leakage SaaS tenancy, atomic tenant onboarding, lifecycle state enforcement, and real-time feature/quota gating.
* **Core Responsibilities**: Atomic tenant bootstrap transaction, deterministic `tenant_id` resolution (JWT/API key/verified domain — never raw `X-Tenant-Id`), `FORCE RLS` transaction binding (`withTenantContext()`), lifecycle state machine (`PROVISIONING→TRIAL→ACTIVE→PAST_DUE_GRACE→SUSPENDED→SCHEDULED_DELETION→PURGED`), and soft-grace quota checks (`80/95/100%`).
* **Features**: `TENANT-FR-001`–`006`; non-SQL namespace enforcement (`t:{id}:` Redis, `tenants/{id}/` S3, queue payload check); soft-grace live checkout protection (`BR-006`).
* **Main Entities**: `tenants`, `tenant_domains`, `tenant_entitlements`, `tenant_quota_counters`, `tenant_lifecycle_events`.
* **API Responsibilities**: `/api/v1/tenants` (create, switch, settings, usage, delete request), internal `TenantContext` middleware/guards.
* **Dependencies**: `common`, `infrastructure` (PG, Redis, KMS). *(Zero upward dependencies on core business domains).*
* **Events Published**: `tenant.provisioned`, `tenant.state_changed`, `tenant.quota_threshold_reached`, `tenant.deletion_scheduled`, `tenant.purged`.
* **Events Consumed**: `billing.subscription_updated` (sync entitlements), `billing.dunning_started` (`PAST_DUE_GRACE`), `domain.verified` (register routing cache).
* **Permission Requirements**: `tenant:settings:read`, `tenant:settings:update`, `tenant:lifecycle:delete` (Owner); `platform:tenant:suspend`, `platform:tenant:override_quota` (Super Admin).
* **Tenant Ownership**: `GLOBAL` root (`tenants` accessed strictly via membership/admin policy); `TENANT-RLS` (`tenant_domains`, `tenant_entitlements`, `tenant_quota_counters`, `tenant_lifecycle_events`).
* **Testing Requirements**: `UNIT` (lifecycle transition matrix, slug validation, soft-grace math), `INT` (atomic provisioning rollback), `RLS-SEC` (PgBouncer `SET LOCAL` pool reuse, spoofed header, Redis/S3 isolation — `NEG-009`–`014`, `P157`).

### `MOD-04` — Organizations (`modules/organization` · `C: ORG`)
* **Purpose**: Govern the multi-level organizational structure (`Organization → Department ≤3 levels → Workspace`) inside each tenant.
* **Core Responsibilities**: Organization profile/branding defaults, hierarchical department tree CRUD with cycle detection, workspace creation/archiving/budget caps, and workspace context scoping.
* **Features**: `ORG-FR-001`; agency multi-client workspace separation; university department trees; workspace archive cascade pausing active workflows (`BR-010`).
* **Main Entities**: `organizations`, `departments`, `workspaces`.
* **API Responsibilities**: `/api/v1/org`, `/api/v1/departments/*`, `/api/v1/workspaces/*`.
* **Dependencies**: `common`, `infrastructure`, `MOD-01`, `MOD-03`, `MOD-44`.
* **Events Published**: `org.updated`, `org.department_created`, `org.workspace_created`, `org.workspace_archived`.
* **Events Consumed**: `tenant.provisioned` (seed root org & default workspace).
* **Permission Requirements**: `org:hierarchy:manage`, `org:settings:read`, `org:settings:update`.
* **Tenant Ownership**: `TENANT-RLS` (`organizations`, `departments`); `WORKSPACE-RLS` (`workspaces`).
* **Testing Requirements**: `UNIT` (depth `≤3` & cycle detection), `INT` (workspace isolation & archive event), `RLS-SEC` (cross-tenant reparenting & sibling workspace invisibility — `NEG-015`).

### `MOD-05` — Teams & Memberships (`modules/organization/memberships` · `C: ORG`)
* **Purpose**: Manage member rosters, seat allocation, ownership transfers, and cryptographic team invitations across organizations and workspaces.
* **Core Responsibilities**: Org/workspace membership CRUD, seat quota consumption, dual-confirmation Ownership Transfer, last-Owner protection invariant (`BR-008`), single and bulk CSV invitations (≤500/batch, 7d TTL, revocable, hashed token).
* **Features**: `ORG-FR-002`–`003`; multi-tenant user join without duplicate `users` record; invite accept/decline/resend.
* **Main Entities**: `org_memberships`, `workspace_memberships`, `invitations`.
* **API Responsibilities**: `/api/v1/org/members/*`, `/api/v1/workspaces/:wsId/members/*`, `/api/v1/invitations/*`.
* **Dependencies**: `common`, `infrastructure`, `MOD-01`, `MOD-03` (seat quota), `MOD-04`, `MOD-06`, `MOD-44`.
* **Events Published**: `org.member_invited`, `org.member_joined`, `org.member_removed`, `org.ownership_transferred`.
* **Events Consumed**: `auth.sso_login_succeeded` (JIT membership provisioning).
* **Permission Requirements**: `org:member:invite`, `org:member:manage`, `org:ownership:transfer`.
* **Tenant Ownership**: `TENANT-RLS` (`org_memberships`, `invitations`); `WORKSPACE-RLS` (`workspace_memberships`).
* **Testing Requirements**: `UNIT` (CSV validation, email mismatch), `INT` (concurrent last-owner removal race, dual transfer, seat limit), `RLS-SEC` (expired/revoked invite `NEG-016`–`017`).

### `MOD-06` — Roles, Permissions & Resource ACLs (`modules/auth/rbac` + `modules/organization/acl` · `A`, `C`)
* **Purpose**: Enforce default-deny authorization via built-in system roles, tenant custom roles, and fine-grained per-resource sharing ACLs.
* **Core Responsibilities**: Canonical `<domain>:<resource>:<action>` Permission Registry, effective-permission resolver with Redis cache (`≤1s` invalidation), Custom Role composer with anti-privilege-escalation ceiling (`BR-009`), PII masking flag evaluation (`pii:read_unmasked`), and time-bounded polymorphic `resource_acls` (`VIEW|COMMENT|EDIT|APPROVE|MANAGE`).
* **Features**: `AUTH-FR-006`, `ORG-FR-004`–`005`; external collaborator single-resource sharing; SAML group-to-role bindings.
* **Main Entities**: `system_roles` (global), `roles` (`is_system`), `role_permissions`, `resource_acls`.
* **API Responsibilities**: `/api/v1/roles/*`, `/api/v1/permissions/registry`, `/api/v1/acls/*`; global `RbacGuard`.
* **Dependencies**: `common`, `infrastructure` (Redis Pub/Sub invalidation), `MOD-03`, `MOD-04`, `MOD-44`.
* **Events Published**: `org.role_created`, `org.role_updated`, `org.role_deleted`, `org.acl_granted`, `org.acl_revoked`.
* **Events Consumed**: `org.member_removed` (purge orphan ACL grants).
* **Permission Requirements**: `org:role:manage`, `org:acl:share`; internal evaluation on 100% of protected endpoints.
* **Tenant Ownership**: `GLOBAL` (`system_roles`); `TENANT-RLS` (`roles`, `role_permissions`, `resource_acls`).
* **Testing Requirements**: `UNIT` (permission set algebra, escalation ceiling, deny-override), `INT` (cache invalidation `≤1s`, ACL expiry), `RLS-SEC` (`NEG-007`, `NEG-018`, `NEG-019`, exhaustive `P157` matrix).

---

## BC-02 — Event Management, Ticketing, Attendees & Websites

### `MOD-07` — Event Management (`modules/events` · `D: EVENT`)
* **Purpose**: Serve as the authoritative lifecycle system of record for multi-format events, agendas, tracks, sessions, speakers, venues, and event collaborators.
* **Core Responsibilities**: Event CRUD/clone/archive (`IN_PERSON`, `VIRTUAL`, `HYBRID`), UTC+IANA timezone handling (DST-accurate), tracks/sessions/rooms/speaker scheduling, event team collaborator scoping, lifecycle state machine (`DRAFT→PENDING_APPROVAL→PUBLISHED→LIVE→COMPLETED→ARCHIVED|CANCELLED`), pre-publish checklist, `.ics` feeds, and public Event read API.
* **Features**: `EVENT-FR-001`, `002`, `004`, `005`; delete guard when paid orders exist (`BR-012`); virtual meeting link validation.
* **Main Entities**: `events`, `event_tracks`, `event_sessions`, `event_speakers`, `event_session_speakers`, `event_collaborators`, `event_status_history`.
* **API Responsibilities**: `/api/v1/events/*`, `/public/v1/events/:slug`, `/public/v1/events/:slug/calendar.ics`.
* **Dependencies**: `common`, `infrastructure`, `MOD-03`, `MOD-04`, `MOD-06`, `MOD-44`.
* **Events Published**: `event.created`, `event.updated`, `event.published`, `event.cancelled`, `event.completed`, `event.session_updated`.
* **Events Consumed**: `approval.decided` (transition `PENDING_APPROVAL→PUBLISHED` or `DRAFT`), `order.confirmed` (read-only denorm counter update if cached).
* **Permission Requirements**: `event:core:{create,read,update,publish,cancel,delete}`, `event:team:manage`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (state machine, DST math, `BR-011`/`013`), `INT` (publish gate, cancel broadcast, delete guard), `RLS-SEC` (`NEG-021`–`023`), `E2E`.

### `MOD-08` — Event Categories, Types & Templates (`modules/events/taxonomy` · `D: EVENT`)
* **Purpose**: Standardize reusable event classification taxonomies (categories, formats/types, tags) and cross-workspace event blueprint templates.
* **Core Responsibilities**: Custom tenant category/tag CRUD, event type metadata profiles (conference, webinar, workshop, gala, fundraiser), template snapshotting (agenda, ticket blueprint, linked form/site theme refs, default email refs), and date-shifted template instantiation into fresh `DRAFT` events.
* **Features**: `EVENT-FR-003`; relative date offset shifting (`EC-018`); workspace vs. org-wide template visibility.
* **Main Entities**: `event_categories`, `event_category_links`, `event_templates`.
* **API Responsibilities**: `/api/v1/event-categories/*`, `/api/v1/event-templates/*`, `/api/v1/events/:id/save-as-template`.
* **Dependencies**: `common`, `infrastructure`, `MOD-03`, `MOD-04`, `MOD-07`.
* **Events Published**: `event.template_created`, `event.template_instantiated`.
* **Events Consumed**: None.
* **Permission Requirements**: `event:template:manage`, `event:core:create`.
* **Tenant Ownership**: `TENANT-RLS` (org-wide templates/categories) / `WORKSPACE-RLS` (workspace templates).
* **Testing Requirements**: `UNIT` (date offset math across DST), `INT` (clean clone with zero shared mutable order/attendee IDs), `RLS-SEC` (tenant/workspace template isolation).

### `MOD-09` — Event Website Builder (`modules/websites` · `J: SITE`)
* **Purpose**: Author, brand, host on custom domains, and publish SEO-optimized white-label event microsites bound dynamically to live Event/Form/Ticket data.
* **Core Responsibilities**: Multi-page block schema CRUD, live data-bound blocks (agenda, speakers, tickets, countdown, sponsors), theme/brand kits, DNS TXT ownership verification & custom domain claim (`UNIQUE` hostname), ACME TLS orchestration via `DomainTlsPort`, SEO/OpenGraph/`Schema.org/Event` JSON-LD/sitemap generation, signed draft preview tokens, and CDN surrogate-key invalidation on publish.
* **Features**: `SITE-FR-001`–`005`; HTML/script sanitization; WCAG checker; white-label footer gating (`BR-032`).
* **Main Entities**: `event_sites`, `site_pages`, `site_themes`, `site_preview_tokens`.
* **API Responsibilities**: `/api/v1/sites/*`, `/api/v1/domains/*`, `/public/v1/sites/by-host`, `/public/v1/sites/:slug/sitemap.xml`.
* **Dependencies**: `common`, `infrastructure` (DomainTlsPort, Redis, CDN), `MOD-03` (domain quota/white-label), `MOD-07`, `MOD-14` (embed ref), `MOD-11` (ticket block DTOs).
* **Events Published**: `site.published`, `site.unpublished`, `domain.verified`, `domain.suspended`.
* **Events Consumed**: `event.updated`/`event.published` (purge CDN surrogate keys), `ticketing.tier_updated` (invalidate pricing block cache).
* **Permission Requirements**: `site:builder:{create,read,update,publish}`, `site:domain:manage`.
* **Tenant Ownership**: `WORKSPACE-RLS` (plus `GLOBAL UNIQUE(hostname)` on verified active domains).
* **Testing Requirements**: `UNIT` (XSS sanitizer, JSON-LD generator, preview token), `INT` (DNS claim conflict, CDN purge), `RLS-SEC` (`NEG-026`, `NEG-043`, `NEG-044`), `E2E` + Lighthouse `PERF-01`.

### `MOD-10` — Registration (`modules/ticketing/registration` · `H: TICKET`)
* **Purpose**: Orchestrate the end-to-end attendee registration journey combining ticket cart selection, expiring inventory holds, conditional registration forms, and order checkout initiation.
* **Core Responsibilities**: Checkout session initialization, multi-ticket cart validation, 15-minute inventory reservation holds + 30s expiration sweeper, buyer + per-attendee dynamic form capture (delegating AST validation to `MOD-15`/`MOD-16`), deterministic server-authoritative pricing/discount/tax preview, and checkout commit coordination.
* **Features**: `TICKET-FR-003`; group registrations; free instant confirmation vs. paid payment-intent handoff; `event.status === 'PUBLISHED'` re-check under lock.
* **Main Entities**: `registration_sessions`, `inventory_holds` *(shared package with `MOD-11`, single writer `ticketing`)*.
* **API Responsibilities**: `/public/v1/checkout/holds`, `/public/v1/checkout/preview`, `/public/v1/checkout/submit`, `/public/v1/checkout/sessions/:id`.
* **Dependencies**: `common`, `infrastructure`, `MOD-03` (soft-grace quota), `MOD-07` (`assertEventAcceptingRegistrations`), `MOD-11` (holds), `MOD-14`/`MOD-15`/`MOD-16` (linked form), `MOD-25` (payment intent), `MOD-27` (tax calc).
* **Events Published**: `registration.started`, `registration.completed`, `registration.hold_expired`.
* **Events Consumed**: `event.cancelled` (expire open holds & block commits).
* **Permission Requirements**: Public checkout (rate-limited + CAPTCHA when anonymous); Organizer read: `ticket:order:read`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (pricing/cart validation), `INT` (hold expiry sweeper, free-order confirm, card-decline hold preservation), `RLS-SEC` (`NEG-038`, `NEG-055`), `E2E`.

### `MOD-11` — Ticketing (`modules/ticketing` · `H: TICKET`)
* **Purpose**: Manage ticket catalogs, flash-sale-proof atomic inventory, dynamic pricing/promo codes, waitlists, cryptographic QR ticket issuance, and ticket lifecycle mutations.
* **Core Responsibilities**: Ticket tier CRUD, sales windows, Early-Bird/group discounts, promo code caps, atomic inventory allocation (`CHECK (sold_qty + held_qty <= capacity)` + sorted UUID `SELECT ... FOR UPDATE`), FIFO waitlist promotion engine, HMAC-SHA256/Ed25519 QR ticket signing (`token_version`), self-serve transfers (revoking old QR), cancellations, and refund trigger handoff.
* **Features**: `TICKET-FR-001`, `002`, `004`, `005`, `006`; `0%` platform ticket surcharge on paid tiers (`CON-04`).
* **Main Entities**: `ticket_types`, `promo_codes`, `waitlist_entries`, `issued_tickets`, `ticket_transfers`.
* **API Responsibilities**: `/api/v1/events/:eventId/tickets/*`, `/api/v1/events/:eventId/promos/*`, `/api/v1/events/:eventId/waitlist/*`, `/public/v1/tickets/:id/transfer`, `/public/v1/tickets/:id/cancel`.
* **Dependencies**: `common`, `infrastructure` (`@repo/pricing-math`, `@repo/qr-crypto`), `MOD-03`, `MOD-07`, `MOD-25` (refund port), `MOD-27` (ledger reversal trigger).
* **Events Published**: `ticket.issued`, `ticket.transferred`, `ticket.cancelled`, `waitlist.joined`, `waitlist.promoted`, `ticketing.tier_updated`.
* **Events Consumed**: `payment.succeeded` (convert `held→sold` & issue tickets), `payment.failed` (release hold on expiry/cancel), `event.cancelled` (bulk cancel eligible tickets).
* **Permission Requirements**: `ticket:catalog:manage`, `ticket:promo:manage`, `ticket:order:refund`, `ticket:issued:revoke`; Attendee self: transfer/cancel own ticket within window.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (integer minor-unit math, QR signing, promo stacking), `INT` (concurrent last-promo race, FIFO waitlist, transfer QR revocation), `RLS-SEC` (`NEG-036`, `NEG-037`, `NEG-039`, `NEG-040`, `NEG-042`), `LOAD` (k6 `1,000 req/s` `0` oversells).

### `MOD-12` — Attendee Management (`modules/attendees` · `I: ATTEND`)
* **Purpose**: Provide unified per-event attendee profiles, dynamic segmentation, and operational bulk actions linked seamlessly to global CRM contacts.
* **Core Responsibilities**: Automatic `event_attendees` creation per issued ticket/registration, 360° attendee view (tickets, form answers, waivers, payments, check-ins, surveys), saved dynamic segments, bulk tag/export/badge triggers, and RBAC-gated PII masking.
* **Features**: `ATTEND-FR-001`–`002`; distinguishes ticket buyer vs. individual assigned attendee emails.
* **Main Entities**: `event_attendees`, `attendee_segments`.
* **API Responsibilities**: `/api/v1/events/:eventId/attendees/*`, `/api/v1/events/:eventId/segments/*`.
* **Dependencies**: `common`, `infrastructure`, `MOD-03`, `MOD-07`, `MOD-11` (read DTOs), `MOD-32` (CRM contact upsert facade).
* **Events Published**: `attendee.created`, `attendee.updated`, `attendee.tagged`.
* **Events Consumed**: `ticket.issued`, `ticket.transferred` (reassign profile linkage), `ticket.cancelled`, `registration.completed`.
* **Permission Requirements**: `attendee:profile:read`, `attendee:profile:update`, `attendee:segment:manage`, `pii:read_unmasked`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (segment filter AST), `INT` (buyer vs. attendee linking, bulk export), `RLS-SEC` (PII masking for Analysts), `E2E`.

### `MOD-13` — On-Site Check-In & Badge Management (`modules/attendees/checkin` · `I: ATTEND`)
* **Purpose**: Execute rapid online QR validation, append-only check-in/undo auditing, visual badge generation, and breakout session attendance tracking.
* **Core Responsibilities**: Online cryptographic QR scan validation (`OK`, `DUPLICATE`, `REVOKED`, `INVALID` in `≤200ms` p95), single/multi-entry policy check, manual fallback search, append-only check-in & `UNDO_CHECK_IN` log (`BR-028`), visual mm/inch 300 DPI badge template CRUD & batch print jobs (via `MOD-30` renderer), and session-room entitlement/capacity check-in.
* **Features**: `ATTEND-FR-003`–`006`; live headcount WebSocket push; CE certificate trigger event (`session.attended`).
* **Main Entities**: `badge_templates`, `checkin_logs` (append-only), `session_attendance_logs`.
* **API Responsibilities**: `/api/v1/checkin/events/:eventId/scan`, `/api/v1/checkin/events/:eventId/undo`, `/api/v1/checkin/events/:eventId/sessions/:sessionId/scan`, `/api/v1/events/:eventId/badges/*`.
* **Dependencies**: `common`, `infrastructure` (`@repo/qr-crypto`, Socket.IO, `PdfRendererPort`), `MOD-07` (session caps/entitlements), `MOD-11` (`token_version` verify), `MOD-12`.
* **Events Published**: `attendee.checked_in`, `attendee.checkin_undone`, `session.attended`, `badge.batch_ready`.
* **Events Consumed**: `checkin.sync_batch_received` (from `MOD-41` offline sync).
* **Permission Requirements**: `checkin:scan:execute`, `checkin:scan:undo`, `checkin:badge:manage`, `checkin:session:scan`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (tampered/wrong-event/revoked QR), `INT` (concurrent dual-gate scan, undo append-only, room cap), `RLS-SEC` (`NEG-039`, `NEG-041`), `LOAD` (`≤200ms` p95 online).

---

## BC-03 — Forms, Submissions, Files & Assessments

### `MOD-14` — Form Builder (`modules/forms` · `E: FORM`)
* **Purpose**: Author versioned declarative JSON form schemas with drag-and-drop Classic/Conversational studios, 35+ fields, deterministic logic, safe formulas, and immutable version publishing.
* **Core Responsibilities**: Canonical AST schema CRUD & validation, optimistic-lock draft auto-save (`ETag`), 35+ field types (incl. repeating tables, uploads, signature pad, payment lines), property inspector & CRM field mappings, IF/AND/OR conditional logic AST, non-`eval` formula engine + Kahn cycle detector, WCAG 2.2 AA checker, immutable `form_versions` snapshots, rollback, and QR/embed snippet generation.
* **Features**: `FORM-FR-001`–`007`; 100% logic parity via shared pure `@repo/form-engine` package.
* **Main Entities**: `forms`, `form_versions` (immutable post-publish), `form_templates`, `form_field_crm_mappings`.
* **API Responsibilities**: `/api/v1/forms/*`, `/api/v1/forms/:id/versions/*`, `/api/v1/forms/:id/publish`, `/api/v1/form-templates/*`.
* **Dependencies**: `common`, `infrastructure` (`@repo/form-engine`, Redis, CDN), `MOD-03`, `MOD-04`, `MOD-06`.
* **Events Published**: `form.draft_saved`, `form.published`, `form.rolled_back`, `form.archived`.
* **Events Consumed**: None.
* **Permission Requirements**: `form:builder:{create,read,update,publish,delete}`, `form:version:rollback`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (AST schema, ReDoS check, Kahn cycle, 50+ logic parity cases, zero `eval`), `INT` (optimistic lock `409`, immutability trigger), `RLS-SEC` (`NEG-024`–`028`), `E2E` (`axe-core` WCAG).

### `MOD-15` — Form Rendering (`modules/submissions/renderer` · `F: SUBM`)
* **Purpose**: Deliver ultra-fast public Classic and Conversational form rendering, tokenized Save-and-Continue drafts, and authoritative server-side re-validation.
* **Core Responsibilities**: CDN-cached public schema delivery (`PERF-02 ≤1.2s`), URL prefill sanitization, Save-and-Continue 30-day tokenized drafts, CAPTCHA verification, server-side AST re-validation & formula recalculation (overwriting tampered client values — `BR-017`), close-date/cap checks, and dynamic thank-you/redirect resolution.
* **Features**: `SUBM-FR-001`–`002`; strips internal CRM mapping metadata & quiz answer keys before public serialization.
* **Main Entities**: `form_drafts` *(save-and-continue encrypted tokens)*.
* **API Responsibilities**: `/public/v1/forms/:slug`, `/public/v1/forms/:slug/drafts`, `/public/v1/forms/:slug/validate`.
* **Dependencies**: `common`, `infrastructure` (`@repo/form-engine`, Redis, Turnstile/CAPTCHA), `MOD-14` (`getPublishedFormVersion`).
* **Events Published**: `form.viewed`, `form.draft_created`.
* **Events Consumed**: `form.published` (purge cached schema version).
* **Permission Requirements**: Public anonymous/authenticated (strict rate limit + CAPTCHA).
* **Tenant Ownership**: `WORKSPACE-RLS` (resolved strictly from published form slug / custom domain).
* **Testing Requirements**: `UNIT` (client/server validation parity, mass-assignment strip), `INT` (save-and-continue expiry, closed form `410`), `RLS-SEC` (`NEG-029`, `NEG-030`), `LOAD` (`PERF-02`).

### `MOD-16` — Form Submissions (`modules/submissions` · `F: SUBM`)
* **Purpose**: Persist, version-pin, search, edit (with revision history), and export dynamic form submissions at high throughput.
* **Core Responsibilities**: Idempotent atomic submission insert (`PERF-04 ≤400ms` p95) pinned to exact `form_version_id`, submission quota enforcement (with soft-grace buffer), GIN-indexed JSONB search/filter inbox, inline edit appending immutable `form_submission_revisions`, soft-delete/restore, and streaming/async CSV/XLSX/PDF exports (with PII masking).
* **Features**: `SUBM-FR-003`, `005`; `≥2,500 req/s` ingestion by deferring CRM/email/workflow fan-out strictly to `outbox_events`.
* **Main Entities**: `form_submissions` (monthly partitioned), `form_submission_revisions` (append-only).
* **API Responsibilities**: `/public/v1/forms/:slug/submissions`, `/api/v1/forms/:formId/submissions/*`, `/api/v1/forms/:formId/submissions/export`.
* **Dependencies**: `common`, `infrastructure` (PG Primary + Read Replica), `MOD-03` (quota), `MOD-14`, `MOD-15`, `MOD-17`.
* **Events Published**: `form.submitted`, `form.submission_edited`, `form.submission_deleted`, `form.export_ready`.
* **Events Consumed**: None.
* **Permission Requirements**: Submit: public; Manage: `form:submission:{read,update,delete,export}`, `pii:read_unmasked`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (PII masker), `INT` (idempotency dedupe, version-pinned historical render, revision append), `RLS-SEC` (`NEG-031`, `NEG-033`), `LOAD` (`2,500 req/s` + `PERF-07`).

### `MOD-17` — File Storage, Uploads & Malware Quarantine (`modules/submissions/files` + `infra/storage` · `ADR-009`)
* **Purpose**: Safely accept, scan, quarantine, store, and serve untrusted public uploads and private tenant assets without risking API memory exhaustion, malware distribution, or stored XSS.
* **Core Responsibilities**: Pre-signed `PUT` URL issuance to `uploads-quarantine` (`≤5 min`, size/MIME bounds), async magic-byte verification, SVG script sanitization, ClamAV malware scan (`q:rendering`), promotion to `tenant-assets-private` (`tenants/{tid}/{module}/{year}/{uuid}`) or `public-media-cdn`, and cookie-less short-lived signed `GET` delivery (`files.<domain>`, `Content-Disposition: attachment`).
* **Features**: `SUBM-FR-004`; 7-day auto-expiry of unfinalized quarantine files; EICAR quarantine isolation.
* **Main Entities**: `file_objects` (`scan_status: PENDING|CLEAN|INFECTED|REJECTED`).
* **API Responsibilities**: `/public/v1/uploads/presign`, `/public/v1/uploads/:id/finalize`, `/api/v1/files/:id/download-url`.
* **Dependencies**: `common`, `infrastructure` (`StoragePort`, `MalwareScanPort`, BullMQ `q:rendering`), `MOD-03` (storage GB quota).
* **Events Published**: `file.uploaded`, `file.scan_completed`, `file.infected_quarantined`.
* **Events Consumed**: `privacy.erasure_completed` (delete subject S3 files), `tenant.purged` (bulk prefix wipe).
* **Permission Requirements**: Public upload scoped to active form/checkout; download requires owning resource ACL or `file:object:read`.
* **Tenant Ownership**: `TENANT-RLS` + S3 prefix `tenants/{tenant_id}/`.
* **Testing Requirements**: `UNIT` (magic-byte signatures, SVG strip), `INT` (MinIO presign → scan → promote, EICAR block), `RLS-SEC` (`NEG-032`, cross-tenant file ID probe).

### `MOD-18` — Surveys & Quizzes (`modules/surveys` · `G: SURVEY`)
* **Purpose**: Extend the form engine with research-grade anonymous surveys, ultra-high-concurrency live polls, server-graded timed quizzes, and assessment analytics.
* **Core Responsibilities**: NPS/Matrix/Likert/Ranking/Piping/Randomization config, anonymous response stripping (`IP`/`user_id`/`contact_id = NULL`), Redis-backed atomic live poll voting + Socket.IO broadcast (`5,000 votes/3s`), hidden quiz answer keys (`BR-020`), weighted rubric/partial-credit grading, timed deadlines & attempt caps, and NPS/CSAT/cross-tab analytics.
* **Features**: `SURVEY-FR-001`–`004`; certificate trigger event (`quiz.passed`).
* **Main Entities**: `surveys`, `polls`, `poll_votes`, `quiz_keys` (never in public DTO), `quiz_attempts`.
* **API Responsibilities**: `/api/v1/surveys/*`, `/api/v1/polls/*`, `/public/v1/polls/:id/vote`, `/public/v1/quizzes/:id/{start,submit}`, `/api/v1/surveys/:id/analytics`.
* **Dependencies**: `common`, `infrastructure` (Redis `HINCRBY`, Socket.IO, Read Replica), `MOD-14`, `MOD-15`, `MOD-16`.
* **Events Published**: `survey.completed`, `poll.opened`, `poll.voted`, `poll.closed`, `quiz.graded`, `quiz.passed`.
* **Events Consumed**: `form.submitted` (when form type is `SURVEY`/`QUIZ`, grade & persist attempt).
* **Permission Requirements**: `survey:{create,read,update,analytics}`, `poll:live:control`; public vote/attempt.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (weighted scoring, NPS calc, partial credit), `INT` (anonymous DB null check, deadline auto-finalize, Redis-to-PG flush parity), `RLS-SEC` (`NEG-034`, `NEG-035` answer-key zero-leak), `LOAD` (`5,000 votes/3s`).

---

## BC-04 — Visual Workflow Engine, Automation & Approvals

### `MOD-19` — Workflow Engine (`modules/workflows` · `K: WORKFLOW`)
* **Purpose**: Provide the visual node-based DAG design studio, immutable workflow versioning, branching/parallel state machine, and full execution audit/monitoring.
* **Core Responsibilities**: DAG JSON schema & Kahn topological cycle validator (`≤50` nodes), visual React Flow designer API, dry-run simulator (zero external side effects), immutable `workflow_versions` snapshots (in-flight runs pinned to start version), non-`eval` expression evaluator, `IF/ELSE`, `SWITCH`, `WAIT/DELAY`, `SPLIT/JOIN` execution state machine, and secret-scrubbed run/step trace history.
* **Features**: `WORKFLOW-FR-001`, `002`, `004`, `007`; keyboard-accessible authoring support.
* **Main Entities**: `workflows`, `workflow_versions` (immutable), `workflow_runs`, `workflow_execution_steps` (monthly partitioned).
* **API Responsibilities**: `/api/v1/workflows/*`, `/api/v1/workflows/:id/{validate,dry-run,publish}`, `/api/v1/workflow-runs/*`.
* **Dependencies**: `common`, `infrastructure` (PG, Redis), `MOD-03`, `MOD-04`, `MOD-06`.
* **Events Published**: `workflow.published`, `workflow.run_started`, `workflow.run_completed`, `workflow.run_failed`.
* **Events Consumed**: `org.workspace_archived` (pause active schedules), `approval.decided` (resume paused run).
* **Permission Requirements**: `workflow:builder:{create,read,update,publish,delete}`, `workflow:run:read`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (Kahn cycle, expression eval, split/join logic), `INT` (dry-run zero side-effects, version pinning), `RLS-SEC` (`NEG-045`, secret scrubbing in traces), `E2E`.

### `MOD-20` — Automation & Event Triggers (`modules/workflows/automation` · `K: WORKFLOW`)
* **Purpose**: Connect platform domain events, IANA-timezone cron schedules, and inbound webhooks to reliable, loop-safe, retried workflow action execution.
* **Core Responsibilities**: Event-Bus trigger subscription index, cron scheduler, inbound webhook trigger receiver, infinite-loop breaker (`hopDepth ≤ 5` → `429 ERR-050`), action node dispatcher registry (Email/SMS/WA, Doc/E-Sign, CRM, Ticket, HTTP w/ SSRF guard, Connector, AI), BullMQ `q:workflows` per-tenant fair concurrency, `5×` exp backoff + jitter, visible `workflow_dlq_entries`, and one-click single/bulk replay.
* **Features**: `WORKFLOW-FR-003`, `005`, `006`; `PERF-06 ≤1.5s` trigger-to-first-step; `NFR-05` zero silent job loss.
* **Main Entities**: `workflow_trigger_bindings`, `workflow_dlq_entries`.
* **API Responsibilities**: `/api/v1/workflow-dlq/*` (list, inspect, replay), internal outbox/BullMQ trigger consumers.
* **Dependencies**: `common`, `infrastructure` (Outbox, BullMQ, SSRF guard), `MOD-19`, **facade action registry** (invokes sibling modules strictly via exported facades — zero direct DB access).
* **Events Published**: `workflow.dlq_routed`, `workflow.loop_halted`.
* **Events Consumed**: All domain triggerable events (`event.published`, `form.submitted`, `order.confirmed`, `attendee.checked_in`, `session.attended`, `quiz.passed`, `document.signed`, `webhook.received`, `crm.contact_upserted`, etc.).
* **Permission Requirements**: `workflow:dlq:manage`, `workflow:action:http`; runs strictly inside originating `tenant_id` context (`BR-034`).
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (`hopDepth` guard, cron DST), `INT` (idempotent action retries, DLQ chaos kill/replay), `RLS-SEC` (`NEG-046`, `NEG-047` SSRF), `LOAD` (`PERF-06` + noisy-neighbor fairness).

### `MOD-21` — Approvals & Human Intervention (`modules/approvals` · `L: APPROVAL`)
* **Purpose**: Orchestrate human-in-the-loop approval gates with sequential/quorum voting, SLA escalations, separation-of-duties, and OOO delegation.
* **Core Responsibilities**: `SINGLE`, `SEQUENTIAL_CHAIN`, and `PARALLEL_QUORUM` (`ANY_ONE|MAJORITY|UNANIMOUS|N_OF_M`) tasks, atomic `FOR UPDATE` quorum computation (resumes workflow strictly once), SLA timers (`50/80/100%` reminders + escalate/auto-reject/fallback), `blockSelfApproval`, cycle-checked OOO delegation, mandatory rejection rationale, and unified Approval Inbox.
* **Features**: `APPROVAL-FR-001`–`004`; supports event publish gating, high-value refunds, contract approvals, and form requests.
* **Main Entities**: `approval_tasks`, `approval_decisions` (append-only), `approval_delegations`.
* **API Responsibilities**: `/api/v1/approvals/*`, `/api/v1/approvals/:id/decide`, `/api/v1/approvals/delegations/*`.
* **Dependencies**: `common`, `infrastructure` (BullMQ SLA timers, Socket.IO), `MOD-03`, `MOD-06`, `MOD-19` (resume port via event/facade).
* **Events Published**: `approval.requested`, `approval.reminded`, `approval.decided`, `approval.escalated`.
* **Events Consumed**: Triggered via `MOD-20` approval action node or Event/Refund gating request.
* **Permission Requirements**: `approval:task:decide` (assigned approver/delegate), `approval:delegation:manage_own`, `approval:inbox:read`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (quorum math, circular delegation check, rationale rule), `INT` (simultaneous `ANY_ONE` race, SLA escalation), `RLS-SEC` (`NEG-048`–`050`), `E2E`.

---

## BC-05 — Centralized AI Infrastructure & Assistants

### `MOD-22` — AI Infrastructure & Model Gateway (`modules/ai-gateway` · `M: AI`)
* **Purpose**: Act as the sole, governed, multi-provider control plane for 100% of LLM, embedding, moderation, RAG, prompt, tool, and metering calls.
* **Core Responsibilities**: Multi-provider routing & failover circuit breaker (Gemini primary → OpenAI/Anthropic/ZDR/BYOK), SemVer Prompt Registry (`DEV/STAGE/PROD` rollback `≤5s`), tenant token/USD budget gate (`80/95/100%`, `402 ERR-055`) & `ai_usage_ledger`, tenant-isolated `pgvector` RAG (`PUBLIC_EVENT` vs `INTERNAL` under `FORCE RLS`), PII redactor & prompt-injection guardrail, typed JSON-Schema Tool Registry (read-only + draft only — `BR-040`), and golden-set evaluation harness (`≥95%`).
* **Features**: `AI-FR-001`–`006`; `PERF-09` (TTFT `≤1.5s` Flash / `≤3.5s` Reasoning); **only module permitted to import vendor LLM SDKs**.
* **Main Entities**: `ai_prompts`, `ai_knowledge_bases`, `ai_kb_documents`, `ai_kb_chunks` (`pgvector` + RLS), `ai_usage_ledger` (append-only), `ai_eval_runs`.
* **API Responsibilities**: `/api/v1/ai/prompts/*`, `/api/v1/ai/knowledge-bases/*`, `/api/v1/ai/usage/*`, internal `AiGatewayFacade.{complete,stream,embed,ragSearch}`.
* **Dependencies**: `common`, `infrastructure` (`AiProviderPort`, `VectorStorePort`, KMS, BullMQ `q:batch`), `MOD-03` (AI budget/entitlement), `MOD-42` (BYOK KMS).
* **Events Published**: `ai.budget_threshold_reached`, `ai.provider_failed_over`, `ai.guardrail_blocked`, `ai.kb_indexed`.
* **Events Consumed**: `event.updated` / `site.published` (optional KB re-index), `privacy.erasure_completed` (cascade-delete subject KB/logs).
* **Permission Requirements**: `ai:gateway:invoke`, `ai:kb:manage`, `ai:prompt:manage`, `ai:usage:read`.
* **Tenant Ownership**: `TENANT-RLS` (`ai_prompts` overrides, `ai_usage_ledger`) / `WORKSPACE-RLS` (`ai_knowledge_bases`, `ai_kb_chunks`).
* **Testing Requirements**: `UNIT` (cost math, PII redaction), `INT` (provider failover chaos, prompt rollback, doc→chunk cascade delete), `RLS-SEC` + `AI-EVAL` (`NEG-051`–`053`, zero `INTERNAL` chunk leak to public bots), CI lint (`0` external SDK imports).

### `MOD-23` — AI Assistants (`modules/ai-assistants` · `N–R`)
* **Purpose**: Deliver **7 interactive operational & analytical AI copilots** that accelerate planning, building, support, registration, and business intelligence strictly via `MOD-22`.
* **Core Responsibilities**:
  1. *AI Event Planning Assistant* (`AIEVENT-FR-001..003`): Brief → schema-validated blueprint → transactional `DRAFT` materialization.
  2. *AI Form Generation Assistant* (`AIFORM-FR-001`): NL/PDF/DOCX → valid `DRAFT` Form AST.
  3. *AI Form Optimization Assistant* (`AIFORM-FR-002..003`): Real funnel drop-off diagnostics (`≥30` starts) → JSON-Patch draft.
  4. *AI Workflow Generation Assistant* (`AIWF-FR-001..002`): NL → validated `DRAFT/INACTIVE` DAG using real workspace entities only.
  5. *AI Registration Assistant* (`AIATT-FR-001`): Conversational cart/promo helper via deterministic pricing tools.
  6. *AI Attendee Support Agent* (`AIATT-FR-002..003`): Cited `PUBLIC_EVENT` RAG Q&A, bound self-order lookup, escalation tickets, static FAQ fallback.
  7. *AI Business Analytics & Proactive Insights* (`AIBIZ-FR-001, 003`): Read-only Semantic Layer AST BI (zero raw SQL — `BR-052`), PII-masked narratives, background anomaly & sentiment insights.
* **Features**: SSE streaming; zero auto-publish/auto-pay/auto-refund/auto-sign (`BR-040`, `BR-043`, `BR-045`, `BR-047`, `BR-050`, `BR-051`).
* **Main Entities**: `ai_conversations`, `ai_form_optimization_reports`, `ai_support_escalations`, `ai_business_insights`.
* **API Responsibilities**: `/api/v1/ai/{event-planner,form-generator,form-optimizer,workflow-generator,bi}/*` (+ `/stream` SSE), `/public/v1/ai/{registration,support}/*`.
* **Dependencies**: `common`, `infrastructure`, **`MOD-22` (sole LLM entry)** + read-only / draft-only facades on `MOD-07`, `MOD-11` (read prices only), `MOD-14` (save draft), `MOD-19` (save draft), `MOD-38` (read replica semantic AST). **Forbidden**: `MOD-25`, `MOD-27`, `MOD-31`, `MOD-11.revokeTicket`.
* **Events Published**: `ai.draft_materialized`, `ai.support_escalated`, `ai.anomaly_detected`.
* **Events Consumed**: `analytics.rollup_completed` (trigger proactive insights scan).
* **Permission Requirements**: Per-assistant RBAC (`ai:assistant:event_plan`, `form_gen`, `workflow_gen`, `bi_query`); public attendee rate limit `20 msgs/min`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (JSON-Patch/AST checks), `INT` (draft-only enforcement, `<30` starts gate, empty dataset no hallucination), `AI-EVAL` (`≥95%` golden set, citation check), `RLS-SEC` (`NEG-033`, `NEG-052`, `NEG-053`), `E2E`.

### `MOD-24` — AI Content Generation (`modules/ai-assistants/content` · `R: AIBIZ-FR-002`)
* **Purpose**: Draft brand-aligned executive post-event reports, website sections, Email/SMS/WhatsApp campaigns, and structured document templates as human-reviewable drafts.
* **Core Responsibilities**: Workspace Brand Kit tone injection, multi-variant copy generation, GSM-7 `160`-char SMS segment warnings, Meta WhatsApp template placeholder compliance checks, executive report narrative grounded strictly in verified KPIs, and draft persistence.
* **Features**: `AIBIZ-FR-002`; never auto-sends campaigns or auto-publishes pages (`BR-054`).
* **Main Entities**: `ai_content_drafts`.
* **API Responsibilities**: `/api/v1/ai/content/{report,website-copy,campaign,doc-template}` (+ `/stream` SSE).
* **Dependencies**: `common`, `infrastructure`, `MOD-22`, read-only DTOs from `MOD-07`, `MOD-09`, `MOD-30`, `MOD-38`.
* **Events Published**: `ai.content_draft_created`.
* **Events Consumed**: None.
* **Permission Requirements**: `ai:assistant:content_gen` (plus target module draft perm when applying).
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (SMS GSM-7/UCS-2 warning, WA placeholder validator), `INT` (draft-only flag, KPI grounding), `AI-EVAL`.

---

## BC-06 — Payments, Orders, Financial Ledger & SaaS Billing

### `MOD-25` — Payments (`modules/payments` · `S: PAYMENT`)
* **Purpose**: Abstract PCI-minimized payment processing, idempotent signed webhook settlement, refunds, disputes, and daily gateway payout reconciliation.
* **Core Responsibilities**: Pluggable `PaymentProviderPort` (Stripe Connect primary, PayPal/Adyen extensible), zero raw PAN/CVV enforcement (`NEG-054`), KMS-encrypted tenant merchant credentials, integer minor-unit `payment_intents` & state machine, raw-body HMAC webhook ingress (`UNIQUE(provider, provider_event_id)`), full/partial refunds (remaining-refundable guard + optional `MOD-21` approval gate), dispute handling, and nightly reconciliation.
* **Features**: `PAYMENT-FR-001`–`004`; cleanly separates tenant event Connect revenue from SaaS platform billing merchant account.
* **Main Entities**: `payment_accounts`, `payment_intents`, `payment_transactions`, `payment_webhook_events`, `refunds`, `reconciliation_runs`.
* **API Responsibilities**: `/api/v1/payments/*`, `/hooks/v1/:provider/:tenantRef?`, `/api/v1/payments/:id/refund`.
* **Dependencies**: `common`, `infrastructure` (`PaymentProviderPort`, KMS, BullMQ `q:critical`), `MOD-03`, `MOD-27` (`LedgerFacade`).
* **Events Published**: `payment.intent_created`, `payment.succeeded`, `payment.failed`, `payment.refunded`, `chargeback.opened`, `reconciliation.mismatch`.
* **Events Consumed**: `ticket.cancelled` (initiate refund if eligible), `approval.decided` (execute gated high-value refund).
* **Permission Requirements**: `payment:account:manage`, `payment:transaction:read`, `payment:refund:execute`; webhook: raw-body HMAC signature.
* **Tenant Ownership**: `TENANT-RLS` (plus `WORKSPACE-RLS` on transaction views).
* **Testing Requirements**: `UNIT` (state machine, partial refund math, PAN regex), `INT` (`4×` concurrent webhook replay = `1` commit, invalid HMAC `400`, reconcile variance), `RLS-SEC` (`NEG-054`–`057`).

### `MOD-26` — Orders & Invoices (`modules/ticketing/orders` + `modules/ledger/invoices` · `H`, `T`)
* **Purpose**: Present the unified commercial order record and legally formatted, sequential, immutable invoices, receipts, and credit notes.
* **Core Responsibilities**: Order lifecycle (`PENDING_PAYMENT→CONFIRMED|EXPIRED|CANCELLED|PARTIALLY_REFUNDED|REFUNDED`), immutable line-item & tax snapshot capture, gap-free tenant/fiscal-year sequential numbering (`INV-YYYY-000001`, `CN-YYYY-000001`), legal entity/VAT fields, post-issue immutability (`409 ERR-069`), and PDF rendering via `MOD-30`.
* **Features**: `TICKET-FR-003` (order commit), `LEDGER-FR-002` (invoices/credit notes). *(Single-writer rule preserved: `orders` owned by `modules/ticketing`; `invoices` owned by `modules/ledger`).*
* **Main Entities**: `orders`, `order_items` (`ticketing`), `invoices`, `credit_notes` (`ledger`, immutable post-issue).
* **API Responsibilities**: `/api/v1/orders/*`, `/api/v1/invoices/*`, `/api/v1/invoices/:id/pdf`, `/public/v1/orders/:id/receipt`.
* **Dependencies**: `MOD-11`/`MOD-25`/`MOD-27`/`MOD-30` (read/render ports).
* **Events Published**: `order.created`, `order.confirmed`, `order.cancelled`, `invoice.issued`, `credit_note.issued`.
* **Events Consumed**: `payment.succeeded`, `payment.refunded`.
* **Permission Requirements**: `ticket:order:read`, `ledger:invoice:read`, `ledger:invoice:download`; attendee self: view own order/invoice.
* **Tenant Ownership**: `WORKSPACE-RLS` (`orders`) / `TENANT-RLS` (`invoices`, `credit_notes`).
* **Testing Requirements**: `UNIT` (minor-unit line sums), `INT` (`100` concurrent settlements = `100` gap-free sequential invoices; immutable update rejected), `RLS-SEC` (`NEG-058`).

### `MOD-27` — Financial Ledger & Tax Engine (`modules/ledger` · `T: LEDGER`)
* **Purpose**: Maintain an immutable, auditable double-entry accounting ledger and deterministic jurisdiction tax calculation engine.
* **Core Responsibilities**: Tax rule config (inclusive/exclusive, basis points `0–5000`, VAT reverse-charge, `TaxProviderPort` Stripe Tax/Avalara), chart of accounts, atomic double-entry journals (`SUM(debit_cents) === SUM(credit_cents) > 0`, single ISO-4217 currency per journal), append-only immutability triggers (corrections strictly via reversal entries), and multi-currency-segregated Trial Balance / Revenue / Tax / Payout reports.
* **Features**: `LEDGER-FR-001`, `003`, `004`; zero float arithmetic (`BIGINT` minor units).
* **Main Entities**: `tax_records`, `ledger_accounts`, `ledger_journals`, `ledger_postings` (immutable append-only).
* **API Responsibilities**: `/api/v1/ledger/{accounts,journals,trial-balance,reports}/*`, `/api/v1/tax-rules/*`.
* **Dependencies**: `common`, `infrastructure` (`TaxProviderPort`, `@repo/pricing-math`), `MOD-03`.
* **Events Published**: `ledger.journal_posted`, `ledger.reversal_posted`.
* **Events Consumed**: `payment.succeeded`, `payment.refunded`, `chargeback.opened`, `billing.invoice_paid` (all posted atomically via facade inside settlement txn where required).
* **Permission Requirements**: `ledger:journal:read`, `ledger:report:export`, `ledger:tax:manage`.
* **Tenant Ownership**: `TENANT-RLS`.
* **Testing Requirements**: `UNIT` (remainder allocation, DR=CR balance, multi-currency segregation), `INT` (unbalanced insert DB rejection, UPDATE/DELETE blocked), `RLS-SEC` (`NEG-058`).

### `MOD-28` — Subscription Management (`modules/billing/subscriptions` · `AE: BILLING`)
* **Purpose**: Manage commercial SaaS pricing plans, versioned plan grandfathering, self-serve subscription checkout, upgrades, downgrades, and entitlement syncing.
* **Core Responsibilities**: Versioned plan catalog (`Free/Starter`, `Pro`, `Team/Business`, `Agency`, `Edu`, `Enterprise`), add-on packs, `0%` ticket surcharge flag on paid tiers, mid-cycle proration upgrades, limit-checked downgrades (`409 ERR-102` if active seats/domains exceed target), and grandfathering isolation.
* **Features**: `BILLING-FR-001`–`002`.
* **Main Entities**: `plans` (global), `feature_definitions` (global), `subscriptions`, `subscription_items`.
* **API Responsibilities**: `/public/v1/plans`, `/api/v1/billing/subscription/*` (checkout, upgrade, downgrade, cancel).
* **Dependencies**: `common`, `infrastructure`, `MOD-03` (update entitlements), `MOD-25` (platform merchant account adapter), `MOD-27`.
* **Events Published**: `billing.subscription_created`, `billing.subscription_updated`, `billing.subscription_cancelled`.
* **Events Consumed**: `payment.succeeded` (platform billing webhook).
* **Permission Requirements**: `billing:subscription:manage` (Owner / Finance Admin).
* **Tenant Ownership**: `GLOBAL` (`plans`, `feature_definitions`); `TENANT-RLS` (`subscriptions`).
* **Testing Requirements**: `UNIT` (proration math), `INT` (upgrade unlock, downgrade over-limit block, grandfathered `v1`), `RLS-SEC` (`403 ERR-103` unauthorized role), `E2E`.

### `MOD-29` — Billing, Metering & Dunning (`modules/billing` · `AE: BILLING`)
* **Purpose**: Aggregate real-time metered usage (submissions, AI tokens, SMS/WA, emails, storage, seats), manage the customer billing portal/invoices, and automate payment recovery (dunning).
* **Core Responsibilities**: Append-only usage meter event ingestion, rollup syncing to `MOD-03` soft-grace counters (`≥10%` burst / `72h`), SaaS invoice/VAT ID management, Customer Billing Portal, automated renewal retry & dunning schedule (`Day 0→3→7→14` keeping live events online), and end-of-period cancellation handling.
* **Features**: `BILLING-FR-003`–`004`.
* **Main Entities**: `usage_meter_events` (partitioned), `billing_invoices`, `dunning_attempts`.
* **API Responsibilities**: `/api/v1/billing/{usage,invoices,portal,payment-methods}/*`.
* **Dependencies**: `common`, `infrastructure`, `MOD-03`, `MOD-25`, `MOD-28`, `MOD-33` (dunning emails).
* **Events Published**: `billing.dunning_started`, `billing.invoice_paid`, `billing.dunning_recovered`, `billing.overage_recorded`.
* **Events Consumed**: `form.submitted`, `ai.budget_threshold_reached` / AI usage rollup, `email.sent`, `msg.delivered`, `file.uploaded`.
* **Permission Requirements**: `billing:invoice:read`, `billing:portal:manage`.
* **Tenant Ownership**: `TENANT-RLS`.
* **Testing Requirements**: `UNIT` (overage unit rates), `INT` (dunning retry clock simulation keeping conference live, recovery webhook), `E2E`.

---

## BC-07 — Dynamic Documents & Electronic Signatures

### `MOD-30` — Documents (`modules/documents` · `U: DOC`)
* **Purpose**: Build branded document templates from live cross-domain merge tokens and render high-fidelity sandboxed PDFs asynchronously.
* **Core Responsibilities**: Visual template studio & versioning (`v1` immutable once docs generated), typed cross-domain merge token resolver (Event, Ticket, Order, Invoice, Form, CRM), network-isolated Headless Chromium PDF worker (`worker-rendering`, `≤2.5s` p95 `PERF-08`) + lightweight PDFKit for receipts, Unicode/RTL/CJK fonts, SSRF-blocked image loader, SHA-256 hashing, and batch generation (`≤5,000` docs without starving interactive queue).
* **Features**: `DOC-FR-001`–`003`.
* **Main Entities**: `doc_templates`, `doc_template_versions`, `generated_docs`.
* **API Responsibilities**: `/api/v1/doc-templates/*`, `/api/v1/documents/{generate,batch}`, `/api/v1/documents/:id/download`.
* **Dependencies**: `common`, `infrastructure` (`PdfRendererPort`, `StoragePort`, SSRF guard, `q:rendering`), `MOD-17`, read DTOs from `MOD-07/11/16/26/32`.
* **Events Published**: `document.generated`, `document.failed`, `document.batch_completed`.
* **Events Consumed**: `session.attended` / `quiz.passed` (when configured for certificate gen), `invoice.issued` (render invoice PDF), `ticket.issued` (receipt/pass PDF).
* **Permission Requirements**: `doc:template:{create,read,update,publish}`, `doc:generated:{create,read,download}`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (merge token validator, missing token `422`), `INT` (SSRF probe blocked, SHA-256 integrity, version pinning, batch fairness), `RLS-SEC` (`NEG-047`), `LOAD` (`PERF-08`).

### `MOD-31` — E-Signatures (`modules/esignatures` · `V: ESIGN`)
* **Purpose**: Collect legally binding, tamper-evident electronic signatures (ESIGN/UETA/eIDAS) with audit certificates and pluggable external provider support.
* **Core Responsibilities**: Multi-signer envelopes (`SEQUENTIAL` / `PARALLEL`), field placement, explicit consent capture, optional email/SMS OTP, voiding & declining state machine, pluggable `ESignProviderPort` (Built-in Native Engine + DocuSign/Dropbox Sign adapters), flattened sealed PDF + immutable Completion Audit Certificate (IP, UA, UTC timestamps, pre/post SHA-256 hashes), and WORM S3 archival.
* **Features**: `ESIGN-FR-001`–`003`.
* **Main Entities**: `esign_envelopes`, `esign_signers`, `esign_audit_events` (append-only).
* **API Responsibilities**: `/api/v1/esign/envelopes/*`, `/public/v1/esign/sign/:token/*`, `/hooks/v1/esign/:provider`.
* **Dependencies**: `common`, `infrastructure` (`ESignProviderPort`, `StoragePort`, KMS), `MOD-30`, `MOD-33` (signer emails).
* **Events Published**: `esign.sent`, `esign.viewed`, `esign.signed`, `esign.completed`, `esign.declined`, `esign.voided`.
* **Events Consumed**: `esign.provider_webhook` (normalized callback).
* **Permission Requirements**: `esign:envelope:{create,read,send,void}`; Signer: cryptographically signed time-bounded link token.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (sequential turn check, consent required), `INT` (native full cycle, 1-byte tamper breaks SHA-256, void invalidates links), `RLS-SEC`, `E2E`.

---

## BC-08 — Unified CRM & Omnichannel Communications

### `MOD-32` — CRM (`modules/crm` · `W: CRM`)
* **Purpose**: Maintain the single tenant-wide deduplicated Contact & Company identity graph, dynamic behavioral segments, and immutable consent ledger.
* **Core Responsibilities**: Contact & Company CRUD, custom fields, lifecycle stages, CSV import (`≤50,000` rows w/ error CSV download), async cross-module auto-enrichment (LTV, events attended, 360° timeline), atomic duplicate contact merge (re-parenting 100% of children), dynamic segment AST evaluator (`depth ≤5`), and append-only `consent_records` ledger checked strictly pre-send by all messaging channels.
* **Features**: `CRM-FR-001`–`004`.
* **Main Entities**: `crm_companies`, `crm_contacts`, `crm_segments`, `consent_records` (append-only).
* **API Responsibilities**: `/api/v1/crm/{contacts,companies,segments,consents}/*`, `/api/v1/crm/contacts/merge`, `/api/v1/crm/contacts/import`.
* **Dependencies**: `common`, `infrastructure` (PG, Read Replica, `q:batch`), `MOD-03`, `MOD-06`.
* **Events Published**: `crm.contact_upserted`, `crm.contact_merged`, `crm.consent_changed`.
* **Events Consumed**: `form.submitted` (if non-anonymous & mapped), `ticket.issued`, `attendee.checked_in`, `document.signed`, `msg.opted_out`, `email.complained`.
* **Permission Requirements**: `crm:contact:{create,read,update,merge,import,delete}`, `crm:segment:manage`, `crm:consent:read`, `pii:read_unmasked`.
* **Tenant Ownership**: `TENANT-RLS` (shared tenant identity graph with optional workspace-scoped views).
* **Testing Requirements**: `UNIT` (email/E.164 normalization, segment AST), `INT` (`10K` CSV import, atomic merge 0 orphans, consent revocation blocks dispatch), `RLS-SEC`, `LOAD`.

### `MOD-33` — Email & Notifications (`modules/communications/email` · `X: EMAIL`, `MRG-02`)
* **Purpose**: Deliver mission-critical transactional emails, visual marketing campaigns with deliverability protection, and in-app notification center events.
* **Core Responsibilities**: Responsive email template studio w/ merge tags & RFC 8058 one-click `List-Unsubscribe`, physical sender compliance check, dedicated transactional vs. marketing ESP pools (`EmailProviderPort`), DKIM/SPF/DMARC domain auth, scheduled & A/B campaign runner (mid-send cancel barrier), bounce/complaint webhook auto-suppression, tenant marketing auto-pause (`>5%` bounce / `>0.1%` complaint over `≥100` sends), plus supplemental in-app notification inbox (`MRG-02`).
* **Features**: `EMAIL-FR-001`–`003`; consent & suppression gate strictly checked immediately pre-send.
* **Main Entities**: `email_templates`, `sender_domains`, `campaigns`, `suppression_list`, `message_logs` (`EMAIL`), `in_app_notifications` *(proposed `MRG-02`)*.
* **API Responsibilities**: `/api/v1/email/{templates,domains,campaigns,suppressions}/*`, `/api/v1/notifications/*`, `/hooks/v1/esp/:provider`.
* **Dependencies**: `common`, `infrastructure` (`EmailProviderPort`, `q:critical` transactional, `q:campaigns` bulk), `MOD-03` (quota), `MOD-32` (segments & consent gate).
* **Events Published**: `email.sent`, `email.delivered`, `email.opened`, `email.clicked`, `email.bounced`, `email.complained`, `email.pool_paused`.
* **Events Consumed**: `auth.*` (verify/reset/security alerts), `org.member_invited`, `ticket.issued`, `invoice.issued`, `approval.requested`, `esign.sent`, `billing.dunning_started`.
* **Permission Requirements**: `email:template:manage`, `email:domain:manage`, `email:campaign:{create,send,cancel}`, `notif:own:read`.
* **Tenant Ownership**: `TENANT-RLS` (`sender_domains`, `suppression_list`) / `WORKSPACE-RLS` (`templates`, `campaigns`).
* **Testing Requirements**: `UNIT` (HTML compile, `List-Unsubscribe`, unverified domain block), `INT` (consent gate, cancel barrier, bounce auto-pause without halting transactional OTP/tickets), `E2E`.

### `MOD-34` — SMS & Messaging Integrations (`modules/communications/messaging` · `Y: MSG`)
* **Purpose**: Power compliant SMS and WhatsApp Business messaging, unified multi-channel contact communication history, and recipient self-serve Preference Center.
* **Core Responsibilities**: Twilio/Vonage SMS adapter (E.164 check, GSM-7/UCS-2 segment estimator, quiet hours, A2P TPS shaper, `STOP` auto-opt-out `≤5s`), Meta WhatsApp Cloud API adapter (pre-approved templates outside 24h window, inbound reply routing to Organizer Inbox / `MOD-23`), unified Email+SMS+WA+Push timeline, and signed passwordless Preference Center.
* **Features**: `MSG-FR-001`–`004`; atomic SMS/WA credit deduction.
* **Main Entities**: `messaging_channels`, `whatsapp_templates`, `message_logs` (`SMS`/`WHATSAPP`/`PUSH`), `preference_tokens`.
* **API Responsibilities**: `/api/v1/messaging/{channels,templates,sms,whatsapp,history}/*`, `/public/v1/preferences/:token`, `/hooks/v1/{twilio,whatsapp}`.
* **Dependencies**: `common`, `infrastructure` (`MessagingProviderPort`, KMS, `q:campaigns`), `MOD-03` (credits), `MOD-32` (`checkConsent`).
* **Events Published**: `msg.sent`, `msg.delivered`, `msg.read`, `msg.failed`, `msg.opted_out`, `msg.inbound_received`.
* **Events Consumed**: `workflow` action calls, `MOD-33` writes email entries into unified timeline read model.
* **Permission Requirements**: `msg:channel:configure`, `msg:sms:send`, `msg:whatsapp:send`, `msg:history:read`; public signed token for own prefs.
* **Tenant Ownership**: `TENANT-RLS`.
* **Testing Requirements**: `UNIT` (E.164, GSM-7 vs UCS-2 segments, WA placeholder schema), `INT` (`STOP ≤5s` opt-out, 24h template enforcement, credit deduction), `RLS-SEC` (preference token isolation), `E2E`.

---

## BC-09 — Integration Marketplace, Webhooks & Developer Platform

### `MOD-35` — Integration Marketplace (`modules/integrations` · `Z: INTEG`)
* **Purpose**: Provide a curated catalog of SaaS connectors, a KMS envelope-encrypted OAuth2 token vault, and resilient outbound connector execution.
* **Core Responsibilities**: Connector catalog CRUD (`Salesforce`, `HubSpot`, `Google`, `M365`, `Slack`, `Zoom`, `Webex`, `Mailchimp`, `QuickBooks`, `Xero`, `Zapier`, `Make`, `n8n`), OAuth2+PKCE connection lifecycle w/ CSRF `state`, KMS-encrypted token vault with Redis mutex preventing concurrent refresh races, field mapping validator, connector test harness, isolated `429 Retry-After` queue, and `NEEDS_REAUTH` alerts.
* **Features**: `INTEG-FR-001`–`003`; disconnect immediately wipes encrypted secrets (`BR-077`).
* **Main Entities**: `integration_catalog` (global), `oauth_connections` (KMS ciphertext), `connector_mappings`, `connector_sync_logs`.
* **API Responsibilities**: `/api/v1/integrations/catalog`, `/api/v1/integrations/oauth/{init,callback}`, `/api/v1/integrations/connections/*`, `/api/v1/integrations/connections/:id/test`.
* **Dependencies**: `common`, `infrastructure` (`ConnectorAdapterRegistry`, KMS, Redis mutex, `q:workflows`), `MOD-03`, `MOD-42`.
* **Events Published**: `integration.connected`, `integration.token_failed`, `integration.revoked`, `integration.sync_completed`.
* **Events Consumed**: Invoked by `MOD-20` workflow connector nodes or manual sync requests.
* **Permission Requirements**: `integ:marketplace:browse`, `integ:connection:{create,manage,delete,test}`.
* **Tenant Ownership**: `GLOBAL` (`integration_catalog`); `TENANT-RLS` / `WORKSPACE-RLS` (`oauth_connections`, `connector_mappings`).
* **Testing Requirements**: `UNIT` (mapping type compat), `INT` (PKCE state validation, concurrent token refresh mutex, `429 Retry-After`, revoke wipe), `RLS-SEC` (ciphertext-only DB dump), `E2E`.

### `MOD-36` — Webhooks (`modules/webhooks` · `AA: WEBHOOK`)
* **Purpose**: Deliver reliable, SSRF-safe, HMAC-signed outbound event webhooks and authenticated schema-validated inbound webhook ingestion.
* **Core Responsibilities**: Outbound endpoint subscriptions, dual-secret zero-downtime rotation, `HMAC-SHA256(ts+"."+rawBody)` signing, strict SSRF egress validator (blocks RFC1918/loopback/metadata across redirect hops), `10s` timeout, `8×` backoff over `24h`, auto-disable after `50` consecutive fails, 30d delivery logs + manual replay, and authenticated inbound endpoints (`≤5MB`, JSON Schema check).
* **Features**: `WEBHOOK-FR-001`–`002`.
* **Main Entities**: `webhook_endpoints`, `webhook_deliveries` (monthly partitioned), `inbound_webhooks`.
* **API Responsibilities**: `/api/v1/webhooks/*`, `/api/v1/webhooks/:id/deliveries/:delId/replay`, `/hooks/v1/inbound/:endpointId`.
* **Dependencies**: `common`, `infrastructure` (SSRF guard, KMS secret crypto, `q:workflows`), `MOD-03`.
* **Events Published**: `webhook.delivery_succeeded`, `webhook.delivery_exhausted`, `webhook.endpoint_disabled`, `webhook.received`.
* **Events Consumed**: Subscribes generically to outbox events matching tenant's configured event topic patterns.
* **Permission Requirements**: `webhook:endpoint:{create,read,update,delete,replay}`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (HMAC verification, dual-secret check), `INT` (8× retry, auto-disable, replay exact historical body, inbound schema `422`), `RLS-SEC` (`NEG-047` SSRF).

### `MOD-37` — Developer Platform & Public API Keys (`modules/developer-portal` + `webhooks/api-keys` · `AA`, `AH`)
* **Purpose**: Empower enterprise developers and AI agent ecosystems via scoped API keys, isolated sandboxes, OpenAPI 3.1 docs, webhook debuggers, SDKs, and MCP-compatible tool servers.
* **Core Responsibilities**: Scoped prefix-routed API keys (`pk_live_*`/`pk_test_*` or `sk_*` hashed SHA-256, shown once, CIDR allowlist, ceiling check, `≤1s` revoke), isolated Sandbox workspaces (zero real Stripe/Email/SMS), CI-synced OpenAPI 3.1 spec & interactive explorer, webhook debugger/synthetic sender, TS/Python SDK generation, and RLS/RBAC-enforced MCP server (`tools/list`, `tools/call`).
* **Features**: `WEBHOOK-FR-003`, `DEVPORTAL-FR-001`–`004`.
* **Main Entities**: `api_keys` (SHA-256 hash only), `developer_apps`, `sandbox_request_logs`.
* **API Responsibilities**: `/api/v1/developer/*`, `/api/v1/api-keys/*`, `/ext/v1/*`, `/ext/v1/openapi.json`, `/mcp/v1/*`.
* **Dependencies**: `common`, `infrastructure` (Redis key-revoke cache, rate limiter), `MOD-03`, `MOD-06`, `MOD-36`.
* **Events Published**: `dev.api_key_created`, `dev.api_key_revoked`, `dev.sandbox_reset`.
* **Events Consumed**: None.
* **Permission Requirements**: `dev:apikey:{create,read,revoke}`, `dev:sandbox:manage`, `dev:mcp:invoke`.
* **Tenant Ownership**: `TENANT-RLS` (`api_keys`, `developer_apps`).
* **Testing Requirements**: `UNIT` (CIDR check, scope ceiling), `INT` (sandbox blocks live side effects, OpenAPI zero-drift check, instant revoke), `RLS-SEC` (`NEG-055`, `NEG-059`, MCP cross-tenant `0` leaks), `E2E`.

---

## BC-10 — Analytics, Reporting & Mobile Experiences

### `MOD-38` — Analytics (`modules/analytics` · `AB: ANALYTICS`)
* **Purpose**: Collect platform-wide behavioral telemetry asynchronously and power low-latency, read-replica-backed operational and executive dashboards.
* **Core Responsibilities**: Non-blocking telemetry collector (`analytics_events` monthly partitioned), hourly/daily rollup jobs (`analytics_rollups`, `analytics_form_field_stats`), 7 pre-built dashboards (`Portfolio`, `Sales`, `Form Funnel`, `Check-In Live`, `Surveys/NPS`, `Finance/Tax`, `CRM Attribution`), and read-only Semantic Layer AST executor serving both UI charts and `MOD-23` AI BI.
* **Features**: `ANALYTICS-FR-001`–`002`; `PERF-07` (`≤800ms` p95 on 100K rows, `≤2.5s` on 1M+); `AnalyticsQueryPort` escape hatch for future ClickHouse/OLAP.
* **Main Entities**: `analytics_events` (partitioned), `analytics_rollups`, `analytics_form_field_stats`.
* **API Responsibilities**: `/api/v1/analytics/dashboards/:type`, `/api/v1/analytics/semantic-query`, `/public/v1/telemetry/events`.
* **Dependencies**: `common`, `infrastructure` (`ReadReplicaService`, `q:batch`), `MOD-03`, `MOD-06` (`pii:read_unmasked`).
* **Events Published**: `analytics.rollup_completed`.
* **Events Consumed**: All domain events (telemetry sink: `event.*`, `form.*`, `registration.*`, `order.*`, `ticket.*`, `checkin.*`, `survey.*`, `email.*`, `workflow.*`).
* **Permission Requirements**: `analytics:dashboard:read`, `pii:read_unmasked`.
* **Tenant Ownership**: `WORKSPACE-RLS` / `TENANT-RLS` (Portfolio executive scope).
* **Testing Requirements**: `UNIT` (semantic AST validator), `INT` (SQL accuracy match, zero OLTP primary hits for dashboards), `RLS-SEC` (`NEG-033`), `LOAD` (`PERF-07`).

### `MOD-39` — Reporting & Scheduled Exports (`modules/analytics/reporting` · `AB: ANALYTICS`)
* **Purpose**: Build custom multi-dataset reports, stream large CSV/XLSX/PDF exports safely in the background, share white-label agency links, and deliver recurring scheduled digests.
* **Core Responsibilities**: Drag-and-drop Custom Report Builder (approved semantic dataset joins only), password-protected read-only white-label Agency client links, sync streaming exports (`≤10K` rows) vs. async `worker-batch` S3 exports (`>10K` rows), IANA-TZ recurring report scheduler (`≤50` recipients, auto-pause if owner removed), and PII masking enforcement.
* **Features**: `ANALYTICS-FR-003`–`004`.
* **Main Entities**: `custom_reports`, `report_share_links`, `scheduled_reports`, `async_exports`.
* **API Responsibilities**: `/api/v1/reports/*`, `/api/v1/reports/exports/*`, `/api/v1/reports/schedules/*`, `/public/v1/reports/shared/:token`.
* **Dependencies**: `common`, `infrastructure` (`ReadReplicaService`, `StoragePort`, `PdfRendererPort`, `q:batch`), `MOD-33` (digest delivery), `MOD-38`.
* **Events Published**: `analytics.export_ready`, `analytics.report_sent`, `analytics.schedule_paused`.
* **Events Consumed**: `org.member_removed` (auto-pause schedules owned by removed user).
* **Permission Requirements**: `report:builder:{create,read,update,share,delete}`, `report:export:execute`, `pii:read_unmasked`.
* **Tenant Ownership**: `WORKSPACE-RLS`.
* **Testing Requirements**: `UNIT` (join allowlist), `INT` (100K-row export no API timeout, owner-removal auto-pause, PII masked), `RLS-SEC` (white-label link isolation), `E2E`, `LOAD`.

### `MOD-40` — Mobile Experience & Attendee PWA (`modules/mobile-sync/attendee` + `apps/web-pwa` · `AC: MOBILE`)
* **Purpose**: Deliver the installable responsive PWA shell, Attendee Mobile Wallet/Agenda experience, and Web Push notification delivery.
* **Core Responsibilities**: Web App Manifest & Workbox Service Worker caching, attendee-scoped encrypted offline QR Pass Wallet (`≥256×256px` w/ dark-mode white quiet-zone), bookmarked schedule, self-serve invoice/transfer links, logout IndexedDB wipe (`BR-085`), Web Push (VAPID) subscription management & stale `410` endpoint pruning, and reconnect delta sync.
* **Features**: `MOBILE-FR-001`–`003`; zero foreign attendee PII ever cached locally (`BR-083`).
* **Main Entities**: `push_subscriptions`, `attendee_bookmarks`.
* **API Responsibilities**: `/api/v1/mobile/wallet`, `/api/v1/mobile/bookmarks/*`, `/api/v1/mobile/push-subscriptions/*`.
* **Dependencies**: `common`, `infrastructure` (Web Push VAPID), `MOD-07` (agenda), `MOD-11` (own QR passes), `MOD-12`.
* **Events Published**: `push.sent`, `push.subscription_pruned`.
* **Events Consumed**: `event.session_updated`, `waitlist.promoted`, `poll.opened`, `ticket.transferred`.
* **Permission Requirements**: Authenticated Attendee (own resources strictly); push opt-in/out self.
* **Tenant Ownership**: `TENANT-RLS` (bound to verified attendee's `tenant_id` + `user_id`).
* **Testing Requirements**: `INT` (`410` push prune, delta sync), `RLS-SEC` (zero foreign attendee data, logout wipes IndexedDB), `E2E` (Lighthouse PWA, `375px` responsive, airplane-mode QR).

### `MOD-41` — Staff Offline Check-In PWA Sync (`modules/mobile-sync/checkin-sync` + `apps/web-pwa` · `AD: CHECKINPWA`)
* **Purpose**: Enable zero-connectivity venue check-in operations with encrypted local manifests, `≤50ms` cryptographic QR verification, and conflict-aware delta synchronization.
* **Core Responsibilities**: Compact gzipped attendee manifest endpoint (`<8MB` for `50K` attendees) + public event QR verification key, WebCrypto AES-GCM IndexedDB cache, device clock-skew check (`>300s` blocked), instant remote-revoke wipe (`403 ERR-098`), offline queue persistence across restarts, idempotent batched delta upload (`≤500`/req by `offline_sync_id`), and multi-device conflict resolution (earliest `scanned_at_client` primary + supervisor alert `ERR-099`).
* **Features**: `CHECKINPWA-FR-001`–`003`; `PERF-05 ≤50ms` offline local scan.
* **Main Entities**: `checkin_device_sessions`, `checkin_sync_batches`, `checkin_conflicts`.
* **API Responsibilities**: `/api/v1/checkin-pwa/events/:eventId/manifest`, `/api/v1/checkin-pwa/events/:eventId/sync`, `/api/v1/checkin-pwa/events/:eventId/conflicts`.
* **Dependencies**: `common`, `infrastructure` (`@repo/qr-crypto`, Socket.IO), `MOD-07`, `MOD-11`, `MOD-13` (append-only commit).
* **Events Published**: `checkin.sync_batch_received`, `checkin.sync_conflict_detected`, `checkin.device_revoked`.
* **Events Consumed**: `event.collaborator_removed` (revoke active staff device token immediately).
* **Permission Requirements**: `checkin:pwa:sync` (event-pinned staff JWT; immediate revoke check).
* **Tenant Ownership**: `WORKSPACE-RLS` (pinned `tenant_id` + `event_id`).
* **Testing Requirements**: `UNIT` (offline crypto verify, skew check), `INT` (2-device 60-min outage merge, idempotent retry, conflict alert), `RLS-SEC` (`NEG-039`, `NEG-041`), `E2E` + `LOAD` (`≤50ms` scan).

---

## BC-11 — Security, Privacy, Compliance & Audit Logs

### `MOD-42` — Security & Secrets Management (`modules/security-privacy/security` · `AF: SEC`)
* **Purpose**: Enforce cryptographic standards, KMS envelope encryption/rotation, secrets hygiene, security HTTP baseline, and automated data retention policies.
* **Core Responsibilities**: Cloud KMS / Vault envelope crypto facade (`encryptSecret`/`decryptSecret` w/ `kms_key_version_id` seamless rotation), TLS 1.3/HSTS/CSP/CORS/CSRF policy config, automated retention scheduler (`30–3650d`, ledger `≥7 yrs`), Legal Hold checks (skipping held records), and anomaly alert dispatching to SIEM.
* **Features**: `SEC-FR-001`–`002`; zero hardcoded secrets (`BR-094`).
* **Main Entities**: `data_retention_policies`, `legal_holds`, `security_alert_rules`.
* **API Responsibilities**: `/api/v1/security/{retention-policies,legal-holds,alerts,siem}/*`.
* **Dependencies**: `common`, `infrastructure` (KMS, `q:batch`), `MOD-03`, `MOD-44`.
* **Events Published**: `security.anomaly_detected`, `retention.purge_completed`, `legal_hold.activated`.
* **Events Consumed**: `auth.token_reuse_detected`, `org.role_updated` (privilege checks), `ai.guardrail_blocked`, `webhook.endpoint_disabled`.
* **Permission Requirements**: `sec:policy:manage`, `sec:legal_hold:manage`, `sec:siem:configure`.
* **Tenant Ownership**: `TENANT-RLS` (tenant policies/holds); platform KMS keys `GLOBAL`.
* **Testing Requirements**: `UNIT` (envelope encrypt/rotate round-trip), `INT` (legal hold blocks purge, key rotation decrypts old rows), `RLS-SEC` (SAST/secret scan/OWASP headers).

### `MOD-43` — Privacy, Consent DSR & Compliance (`modules/security-privacy/privacy` · `AG: PRIVACY`)
* **Purpose**: Automate GDPR/CCPA Data Subject Requests (Access/Portability/Rectification/Erasure), maintain threat/pentest tracking, and export live compliance evidence bundles.
* **Core Responsibilities**: Verified DSR intake (OTP/JWT), cross-domain Access/Portability packager (encrypted JSON+PDF archive, 7d expiry, GDPR `30d`/CCPA `45d` SLA), Legal-Hold-aware Erasure orchestrator (anonymizes Tenant A only, preserves statutory ledger totals, cascades S3/Search/AI KB), SHA-256 Completion Certificate, STRIDE threat/pentest registry, and live SOC 2/ISO 27001/GDPR evidence exporter (`CON-05`, zero fake attestations).
* **Features**: `PRIVACY-FR-001`–`003`.
* **Main Entities**: `dsr_requests`, `dsr_task_statuses`, `compliance_evidence_snapshots`, `pentest_findings`.
* **API Responsibilities**: `/api/v1/privacy/dsr/*`, `/public/v1/privacy/dsr/verify`, `/api/v1/compliance/evidence/*`.
* **Dependencies**: `common`, `infrastructure` (`StoragePort`, KMS, `q:batch`), `MOD-42` (legal holds), `MOD-44` + **read/anonymize export port** across domains (`MOD-01/02/12/16/18/23/32/34`).
* **Events Published**: `dsr.export_ready`, `privacy.erasure_completed`, `compliance.bundle_generated`.
* **Events Consumed**: None.
* **Permission Requirements**: `privacy:dsr:manage`, `compliance:evidence:export`; public subject verification via OTP/signed token.
* **Tenant Ownership**: `TENANT-RLS`.
* **Testing Requirements**: `INT` (multi-tenant subject erase affects Tenant A only, ledger totals preserved, legal hold blocks), `RLS-SEC` (0 foreign rows in export, `7d` link expiry), `E2E`, `OPS-AUDIT`.

### `MOD-44` — Audit Logs (`modules/security-privacy/audit` · `A`, `C`, `AF`)
* **Purpose**: Provide a unified, tamper-evident, append-only audit trail spanning authentication, organization governance, and high-severity security events with SIEM streaming.
* **Core Responsibilities**: Append-only persistence (`UPDATE`/`DELETE` denied by DB role & triggers — `ERR-104`), SHA-256 hash chaining (`prev_hash` + `entry_hash`) on `security_audit_logs`, nightly chain integrity verifier, unified searchable/filterable read & CSV/JSON export API, and async OCSF/JSON SIEM webhook sink.
* **Features**: `AUTH` audit (`P030`), `ORG-FR-006` (`P040`), `SEC-FR-003` (`P137`). *(Resolves `UMB-05` federated vs. unified query view).*
* **Main Entities**: `auth_audit_logs`, `org_audit_logs`, `security_audit_logs` (all monthly partitioned, append-only).
* **API Responsibilities**: `/api/v1/audit-logs` (unified view w/ source filter), `/api/v1/audit-logs/export`, `/api/v1/audit-logs/verify-chain`.
* **Dependencies**: `common`, `infrastructure` (PG, `q:batch`, SSRF-guarded SIEM sink). *(Zero dependencies on core business domains — safe to be depended upon by Foundation).*
* **Events Published**: `audit.chain_tamper_detected`.
* **Events Consumed**: Written synchronously inside domain TXNs via `AuditFacade` (guaranteed atomicity) + async SIEM fan-out.
* **Permission Requirements**: `auth:audit:read`, `org:audit:read`, `org:audit:export`, `sec:audit:read`.
* **Tenant Ownership**: `TENANT-RLS` (plus platform-level audit rows viewable only by Super Admins).
* **Testing Requirements**: `UNIT` (SHA-256 hash chain), `INT` (tampered row breaks verifier, SIEM delivery), `RLS-SEC` (`NEG-020` `UPDATE`/`DELETE` denied).

---

## BC-12 — Platform Administration, Monitoring & Delivery Assurance

### `MOD-45` — Platform Administration & Feature Flags (`modules/platform-admin` · `AI: ADMIN`)
* **Purpose**: Give internal SaaS Super Admins full operational visibility, safe audited tenant support tools, real-time feature flags/kill-switches, and incident controls.
* **Core Responsibilities**: Global tenant directory & health/MRR/AI-margin dashboard (hardware WebAuthn MFA + optional IP/VPN allowlist mandatory), audited `≤30 min` tenant impersonation (requires `≥15`-char ticket ref, logged visibly inside tenant's `security_audit_logs`), phishing/abuse takedowns (`451 ERR-113`), quota/plan overrides, Redis Pub/Sub feature flags (`≤2s` cluster-wide kill-switch), global config, and degraded-mode incident console.
* **Features**: `ADMIN-FR-001`–`004`.
* **Main Entities**: `feature_flags`, `global_config`, `impersonation_sessions`, `incident_records`, `abuse_takedowns`.
* **API Responsibilities**: `/admin/v1/{tenants,impersonations,takedowns,flags,config,incidents,metrics}/*` (isolated `admin.<domain>` origin).
* **Dependencies**: `common`, `infrastructure` (Redis Pub/Sub, audited bypass DB port), `MOD-03`, `MOD-29`, `MOD-44`, `MOD-46`.
* **Events Published**: `admin.impersonation_started`, `admin.feature_flag_changed`, `admin.incident_mode_changed`, `admin.takedown_enforced`.
* **Events Consumed**: Consumes aggregated read-only health/alert feeds from `MOD-46`.
* **Permission Requirements**: `platform:admin:*` (reachable **never** by any customer tenant JWT — `NEG-060`, `BR-004`).
* **Tenant Ownership**: `GLOBAL` / Audited cross-tenant bypass (writes immutable `security_audit_logs`).
* **Testing Requirements**: `UNIT` (flag evaluation rules), `INT` (`≤2s` kill-switch propagation across 2 pods, `451` takedown, `30m` impersonation expiry), `RLS-SEC` (`NEG-060`), `E2E`.

### `MOD-46` — System Monitoring & Performance (`platform/observability-ops` · `AJ: PERF`)
* **Purpose**: Instrument end-to-end observability, multi-tier caching/DB/queue performance hygiene, and verifiable disaster recovery readiness across the entire platform.
* **Core Responsibilities**: OpenTelemetry tracing/metrics/Pino PII-redacted JSON logging (`correlation_id` + `tenant_id`), Prometheus golden-signal dashboards & burn-rate alerts, Redis cache hygiene & single-flight wrappers, composite index & partitioning governance (`EXPLAIN ANALYZE` CI gate), BullMQ queue-pool scaling (KEDA specs), health/readiness probes (`/health/live`, `/health/ready`), and automated PITR backup/restore drill runner (`RPO ≤5m`, `RTO ≤30m`).
* **Features**: `PERF-FR-001`–`005`.
* **Main Entities**: `dr_drill_reports` (ops metadata; metrics/traces/logs live in OTel backend).
* **API Responsibilities**: `/health/live`, `/health/ready`, `/metrics` (internal scrape port only, non-public).
* **Dependencies**: `common`, `infrastructure` (OTel SDK, PG, Redis, S3).
* **Events Published**: Alerting webhooks to PagerDuty/Opsgenie/Slack.
* **Events Consumed**: Telemetry emitted by all runtime modules (`MOD-01`–`MOD-45`).
* **Permission Requirements**: Internal network / scrape token; DR reports `platform:ops:read`.
* **Tenant Ownership**: `GLOBAL` (strictly zero raw PII, JWTs, or secrets in telemetry — `BR-105`).
* **Testing Requirements**: `INT` (log PII scrubber check, Redis failover read continuity), `LOAD` (`PERF-01`–`10`, pool fairness), `OPS-AUDIT` (PITR restore drill `actual_rpo <= 300s`, `actual_rto <= 1800s`).

### `MOD-47` — Quality Assurance & Test Harness *(Non-Runtime)* (`tests/` + `platform/qa` · `AK: QA`)
* **Purpose**: Provide the reproducible 6-layer automated quality, adversarial security, accessibility, and load verification suite certifying all 160 FRs.
* **Core Responsibilities**: Docker Compose CI harness (`PG+RLS`, `Redis`, `MinIO` seeded deterministically in `<60s`), Unit suite (`≥85%` core, `≥95%` Auth/RLS/Pay/Ledger), real-DB API Integration suite, **mandatory zero-leak Tenant Isolation & RBAC Suite (`P157`)**, Playwright E2E + `axe-core` WCAG 2.2 AA (`P158`), k6 load tests & OWASP ZAP (`P159`).
* **Features**: `QA-FR-001`–`004`; `TS-*` (`194`) & `NEG-001`–`060`.
* **Main Entities**: Test fixture factories & seed scripts (zero production runtime tables).
* **API Responsibilities**: None (executes against running API/Web/PWA test stacks).
* **Dependencies**: Exercises `MOD-01`–`MOD-46`.
* **Events Published / Consumed**: CI JUnit / coverage / ZAP / k6 artifact reports.
* **Permission Requirements**: CI test runner only; never deployed to production.
* **Tenant Ownership**: Synthetic test tenants (`Tenant A`, `Tenant B`) only.
* **Testing Requirements**: Self-enforced zero skipped tests in critical suites (`BR-107`, `BR-108`).

### `MOD-48` — Production Deployment, CI/CD & Final Audit *(Non-Runtime)* (`infra/` + `.github/` · `AL: DEPLOY`)
* **Purpose**: Codify reproducible infrastructure, zero-downtime CI/CD releases, migration safety gates, operational runbooks, and the 4-stage Phase 33 final release audit.
* **Core Responsibilities**: IaC modules (`dev`/`staging`/`prod`, Multi-AZ HA VPC, PG+Replica, dual Redis, S3, KMS, WAF/CDN), signed SBOM container CI/CD with canary rollout (`10→50→100%`) & `<2m` auto-rollback, expand-and-contract migration linter (blocking destructive drops or missing `FORCE RLS`), ops runbooks, and Phase 33 Final Audit (`P165–168`).
* **Features**: `DEPLOY-FR-001`–`004`.
* **Main Entities**: Terraform/OpenTofu state, signed release manifests, audit sign-off packages.
* **API Responsibilities**: None.
* **Dependencies**: Packages & deploys `MOD-01`–`MOD-46`, gated by `MOD-47`.
* **Events Published / Consumed**: Deployment & rollback notifications to Ops/SIEM.
* **Permission Requirements**: Least-privilege CI OIDC deployment IAM; protected branch approvals.
* **Tenant Ownership**: Infrastructure plane (`GLOBAL`).
* **Testing Requirements**: `OPS-AUDIT` (IaC drift check, canary rollback drill, migration linter dry-run, `160/160` FR traceability verification).

---

# 3. Module Boundaries, Ownership Rules & Circular Dependency Prevention

### 3.1 Strict Module Ownership Matrix ("Owns vs. Must NOT Own")

| Domain / Package Group | Strictly **OWNS** (Single Writer) | Strictly **MUST NOT OWN** | Permitted Sync Facade Calls (Outbound) | Async Events (Decoupling Channel) |
| :--- | :--- | :--- | :--- | :--- |
| **`MOD-01..02` (`auth`)** | User credentials, MFA, OAuth/SSO links, sessions, user profiles & prefs | Org hierarchy, billing seats, CRM contacts, domain permissions policy UI | `MOD-03` (read tenant), `MOD-44` (audit) | Publishes `auth.*`; consumes `tenant.state_changed` |
| **`MOD-03` (`tenancy`)** | Tenant root, lifecycle state, entitlements, quota counters, domain map | Billing card charges, user auth passwords, business event/form records | `common`, `infra` only | Publishes `tenant.*`; consumes `billing.*`, `domain.verified` |
| **`MOD-04..06` (`org`, `rbac/acl`)** | Org/Dept/Workspace tree, memberships, invites, custom roles, `resource_acls` | Event/form/workflow internal data, Stripe billing, user passwords | `MOD-01`, `MOD-03`, `MOD-44` | Publishes `org.*`; consumes `tenant.provisioned`, `auth.sso_login_succeeded` |
| **`MOD-07..08` (`events`)** | Events, tracks, sessions, speakers, categories, templates, collaborators | Ticket prices/inventory, QR passes, site page blocks, payment intents | `Foundation` (`MOD-03/04/06/44`) | Publishes `event.*`; consumes `approval.decided` |
| **`MOD-09` (`websites`)** | Site pages, blocks, themes, custom domain claims, preview tokens | Authoritative event dates/prices, public checkout writes, form schemas | `MOD-03/07/11/14` (read DTOs) | Publishes `site.*`, `domain.*`; consumes `event.*`, `ticketing.tier_updated` |
| **`MOD-10..11` (`ticketing`)** | Ticket tiers, promos, holds, waitlists, `orders`, `issued_tickets`, transfers | Raw card PAN/CVV, Stripe SDK calls, double-entry ledger tables, check-in logs | `MOD-07/14/15/16/25/27` | Publishes `ticket.*`, `order.*`, `waitlist.*`; consumes `payment.*`, `event.cancelled` |
| **`MOD-12..13` (`attendees`)** | `event_attendees`, attendee segments, badge templates, `checkin_logs`, session attendance | Marketing campaigns, payment refunds, ticket inventory capacity | `MOD-07/11/32` | Publishes `attendee.*`, `session.attended`; consumes `ticket.*`, `checkin.sync_batch_received` |
| **`MOD-14` (`forms`)** | Form drafts, immutable `form_versions`, form templates, field CRM maps | Public submission rows, uploaded binaries, quiz grading attempts | `Foundation` | Publishes `form.published`, `form.rolled_back` |
| **`MOD-15..17` (`submissions`)** | Form drafts (save-and-continue), `form_submissions`, revisions, `file_objects` | Form schema authoring, payment transactions, global CRM contact merging | `MOD-03/14` | Publishes `form.submitted`, `file.*`; consumes `form.published`, `privacy.erasure_completed` |
| **`MOD-18` (`surveys`)** | Surveys, live polls, votes, hidden `quiz_keys`, `quiz_attempts` | Base form drag-and-drop editor, certificate PDF rendering | `MOD-14/15/16` | Publishes `poll.*`, `quiz.*`, `survey.completed`; consumes `form.submitted` |
| **`MOD-19..20` (`workflows`)** | Workflow DAGs, versions, runs, steps, trigger bindings, DLQ entries | Direct SQL writes into any sibling domain table | `Foundation` + typed Action Facade Registry | Consumes domain trigger events; publishes `workflow.*` |
| **`MOD-21` (`approvals`)** | Approval tasks, quorum decisions, SLA escalations, OOO delegations | Editing the underlying event/order/refund records directly | `Foundation`, `MOD-19` (resume port) | Publishes `approval.*`; invoked via workflow action/domain event |
| **`MOD-22` (`ai-gateway`)** | Provider adapters, prompt registry, `ai_usage_ledger`, `pgvector` KBs/chunks, guardrails | Business domain CRUD, direct payment/refund/e-sign execution | `MOD-03`, `MOD-42` (KMS) | Publishes `ai.*`; consumes `privacy.erasure_completed` |
| **`MOD-23..24` (`ai-assistants`)** | Assistant conversations, optimization reports, escalations, content/insight drafts | Direct LLM SDK imports (`BR-039`), auto-publishing, mutating payments/ledger/e-sign (`BR-040`) | `MOD-22` + **read/draft** facades (`07/11/14/19/30/38`) | Publishes `ai.draft_materialized`, `ai.support_escalated` |
| **`MOD-25` (`payments`)** | Payment accounts, intents, transactions, webhook dedupe, refunds, reconciliation | Ticket stock math, raw PAN/CVV, ledger postings (delegates to `MOD-27`) | `MOD-03`, `MOD-27` | Publishes `payment.*`, `chargeback.*`; consumes `ticket.cancelled`, `approval.decided` |
| **`MOD-27` (`ledger`)** | Tax rules/snapshots, accounts, immutable double-entry journals, `invoices`, `credit_notes` | Gateway SDK calls, ticket holds, SaaS plan catalog | `MOD-03` | Publishes `ledger.*`, `invoice.issued`; invoked via `LedgerFacade` |
| **`MOD-28..29` (`billing`)** | Plans, subscriptions, usage meter events, SaaS invoices, dunning state | Tenant event ticket payouts (Connect), direct RLS table overrides | `MOD-03`, `MOD-25`, `MOD-27` | Publishes `billing.*`; consumes metered events (`form.submitted`, `email.sent`, etc.) |
| **`MOD-30..31` (`docs`, `esign`)** | Doc templates/versions, generated PDFs, e-sign envelopes, signers, audit certs | Modifying source order/event/form data, card billing | `MOD-17`, read DTOs from source modules | Publishes `document.*`, `esign.*`; consumes `session.attended`, `quiz.passed`, `invoice.issued` |
| **`MOD-32` (`crm`)** | Companies, contacts, dynamic segments, immutable `consent_records` | Sending emails/SMS directly, owning tickets or financial ledger | `MOD-03`, `MOD-06` | Publishes `crm.*`; consumes `form.submitted`, `ticket.issued`, `msg.opted_out`, `email.complained` |
| **`MOD-33..34` (`comms`)** | Email/WA templates, sender domains, campaigns, suppression lists, message logs, prefs | Authoritative CRM contact record, payment receipts math | `MOD-03`, `MOD-32` (consent gate) | Publishes `email.*`, `msg.*`; consumes transactional triggers |
| **`MOD-35..37` (`integ`, `hooks`, `dev`)** | Connector catalog, KMS OAuth vault, webhook endpoints/deliveries, API keys, MCP | Business entity business rules, bypassing RBAC/RLS in MCP/Public API | `MOD-03`, `MOD-06`, `MOD-42` | Publishes `webhook.*`, `integration.*`, `dev.*` |
| **`MOD-38..39` (`analytics`)** | Partitioned `analytics_events`, rollups, custom reports, schedules, async exports | Primary OLTP writes, mutating transactional tables | `ReadReplicaService` only | Consumes domain telemetry events; publishes `analytics.*` |
| **`MOD-40..41` (`mobile-sync`)** | Push subscriptions, bookmarks, check-in device sessions, sync batches, conflicts | Ticket issuance logic, authoritative `checkin_logs` writer (calls `MOD-13`) | `MOD-07`, `MOD-11`, `MOD-12`, `MOD-13` | Publishes `checkin.sync_*`, `push.*`; consumes `event.*`, `waitlist.*` |
| **`MOD-42..44` (`sec`, `privacy`, `audit`)** | KMS policies, retention, legal holds, DSR requests, evidence, hash-chained audits | Overriding financial statutory retention, feature flags UI | `common`, `infra` + DSR port callbacks | Publishes `security.*`, `dsr.*`, `privacy.erasure_completed` |
| **`MOD-45` (`platform-admin`)** | Feature flags, global config, impersonation records, incidents, takedowns | Customer tenant normal API routes | Audited bypass port, `MOD-03/29/44/46` | Publishes `admin.*` |

### 3.2 Direct Communication vs. Event-Driven Communication Rules
1. **Use Direct Synchronous Facade (`*.facade.ts`) ONLY when**:
   * The caller **must** know the result before responding to the user or committing an ACID transaction (e.g., `ticketing → events.assertEventAcceptingRegistrations()`, `payments → ledger.postBalancedJournal()`, `communications → crm.checkConsent()`, `ai-assistants → ai-gateway.stream()`).
   * Strict **acyclic direction** is preserved (Tier N may only import Facades from Tier `< N` or approved same-tier peers).
2. **Use Asynchronous Outbox Events (`outbox_events → BullMQ`) ALWAYS when**:
   * Fan-out affects multiple independent subscribers (e.g., `order.confirmed` triggering Emails, Workflows, CRM enrichment, Analytics rollups, and Webhooks).
   * External network I/O is involved (ESP, Twilio, WhatsApp, customer webhooks, Marketplace connectors, PDF Chromium rendering, ClamAV).
   * Dependency would otherwise create a **cycle** (e.g., `ticketing` ↔ `attendees`, `workflows` ↔ `approvals`, `billing` ↔ `tenancy`).
3. **Permitted Shared Services** (listed in §6): `common/` & `infrastructure/` utilities (`TenantDbService`, `TenantRedisService`, `OutboxWriter`, `Logger`, `Validation`, `ErrorHandler`, `RateLimiter`, `FeatureFlagEvaluator`, `ConfigService`, `AuditFacade`). Domain modules may **never** import another module's `repositories/`, `services/`, or `entities/`.

### 3.3 Circular Dependency Identification & Prevention Register

| # | Potential Circular Dependency | Why It Happens in Naive SaaS | Architectural Resolution (Zero Cycle) |
| ---: | :--- | :--- | :--- |
| **1** | `auth` ↔ `tenancy` ↔ `organization` | Auth needs tenant lookup; Tenancy seeds root Org; Org checks Auth users. | **Strict DAG + Event**: `tenancy` has **zero** imports of `auth`/`organization`. `tenancy` emits `tenant.provisioned` (or runs via `TenantBootstrapOrchestrator` facade). `auth` depends on `tenancy` (read port); `organization` depends on `tenancy` + `auth`. |
| **2** | `ticketing` ↔ `payments` ↔ `ledger` | Ticketing initiates payments; Payments settles tickets & posts ledger. | **Strict Order**: `ticketing → payments → ledger`. `payments` **never** imports `ticketing`; instead `payments` emits `payment.succeeded` / `payment.refunded` via Outbox, consumed idempotently by `ticketing` (`q:critical`) to convert holds & issue tickets. |
| **3** | `ticketing` ↔ `attendees` | Ticket issue creates attendee; Attendee check-in updates ticket status. | **Strict Order**: `attendees → ticketing`. `ticketing` emits `ticket.issued`/`ticket.transferred`/`ticket.cancelled`; `attendees` consumes asynchronously. `attendees` reads `ticketing.getTicketForScan()` synchronously. |
| **4** | `events` ↔ `approvals` ↔ `workflows` | Event publish waits for Approval; Approval resumes Workflow; Workflow publishes Event. | **Inversion via Events**: `events` emits `event.approval_requested`; `approvals` emits `approval.decided`; `events` & `workflows` subscribe asynchronously. `approvals` **never** imports `events` or `workflows` internals. |
| **5** | `tenancy` ↔ `billing` | Tenancy checks entitlements; Billing updates tenant plan on payment. | **Strict Order**: `billing → tenancy`. `tenancy` owns `tenant_entitlements` & exposes `updateEntitlements()` facade; `billing` calls `tenancy` (never vice versa). |
| **6** | `crm` ↔ `communications` | Comms checks CRM consent; CRM logs bounced/opted-out messages. | **Strict Order**: `communications → crm`. `communications` calls `crm.checkConsent()` synchronously; bounces/STOP emit `email.complained`/`msg.opted_out` consumed asynchronously by `crm`. |
| **7** | `workflows` ↔ *Every Domain Module* | Workflow engine listens to domain events AND runs actions on those domains. | **Two-Layer Break**: Trigger ingestion is **100% async** via Outbox/Event Bus (`workflows` never imported by domain modules). Action execution uses an injected **`ActionHandlerRegistry`** token interface wired at `AppModule` composition root. |
| **8** | `ai-assistants` ↔ `events`/`forms`/`workflows` | Studio UI embeds AI copilots; AI creates Event/Form/Workflow drafts. | **Strict Order**: `ai-assistants → {events, forms, workflows}` (draft-only facades). Domain modules never import `ai-assistants`. |
| **9** | `security-privacy` (DSR) ↔ *All PII Modules* | DSR exports/erases PII across Forms, CRM, Tickets, Attendees, Comms, AI. | **Plugin Registry (DIP)**: Each PII-owning module registers a `DsrSubjectHandler` implementation with `DsrRegistryPort` at bootstrap; `privacy` iterates registered handlers with zero compile-time import of domain internals. |
| **10** | `analytics` ↔ *All Domain Modules* | Domains generate telemetry; Analytics exposes dashboards back to UI. | **Pure Async Sink**: Domain modules emit Outbox events only; `analytics` consumes into Read-Replica-backed tables. Domain services never import `analytics`. |

*(All 10 rules are mechanically enforced in CI via `dependency-cruiser` — see `12_MODULE_DEPENDENCY_MAP.md` §5.)*

---

# 4. Domain-Driven Design (DDD) Blueprint

### 4.1 Twelve Bounded Contexts (`BC-01` – `BC-12`)

| Context ID | Bounded Context Name | Context Type | Core Ubiquitous Language Terms | Context Mapping Pattern |
| :--- | :--- | :--- | :--- | :--- |
| **`BC-01`** | **Identity, Access & Multi-Tenancy** | Generic / Foundation | `User`, `Session`, `MFA`, `Tenant`, `Organization`, `Department`, `Workspace`, `Role`, `Permission`, `ResourceACL`, `Entitlement`, `Quota` | **Open Host Service (OHS)** / Published Language (JWT + `TenantContext`) |
| **`BC-02`** | **Event Management & Experience** | **Core Domain** | `Event`, `Track`, `Session`, `Speaker`, `Template`, `EventSite`, `CustomDomain`, `TicketType`, `PromoCode`, `Hold`, `Waitlist`, `Ticket`, `Attendee`, `CheckIn` | Upstream supplier to `BC-08`, `BC-10`; Customer/Conformist to `BC-01` |
| **`BC-03`** | **Form & Assessment Engine** | **Core Domain** | `Form`, `FormSchemaAST`, `FormVersion`, `Field`, `LogicRule`, `Formula`, `Submission`, `Revision`, `FileObject`, `Survey`, `Poll`, `Quiz`, `QuizAttempt` | **Shared Kernel** (`@repo/form-engine` pure AST) w/ frontends |
| **`BC-04`** | **Process Automation & Approvals** | **Core Domain** | `Workflow`, `DAG`, `Trigger`, `Condition`, `ActionNode`, `HopDepth`, `DLQ`, `ApprovalTask`, `Quorum`, `SLA`, `Delegation` | Event-Driven Consumer + Action Registry (ACL against domain internals) |
| **`BC-05`** | **Governed AI Platform** | **Core Differentiator** | `AiGateway`, `ModelRoute`, `PromptVersion`, `BudgetCap`, `KnowledgeBase`, `VectorChunk`, `VisibilityScope`, `ToolSchema`, `Guardrail`, `Copilot`, `Insight` | **Anti-Corruption Layer (ACL)** isolating external LLM vendors |
| **`BC-06`** | **Financial & Monetization** | Supporting / Critical | `PaymentIntent`, `Transaction`, `WebhookEvent`, `Refund`, `Dispute`, `Order`, `Invoice`, `CreditNote`, `TaxSnapshot`, `LedgerJournal`, `Posting`, `Plan`, `Subscription`, `Dunning` | **ACL** isolating Stripe/PayPal/Tax; Published Language (`LedgerFacade`) |
| **`BC-07`** | **Documents & E-Signatures** | Supporting | `DocTemplate`, `MergeToken`, `GeneratedDoc`, `Envelope`, `Signer`, `SealHash`, `AuditCertificate` | **ACL** isolating Chromium PDF & external E-Sign providers |
| **`BC-08`** | **CRM & Omnichannel Messaging** | Supporting | `Contact`, `Company`, `Segment`, `ConsentRecord`, `Suppression`, `Campaign`, `SenderDomain`, `MessageLog`, `PreferenceToken` | **ACL** isolating ESP/Twilio/Meta WA; Upstream Consent Gate |
| **`BC-09`** | **Ecosystem & Developer Platform** | Supporting | `Connector`, `OAuthVault`, `WebhookEndpoint`, `Delivery`, `ApiKey`, `Sandbox`, `McpTool` | **ACL** isolating 3rd-party SaaS APIs; OHS for external developers |
| **`BC-10`** | **Insights & Mobile Surfaces** | Supporting | `TelemetryEvent`, `Rollup`, `SemanticQuery`, `CustomReport`, `ScheduledExport`, `PushSub`, `OfflineManifest`, `SyncConflict` | **Read-Model / CQRS** (Replica consumer) |
| **`BC-11`** | **Trust, Security & Compliance** | Generic / Foundation | `KmsKey`, `RetentionPolicy`, `LegalHold`, `DsrRequest`, `AuditEntry`, `HashChain`, `ComplianceBundle` | **OHS** (`AuditFacade`, `KmsPort`) + DIP (`DsrRegistryPort`) |
| **`BC-12`** | **Platform Ops & Delivery** | Generic / Ops | `FeatureFlag`, `Impersonation`, `Takedown`, `Incident`, `Trace`, `SLO`, `DrDrill` | Separate privilege boundary (Super Admin origin) |

### 4.2 Tactical DDD Building Blocks (Aggregates, Entities, Value Objects, Domain Services & Invariants)

| Bounded Context | Aggregate Root(s) | Key Child Entities | Value Objects (Immutable) | Key Domain Services | Core Business Invariants (`DOC-007 BR-*`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`BC-01`** | `User`, `Tenant`, `Organization`, `Role` | `UserIdentity`, `MfaFactor`, `AuthSession`, `Department`, `Workspace`, `OrgMembership`, `Invitation`, `ResourceAcl` | `Email`, `Slug`, `TenantId`, `PermissionKey`, `QuotaMeter`, `LifecycleState` | `TokenRotationService`, `PermissionResolver`, `HierarchyCycleChecker`, `EntitlementEvaluator` | `BR-001` unique verified email · `BR-002` replay revokes family · `BR-004` Super Admin MFA · `BR-005` zero cross-tenant leak · `BR-006` soft-grace live checkout · `BR-008` ≥1 Owner · `BR-009` no privilege escalation |
| **`BC-02`** | `Event`, `EventSite`, `TicketType`, `Order`, `IssuedTicket`, `EventAttendee` | `Track`, `Session`, `Speaker`, `SitePage`, `PromoCode`, `InventoryHold`, `WaitlistEntry`, `TicketTransfer`, `CheckInLog` | `MoneyMinorUnits`, `Currency`, `ZonedDateRange` (`UTC+IANA`), `QrSignature` (`token_version`), `Hostname` | `InventoryAllocator`, `PricingCalculator`, `WaitlistPromoter`, `QrCryptoService`, `DomainVerifier` | `BR-011` `end_at > start_at` · `BR-012` no delete w/ orders · `BR-013` session cap · `BR-023` `sold + held ≤ cap` · `BR-024` 0% paid-plan fee · `BR-025` transfer revokes old QR · `BR-028` append-only check-in · `BR-030` unique verified domain · `BR-031` draft invisible publicly |
| **`BC-03`** | `Form`, `FormSubmission`, `Poll`, `Quiz` | `FormVersion` (immutable), `SubmissionRevision`, `FileObject`, `PollVote`, `QuizAttempt` | `FieldKey`, `FormSchemaAst`, `LogicRuleAst`, `FormulaExpr`, `MimeMagicType` | `AstValidator`, `LogicEvaluator`, `FormulaEngine`, `TopologicalCycleDetector`, `QuizGrader` | `BR-014` immutable published version · `BR-015` zero `eval()` · `BR-016` hidden fields excluded · `BR-017` server recomputes totals · `BR-018` quarantine infected files · `BR-019` append-only revisions · `BR-020` answer keys never public · `BR-021` anonymous = NULL IP/contact |
| **`BC-04`** | `Workflow`, `WorkflowRun`, `ApprovalTask` | `WorkflowVersion` (immutable), `ExecutionStep`, `ApprovalDecision`, `ApprovalDelegation` | `DagGraph`, `HopDepth`, `QuorumPolicy`, `SlaSpec`, `IdempotencyKey` | `DagValidator`, `ExpressionEngine`, `LoopBreaker`, `QuorumEvaluator`, `SlaEscalator` | `BR-033` ≤50 nodes · `BR-034` originating `tenant_id` · `BR-035` version-pinned runs · `BR-037` single quorum resume · `hopDepth ≤ 5` |
| **`BC-05`** | `AiPrompt`, `AiKnowledgeBase`, `AiConversation` | `AiKbDocument`, `AiKbChunk` (`pgvector`), `AiUsageLedgerEntry`, `AiSupportEscalation` | `ModelTier`, `TokenCount`, `UsdMicros`, `VisibilityScope`, `EmbeddingVector` | `ProviderRouter`, `PiiRedactor`, `RagRetriever`, `SemanticAstCompiler`, `DraftMaterializer` | `BR-039` 100% Gateway · `BR-040` zero auto-pay/refund/sign · `BR-041` RLS + cascade-delete chunks · `BR-043/045/047/054` draft-only outputs · `BR-046` ≥30 starts · `BR-049` public bots `PUBLIC_EVENT` only · `BR-052` zero raw SQL |
| **`BC-06`** | `PaymentIntent`, `LedgerJournal`, `Invoice`, `Subscription` | `PaymentTransaction`, `Refund`, `LedgerPosting`, `CreditNote`, `UsageMeterEvent`, `DunningAttempt` | `MoneyMinorUnits`, `Iso4217Currency`, `TaxRateBps`, `SequentialDocNo`, `WebhookEventId` | `PaymentStateMachine`, `LedgerBalanceVerifier`, `TaxCalculator`, `ProrationEngine`, `Reconciler` | `BR-055` integer minor units · `BR-056` webhook idempotency · `BR-057` refund ≤ captured · `BR-058` zero PAN/CVV · `BR-059` `SUM(DR)===SUM(CR)>0` · `BR-060` immutable invoices/journals · `BR-089..091` 0% fee, soft-grace, downgrade guard |
| **`BC-07`** | `DocTemplate`, `ESignEnvelope` | `DocTemplateVersion`, `GeneratedDoc`, `ESignSigner`, `ESignAuditEvent` | `MergeTokenSet`, `Sha256Hash`, `SigningOrder`, `ConsentCapture` | `MergeResolver`, `SandboxPdfRenderer`, `SealCertificateBuilder` | `BR-062` sealed to template version · `BR-063` SSRF-safe render · `BR-064` explicit consent · `BR-065` SHA-256 tamper vault · `BR-066` void kills links |
| **`BC-08`** | `CrmContact`, `CrmCompany`, `Campaign` | `ConsentRecord` (append-only), `CrmSegment`, `MessageLog`, `SuppressionEntry` | `NormalizedEmail`, `E164Phone`, `SmsEncoding`, `PreferenceToken`, `ConsentBasis` | `ContactDeduplicator`, `ContactMerger`, `SegmentEvaluator`, `ConsentGate`, `DeliverabilityGuard` | `BR-067/069` append-only explicit opt-in · `BR-068` atomic merge 0 orphans · `BR-070..072` auto-pause & suppression · `BR-073` `STOP ≤5s` · `BR-074` WA 24h template rule |
| **`BC-09`** | `OAuthConnection`, `WebhookEndpoint`, `ApiKey` | `ConnectorMapping`, `WebhookDelivery`, `InboundWebhook` | `CiphertextEnvelope`, `HmacSignature`, `CidrAllowlist`, `KeyPrefix` | `TokenRefreshMutex`, `SsrfEgressValidator`, `WebhookSigner`, `McpPolicyGuard` | `BR-076/077` KMS vault & wipe · `BR-078` SSRF block · `BR-079/080` hashed once-shown keys, ceiling · `BR-098..100` sandbox isolation, idempotency, MCP RLS |
| **`BC-10`** | `CustomReport`, `ScheduledReport`, `CheckInDeviceSession` | `AnalyticsRollup`, `AsyncExport`, `PushSubscription`, `SyncBatch`, `SyncConflict` | `TimeBucket`, `SemanticDatasetRef`, `OfflineSyncId`, `ClockSkew` | `RollupAggregator`, `StreamingExporter`, `ConflictReconciler` | `BR-081` Replica reads · `BR-082` PII mask · `BR-083..085` zero foreign mobile cache, logout wipe · `BR-086/088` zero lost scans, earliest primary |
| **`BC-11`** | `RetentionPolicy`, `LegalHold`, `DsrRequest`, `AuditChain` | `DsrTaskStatus`, `SecurityAuditLog`, `OrgAuditLog`, `AuthAuditLog` | `EntryHash`, `PrevHash`, `KmsKeyVersionId`, `DsrDeadline` | `EnvelopeCryptoService`, `HashChainVerifier`, `DsrOrchestrator` | `BR-092/104` immutable append-only · `BR-093` legal hold skips purge · `BR-094` zero hardcoded secrets · `BR-096/097` preserve ledger, 7d DSR expiry |
| **`BC-12`** | `FeatureFlag`, `ImpersonationSession`, `IncidentRecord` | `AbuseTakedown`, `DrDrillReport` | `FlagTargetingRule`, `TicketRef`, `CorrelationId` | `FlagEvaluator`, `DegradedModeController`, `LogScrubber` | `BR-101` visible audited impersonation · `BR-102` immediate `451` takedown · `BR-105` zero PII/secrets in logs |

### 4.3 Strict Transactional Consistency vs. Eventual Consistency

| Operation | Consistency Model | Why / Mechanism |
| :--- | :---: | :--- |
| Tenant provisioning (root Org + Default WS + Owner + Entitlements) | **Strict ACID (Single PG TXN)** | Prevents orphaned tenants without an Owner or quota snapshot. |
| Checkout inventory hold (`ticket_types` + `promo_codes` + `inventory_holds` + `orders`) | **Strict ACID (`FOR UPDATE`)** | Flash-sale zero-oversell guarantee (`BR-023`, `NEG-036`) — zero network calls inside lock! |
| Payment settlement (`webhook_events` + `held→sold` + `ledger_journals` + `invoices` + `issued_tickets` + `outbox`) | **Strict ACID (`UNIQUE` dedupe)** | Guarantees financial balance `DR=CR`, sequential invoice number, and exactly-once fulfillment. |
| Form submission insert + `Idempotency-Key` + quota counter + `outbox` | **Strict ACID (Single PG TXN)** | Prevents duplicate submissions and keeps ingestion `≤400ms` p95. |
| Approval quorum decision + status transition + `outbox(approval.decided)` | **Strict ACID (`FOR UPDATE`)** | Prevents double-resume on simultaneous `ANY_ONE` clicks (`NEG-048`). |
| Ticket transfer (`token_version++` + holder swap + transfer log + `outbox`) | **Strict ACID (`FOR UPDATE`)** | Instantly invalidates old QR before new QR is emitted (`BR-025`). |
| Audit log insert alongside sensitive mutation | **Strict ACID (Same PG TXN)** | No sensitive mutation can commit without its audit record. |
| CRM auto-enrichment, Email/SMS/WA campaigns, PDF/Badge rendering, Webhooks, Marketplace sync, Analytics rollups, RAG embedding | **Eventual Consistency (Outbox → BullMQ)** | Protects OLTP latency (`≤400ms`), isolates external provider outages, enables retries + DLQ. |
| Redis RBAC / Domain / Flag cache convergence | **Near-Real-Time Eventual (`≤1–2s`)** | Explicit `DEL` + Redis Pub/Sub broadcast across stateless API pods. |
| Offline Staff Check-In multi-device convergence | **Eventual w/ Conflict Detection** | Earliest `scanned_at_client` wins primary admission; duplicates raise supervisor conflict alerts. |

---

# 5. Cross-Module End-to-End Workflows (12 Core Flows)

### 5.1 Creating an Organization *(Tenant Onboarding)*
```mermaid
sequenceDiagram
    participant U as User (Verified)
    participant API as api-core
    participant TEN as MOD-03 Tenancy
    participant ORG as MOD-04/05/06 Org & RBAC
    participant AUD as MOD-44 Audit
    participant OB as Outbox → Worker
    participant EML as MOD-33 Email
    U->>API: POST /api/v1/tenants {name, slug, tz, currency}
    API->>TEN: provisionTenant() [BEGIN PG TXN]
    TEN->>TEN: Create Tenant + Default Entitlements + Quota Counters
    TEN->>ORG: Bootstrap root Organization + Default Workspace + Owner Membership (ACID)
    TEN->>AUD: Insert tenant_lifecycle_events + org_audit_logs
    TEN->>OB: INSERT outbox(tenant.provisioned) [COMMIT]
    TEN-->>U: 201 Created {tenant, org, defaultWorkspace}
    OB-->>EML: Async welcome email (q:critical)
    OB-->>API: MOD-28 initializes Trial Subscription record
```
* **Consistency**: Root Tenant + Org + Workspace + Owner Membership + Entitlements + Audit commit atomically (0 orphans on failure).

### 5.2 Inviting Team Members
1. **Authorize (`MOD-06`)**: Verify `org:member:invite` + role ceiling (`BR-009` no privilege escalation).
2. **Quota Check (`MOD-03`)**: Atomic check on seat entitlement (`409 ERR-015` if hard cap hit).
3. **Create Invitation (`MOD-05`)**: Persist SHA-256-hashed 7-day token in `invitations` + `org_audit_logs` (`MOD-44`) + `outbox(org.member_invited)` inside one TXN.
4. **Deliver (`MOD-33`)**: Outbox worker sends invite email via `q:critical`.
5. **Accept (`MOD-01` + `MOD-05` + `MOD-06`)**: Verify token & email match → existing user joins without duplicate `users` row (new user completes registration) → insert `org_memberships`/`workspace_memberships` → invalidate Redis RBAC cache (`≤1s`) → emit `org.member_joined`.

### 5.3 Creating an Event
1. **Context & Quota (`MOD-03`, `MOD-06`)**: Verify workspace access, `event:core:create`, and active event quota.
2. **Optional Template (`MOD-08`)**: If `templateId` supplied, copy agenda/tier blueprints shifting relative dates across DST.
3. **Persist Draft (`MOD-07`)**: Validate UTC+IANA TZ (`end_at > start_at`), unique tenant slug → insert `events(DRAFT)`, tracks, sessions, speakers, collaborators, `event_status_history` + `outbox(event.created)`.
4. **Optional AI Assist (`MOD-23 → MOD-22`)**: Blueprint preview materializes identically via `MOD-07` & `MOD-11` draft facades (`status = DRAFT` strictly).

### 5.4 Publishing an Event
1. **Pre-Publish Checklist (`MOD-07`)**: Validate dates, TZ, virtual link/venue, and `≥1` active ticket tier (`MOD-11` read) or linked registration form (`MOD-14` read).
2. **Optional Approval Gate (`MOD-21`)**: If workspace policy requires sign-off, set `PENDING_APPROVAL` → emit `event.approval_requested` → pause until `approval.decided(APPROVED)`.
3. **Publish TXN (`MOD-07` + `MOD-44`)**: Transition `PUBLISHED`, write `event_status_history` & `org_audit_logs`, emit `outbox(event.published)`.
4. **Async Fan-Out**: `MOD-09` purges CDN surrogate keys & publishes linked site block data · `MOD-20` triggers user workflows · `MOD-36` sends HMAC webhooks · `MOD-38` records analytics · `MOD-22` optionally queues public RAG re-index (`PUBLIC_EVENT`).

### 5.5 Creating an Event Registration Form
1. **Create/Edit Draft (`MOD-14`)**: Author Classic or Conversational schema AST (35+ fields, repeating groups, payment line, logic rules, non-`eval` formulas) with optimistic-lock `ETag`.
2. **Validate (`@repo/form-engine`)**: Unique `field_key`, ReDoS check, Kahn cycle check, WCAG 2.2 AA diagnostics.
3. **Optional CRM Mapping (`MOD-14` → `MOD-32` ref)**: Map fields to CRM contact attributes & consent flags.
4. **Publish Snapshot (`MOD-14`)**: Freeze immutable `form_versions(vN)` row, refresh Redis/CDN cache, emit `outbox(form.published)`, and link `form_id` to Event (`MOD-07`) or embed in Event Site (`MOD-09`).

### 5.6 Receiving a Registration *(Public Form or Free Event)*
```mermaid
sequenceDiagram
    participant A as Attendee (web-public)
    participant RND as MOD-15 Form Renderer
    participant SUB as MOD-16 Submissions
    participant FIL as MOD-17 Files (if upload)
    participant OB as Outbox → BullMQ
    participant DOWN as MOD-32 CRM / MOD-20 WF / MOD-33 Email / MOD-38 BI
    A->>FIL: (Optional) Pre-signed PUT → uploads-quarantine → AV Scan
    A->>RND: POST /public/v1/forms/:slug/submissions (Idempotency-Key + CAPTCHA)
    RND->>RND: Re-validate AST & recalculate formulas against pinned form_version_id
    RND->>SUB: Commit form_submissions + quota++ + outbox(form.submitted) [<=400ms]
    SUB-->>A: 201 Receipt (or dynamic thank-you/redirect)
    OB-->>DOWN: Async CRM upsert · Workflow DAG · Confirmation Email · Analytics · Webhooks
```

### 5.7 Creating an Order *(Checkout Hold)*
1. **Initiate (`MOD-10`)**: Buyer selects ticket tier(s), quantity, and optional promo code on `web-public`.
2. **Pricing Preview (`@repo/pricing-math` + `MOD-27`)**: Server calculates integer minor-unit subtotal, Early-Bird/group discounts, promo validity, `0%` paid-plan fee, and tax snapshot (`MOD-27`).
3. **Atomic Hold TXN (`MOD-10` + `MOD-11` + `MOD-26`)**: Sort `ticket_type_id` UUIDs ascending → `SELECT ... FOR UPDATE` → verify `event.status = PUBLISHED` & `sold_qty + held_qty + qty <= capacity` → increment `held_qty` & `promo_codes.used_count` → insert `inventory_holds(expires_at = now+15m)` & `orders(PENDING_PAYMENT)` → write registration `form_submissions` (`MOD-16`) if attached → `COMMIT`.
4. **Branch**: If total `=== 0`, confirm immediately (`held→sold`, emit `order.confirmed`). Else hand off to §5.8.

### 5.8 Processing Payment
1. **Create Intent (`MOD-25`)**: Outside any DB lock, call `PaymentProviderPort.createPaymentIntent()` (Stripe Connect) with `idempotency_key` and server-computed integer cents; return hosted client secret to browser Element (zero raw PAN/CVV).
2. **Async Signed Webhook (`MOD-25`)**: Gateway POSTs `/hooks/v1/stripe` → verify raw-body HMAC + timestamp replay guard → atomic `INSERT payment_webhook_events(UNIQUE(provider, provider_event_id))` → return fast `200 OK` → enqueue `q:critical`.
3. **Settlement ACID TXN (`MOD-25` + `MOD-27` + `MOD-26`)**: Verify not already settled → update `payment_transactions(SUCCEEDED)` → call `LedgerFacade.postBalancedJournal()` (`SUM DR === SUM CR` in single ISO-4217 currency) → allocate gap-free sequential `invoices` (`INV-YYYY-XXXXXX`) → emit `outbox(payment.succeeded)`.
4. **Failure / Decline**: Keep hold intact until 15m TTL so buyer can retry card; 30s sweeper releases expired holds cleanly.

### 5.9 Issuing Tickets
1. **Consume Settlement (`MOD-11` on `q:critical`)**: Receives `payment.succeeded` (or free `order.confirmed`).
2. **Atomic Fulfillment TXN**: Lock `orders` → convert `held_qty` to `sold_qty` → transition order `CONFIRMED` → mint `issued_tickets` with unique unguessable code, `token_version = 1`, and Ed25519/HMAC QR signature → insert `outbox(ticket.issued, order.confirmed)`.
3. **Async Artifacts**: `MOD-30` renders PDF receipt/tickets + invoice PDF (`q:critical`/`q:rendering`) → `MOD-33` emails QR passes & receipt link → `MOD-12` creates `event_attendees` profiles → `MOD-40` updates Attendee PWA Wallet & pushes alert.

### 5.10 Managing Attendees
1. **Sync Profiles (`MOD-12` ← `MOD-32`)**: `ticket.issued` links buyer & each individual ticket holder to deduplicated `crm_contacts` (never overwriting buyer w/ guest email).
2. **Segmentation & Prep (`MOD-12`, `MOD-13`)**: Organizer builds dynamic segments, prints batch 300 DPI badges (`MOD-30`), and assigns Check-In Staff (`MOD-07`).
3. **Event-Day Check-In (`MOD-13` / `MOD-41`)**: Online scan (`≤200ms`) or Offline PWA scan (`≤50ms` AES-GCM encrypted IndexedDB) validates signature + `token_version` + event scope → writes append-only `checkin_logs` / `session_attendance_logs` → broadcasts live headcount via Socket.IO → delta-syncs conflicts cleanly on reconnect.
4. **Post-Event / Lifecycle (`MOD-11`, `MOD-13`)**: Transfers bump `token_version` (old QR immediately dead); undos append `UNDO_CHECK_IN`; `session.attended` triggers CE certificates (`MOD-30`).

### 5.11 Sending Automated Notifications
1. **Trigger (`MOD-20`)**: Domain event (e.g., `attendee.checked_in`, `waitlist.promoted`, `approval.requested`, `form.submitted`) hits Outbox → BullMQ `q:workflows`.
2. **Guard & Evaluate (`MOD-19`, `MOD-20`)**: Check `hopDepth ≤ 5`, evaluate `IF/SWITCH` rules, run `WAIT/DELAY` timers (recalculating if parent event rescheduled).
3. **Consent & Suppression Gate (`MOD-32`, `MOD-33`, `MOD-34`)**: Immediately before dispatch, check `consent_records` (for marketing/promotional) and `suppression_list` (bounces/complaints/`STOP`). Transactional messages bypass marketing opt-in only where legally permissible.
4. **Multi-Channel Dispatch (`q:critical` / `q:campaigns`)**: Rate-shaped delivery via `EmailProviderPort`, `MessagingProviderPort` (Twilio/Meta WA approved templates), Web Push (`MOD-40`), or in-app feed (`MOD-33`) → write `message_logs` + webhook delivery tracking + DLQ on 5× failure.

### 5.12 Generating AI-Assisted Reports
1. **Request & Authorize (`MOD-23` / `MOD-24`)**: Analyst asks NL question or triggers post-event executive report; verify `analytics:dashboard:read`, workspace scope, and `pii:read_unmasked`.
2. **Gateway Gate (`MOD-22`)**: Check monthly USD/token budget (`402 ERR-055`), redact PII from prompt, select SemVer prompt template & model tier.
3. **Deterministic Data Fetch (`MOD-38` Read Replica)**: Compile NL request strictly into a **read-only RLS-scoped Semantic Layer AST** (zero raw SQL — `BR-052`, `10s` timeout) → fetch verified aggregate rows from PostgreSQL Read Replica (masking PII if caller lacks unmasked permission).
4. **Synthesize & Meter (`MOD-22`, `MOD-24`)**: Stream narrative grounded strictly in returned rows (zero fabricated KPIs), optionally save as editable `DRAFT` Report/Document (`MOD-30`/`MOD-39`), and commit exact token/USD usage to `ai_usage_ledger`.

---

# 6. Shared Platform Services (`apps/api/src/common/` & `infrastructure/`)

All **13 required cross-cutting platform services** live outside business modules to guarantee uniform security, zero duplication, and zero circular dependencies:

| # | Shared Service | Physical Location | Contract & Core Behavior | Failure / Safety Mode |
| ---: | :--- | :--- | :--- | :--- |
| **1** | **Authentication Service** | `common/guards/auth.guard.ts` + `MOD-01` token verifier | Validates RS256/EdDSA JWT (`≤15m`), SHA-256 API keys, public route tokens/CAPTCHA, and device-scoped PWA tokens; attaches verified `ActorPrincipal`. | Rejects invalid/expired/revoked tokens with `401` (`ERR-001/004/092`); never falls back to anonymous on malformed header. |
| **2** | **Authorization Service** | `common/guards/rbac.guard.ts` + `MOD-06` resolver | Default-deny evaluator checking `<domain>:<resource>:<action>` across System Role + Custom Role + Workspace + `resource_acls`; injects `canReadUnmaskedPii` flag. | Denies by default (`403 ERR-006`) if route lacks explicit `@Public()` or matching grant. |
| **3** | **Tenant Context Service** | `common/context/tenant-context.ts` + `TenantDbService` | Node `AsyncLocalStorage` carrying `{tenantId, workspaceId, actorId, actorType, correlationId}`; wraps Prisma interactive `$transaction` executing `SET LOCAL app.current_tenant_id`. | Missing tenant binding fails closed (`403 ERR-007` / `500 ERR-011` + P0 alert); safe under PgBouncer txn pooling. |
| **4** | **Structured Logging Service** | `infrastructure/observability/logger.ts` | Pino JSON logger injecting `correlationId`, `traceId`, `tenantId`; automatic regex/key redactor stripping passwords, JWTs, API keys, OAuth tokens, and raw PAN/CVV (`BR-105`). | Non-blocking buffered stdout stream; zero PII leakage even in stack dumps. |
| **5** | **Validation Service** | `common/validation/zod.pipe.ts` + `@repo/form-engine` | Strict Zod DTO validation stripping unknown mass-assignment fields (`NEG-030`), global PAN/CVV rejector (`NEG-054`), HTML/DOMPurify sanitizer, and ReDoS check. | Returns deterministic RFC 7807 `422` with exact JSON Pointer `fieldErrors[]`. |
| **6** | **Error Handling Service** | `common/errors/` (`DomainError` + `Rfc7807Filter`) | Maps canonical `ERR-001`–`ERR-118` catalog to typed RFC 7807 Problem JSON with `correlationId` and `retryable` flag. | Masks internal SQL/stack details on `5xx`; logs full stack privately to Loki/Sentry. |
| **7** | **File Storage Service** | `infrastructure/ports/storage.port.ts` + `MOD-17` | S3-compatible abstraction for 3 buckets (`uploads-quarantine`, `tenant-assets-private`, `public-media-cdn`), KMS AES-256, `tenants/{tid}/` prefix enforcement, signed URLs on cookie-less `files.<domain>`. | Refuses cross-tenant key access and blocks serving `PENDING`/`INFECTED` objects. |
| **8** | **Notifications Service** | `infrastructure/ports/email.port.ts` / `messaging.port.ts` + `MOD-33/34` | Unified internal `NotificationFacade` routing transactional/system alerts (Email, SMS, WA, Web Push, In-App) with template rendering & consent/suppression checks. | Outbox-buffered; provider outage never blocks auth, checkout, or check-in commits. |
| **9** | **Job Processing Service** | `infrastructure/outbox/` + `infrastructure/queues/` | Transactional Outbox writer/relay (`SKIP LOCKED`) + 5 priority BullMQ queues (`critical`, `workflows`, `rendering`, `campaigns`, `batch`) + per-tenant semaphore + DLQ manager. | Validates `tenantId` pre-handler (else DLQ `ERR-011`); `5×` exp backoff + jitter; zero silent drops. |
| **10** | **Audit History Service** | `MOD-44` `AuditFacade` | Writes append-only `auth_audit_logs`, `org_audit_logs`, and hash-chained `security_audit_logs` inside the caller's ACID transaction with JSON before/after diffs. | DB role denies `UPDATE`/`DELETE`; missing audit write rolls back sensitive mutation. |
| **11** | **Feature Flags Service** | `infrastructure/flags/` + `MOD-45` | Sub-5ms Redis-cached evaluator checking global kill-switches, tier entitlements, percentage rollouts, and tenant allowlists with `≤2s` Redis Pub/Sub invalidation. | Fails safe to conservative default (e.g., disables experimental feature, keeps core checkout live). |
| **12** | **Configuration Service** | `infrastructure/config/` | Zod-validated typed environment configuration loaded strictly from process env / Cloud KMS / Secrets Manager at boot (zero runtime hardcoded secrets). | Fails fast on startup (`exit(1)`) if any required secret, DB URL, or KMS key is missing. |
| **13** | **Rate Limiting Service** | `common/guards/rate-limit.guard.ts` | Redis Lua sliding-window / token-bucket limiter keyed by IP, user, API key, tenant, form, or AI chat (`rl:{scope}:{key}`); emits `X-RateLimit-*` & `Retry-After` headers. | Returns `429 ERR-094` (or `ERR-061` AI chat); fail-open w/ local memory fallback on cache blip except auth/login. |

---

# 7. Development Sequence Summary *(Full Graph in Companion File)*

Detailed visual DAG, fan-in/fan-out adjacency matrix, parallel tracks, and Build-Order vs. Product-Importance analysis are documented in **[`docs/architecture/12_MODULE_DEPENDENCY_MAP.md`](./12_MODULE_DEPENDENCY_MAP.md)**. Summary of the 6 implementation tiers:

* **Tier 0 — Shared Kernel & Infrastructure** (`Ph 05–06`): `common/`, `infrastructure/`, `@repo/ui`, `@repo/form-engine`, `@repo/pricing-math`, `@repo/qr-crypto`, PostgreSQL 16 + Prisma + `FORCE RLS`, dual Redis, MinIO, OTel.
* **Tier 1 — Foundation Modules** (`Ph 07–09`): `MOD-01`–`MOD-06`, `MOD-44` *(plus base KMS/crypto port of `MOD-42`)*.
* **Tier 2 — Independent Core Modules** (`Ph 10–11, 20, 22`): `MOD-07`, `MOD-08`, `MOD-14`, `MOD-17`, `MOD-25`, `MOD-27`, `MOD-32`.
* **Tier 3 — Dependent Business Modules** (`Ph 12–16, 21`): `MOD-09`, `MOD-10`, `MOD-11`, `MOD-12`, `MOD-13`, `MOD-15`, `MOD-16`, `MOD-18`, `MOD-26`, `MOD-30`, `MOD-31`.
* **Tier 4 — Advanced Orchestration, AI & Analytics Modules** (`Ph 17–19, 24`): `MOD-19`, `MOD-20`, `MOD-21`, `MOD-22`, `MOD-23`, `MOD-24`, `MOD-38`, `MOD-39`.
* **Tier 5 — Integration, Channel, Mobile & Billing Modules** (`Ph 22–23, 25–26, 28`): `MOD-28`, `MOD-29`, `MOD-33`, `MOD-34`, `MOD-35`, `MOD-36`, `MOD-37`, `MOD-40`, `MOD-41`.
* **Tier 6 — Final Platform, Governance, QA & Release Modules** (`Ph 27, 29–33`): `MOD-42` (full retention/SIEM), `MOD-43`, `MOD-45`, `MOD-46`, `MOD-47`, `MOD-48`.

---

# 8. Complete Requirements Traceability Matrix (`Modules ↔ 160 FRs ↔ AC-001–AC-160`)

Every single approved Functional Requirement (`DOC-007`: `160` FRs across `38` domains `A`–`AL`) and Acceptance Criterion (`DOC-009`: `AC-001`–`AC-160`) is assigned below to its exact owning module(s). **Zero unmapped FRs; `0 / 160` currently implemented.**

| Module ID | Module Name | FRS Domain | Mapped Functional Requirements (`FR IDs`) | FR Count | Acceptance Criteria (`AC IDs`) | Key Negative Tests (`NEG-*`) | Phase(s) |
| :--- | :--- | :---: | :--- | ---: | :--- | :--- | :--- |
| **`MOD-01`** | Identity & Authentication | `A` | `AUTH-FR-001`–`005`, `AUTH-FR-007` | 6 | `AC-001`–`005`, `AC-007` | `NEG-001`–`006`, `008` | Ph 07 |
| **`MOD-02`** | User Profile & Preferences | `A` *(`MRG-01`)* | *(Supplemental FR needed — see §9 `MRG-01`)* | 0 | *(Pending `MRG-01`)* | *(Shared `NEG-007`)* | Ph 07, 09 |
| **`MOD-03`** | Multi-Tenancy, Isolation & Entitlements | `B` | `TENANT-FR-001`–`006` | 6 | `AC-008`–`013` | `NEG-009`–`014` | Ph 08 |
| **`MOD-04`** | Organizations | `C` | `ORG-FR-001` | 1 | `AC-014` | `NEG-015` | Ph 08 |
| **`MOD-05`** | Teams & Memberships | `C` | `ORG-FR-002`–`003` | 2 | `AC-015`–`016` | `NEG-016`–`017` | Ph 09 |
| **`MOD-06`** | Roles, Permissions & Resource ACLs | `A`, `C` | `AUTH-FR-006`, `ORG-FR-004`–`005` | 3 | `AC-006`, `AC-017`–`018` | `NEG-007`, `018`–`019` | Ph 07, 09 |
| **`MOD-07`** | Event Management | `D` | `EVENT-FR-001`, `002`, `004`, `005` | 4 | `AC-020`, `021`, `023`, `024` | `NEG-021`–`023` | Ph 10 |
| **`MOD-08`** | Event Categories, Types & Templates | `D` | `EVENT-FR-003` | 1 | `AC-022` | *(Shared `NEG-021`)* | Ph 10 |
| **`MOD-09`** | Event Website Builder | `J` | `SITE-FR-001`–`005` | 5 | `AC-053`–`057` | `NEG-026`, `043`–`044` | Ph 16 |
| **`MOD-10`** | Registration *(shared w/ `MOD-26` Orders)* | `H` | `TICKET-FR-003` | 1 | `AC-043` | `NEG-038`, `055` | Ph 14 |
| **`MOD-11`** | Ticketing | `H` | `TICKET-FR-001`, `002`, `004`, `005`, `006` | 5 | `AC-041`, `042`, `044`–`046` | `NEG-036`, `037`, `039`, `040`, `042` | Ph 14 |
| **`MOD-12`** | Attendee Management | `I` | `ATTEND-FR-001`–`002` | 2 | `AC-047`–`048` | *(Shared `NEG-033`)* | Ph 15 |
| **`MOD-13`** | On-Site Check-In & Badge Management | `I` | `ATTEND-FR-003`–`006` | 4 | `AC-049`–`052` | `NEG-039`, `041`, `042` | Ph 15 |
| **`MOD-14`** | Form Builder | `E` | `FORM-FR-001`–`007` | 7 | `AC-025`–`031` | `NEG-024`–`028` | Ph 11 |
| **`MOD-15`** | Form Rendering | `F` | `SUBM-FR-001`–`002` | 2 | `AC-032`–`033` | `NEG-029`–`030` | Ph 12 |
| **`MOD-16`** | Form Submissions | `F` | `SUBM-FR-003`, `005` | 2 | `AC-034`, `036` | `NEG-031`, `033` | Ph 12 |
| **`MOD-17`** | File Storage, Uploads & Quarantine | `F` | `SUBM-FR-004` | 1 | `AC-035` | `NEG-032` | Ph 12 |
| **`MOD-18`** | Surveys & Quizzes | `G` | `SURVEY-FR-001`–`004` | 4 | `AC-037`–`040` | `NEG-034`–`035` | Ph 13 |
| **`MOD-19`** | Workflow Engine | `K` | `WORKFLOW-FR-001`, `002`, `004`, `007` | 4 | `AC-058`, `059`, `061`, `064` | `NEG-045` | Ph 17 |
| **`MOD-20`** | Automation & Event Triggers | `K` | `WORKFLOW-FR-003`, `005`, `006` | 3 | `AC-060`, `062`, `063` | `NEG-046`–`047` | Ph 17 |
| **`MOD-21`** | Approvals & Human Intervention | `L` | `APPROVAL-FR-001`–`004` | 4 | `AC-065`–`068` | `NEG-048`–`050` | Ph 17 |
| **`MOD-22`** | AI Infrastructure & Model Gateway | `M` | `AI-FR-001`–`006` | 6 | `AC-069`–`074` | `NEG-051`–`053` | Ph 18 |
| **`MOD-23`** | AI Assistants *(7 interactive copilots)* | `N`–`R` | `AIEVENT-FR-001`–`003`, `AIFORM-FR-001`–`003`, `AIWF-FR-001`–`002`, `AIATT-FR-001`–`003`, `AIBIZ-FR-001`, `003` | 13 | `AC-075`–`086`, `AC-088` | `NEG-033`, `052`–`053` | Ph 19, 24 |
| **`MOD-24`** | AI Content Generation | `R` | `AIBIZ-FR-002` | 1 | `AC-087` | *(Shared `NEG-051/053`)* | Ph 19 |
| **`MOD-25`** | Payments | `S` | `PAYMENT-FR-001`–`004` | 4 | `AC-089`–`092` | `NEG-054`–`057` | Ph 20 |
| **`MOD-26`** | Orders & Invoices *(Invoices owned here)* | `T` | `LEDGER-FR-002` *(+ `TICKET-FR-003` order view)* | 1 | `AC-094` | `NEG-058` | Ph 14, 20 |
| **`MOD-27`** | Financial Ledger & Tax Engine | `T` | `LEDGER-FR-001`, `003`, `004` | 3 | `AC-093`, `095`, `096` | `NEG-058` | Ph 20 |
| **`MOD-28`** | Subscription Management | `AE` | `BILLING-FR-001`–`002` | 2 | `AC-130`–`131` | *(Shared `NEG-014`)* | Ph 26 |
| **`MOD-29`** | Billing, Metering & Dunning | `AE` | `BILLING-FR-003`–`004` | 2 | `AC-132`–`133` | *(Shared `NEG-013/014`)* | Ph 26 |
| **`MOD-30`** | Documents | `U` | `DOC-FR-001`–`003` | 3 | `AC-097`–`099` | `NEG-047` | Ph 21 |
| **`MOD-31`** | E-Signatures | `V` | `ESIGN-FR-001`–`003` | 3 | `AC-100`–`102` | *(Shared `NEG-010/019`)* | Ph 21 |
| **`MOD-32`** | CRM | `W` | `CRM-FR-001`–`004` | 4 | `AC-103`–`106` | *(Shared `NEG-010/033`)* | Ph 22 |
| **`MOD-33`** | Email & Notifications *(+`MRG-02`)* | `X` | `EMAIL-FR-001`–`003` | 3 | `AC-107`–`109` | *(Shared `NEG-014`)* | Ph 22 |
| **`MOD-34`** | SMS & Messaging Integrations | `Y` | `MSG-FR-001`–`004` | 4 | `AC-110`–`113` | *(Shared `NEG-014`)* | Ph 22 |
| **`MOD-35`** | Integration Marketplace | `Z` | `INTEG-FR-001`–`003` | 3 | `AC-114`–`116` | *(Shared `NEG-005/012`)* | Ph 23 |
| **`MOD-36`** | Webhooks | `AA` | `WEBHOOK-FR-001`–`002` | 2 | `AC-117`–`118` | `NEG-047` | Ph 23 |
| **`MOD-37`** | Developer Platform & Public API Keys | `AA`, `AH` | `WEBHOOK-FR-003`, `DEVPORTAL-FR-001`–`004` | 5 | `AC-119`, `AC-140`–`143` | `NEG-055`, `059` | Ph 23, 28 |
| **`MOD-38`** | Analytics | `AB` | `ANALYTICS-FR-001`–`002` | 2 | `AC-120`–`121` | `NEG-033` | Ph 24 |
| **`MOD-39`** | Reporting & Scheduled Exports | `AB` | `ANALYTICS-FR-003`–`004` | 2 | `AC-122`–`123` | *(Shared `NEG-033`)* | Ph 24 |
| **`MOD-40`** | Mobile Experience & Attendee PWA | `AC` | `MOBILE-FR-001`–`003` | 3 | `AC-124`–`126` | *(Shared `NEG-010`)* | Ph 25 |
| **`MOD-41`** | Staff Offline Check-In PWA Sync | `AD` | `CHECKINPWA-FR-001`–`003` | 3 | `AC-127`–`129` | `NEG-039`, `041` | Ph 25 |
| **`MOD-42`** | Security & Secrets Management | `AF` | `SEC-FR-001`–`002` | 2 | `AC-134`–`135` | *(Shared `NEG-013`)* | Ph 27 |
| **`MOD-43`** | Privacy, Consent DSR & Compliance | `AG` | `PRIVACY-FR-001`–`003` | 3 | `AC-137`–`139` | *(Shared `NEG-013`)* | Ph 27 |
| **`MOD-44`** | Audit Logs *(+ `AUTH`/`SEC` audit writers)* | `C`, `AF` | `ORG-FR-006`, `SEC-FR-003` | 2 | `AC-019`, `AC-136` | `NEG-020` | Ph 07, 09, 27 |
| **`MOD-45`** | Platform Administration & Feature Flags | `AI` | `ADMIN-FR-001`–`004` | 4 | `AC-144`–`147` | `NEG-060` | Ph 29 |
| **`MOD-46`** | System Monitoring & Performance | `AJ` | `PERF-FR-001`–`005` | 5 | `AC-148`–`152` | *(SLO / DR)* | Ph 30 |
| **`MOD-47`** | QA & Automated Test Harness *(Non-Runtime)* | `AK` | `QA-FR-001`–`004` | 4 | `AC-153`–`156` | `NEG-001`–`060` | Ph 31 |
| **`MOD-48`** | Deployment, CI/CD & Final Audit *(Non-Runtime)* | `AL` | `DEPLOY-FR-001`–`004` | 4 | `AC-157`–`160` | *(Release Gates)* | Ph 32–33 |
| **TOTAL** | **48 Modules (`12` Bounded Contexts)** | **38 Domains (`A`–`AL`)** | **All `160 / 160` Approved FRs Mapped** | **`160`** | **`AC-001`–`AC-160` (`160/160`)** | **`NEG-001`–`060`** | **Ph 07–33** |

*(FR Count Verification: `6+0+6+1+2+3+4+1+5+1+5+2+4+7+2+2+1+4+4+3+4+6+13+1+4+1+3+2+2+3+3+4+3+4+3+2+5+2+2+3+3+2+3+2+4+5+4+4 = 160`! Every single FR from `DOC-007` and every single AC from `DOC-009` is accounted for exactly once with zero double-counting or drops.)*

---

# 9. Missing Requirements, Unresolved Module Boundaries & Open Decisions

### 9.1 Missing Requirement Gaps Identified During Decomposition (`MRG-01` – `MRG-06`)
| ID | Gap Area | Affected Module | Finding | Recommended Action (Before Affected Phase) |
| :--- | :--- | :--- | :--- | :--- |
| **`MRG-01`** | **User Profile & Preferences** | `MOD-02` | `DOC-007` covers auth identity (`AUTH-FR-*`) and *external recipient* preferences (`MSG-FR-004`), but lacks standalone FRs for internal SaaS user avatar, display name, locale/i18n, timezone/date format, and accessibility prefs. | Add supplemental `AUTH-FR-008` (or `USER-FR-001..002`) + ACs before `P027`/`P036`. |
| **`MRG-02`** | **In-App Notification Center** | `MOD-33` | `DOC-007` specifies Email (`X`), SMS/WhatsApp (`Y`), and Web Push (`AC`), plus Approval Inbox (`L`), but lacks a unified in-app notification bell/feed (`unread` counter, mark-read, preference matrix) FR. | Add supplemental `EMAIL-FR-004` / `NOTIF-FR-001` prior to `P084`/`P112`. |
| **`MRG-03`** | **AI Image / Visual Asset Generation** | `MOD-24` | `AIBIZ-FR-002` focuses on *text/copy/template* drafts (reports, site copy, campaigns, doc templates). Clarify whether AI banner/image generation for Event Websites & Campaigns is in mandatory scope or Post-Phase-33 `OPT-*`. | Confirm scope prior to `P099`. |
| **`MRG-04`** | **Platform Internationalization (i18n / RTL)** | Cross-Cutting (`@repo/ui`, `MOD-02`, `MOD-15`, `MOD-09`) | RTL/CJK fonts are specified for PDFs (`DOC-FR-002`), and IANA TZ is mandatory, but UI localization catalog & translated form/event-site language packs have no dedicated FRs. | Decide Day-1 UI languages prior to Phase 04 (`P015`) & Phase 12 (`P053`). |
| **`MRG-05`** | **Public Status Page & Health Check Contract** | `MOD-45`, `MOD-46` | `ADMIN-FR-004` references a "public status feed", and `DOC-011` defines `/health/live` & `/health/ready`, but external status-page hosting vs. built-in endpoint is not yet FR-specified. | Clarify before `P148`/`P152`. |
| **`MRG-06`** | **Event-Level Paid Add-Ons / Sponsorships / Merchandise** | `MOD-11`, `MOD-26` | Ticket tiers and multi-item carts exist (`TICKET-FR-001..003`), yet non-admission add-ons (workshops, dinner add-ons, swag) vs. full e-commerce SKUs lack explicit schema distinction. | Define `item_kind: ADMISSION | ADD_ON | MERCH` before Phase 06 (`P023`) & `P062`. |

### 9.2 Unresolved Module Boundary Items (`UMB-01` – `UMB-05`)
| ID | Boundary Tension | Modules Involved | Current Recommendation | Ratify At |
| :--- | :--- | :--- | :--- | :--- |
| **`UMB-01`** | **Orders vs. Invoices Physical Ownership** | `MOD-10`, `MOD-26`, `MOD-27` | Keep `orders` in `modules/ticketing` and `invoices` in `modules/ledger`, exposed together via a read-only BFF/facade DTO so zero table crosses module boundaries. | Phase 06 (`P023–024`) |
| **`UMB-02`** | **Paid Form Product Line → Payment Checkout Coupling** | `MOD-14`, `MOD-16`, `MOD-25` | Clarify whether standalone paid Jotform-style forms (`FORM-FR-003` Payment Field) create an `Order` in `MOD-26` or invoke `MOD-25` directly via `FormPaymentOrder` adapter. Recommended: unified `orders` with `source_type: EVENT_TICKET | FORM_SUBMISSION`. | Phase 06 (`P023`) / `P055` |
| **`UMB-03`** | **Quiz/Survey Grading Execution Boundary** | `MOD-16` vs. `MOD-18` | Option A: Async `form.submitted` consumer grades quiz (faster submit, brief delay showing score). Option B: Sync facade call `MOD-16 → MOD-18.gradeAttempt()` for instant quiz result screen. Recommended: Sync facade **strictly** for `QUIZ` form type; async for `SURVEY`. | Phase 13 (`P060`) |
| **`UMB-04`** | **Super Admin Origin & Build Package** | `MOD-45` | Route group inside `apps/web-portal` vs. standalone `apps/web-admin` Next.js build on VPN-restricted origin (`UD-04`). | Technology Decisions (`UD-04`) / `P019` |
| **`UMB-05`** | **Unified Audit Log Read Projection** | `MOD-44` | Three separate append-only physical tables (`auth_audit_logs`, `org_audit_logs`, `security_audit_logs`) vs. unified `audit_events` view/UNION query with cursor pagination across partitions. | Phase 06 (`P023`) / `P040` |

### 9.3 Carried-Forward Upstream Open Decisions & Blockers
* **`R-09` / `URR-001` & `UD-01`–`UD-04`** *(OPEN — NOT ratified in Prompt 012)*: Starter Vite/React/Express vs. target Next.js/NestJS Turborepo transition, AWS vs. GCP cloud host, Fastify vs. Express NestJS adapter, and standalone `web-admin` deployment origin.
* **`URR-002`–`URR-014`**: Carried forward intact from `DOC-009` Part VI (external credentials for Stripe Connect, AI ZDR, ESP, Twilio/Meta WA, Okta/Entra, DocuSign, S3/TLS/ClamAV/KMS, commercial tier pricing numbers, and post-Phase-33 `OPT-01`–`07`).

---

# 10. Prompt 012 Acceptance Criteria Verification Checklist

| # | Acceptance Criterion | Status | Evidence Location |
| ---: | :--- | :--- | :--- |
| 1 | Every approved product capability is assigned to a module | Complete (`160/160` FRs, `160/160` ACs, `38/38` domains) | §1, §2, §8 |
| 2 | Every module has clear responsibilities (all 11 attributes) | Complete (`MOD-01`–`MOD-48`) | §2 |
| 3 | Module dependencies are documented | Complete | §2, §3 & `12_MODULE_DEPENDENCY_MAP.md` |
| 4 | Circular dependencies are identified and prevented | Complete (`10` potential cycles eliminated + CI lint rules) | §3.3 & `12_MODULE_DEPENDENCY_MAP.md` §5 |
| 5 | Domain boundaries are clear (Owns / Must NOT Own / DDD) | Complete (`12` Bounded Contexts, Aggregates, VOs, Invariants) | §3.1, §4.1–§4.3 |
| 6 | Cross-module business flows are documented | Complete (All `12` required end-to-end flows) | §5.1–§5.12 |
| 7 | Shared platform services defined | Complete (All `13` required services) | §6 |
| 8 | Implementation dependencies are mapped (without confusing order w/ importance) | Complete | §7 & `12_MODULE_DEPENDENCY_MAP.md` |
| 9 | Requirements traceability is included | Complete (`MOD-01..48 ↔ 160 FRs ↔ AC-001..160 ↔ NEG-*`) | §8 |
| 10 | Missing requirements & unresolved boundaries listed | Complete (`MRG-01..06`, `UMB-01..05`, `UD-01..07`) | §9 |
| 11 | Zero application code created or modified (`src/`, `package.json` untouched) | Verified | Spec-only deliverable |
