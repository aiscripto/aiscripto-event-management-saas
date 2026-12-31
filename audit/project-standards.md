# Project Module: EventFlow OS (Enterprise AI Event & Workflow SaaS)

**Status:** Baseline project rules aligned with `docs/` (`PROMPT 001`–`026`) and separated `frontend/` + `backend/` layout.
**Loads with dimensions:** security, architecture, data, testing, code-health, ux-design, accessibility, documentation, cicd-supply-chain.

**Authoritative Sources:**
1. `docs/PROJECT_STATUS.md` & `README.md`
2. `docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md` & `docs/architecture/adr/ADR-001`–`013`
3. `docs/security/15_SECURITY_ARCHITECTURE.md` & `docs/security/15_SECURITY_CONTROL_MATRIX.md`
4. `docs/design/16_INFORMATION_ARCHITECTURE.md`, `17_DESIGN_SYSTEM.md`, `18_RESPONSIVE_UX_AND_ACCESSIBILITY.md`
5. `docs/development/20_ENGINEERING_STANDARDS.md`, `21_ENVIRONMENT_VALIDATION.md`, `22_CI_CD_WORKFLOW.md`
6. `docs/database/25_DATABASE_IMPLEMENTATION.md` & `docs/authentication/26_AUTHENTICATION_ARCHITECTURE.md`

---

## 1. Multi-Tenant Isolation & PostgreSQL `FORCE RLS` Standards

- [ ] **No Client-Trusted Tenant Headers:** Never trust raw `X-Tenant-Id` headers without verifying user membership or API key ownership on the server.
- [ ] **Mandatory `withTenantContext()` Wrapper:** All tenant-scoped queries execute inside `withTenantContext(prisma, ctx, fn)` setting transaction-local `app.current_tenant_id` (`set_config(..., true)`) for PgBouncer compatibility.
- [ ] **Least-Privilege Runtime Role:** Application runtime (`DATABASE_URL`) connects as `app_runtime` (`NOSUPERUSER NOBYPASSRLS`), never superuser `postgres`.
- [ ] **Composite Tenant Foreign Keys:** Tenant-owned child tables use composite `(tenant_id, fk_id)` FKs and PG 15+ column-specific `ON DELETE SET NULL ("<col>")`.
- [ ] **Non-SQL Namespace Isolation:** Redis keys use `t:{tenantId}:{namespace}:{key}` (`buildTenantRedisKey`), object storage keys scope under `tenants/{tenantId}/`, and BullMQ job envelopes require `tenantId` + `correlationId`.

## 2. Authentication, Sessions & RBAC Standards (`DOC-015`, `DOC-026`)

- [ ] **Argon2id + Optional Pepper:** Passwords hash via `@node-rs/argon2` (`65536 KiB`, `timeCost=3`, `parallelism=4`) with constant-time dummy verification on missing emails.
- [ ] **EdDSA JWTs In Memory Only:** Short-lived access tokens (`15m`) are kept strictly in React memory (`AuthContext`), never `localStorage` or `sessionStorage`.
- [ ] **Rotating Refresh Cookies & Replay Detection:** Refresh tokens use `256`-bit CSPRNG, stored solely as SHA-256 hashes in `auth_sessions`, rotated with a `5s` grace window; reuse outside grace revokes the entire `family_id`.
- [ ] **CSRF & Strict Input Validation:** Cookie-authenticated mutations require matching `Origin`/`Referer` or `X-Requested-With`; all auth payloads use Zod `.strict()` to prevent mass assignment.
- [ ] **Fail-Closed Database Dependency:** When `DATABASE_URL` is unconfigured, auth endpoints return `503 Service Unavailable` (`application/problem+json`), never mock login success.

## 3. Ticketing, Financial Ledger & AI Guardrails (`ADR-006`, `ADR-007`)

- [ ] **Integer Minor Units Only:** Transactional money and ledger postings use `BIGINT` minor units + ISO-4217 currency codes; zero floating-point money arithmetic.
- [ ] **Capacity & Double-Entry Invariants:** Ticket inventory enforces `sold_qty + held_qty <= capacity`; ledger postings balance debits and credits and remain append-only (`fn_block_mutation`).
- [ ] **Centralized AI Gateway & Guardrails:** Direct `@google/genai`, `openai`, or `@anthropic-ai/sdk` imports outside AI Gateway adapters are forbidden (`BR-039`); AI tools cannot execute unilateral payments, refunds, or e-signs (`BR-040`); RAG queries filter by `FORCE RLS` + scope (`PUBLIC_EVENT` vs `INTERNAL`).

## 4. Separated Frontend/Backend & Security Standards

- [ ] **BFF Proxy Path & SSRF Safety:** `frontend/src/app/api/v1/[...path]/route.ts` rejects `.` / `..` / `/` / `\` / `\0` path segments and verifies target URL prefix against `BACKEND_API_INTERNAL_URL`.
- [ ] **HTTP Security Headers:** Both `frontend/next.config.ts` and `backend/src/app.ts` emit `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`.
- [ ] **No Secrets in Client or Git:** Zero `VITE_*`/`NEXT_PUBLIC_*` secret leaks (`findPublicSecretEnvLeaks`), zero real keys in `.env.example`, and `backend/.env` / `frontend/.env.local` strictly gitignored.
- [ ] **Module Boundaries & Safety:** `npm run check:boundaries` passes (no direct `pg`/`ioredis`/`bullmq` imports outside adapters, no `eval`/`child_process`/`console.*` in backend).
- [ ] **Non-Root Docker Containers:** Both `backend/Dockerfile` and `frontend/Dockerfile` drop privileges to `USER node` and define `HEALTHCHECK`.

## 5. UI/UX & Accessibility Standards (`DOC-016`–`DOC-018`)

- [ ] **Architectural Precision Design System:** Cool Slate canvas (`#F8FAFC` / `#FFFFFF`), Signal Cobalt primary accent, `Plus Jakarta Sans` + `DM Sans` + `IBM Plex Mono` (`.tabular-nums`), zero decorative gradients or static metadata pills.
- [ ] **Responsive & WCAG 2.2 AA:** Clean reflow down to `320px`, accessible form labels (`htmlFor`), `aria-invalid`, `role="alert"`, keyboard focus visibility, and honest DB-disconnected states (`LoginView`).

## 6. Testing & CI Quality Gates

- [ ] **Zero-Error Checks:** `npm run verify:repo`, `npm run check:workflows`, `npm run check:boundaries`, `npm run check:env`, `npm run db:validate`, `npm run type-check`, `npm test`, and `npm run build` must pass.
