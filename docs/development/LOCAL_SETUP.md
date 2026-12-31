# Local Development Setup Guide

## 1. Prerequisites

| Tool                | Required? | Version / Notes                                                         |
| :------------------ | :-------: | :---------------------------------------------------------------------- |
| Node.js             |    Yes    | `>= 22.12.0` (target production LTS: `26.x`, see `.nvmrc`)              |
| npm                 |    Yes    | `npm >= 10.0.0`                                                         |
| PostgreSQL 16–18    |    Yes    | Local PostgreSQL (`pgvector`, `pg_trgm`, `citext`, `pgcrypto`) or Docker |
| Redis 8             | Optional  | Recommended for cache, rate-limiting, and BullMQ queues                 |
| Docker + Compose v2 | Optional  | Runs full local stack (`docker compose up -d --build`)                  |

## 2. Backend Setup (`http://localhost:4000`)

```bash
cd backend
npm install
cp .env.example .env
```

Populate database, Redis, and crypto variables in `backend/.env`:
- `DATABASE_URL` (e.g. `postgresql://app_runtime:<password>@127.0.0.1:5433/event_saas_dev`)
- `DIRECT_DATABASE_URL` (e.g. `postgresql://postgres:<password>@127.0.0.1:5433/event_saas_dev`)
- `PASSWORD_PEPPER`, `ENCRYPTION_MASTER_KEY`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`
- `CORS_ALLOWED_ORIGINS=http://localhost:3000`

Apply migrations, seed, and start backend:

```bash
npm run db:generate
npm run db:migrate:deploy
npm run db:seed:system
npm run db:seed:demo
npm run dev
```

## 3. Frontend Setup (`http://localhost:3000`)

```bash
cd frontend
npm install
cp .env.example .env.local
```

Ensure `frontend/.env.local` sets:
```env
BACKEND_API_INTERNAL_URL=http://127.0.0.1:4000
NEXT_PUBLIC_API_BASE_URL=/api/v1
```

Start Next.js frontend:

```bash
npm run dev
```

## 4. Verification Commands (from Repository Root)

```bash
npm run verify:repo
npm run check:workflows
npm run check:boundaries
npm run check:env
npm run type-check
npm test
npm run build
```

Verify live endpoints:
- Frontend UI: `http://localhost:3000` (`/login`, `/register`)
- Frontend Health: `http://localhost:3000/api/health`
- Proxied Session Check: `http://localhost:3000/api/v1/auth/session`
- Backend Liveness/Readiness: `http://localhost:4000/health/live` · `http://localhost:4000/health/ready`
