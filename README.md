# Enterprise AI Event & Workflow SaaS

Commercial, enterprise-grade multi-tenant Event Management, Advanced Form Builder, Workflow Automation, AI Assistants, Payments, CRM, and Business Process SaaS platform.

> **Project Phase**: Phase 05 — Development Infrastructure (**PROMPT 022 — CI/CD and Development Workflow Foundation**).
> Approved specification documents from Prompts `001`–`022` live in [`docs/`](./docs/PROJECT_STATUS.md).

## Current Runtime & Migration Status (`UD-01` / `R-09`)

This repository preserves the **working starter application** (`src/` React 19 + Vite 8 + Tailwind CSS 4 + `server.ts` Express 4 with immutable config, Pino structured logging, RFC 7807 error handling, Zod 4 env validation, PostgreSQL/Redis/BullMQ/Storage foundations, and honest health probes) while maintaining the **approved target repository boundaries** (`apps/`, `packages/`, `database/`, `infrastructure/`, `scripts/`, `tests/`, `docs/development/`) defined in `DOC-011`–`DOC-013`.

The full transition to `pnpm` + `Turborepo` + `Next.js 16` + `NestJS 12` (`ADR-004` / `UD-01`) awaits formal user sign-off before replacing the working starter code.

## Prerequisites

- **Node.js**: `>= 22.12.0` (`package.json` `engines.node`; target production LTS is `26.x` in `.nvmrc` per `DOC-013`)
- **Package Manager**: `npm >= 10.0.0` (or `bun 1.4+`; `pnpm` recommended after `UD-01` monorepo migration)
- **Optional (full local infrastructure)**: Docker Engine / Docker Compose v2 for PostgreSQL 18 (`pgvector`), PgBouncer, dual isolated Redis 8 pools, MinIO (S3), and Mailpit

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Create local environment file (never commit .env)
cp .env.example .env

# 3. Validate runtime, environment variables, repo hygiene, and module boundaries
npm run check:env
npm run verify:repo
npm run check:boundaries

# 4. Run type checks and automated tests
npm run lint
npm run lint:strict
npm test

# 5. Start the local server (http://localhost:3000)
npm run dev
```

### Optional Local Backing Services (Docker Compose)

Populate `POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` in your gitignored `.env`, then start:

```bash
# Core services: PostgreSQL 18 (pgvector), PgBouncer, dual Redis 8 pools, MinIO (+3 buckets), Mailpit
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env up -d

# Optional security / observability profiles
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env --profile security up -d
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env --profile observability up -d

