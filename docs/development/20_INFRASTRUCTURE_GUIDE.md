# Infrastructure Guide (`PROMPT 020`)

| Attribute         | Value                                                                       |
| :---------------- | :-------------------------------------------------------------------------- |
| **Document ID**   | `DOC-020-INFRASTRUCTURE-GUIDE`                                              |
| **Prompt Number** | `PROMPT 020`                                                                |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 02)                            |
| **Status**        | Active Baseline — Awaiting User Approval                                    |
| **Aligned Docs**  | `ADR-002`, `ADR-003`, `ADR-005`, `ADR-009`, `ADR-010`, `DOC-013`, `DOC-015` |

---

## 1. Infrastructure Components Implemented

| Component                     | Source File                                                                                          | Purpose                                                                                                                                                                                              |
| :---------------------------- | :--------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Environment Validation**    | `server/config/env.ts`                                                                               | Zod 4 startup validation, placeholder filtering, staging/production strictness, paired-credential checks                                                                                             |
| **Centralized Config**        | `server/config/config.ts`                                                                            | Deeply frozen domain-grouped `AppConfig` (`app`, `logging`, `database`, `redis`, `queue`, `storage`, `security`, `observability`, `health`) + secret-safe startup summary                            |
| **Structured Logging**        | `server/logging/logger.ts`, `server/logging/redaction.ts`                                            | Pino JSON logging with `AsyncLocalStorage` correlation IDs and recursive secret/PII redaction                                                                                                        |
| **Request Context**           | `server/middleware/request-context.ts`                                                               | `X-Correlation-Id` validation/generation and structured HTTP completion logs                                                                                                                         |
| **Error Handling**            | `server/errors/error-catalog.ts`, `server/errors/app-error.ts`, `server/middleware/error-handler.ts` | RFC 9457 / RFC 7807 `ProblemDetails`, PG error code mapping, safe 500 scrubbing                                                                                                                      |
| **Express App Factory**       | `server/app.ts`                                                                                      | Reusable app builder with security headers, bounded JSON parser (`1mb`), health probes, and error middleware                                                                                         |
| **Health & Readiness**        | `server/health/health.ts`                                                                            | `/health/live`, `/health/ready`, and `/api/v1/health` with honest `ok`/`degraded`/`unavailable` status                                                                                               |
| **Database Manager**          | `server/database/connection.ts`                                                                      | `pg.Pool` primary + optional read replica manager, statement timeout, TLS in staging/prod, graceful `close()`                                                                                        |
| **Dual Redis Manager**        | `server/cache/redis.ts`                                                                              | Isolated `cache` (`volatile-lru`) and `queue` (`noeviction` + AOF) `ioredis` pools + `buildTenantRedisKey()`                                                                                         |
| **Queue & Worker Foundation** | `server/queue/queue.ts`, `server/queue/worker.ts`                                                    | BullMQ queue definitions (`q-critical`, `q-workflows`, `q-rendering`, `q-campaigns`, `q-batch`), exponential backoff retries, retention policies, and graceful worker entry point (`npm run worker`) |
| **Object Storage Port**       | `server/storage/storage.ts`                                                                          | `ObjectStoragePort` abstraction, tenant key validation, size/MIME limits, private local dev/test adapter, fail-closed S3 placeholder                                                                 |
| **CI Pipeline Foundation**    | `.github/workflows/ci.yml`                                                                           | Automated PR/push checks (repo hygiene, boundaries, env, formatting, type-checking, tests/coverage, builds)                                                                                          |

> **Scope Boundary**: No business database schema, tables, auth flows, or domain workflows are implemented in Prompt 020. Production Dockerfiles and orchestration hardening follow in Prompt 021, and PostgreSQL schema/Prisma/RLS begin in Phase 06 (Prompts 023–025).

## 2. Local Development Dependencies

