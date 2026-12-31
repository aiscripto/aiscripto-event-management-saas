# Enterprise AI Event & Workflow SaaS

Commercial, enterprise-grade multi-tenant Event Management, Advanced Form Builder, Workflow Automation, AI Assistants, Payments, CRM, and Business Process SaaS platform.

> **Architecture**: Separated **Next.js App Router** frontend (`frontend/`) and **Express + Prisma 7 + PostgreSQL** backend (`backend/`), aligned with `aiscripto/erp.git` separation conventions and approved specifications in [`docs/`](./docs/PROJECT_STATUS.md).

## Repository Layout

- `frontend/` — Standalone **Next.js 15 App Router** + React 19 + Tailwind CSS 4 UI (`PORT=3000`). Browser `/api/v1/*` and `/.well-known/jwks.json` calls proxy server-side via Next.js route handlers to `BACKEND_API_INTERNAL_URL`.
- `backend/` — Standalone **Node.js + Express 4 + Prisma 7.10.1** modular API & BullMQ worker service (`PORT=4000`), owning `backend/database/` (14 `.prisma` files, 186 models, 4 SQL migrations, `FORCE RLS`, seeds) and `backend/tests/`.
- `packages/` — Reserved target pure packages (`contracts`, `form-engine`, `pricing-math`, `qr-crypto`).
- `infrastructure/` & `docker-compose.yml` — Local PostgreSQL 18 (`pgvector`), PgBouncer, dual Redis pools, MinIO, Mailpit, and separated `backend` + `frontend` containers.
- `scripts/` — Root repository hygiene and GitHub Actions workflow policy checks.

## Prerequisites

- **Node.js**: `>= 22.12.0` (`package.json` `engines.node`; target production LTS is `26.x` in `.nvmrc`)
- **Package Manager**: `npm >= 10.0.0`
- **Database**: PostgreSQL 16+ / 18 with `pgvector`, `pg_trgm`, `citext`, and `pgcrypto` (and Redis 8 for cache/queues)

## Quick Start

### 1. Backend (`http://localhost:4000`)

```bash
cd backend
npm install
cp .env.example .env          # set DATABASE_URL, DIRECT_DATABASE_URL, PASSWORD_PEPPER, ENCRYPTION_MASTER_KEY
npm run db:generate
npm run db:migrate:deploy
npm run db:seed:system
npm run db:seed:demo
npm run dev
```

### 2. Frontend (`http://localhost:3000`)

```bash
cd frontend
npm install
cp .env.example .env.local    # set BACKEND_API_INTERNAL_URL=http://localhost:4000
npm run dev
```

### 3. Root Verification Commands

```bash
npm run verify:repo
npm run check:workflows
npm run check:boundaries
npm run check:env
npm run type-check
npm test
npm run build
```

## Health & Auth Endpoints

- Frontend Health: `GET http://localhost:3000/api/health`
- Backend Liveness: `GET http://localhost:4000/health/live`
- Backend Readiness: `GET http://localhost:4000/health/ready`
- Versioned API (proxied via frontend `/api/v1/*` → backend `4000`):
  - `GET /api/v1/auth/session`
  - `POST /api/v1/auth/register`
  - `POST /api/v1/auth/login`
  - `POST /api/v1/auth/refresh`
  - `POST /api/v1/auth/logout`
  - `GET /api/v1/auth/me`