# Stop services (preserving volumes)
docker compose -f infrastructure/docker/docker-compose.yml down
```

### Health Check Endpoints

- `GET /health/live` — Liveness probe (process health, zero secrets)
- `GET /health/ready` — Readiness probe (reports real status of PostgreSQL, Redis Cache, Redis Queue, Object Storage, and background queue config; reports `not_configured` honestly when unset)
- `GET /api/v1/health` — Versioned health alias aligned with `DOC-014`

## Common Commands

| Command                           | Description                                                                                   |
| :-------------------------------- | :-------------------------------------------------------------------------------------------- |
| `npm run dev`                     | Start Express + Vite middleware server on port `3000` with startup env validation             |
| `npm run dev:vite`                | Start standalone Vite dev server (frontend only)                                              |
| `npm run worker`                  | Start BullMQ worker foundation (exits cleanly with warning if `REDIS_QUEUE_URL` unset)        |
| `npm run build`                   | Build production frontend bundle to `dist/`                                                   |
| `npm run build:server`            | Bundle `server.ts` to `server.js` via `esbuild`                                               |
| `npm run start`                   | Run bundled production server (`node server.js`)                                              |
| `npm run lint`                    | Run TypeScript type check (`tsc --noEmit`)                                                    |
| `npm run lint:strict`             | Run strict TypeScript type check on server, scripts, packages, and tests                      |
| `npm test`                        | Run all unit and API integration tests (Vitest)                                               |
| `npm run test:unit`               | Run unit tests only (`tests/unit`)                                                            |
| `npm run test:integration`        | Run Supertest API & env-gated connectivity tests (`tests/integration`)                        |
| `npm run test:coverage`           | Run tests with v8 coverage report (`coverage/`)                                               |
| `npm run test:watch`              | Run Vitest in interactive watch mode                                                          |
| `npm run format`                  | Format files with Prettier                                                                    |
| `npm run format:check`            | Check Prettier formatting across server, scripts, tests, and development docs                 |
| `npm run check:env`               | Validate runtime, toolchain, leak rules, and masked env summary                               |
| `npm run check:env -- --env=test` | Validate environment rules for `test` (also supports `development`, `staging`, `production`)  |
| `npm run check:env:strict`        | Validate environment config against strict `staging`/`production` rules                       |
| `npm run check:boundaries`        | Enforce module driver isolation, safety rules, and structured logging                         |
| `npm run check:workflows`         | Validate GitHub Actions workflow policy, permissions, timeouts, and safety rules              |
| `npm run verify:repo`             | Verify required files, directories, `.gitignore`, `engines.node`, and secret patterns         |
| `npm run ci:check`                | Run full local CI sequence (hygiene, workflows, boundaries, env, format, lint, tests, builds) |

> **Database Commands Note**: PostgreSQL schema modeling, Prisma 7 configuration, migrations, `FORCE RLS` policies, and seed commands are scheduled in **Phase 06 (Prompts 023–025)**. Only extension bootstrap SQL (`infrastructure/docker/init-postgres.sql`) exists today.

## Troubleshooting Quick Reference

- **`Invalid environment configuration` on startup**: Run `npm run check:env` to inspect missing, malformed, unpaired, or frontend-exposed (`VITE_*`/`NEXT_PUBLIC_*`) variable names without printing secret values.
- **`/health/ready` reports `degraded` locally**: Expected when Docker backing services are not running or URLs are unset in `.env`.
- **`staging`/`production` rejects DB/Redis/URL config**: Strict mode requires `https://` for `APP_URL`/`API_BASE_URL`, `?sslmode=require|verify-ca|verify-full` for `DATABASE_URL`, `rediss://` for both Redis URLs, physically distinct cache vs. queue targets, and `ENCRYPTION_MASTER_KEY`.
- See [`docs/development/TROUBLESHOOTING.md`](./docs/development/TROUBLESHOOTING.md) for additional guidance.

## Documentation

- [CI/CD and Development Workflow Foundation (`PROMPT 022`)](./docs/development/22_CI_CD_WORKFLOW.md)
- [Build, Release & Rollback Process (`PROMPT 022`)](./docs/development/22_RELEASE_PROCESS.md)
- [Environment Validation & Configuration Reference (`PROMPT 021`)](./docs/development/21_ENVIRONMENT_VALIDATION.md)
- [Engineering Standards (`PROMPT 020`)](./docs/development/20_ENGINEERING_STANDARDS.md)
- [Infrastructure Guide (`PROMPT 020`)](./docs/development/20_INFRASTRUCTURE_GUIDE.md)
- [Testing Strategy (`PROMPT 020`)](./docs/development/20_TESTING_STRATEGY.md)
- [Local Setup Guide](./docs/development/LOCAL_SETUP.md)
- [Environment Variables & Multi-Environment Guide](./docs/development/ENVIRONMENT_VARIABLES.md)
- [Repository Structure Guide](./docs/development/REPOSITORY_STRUCTURE.md)
- [Troubleshooting Guide](./docs/development/TROUBLESHOOTING.md)
- [Project Status Tracker (Prompts 001–168)](./docs/PROJECT_STATUS.md)
- [Detailed Technical Architecture (`DOC-011`)](./docs/architecture/11_DETAILED_TECHNICAL_ARCHITECTURE.md)
- [Technology Stack (`DOC-013`)](./docs/architecture/13_TECHNOLOGY_STACK.md)
- [API Architecture (`DOC-014`)](./docs/architecture/14_API_ARCHITECTURE.md)