| Dependency                             | Local Provisioning                              |        Required for App Shell?        | Env Variable(s)                                                               |
| :------------------------------------- | :---------------------------------------------- | :-----------------------------------: | :---------------------------------------------------------------------------- |
| PostgreSQL 18 (`pgvector`) + PgBouncer | `infrastructure/docker/docker-compose.yml`      |      No (degraded health in dev)      | `DATABASE_URL`, `DIRECT_DATABASE_URL`, `READ_REPLICA_URL`                     |
| Redis 8 (Cache Pool)                   | Docker Compose (`redis-cache`, port `6379`)     |                  No                   | `REDIS_CACHE_URL`                                                             |
| Redis 8 (Queue Pool)                   | Docker Compose (`redis-queue`, port `6380`)     |                  No                   | `REDIS_QUEUE_URL`                                                             |
| MinIO / S3-Compatible Storage          | Docker Compose (`minio`, port `9000`)           | No (`STORAGE_PROVIDER=local` default) | `STORAGE_PROVIDER`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` |
| Mailpit SMTP Capture                   | Docker Compose (`mailpit`, ports `1025`/`8025`) |                  No                   | `SMTP_HOST`, `SMTP_PORT`                                                      |

## 3. Service Startup & Shutdown Order

### Startup Order

1. Start local Docker dependencies (`postgres` → `pgbouncer`, `redis-cache`, `redis-queue`, `minio`, `mailpit`).
2. Validate environment variables (`npm run check:env`).
3. Boot API server (`npm run dev` or `npm start`):
   - Loads & validates `AppConfig`
   - Initializes structured Pino logger
   - Initializes lazy `DatabaseManager`, `RedisManager`, and `QueueManager`
   - Mounts Express middleware pipeline & Vite dev middleware (or `dist/` in staging/prod)
   - Binds HTTP listener on `HOST:PORT` (default `0.0.0.0:3000`)
4. Optionally boot worker foundation (`npm run worker`) once `REDIS_QUEUE_URL` is configured.

### Graceful Shutdown Order (`SIGTERM` / `SIGINT`, 25s timeout)

1. Stop accepting new HTTP requests (`server.close()`).
2. Close BullMQ queue clients (`queue.close()`).
3. Gracefully quit Redis `cache` and `queue` pools (`redis.close()`).
4. Drain and end PostgreSQL `primary` and `replica` pools (`database.close()`).

## 4. Environment Configuration Summary

Configuration is strictly separated by `NODE_ENV` (`development`, `test`, `staging`, `production`):

- **`development`**: Optional external services allowed (`/health/ready` reports `degraded` honestly). Swagger enabled when configured. `STORAGE_PROVIDER=local` allowed.
- **`test`**: Deterministic setup (`tests/setup.ts`), `LOG_LEVEL=error`, isolated temp storage directories in unit tests.
- **`staging` / `production`**: Strict fail-fast validation requiring `APP_URL`, `DATABASE_URL` (with `?sslmode=`), `REDIS_CACHE_URL`, `REDIS_QUEUE_URL`, and `ENCRYPTION_MASTER_KEY`. Forces `LOG_PRETTY=false`, `enableSwaggerDocs=false`, and HSTS header.

New Prompt 020 environment keys (all optional with safe defaults):

| Variable                   | Default            | Purpose                                                                                  |
| :------------------------- | :----------------- | :--------------------------------------------------------------------------------------- |
| `STORAGE_PROVIDER`         | `local`            | `local` (private sandboxed dev/test) or `s3` (fail-closed until Phase 12 S3 SDK binding) |
| `STORAGE_LOCAL_ROOT`       | `.local-storage`   | Private filesystem root (gitignored, never publicly served)                              |
| `STORAGE_MAX_UPLOAD_BYTES` | `26214400` (25 MB) | Max accepted upload size (`1 KB` – `250 MB`)                                             |
| `QUEUE_PREFIX`             | `event-saas`       | BullMQ Redis key prefix                                                                  |
| `QUEUE_DEFAULT_ATTEMPTS`   | `3`                | Retry count before marking job failed                                                    |
| `QUEUE_BACKOFF_DELAY_MS`   | `1000`             | Base delay for exponential backoff                                                       |
| `WORKER_CONCURRENCY`       | `5`                | Concurrent jobs per worker process                                                       |

## 5. Health & Readiness Endpoints

| Endpoint             | Purpose                 | Response Details                                                                                                                                                                                                                                                           |
| :------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health/live`   | Liveness probe          | Process `ok`, service name, role, environment, uptime, timestamp                                                                                                                                                                                                           |
| `GET /health/ready`  | Traffic readiness probe | Live checks for `postgresql` (`SELECT 1` when configured), `redis_cache` (`PING`), `redis_queue` (`PING`), `object_storage` (TCP), plus queue config count. Returns `200` (`ok`/`degraded`) in dev/test and `503` (`unavailable`) in staging/prod when required deps fail. |
| `GET /api/v1/health` | API v1 readiness alias  | Identical safe payload to `/health/ready`                                                                                                                                                                                                                                  |

Public health responses **never** include hostnames, credentials, DSNs, stack traces, or internal IPs.

## 6. CI Pipeline Behavior (`.github/workflows/ci.yml`)

Triggered on pull requests and pushes to `main` with `contents: read` least-privilege permissions and **no automatic production deployment**:

1. `npm ci` (using Node version from `.nvmrc`)
2. `npm run verify:repo` (required files, `.gitignore` rules, secret-pattern scan)
3. `npm run check:boundaries` (driver confinement, no `eval`/`child_process`/raw `console.*`)
4. `npm run check:env` (schema validation)
5. `npm run format:check` (Prettier)
6. `npm run lint` and `npm run lint:strict` (TypeScript)
7. `npm run test:coverage` (unit + Supertest API integration tests + v8 coverage)
8. `npm run build` and `npm run build:server`

## 7. Operational Considerations & Troubleshooting

- **`/health/ready` returns `degraded` locally**: Expected when `DATABASE_URL`, `REDIS_CACHE_URL`, `REDIS_QUEUE_URL`, or `S3_ENDPOINT` are unset. Start Docker Compose and populate `.env` to verify `reachable` status.
- **`npm run worker` exits cleanly with a warning**: Expected when `REDIS_QUEUE_URL` is unset. Set `REDIS_QUEUE_URL` pointing to `redis-queue` (port `6380`) to start the BullMQ worker consumer.
- **S3 uploads fail with `503`**: `UnconfiguredS3StorageAdapter` intentionally fails closed until the S3/R2 SDK adapter is implemented in Phase 12 (Prompt 056).
- **Sandbox limitation**: The AI Studio preview container does not ship Docker, PostgreSQL, or Redis binaries, so live database/Redis ping checks remain environment-gated and explicitly skipped until external services are connected.
