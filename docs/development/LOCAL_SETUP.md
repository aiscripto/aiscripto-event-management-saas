# Local Development Setup Guide

## 1. Prerequisites

| Tool                | Required? | Version / Notes                                                         |
| :------------------ | :-------: | :---------------------------------------------------------------------- |
| Node.js             |    Yes    | `>= 22.12.0` (target production LTS: `26.x`, see `.nvmrc`)              |
| npm or bun          |    Yes    | `npm` `10+` or `bun` `1.4+`                                             |
| Git                 |    Yes    | For branch management and history                                       |
| Docker + Compose v2 | Optional  | Required for local PostgreSQL 18, PgBouncer, dual Redis, MinIO, Mailpit |

## 2. Clone & Install

```bash
npm install
```

_(If your team uses `bun`, `bun install` is also compatible with the checked-in `bun.lock`.)_

## 3. Configure Environment Variables

Copy the template without committing `.env`:

```bash
cp .env.example .env
```

Review [`ENVIRONMENT_VARIABLES.md`](./ENVIRONMENT_VARIABLES.md) for every variable. In bare local preview mode, no external database or API keys are required to boot the app shell and liveness probe.

To run the full local infrastructure stack with Docker Compose, populate local-only values in `.env`:

- `POSTGRES_PASSWORD`
- `POSTGRES_APP_PASSWORD`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `DATABASE_URL` (pointing to `postgresql://app_runtime:<password>@localhost:6432/event_saas_dev`)
- `DIRECT_DATABASE_URL` (pointing to `postgresql://postgres:<password>@localhost:5432/event_saas_dev`)
- `REDIS_CACHE_URL` (`redis://localhost:6379`)
- `REDIS_QUEUE_URL` (`redis://localhost:6380`)
- `S3_ENDPOINT` (`http://localhost:9000`)

## 4. Start Local Infrastructure (Optional — Requires Docker)

```bash
# Core services: PostgreSQL 18 (pgvector), PgBouncer, dual Redis, MinIO (+3 buckets), Mailpit
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env up -d

# Add ClamAV malware scanner daemon
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env --profile security up -d

# Add OpenTelemetry Collector
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env --profile observability up -d

# Check container health
docker compose -f infrastructure/docker/docker-compose.yml ps
```

Stop services (preserving volumes):

```bash
docker compose -f infrastructure/docker/docker-compose.yml down
```

## 5. Validate & Run Application

```bash
npm run check:env
npm run verify:repo
npm run lint
npm run lint:strict
npm test
npm run dev
```

Verify endpoints once running on port `3000`:

- Application UI: `http://localhost:3000`
- Liveness Probe: `http://localhost:3000/health/live`
- Readiness Probe: `http://localhost:3000/health/ready`
- Mailpit UI (if Docker running): `http://localhost:8025`
- MinIO Console (if Docker running): `http://localhost:9001`

## 6. Production Build Verification

```bash
npm run build
npm run build:server
```
