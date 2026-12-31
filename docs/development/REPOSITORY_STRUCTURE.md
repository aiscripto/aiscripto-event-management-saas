# Repository Structure Guide

Maps the separated **Next.js frontend (`frontend/`)** and **Express + Prisma 7 backend (`backend/`)** structure alongside approved platform specifications (`DOC-011`–`DOC-026`).

```text
/
├── package.json                       # Root orchestration (dev:frontend, dev:backend, build, type-check, test, db:*)
├── docker-compose.yml                 # Local separated PostgreSQL 18, Redis, backend (4000), frontend (3000)
├── frontend/                          # Standalone Next.js App Router application (PORT=3000)
│   ├── package.json
│   ├── next.config.ts                 # Standalone output configuration
│   ├── tsconfig.json
│   ├── postcss.config.mjs             # Tailwind CSS v4 PostCSS config
│   ├── Dockerfile
│   ├── .env.example
│   ├── public/                        # Static images & assets
│   └── src/
│       ├── app/
│       │   ├── layout.tsx             # Root layout + AuthProvider
│       │   ├── globals.css            # Tailwind v4 design tokens
│       │   ├── page.tsx               # Authenticated workspace / Login gate
│       │   ├── login/page.tsx         # Sign-in route
│       │   ├── register/page.tsx      # Account registration route
│       │   ├── .well-known/jwks.json/ # Proxied JWKS public key endpoint
│       │   └── api/
│       │       ├── health/route.ts    # Frontend + backend readiness probe
│       │       └── v1/[...path]/route.ts # Server-side BFF proxy forwarding to BACKEND_API_INTERNAL_URL
│       ├── auth/AuthContext.tsx       # In-memory EdDSA access token + refresh cookie session state
│       ├── components/                # Client UI modules (LoginView, EventFlowApp, Events, Forms, Workflows, CRM)
│       ├── data/                      # Discovery & baseline workspace data
│       ├── lib/backend-url.ts         # Internal backend URL resolver
│       └── types.ts                   # Frontend UI types
├── backend/                           # Standalone Express + Prisma 7 API & Worker service (PORT=4000)
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── Dockerfile
│   ├── .env.example
│   ├── src/
│   │   ├── server.ts                  # HTTP server entry point (API port 4000, graceful shutdown)
│   │   ├── app.ts                     # Express app factory (CORS, security headers, health, auth, RFC 7807 errors)
│   │   ├── auth/                      # Argon2id, EdDSA JWT/JWKS, refresh rotation, CSRF, rate-limit, audit
│   │   ├── config/                    # Zod 4 env validation & immutable AppConfig
│   │   ├── database/                  # pg.Pool, Prisma 7 adapter, withTenantContext() RLS helper, UUIDv7
│   │   ├── cache/                     # Dual isolated ioredis pools (cache + queue)
│   │   ├── queue/                     # BullMQ priority queues & worker.ts
│   │   ├── storage/                   # ObjectStoragePort & local private adapter
│   │   ├── errors/                    # RFC 7807 ProblemDetails & PG error mapping
│   │   ├── health/                    # /health/live, /health/ready, /api/v1/health
│   │   ├── logging/                   # Pino logger & secret/PII redaction
│   │   └── middleware/                # Request correlation ID & error handler
│   ├── database/                      # Prisma 7 schema (14 files, 186 models), 4 SQL migrations, FORCE RLS, seeds
│   ├── scripts/                       # check-env.ts, check-boundaries.ts, db-status.ts, db-reset-guard.ts
│   └── tests/                         # Unit & Supertest/PostgreSQL integration suites
├── packages/                          # Reserved shared pure TypeScript packages (contracts, form-engine, pricing-math)
├── infrastructure/docker/             # Full Compose stack (PostgreSQL 18 pgvector, PgBouncer, dual Redis, MinIO, Mailpit)
├── scripts/                           # Root verify-repo.ts & check-workflows.ts
└── docs/                              # Approved product, research, architecture, security, design, DB & auth specs
```
