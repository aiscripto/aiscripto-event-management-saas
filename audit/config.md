# Audit Config: EventFlow OS (Enterprise AI Event & Workflow SaaS)

Pre-filled for the Audit Kit at `audit/kit/`.
Fields follow `audit/kit/config.template.md` and align with the separated `frontend/` and `backend/` repository architecture.

| Field | Value |
|---|---|
| `PRODUCT` | EventFlow OS (Enterprise AI-Powered Event Management, Form Builder, Workflow Automation & Business Process SaaS) |
| `REPOS` | `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas` (Separated `backend/` and `frontend/`) |
| `Workspace root` | `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas` |
| `BRANCH` | `main` |
| `MODE` | `AUDIT-ONLY` unless a prompt says otherwise |
| `DEPTH` | `standard` unless a prompt says otherwise |
| `INCLUDE` | `backend/src`, `backend/database`, `backend/scripts`, `backend/tests`, `frontend/src`, `frontend/next.config.ts`, `scripts/`, `infrastructure/`, `docker-compose.yml`, `.github/workflows/`, `docs/` |
| `EXCLUDE` | `node_modules`, `backend/node_modules`, `frontend/node_modules`, `frontend/.next`, `backend/dist`, `backend/coverage`, `backend/src/database/generated`, `audit/results`, `*.tmp` |
| `DIMENSIONS` | security, architecture, data, performance, reliability, observability, testing, dependencies, accessibility, ux-design, code-health, documentation, cicd-supply-chain |
| `COMPLIANCE` | Multi-tenant PostgreSQL `FORCE RLS` isolation, GDPR/CCPA DSR readiness, PCI scope minimization (zero PAN/CVV), immutable audit/ledger trails |
| `OUTPUT_DIR` | `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/results` |
| `PREVIOUS_RUN` | `audit/audit-data.json` & `audit/audit-report.html` (2026-12-31 baseline) |
| `GENERATE_STACK_DRAFT` | `false` |
| `TEAM_SIZE` | 1 |
| `RELEASE_CADENCE` | Sequential prompt-gated delivery (`PROMPT 001`–`168`) |
| `CONFIDENTIALITY` | Confidential enterprise SaaS source code and security architecture. |
| `Project module` | `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md` |

## Hard Safety Rules For This Project

1. **Database Safety:** Inspect `backend/.env` host before running any database command. Never run destructive migrations, resets, or seeds against staging/production hosts. In audit-only mode, read `backend/database/prisma/schema/*.prisma` and `backend/database/migrations/**/*.sql` directly.
2. **Multi-Tenant `FORCE RLS` Isolation:** All 163+ tenant/workspace/hybrid tables enforce PostgreSQL `FORCE ROW LEVEL SECURITY` via `app_runtime` (`NOBYPASSRLS`) and transaction-local `set_config('app.current_tenant_id', ..., true)` inside `withTenantContext()`. Never trust client-supplied tenant headers blindly.
3. **Zero Secrets In Git:** Never commit `.env`, `backend/.env`, `frontend/.env.local`, PEM private keys, or live API tokens (including `.env.example`). Mask any secret findings (`first 4 chars + ***`).
4. **Module Boundary Discipline:** Direct `pg`, `@prisma/adapter-pg`, `ioredis`, and `bullmq` imports are restricted to `backend/src/database/`, `backend/src/cache/`, and `backend/src/queue/` (`npm run check:boundaries`). Direct LLM SDK imports belong strictly in the AI Gateway adapter.
5. **No Mock Data For Production Functionality:** Backend persistence must use real PostgreSQL via Prisma 7 (`503 ServiceUnavailableError` when unconfigured).

## Known And Accepted (Do Not Flag)

| Item | Reason |
|---|---|
| `prisma@7.10.1` pinned instead of `prisma@8` | Deliberate architectural pin per `DOC-013` §3 & §9.3 (`prisma@8` is a breaking rewrite; `mysql2` transitive CLI dep is unused). |
| Pre-tenant `auth_audit_logs` RLS insert warning (`tenant_id IS NULL`) | Documented intentional deferral to Phase 08 (`DOC-026` §4); `createAuthAuditLogger` logs warning without blocking auth or leaking details. |
| Starter localStorage workspace state in `EventFlowApp.tsx` | Temporary UI workspace state for Phases 01–06 until Phase 10–22 domain APIs (`Events`, `Forms`, `Workflows`, `CRM`) are implemented; auth (`LoginView` + `AuthContext`) is 100% live PostgreSQL-backed. |
| `packages/` directory currently holds `README.md` only | Shared pure packages (`form-engine`, `pricing-math`, `qr-crypto`) activate in Phases 11–15 per `packages/README.md`. |
| Express 4 backend in `backend/` instead of NestJS 12 | Deliberate incremental separation matching `aiscripto/erp.git` and preserving Prompts 020–026 deliverables cleanly. |

## Decisions Already Made (Do Not Reopen)

- **Frontend/Backend Separation:** Standalone Next.js 16 App Router (`frontend/`, port `3000`) with `/api/v1/[...path]` server-side BFF proxy to standalone Express 4 + Prisma 7 backend (`backend/`, port `4000`).
- **Database Engine:** PostgreSQL 18 GA (`>=16` compatible) with `pgvector`, `pg_trgm`, `citext`, `pgcrypto`, and `FORCE RLS` (`ADR-002`, `ADR-003`).
- **Authentication Architecture:** Argon2id + EdDSA (Ed25519) in-memory access JWT (`15m`) + rotating SHA-256 `ef_refresh` `HttpOnly` cookie with 5s grace window & family replay revocation (`DOC-026`).
- **Visual Design Direction:** `"Architectural Precision"` (Cool Slate & Signal Cobalt, `Plus Jakarta Sans` + `DM Sans` + `IBM Plex Mono`) per `DOC-017` and `DOC-018`.
