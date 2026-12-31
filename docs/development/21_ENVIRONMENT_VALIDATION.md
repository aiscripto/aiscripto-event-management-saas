# Environment Validation and Configuration Report (`PROMPT 021`)

| Attribute         | Value                                                                                            |
| :---------------- | :----------------------------------------------------------------------------------------------- |
| **Document ID**   | `DOC-021-ENVIRONMENT-VALIDATION`                                                                 |
| **Prompt Number** | `PROMPT 021`                                                                                     |
| **Prompt Title**  | Development Environment Validation and Configuration                                             |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 03: Prompts 021–030)                                |
| **Dependencies**  | `DOC-011`, `DOC-013`, Prompt 019 (`LOCAL_SETUP.md`, `ENVIRONMENT_VARIABLES.md`), Prompt 020 docs |
| **Status**        | Completed — Awaiting User Approval                                                               |

---

## 1. Environment Audit Summary

Inspected the live repository and runtime container prior to modifying any file:

| Area                       | Inspected Target(s)                                                        | Finding                                                                                                                                                                                                                                                                                               |
| :------------------------- | :------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Runtime & OS**           | `node -v`, `uname -a`, `.nvmrc`, `package.json`                            | Sandbox runs **Node.js `v22.24.0`** on `Linux x86_64` (`4.19.0-gvisor`). `.nvmrc` pins target LTS **`26`** (`DOC-013`). `package.json` lacked an `engines` field (added in this prompt).                                                                                                              |
| **Package Manager**        | `npm -v`, `bun -v`, `which pnpm yarn`                                      | `npm 10.9.9` and `bun 1.4.5` are available (`bun.lock` present). `pnpm` is not installed in the sandbox (planned post `UD-01` monorepo migration).                                                                                                                                                    |
| **Frontend Config**        | `vite.config.ts`, `index.html`, `src/`                                     | React `19.0.1`, Vite `8.3.0` (`8.4.6` resolved), Tailwind CSS `4.3.3`. Verified **zero** `process.env`, `VITE_*`, or server secrets referenced in `src/` or `index.html`. Non-fatal Vite 8 `__dirname` deprecation warning preserved untouched inside `vite.config.ts`.                               |
| **Backend Config**         | `server.ts`, `server/app.ts`, `server/config/config.ts`, `env.ts`          | Express `4.21.2`, Zod `4.6.7`, Pino `10.4.0`, deep-frozen `AppConfig`. Audit caught weak `sslmode=` matching, missing `rediss://`/`https://` checks, missing Redis pool isolation check, missing Twilio/SMTP pairing checks, and missing `VITE_`/`NEXT_PUBLIC_` secret-prefix leak guard (all fixed). |
| **TypeScript Config**      | `tsconfig.json`, `tsconfig.strict.json`                                    | TypeScript `7.0.2`. Both root and strict backend/script/test type checks pass cleanly with zero errors.                                                                                                                                                                                               |
| **Database Config**        | `server/database/connection.ts`, `database/README.md`, `init-postgres.sql` | Reusable `pg` primary + replica pool manager with statement timeout and TLS in staging/prod. Full schema, Prisma 7, and `FORCE RLS` policies are reserved for Phase 06 (Prompts 023–025).                                                                                                             |
| **Redis & Worker Config**  | `server/cache/redis.ts`, `server/queue/queue.ts`, `worker.ts`              | Physically isolated `cache` (`volatile-lru`) and `queue` (`noeviction` + AOF) `ioredis` pools + BullMQ `6.9.12` queue definitions. Worker exits cleanly with a warning when `REDIS_QUEUE_URL` is unset.                                                                                               |
| **Object Storage Config**  | `server/storage/storage.ts`                                                | Private tenant-isolated `LocalFilesystemStorageAdapter` for dev/test (`STORAGE_PROVIDER=local`); fail-closed `UnconfiguredS3StorageAdapter` (`503`) until Phase 12 (Prompt 056).                                                                                                                      |
| **Docker Config**          | `infrastructure/docker/docker-compose.yml`, `init-postgres.sql`            | Local stack defines `pgvector/pgvector:pg18`, `edoburu/pgbouncer:v1.24.0-p1`, dual `redis:8-alpine`, `minio`, `minio-init` (3 buckets), `mailpit`, plus optional `security` (`clamav`) and `observability` (`otel-collector`) profiles. `docker` binary is not installed in the sandbox.              |
| **Env Template Alignment** | `.env.example` vs. `server/config/env.ts`                                  | Automated diff verified **85** variables in `.env.example`: **73** validated by `server/config/env.ts` and **12** Docker Compose-only variables (`0` unmapped schema keys).                                                                                                                           |
| **Scripts & Tests**        | `package.json`, `scripts/*.ts`, `vitest.config.ts`, `tests/**`             | No duplicate scripts. `tests/unit` (7 suites) and `tests/integration/api-health.test.ts` (Supertest, 2 live DB/Redis ping tests env-gated via `it.skipIf`).                                                                                                                                           |

---

## 2. Runtime & Toolchain Compatibility

| Tool / Component         | Approved Target (`DOC-013`)  | Minimum Supported                            | Observed Sandbox | Status                              |
| :----------------------- | :--------------------------- | :------------------------------------------- | :--------------- | :---------------------------------- |
| **Node.js**              | `26.x` LTS (`.nvmrc`: `26`)  | `>= 22.12.0` (`package.json` `engines.node`) | `v22.24.0`       | Compatible (target delta disclosed) |
| **npm**                  | `10+` (`pnpm` post `UD-01`)  | `>= 10.0.0` (`package.json` `engines.npm`)   | `10.9.9`         | Verified                            |
| **Bun**                  | Optional (`bun.lock` exists) | `1.4+`                                       | `1.4.5`          | Available                           |
| **pnpm**                 | `12.x` / `10.x` post `UD-01` | Optional today                               | Not installed    | Deferred until `UD-01`              |
| **TypeScript**           | `7.x`                        | `7.0.2`                                      | `7.0.2`          | Verified (`lint` & `lint:strict`)   |
| **Git**                  | Required                     | Any modern Git                               | `/usr/bin/git`   | Available                           |
| **Docker / Compose v2**  | Optional local services      | Compose v2                                   | Not installed    | Environment limitation              |
| **`psql` / `redis-cli`** | Optional local CLI           | PG 16–18 / Redis 8                           | Not installed    | Environment limitation              |

---

## 3. Environment Separation (`development`, `test`, `staging`, `production`)

| Requirement / Behavior         | `development`                              | `test`                                 | `staging`                                                | `production`                                             |
| :----------------------------- | :----------------------------------------- | :------------------------------------- | :------------------------------------------------------- | :------------------------------------------------------- |
| **`APP_URL` / `API_BASE_URL`** | `http://` or `https://` optional           | Optional                               | **Required** `APP_URL`; **`https://` enforced**          | **Required** `APP_URL`; **`https://` enforced**          |
| **`DATABASE_URL`**             | Optional (`degraded` if unset)             | Optional (use `event_saas_test`)       | **Required**; `sslmode=require\|verify-ca\|verify-full`  | **Required**; `sslmode=require\|verify-ca\|verify-full`  |
| **`REDIS_CACHE_URL`**          | Optional; isolated from queue              | Optional; isolated from queue          | **Required**; **`rediss://` TLS + isolated**             | **Required**; **`rediss://` TLS + isolated**             |
| **`REDIS_QUEUE_URL`**          | Optional; isolated from cache              | Optional; isolated from cache          | **Required**; **`rediss://` TLS + isolated**             | **Required**; **`rediss://` TLS + isolated**             |
| **`ENCRYPTION_MASTER_KEY`**    | Optional                                   | Optional                               | **Required** (KMS ref / secret)                          | **Required** (KMS ref / secret)                          |
| **`LOG_LEVEL` / `LOG_PRETTY`** | Defaults `debug` / `true` in template      | Forced `error` / `false` (`config.ts`) | `LOG_PRETTY` forced `false` (JSON only)                  | `LOG_PRETTY` forced `false` (JSON only)                  |
| **`ENABLE_SWAGGER_DOCS`**      | Configurable (`true` default)              | Configurable                           | Forced `false`                                           | Forced `false`                                           |
| **HSTS Header**                | Disabled locally                           | Disabled                               | Enabled (`max-age=63072000; includeSubDomains; preload`) | Enabled (`max-age=63072000; includeSubDomains; preload`) |
| **Readiness Probe Failure**    | HTTP `200` (`status: degraded`)            | HTTP `200` (`status: degraded`)        | HTTP `503` (`status: unavailable`)                       | HTTP `503` (`status: unavailable`)                       |
| **Frontend Secret Guard**      | Rejects sensitive `VITE_*`/`NEXT_PUBLIC_*` | Rejects sensitive prefixes             | Rejects sensitive prefixes                               | Rejects sensitive prefixes                               |

---

## 4. Local Services Validation Status

| Service                         | Local Strategy                                          | Sandbox Validation Result                                                                                                                                                                         |
| :------------------------------ | :------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Frontend (React/Vite)**       | `npm run dev` (middleware) or `npm run dev:vite`        | **Verified** — `npm run build` succeeds (`dist/` built cleanly in ~0.9s; zero secret references in bundle).                                                                                       |
| **Backend (Express API)**       | `npm run dev` or `npm run build:server && npm start`    | **Verified** — `build:server` bundles `server.js` cleanly; Supertest verifies `/health/live`, `/health/ready`, `/api/v1/health`, security headers, correlation IDs, and RFC 7807 error scrubbing. |
| **PostgreSQL 18 (`pgvector`)**  | Docker Compose (`postgres:5432`, `pgbouncer:6432`)      | **Not runnable in sandbox** (no Docker/`psql`/`DATABASE_URL`). Pool manager unit-tested; live ping test cleanly skipped via `it.skipIf`.                                                          |
| **Redis 8 (`cache` + `queue`)** | Docker Compose (`6379` cache, `6380` queue)             | **Not runnable in sandbox** (no Docker/`redis-cli`/`REDIS_*_URL`). Dual-pool manager & key isolation unit-tested; live ping test cleanly skipped via `it.skipIf`.                                 |
| **Background Worker**           | `npm run worker` (`server/queue/worker.ts`)             | **Verified** — exits cleanly with structured warning when `REDIS_QUEUE_URL` is unset. Queue options & role mapping unit-tested.                                                                   |
| **Object Storage**              | Local private `.local-storage` or Docker MinIO (`9000`) | **Verified (local adapter)** — confinement, traversal protection, MIME/size limits, and 404 foreign-tenant isolation pass unit tests. S3 SDK adapter intentionally deferred to Prompt 056.        |
| **Mailpit / ClamAV / OTel**     | Docker Compose (default / optional profiles)            | Configuration audited in `infrastructure/docker/docker-compose.yml`; not runnable in sandbox.                                                                                                     |

---

## 5. Issues Identified & Resolved

### Resolved in Prompt 021

1. **Missing `engines` declaration in `package.json`**: Added `"engines": { "node": ">=22.12.0", "npm": ">=10.0.0" }` and enforced `engines.node` in `scripts/verify-repo.ts`.
2. **Weak `DATABASE_URL` TLS check**: Tightened `server/config/env.ts` so `staging`/`production` reject `?sslmode=disable`, `allow`, and `prefer` — requiring `require`, `verify-ca`, or `verify-full`.
3. **Missing HTTPS & Redis TLS enforcement**: Enforced `https://` on `APP_URL`/`API_BASE_URL` and `rediss://` on `REDIS_CACHE_URL`/`REDIS_QUEUE_URL` in `staging`/`production`.
4. **Missing Redis pool isolation validation (`ADR-010`)**: Rejected identical normalized `REDIS_CACHE_URL` and `REDIS_QUEUE_URL` host/port/DB targets across all environments.
5. **No frontend secret-prefix leak guard**: Added `findPublicSecretEnvLeaks()` in `server/config/env.ts` to block sensitive names prefixed with `VITE_` or `NEXT_PUBLIC_` without leaking raw values.
6. **Missing paired credential checks**: Added pair validation for `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN` and `SMTP_USER`/`SMTP_PASSWORD`.
7. **Incomplete `check-env` CLI**: Enhanced `scripts/check-env.ts` with cross-platform `--env=<mode>` flag, Node.js runtime compatibility check, optional local toolchain probe, and full masked variable groups.
8. **Outdated `README.md` & `.env.example` organization**: Updated `README.md` to Prompt 021 with full command matrix and docs links; clarified environment separation and grouped `STORAGE_*` keys in `.env.example`.

### Logged Limitations (Not Changed Out-of-Scope)

- **Sandbox lacks Docker, PostgreSQL, Redis, and `pnpm`**: Live service startup and connectivity checks require Docker or external dev instances.
- **Node.js `v22.24.0` vs. `.nvmrc` `26`**: Sandbox runs Node 22 LTS while `.nvmrc` records the target Node 26 LTS approved in `DOC-013`.
- **Docker Compose version tags**: `edoburu/pgbouncer:v1.24.0-p1` trails `DOC-013` target `1.26.x`, and `minio`/`mailpit`/`otel-collector` use `:latest` tags (pin exact digests/versions in Prompt 022 / Phase 32).
- **`package.json` dependency placement**: Test/format tools (`vitest`, `@vitest/coverage-v8`, `supertest`, `prettier`, `@types/pg`, `@types/supertest`) sit in `dependencies` rather than `devDependencies` (kept intact to avoid unnecessary lockfile churn).
- **Duplicate `role` key in `worker.not_configured` log** (`server/queue/worker.ts`): Cosmetic duplicate field in Pino output; non-functional.
- **Non-fatal Vite 8 `__dirname` deprecation warning** (`vite.config.ts`): Preserved starter config untouched.
- **Database migrations/schema**: Deferred to Phase 06 (Prompts 023–025) per roadmap.

---

## 6. Complete Environment Variable Reference (85 Variables)

Security classifications:

- **Public**: Safe for URLs, feature names, or non-sensitive client config.
- **Internal**: Non-secret operational/infrastructure config (keep server-side).
- **Confidential**: Credentials, private endpoints, or personal/integration keys (server-side only; never commit).
- **Secret (KMS)**: High-impact cryptographic keys, master keys, or payment/auth signing secrets.

### 6.1 Runtime & Server

| Name         | Purpose                                              |               Required                | Environments | Example Placeholder        | Security Classification |
| :----------- | :--------------------------------------------------- | :-----------------------------------: | :----------- | :------------------------- | :---------------------- |
| `NODE_ENV`   | Selects runtime validation profile                   |       Optional (`development`)        | All          | `development`              | Public                  |
| `APP_NAME`   | Service identifier in health/logs                    | Optional (`enterprise-ai-event-saas`) | All          | `enterprise-ai-event-saas` | Public                  |
| `APP_ROLE`   | Process role (`api` or `worker-*`)                   |           Optional (`api`)            | All          | `api`                      | Internal                |
| `HOST`       | HTTP bind interface                                  |         Optional (`0.0.0.0`)          | All          | `0.0.0.0`                  | Internal                |
| `PORT`       | HTTP listener port (`3000` in preview)               |           Optional (`3000`)           | All          | `3000`                     | Internal                |
| `LOG_LEVEL`  | Pino minimum log level                               |  Optional (`info`; `error` in test)   | All          | `debug`                    | Internal                |
| `LOG_PRETTY` | Pretty console logs (forced `false` in staging/prod) |          Optional (`false`)           | Dev/Test     | `true`                     | Internal                |

### 6.2 Application URLs & Origins

| Name                      | Purpose                                       |   Required   | Environments | Example Placeholder                                                 | Security Classification |
| :------------------------ | :-------------------------------------------- | :----------: | :----------- | :------------------------------------------------------------------ | :---------------------- |
| `APP_URL`                 | Canonical app origin (`https://` in stg/prod) | Staging/Prod | All          | `http://localhost:3000` (`MY_APP_URL` placeholder ignored)          | Public                  |
| `API_BASE_URL`            | Backend API origin (`https://` in stg/prod)   |   Optional   | All          | `http://localhost:3000`                                             | Public                  |
| `PUBLIC_SITE_BASE_URL`    | Public event microsite origin                 |   Optional   | All          | `http://localhost:3001`                                             | Public                  |
| `PORTAL_BASE_URL`         | Organizer portal origin                       |   Optional   | All          | `http://localhost:3000`                                             | Public                  |
| `PWA_BASE_URL`            | Attendee & staff check-in PWA origin          |   Optional   | All          | `http://localhost:3002`                                             | Public                  |
| `FILES_DOWNLOAD_BASE_URL` | Cookie-less file download origin (`ADR-009`)  |   Optional   | All          | `http://localhost:9000`                                             | Public                  |
| `CORS_ALLOWED_ORIGINS`    | Comma-separated CORS origin allowlist         |   Optional   | All          | `http://localhost:3000,http://localhost:3001,http://localhost:3002` | Internal                |

### 6.3 PostgreSQL, PgBouncer & Docker Bootstrap

| Name                            | Purpose                                             |     Required      | Environments | Example Placeholder                                                                  | Security Classification |
| :------------------------------ | :-------------------------------------------------- | :---------------: | :----------- | :----------------------------------------------------------------------------------- | :---------------------- |
| `DATABASE_URL`                  | Primary runtime PG URL (PgBouncer; TLS in stg/prod) |   Staging/Prod    | All          | `postgresql://app_runtime:<PASSWORD>@localhost:6432/event_saas_dev`                  | Confidential            |
| `DIRECT_DATABASE_URL`           | Non-pooled PG URL for schema migrations (Phase 06+) |     Optional      | All          | `postgresql://postgres:<PASSWORD>@localhost:5432/event_saas_dev`                     | Confidential            |
| `READ_REPLICA_URL`              | Read-replica PG URL for analytics & exports         |     Optional      | All          | `postgresql://app_readonly:<PASSWORD>@<REPLICA>:5432/event_saas_dev?sslmode=require` | Confidential            |
| `DATABASE_POOL_MAX`             | Max connections per `pg.Pool` (`1`–`200`)           |  Optional (`10`)  | All          | `10`                                                                                 | Internal                |
| `DATABASE_STATEMENT_TIMEOUT_MS` | Per-query timeout in ms (`100`–`60000`)             | Optional (`5000`) | All          | `5000`                                                                               | Internal                |
| `POSTGRES_DB`                   | Local Docker database name                          |    Docker only    | Dev/Test     | `event_saas_dev`                                                                     | Internal                |
| `POSTGRES_USER`                 | Local Docker admin user                             |    Docker only    | Dev/Test     | `postgres`                                                                           | Internal                |
| `POSTGRES_PASSWORD`             | Local Docker admin password                         |    Docker only    | Dev/Test     | `<SET_LOCAL_PASSWORD>`                                                               | Confidential            |
| `POSTGRES_APP_USER`             | Local Docker non-superuser RLS runtime role         |    Docker only    | Dev/Test     | `app_runtime`                                                                        | Internal                |
| `POSTGRES_APP_PASSWORD`         | Local Docker runtime role password                  |    Docker only    | Dev/Test     | `<SET_LOCAL_APP_PASSWORD>`                                                           | Confidential            |
| `POSTGRES_PORT`                 | Local Docker PostgreSQL host port                   |    Docker only    | Dev/Test     | `5432`                                                                               | Internal                |
| `PGBOUNCER_PORT`                | Local Docker PgBouncer host port                    |    Docker only    | Dev/Test     | `6432`                                                                               | Internal                |

### 6.4 Dual Isolated Redis Pools (`ADR-010`)

| Name               | Purpose                                                 |   Required   | Environments | Example Placeholder      | Security Classification |
| :----------------- | :------------------------------------------------------ | :----------: | :----------- | :----------------------- | :---------------------- |
| `REDIS_CACHE_URL`  | Cache/session/rate-limit pool (`rediss://` in stg/prod) | Staging/Prod | All          | `redis://localhost:6379` | Confidential            |
| `REDIS_QUEUE_URL`  | Isolated BullMQ job pool (`rediss://` in stg/prod)      | Staging/Prod | All          | `redis://localhost:6380` | Confidential            |
| `REDIS_CACHE_PORT` | Local Docker `redis-cache` host port                    | Docker only  | Dev/Test     | `6379`                   | Internal                |
| `REDIS_QUEUE_PORT` | Local Docker `redis-queue` host port                    | Docker only  | Dev/Test     | `6380`                   | Internal                |

### 6.5 Object Storage & Malware Scanning (`ADR-009`)

| Name                       | Purpose                                       |              Required              | Environments | Example Placeholder          | Security Classification |
| :------------------------- | :-------------------------------------------- | :--------------------------------: | :----------- | :--------------------------- | :---------------------- |
| `STORAGE_PROVIDER`         | Adapter selection (`local` or `s3`)           |         Optional (`local`)         | All          | `local`                      | Internal                |
| `STORAGE_LOCAL_ROOT`       | Private gitignored root for local adapter     |    Optional (`.local-storage`)     | Dev/Test     | `.local-storage`             | Internal                |
| `STORAGE_MAX_UPLOAD_BYTES` | Max upload size in bytes (`1024`–`262144000`) |       Optional (`26214400`)        | All          | `26214400`                   | Internal                |
| `S3_ENDPOINT`              | Custom S3-compatible / MinIO endpoint URL     |              Optional              | All          | `http://localhost:9000`      | Internal                |
| `S3_REGION`                | S3 bucket region                              |       Optional (`us-east-1`)       | All          | `us-east-1`                  | Public                  |
| `S3_FORCE_PATH_STYLE`      | Path-style addressing (`true` for MinIO)      |         Optional (`true`)          | All          | `true`                       | Public                  |
| `S3_ACCESS_KEY_ID`         | S3/MinIO access key (paired w/ secret)        |               Paired               | All          | `<SET_LOCAL_MINIO_USER>`     | Confidential            |
| `S3_SECRET_ACCESS_KEY`     | S3/MinIO secret key (paired w/ access key)    |               Paired               | All          | `<SET_LOCAL_MINIO_PASSWORD>` | Secret (KMS)            |
| `S3_BUCKET_QUARANTINE`     | Unscanned upload quarantine bucket            |  Optional (`uploads-quarantine`)   | All          | `uploads-quarantine`         | Internal                |
| `S3_BUCKET_PRIVATE`        | Private tenant attachment bucket              | Optional (`tenant-assets-private`) | All          | `tenant-assets-private`      | Internal                |
| `S3_BUCKET_PUBLIC`         | CDN-backed public event media bucket          |   Optional (`public-media-cdn`)    | All          | `public-media-cdn`           | Public                  |
| `MINIO_API_PORT`           | Local Docker MinIO S3 API port                |            Docker only             | Dev/Test     | `9000`                       | Internal                |
| `MINIO_CONSOLE_PORT`       | Local Docker MinIO web console port           |            Docker only             | Dev/Test     | `9001`                       | Internal                |
| `CLAMAV_HOST`              | ClamAV daemon hostname (`--profile security`) |              Optional              | All          | `localhost`                  | Internal                |
| `CLAMAV_PORT`              | ClamAV daemon port                            |         Optional (`3310`)          | All          | `3310`                       | Internal                |

### 6.6 Authentication & Cryptography (`ADR-008`)

| Name                            | Purpose                                         |     Required     | Environments | Example Placeholder             | Security Classification |
| :------------------------------ | :---------------------------------------------- | :--------------: | :----------- | :------------------------------ | :---------------------- |
| `AUTH_ACCESS_TOKEN_TTL_SECONDS` | Access JWT TTL (`60`–`3600` s)                  | Optional (`900`) | All          | `900`                           | Internal                |
| `AUTH_REFRESH_TOKEN_TTL_DAYS`   | Refresh token TTL (`1`–`90` days)               | Optional (`30`)  | All          | `30`                            | Internal                |
| `AUTH_ISSUER`                   | JWT `iss` claim                                 |     Optional     | All          | `enterprise-ai-event-saas`      | Public                  |
| `AUTH_AUDIENCE`                 | JWT `aud` claim                                 |     Optional     | All          | `event-saas-api`                | Public                  |
| `JWT_PRIVATE_KEY`               | Signing private key (paired w/ public key)      |      Paired      | All          | `<FROM_KMS_OR_SECRETS_MANAGER>` | Secret (KMS)            |
| `JWT_PUBLIC_KEY`                | Verification public key (paired w/ private key) |      Paired      | All          | `<JWKS_PUBLIC_KEY_PEM>`         | Public                  |
| `ENCRYPTION_MASTER_KEY`         | Envelope encryption master key / KMS ref        |   Staging/Prod   | All          | `<KMS_KEY_ARN_OR_REF>`          | Secret (KMS)            |
| `GOOGLE_OAUTH_CLIENT_ID`        | Google OAuth client ID (paired w/ secret)       |      Paired      | All          | `<GOOGLE_CLOUD_CLIENT_ID>`      | Public                  |
| `GOOGLE_OAUTH_CLIENT_SECRET`    | Google OAuth client secret (paired w/ ID)       |      Paired      | All          | `<FROM_SECRETS_MANAGER>`        | Secret (KMS)            |

### 6.7 AI Gateway, Payments, Communications, Edge, Observability & Queue

| Name                          | Purpose                                          |          Required           | Environments | Example Placeholder                              | Security Classification |
| :---------------------------- | :----------------------------------------------- | :-------------------------: | :----------- | :----------------------------------------------- | :---------------------- |
| `GEMINI_API_KEY`              | Primary AI provider key                          |          Optional           | All          | `<SET_IN_SECRETS>` (`MY_GEMINI_API_KEY` ignored) | Secret (KMS)            |
| `OPENAI_API_KEY`              | Secondary failover AI provider key               |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `ANTHROPIC_API_KEY`           | Tertiary failover AI provider key                |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `AI_DEFAULT_PROVIDER`         | Default AI tier (`gemini`/`openai`/`anthropic`)  |     Optional (`gemini`)     | All          | `gemini`                                         | Internal                |
| `STRIPE_SECRET_KEY`           | Stripe API secret key                            |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `STRIPE_WEBHOOK_SECRET`       | Stripe webhook HMAC verification secret          |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `TAX_PROVIDER`                | Tax engine (`none`/`stripe_tax`/`avalara`)       |      Optional (`none`)      | All          | `none`                                           | Internal                |
| `EMAIL_PROVIDER`              | Email adapter (`smtp`/`ses`/`resend`/`postmark`) |      Optional (`smtp`)      | All          | `smtp`                                           | Internal                |
| `EMAIL_FROM_ADDRESS`          | Default sender email address                     |          Optional           | All          | `no-reply@localhost.invalid`                     | Public                  |
| `SMTP_HOST`                   | SMTP server hostname (Mailpit locally)           |          Optional           | All          | `localhost`                                      | Internal                |
| `SMTP_PORT`                   | SMTP server port                                 |      Optional (`1025`)      | All          | `1025`                                           | Internal                |
| `SMTP_USER`                   | SMTP username (paired w/ password)               |           Paired            | All          | `<ESP_SMTP_USER>`                                | Confidential            |
| `SMTP_PASSWORD`               | SMTP password (paired w/ user)                   |           Paired            | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `SMTP_SECURE`                 | Enable SMTP TLS                                  |     Optional (`false`)      | All          | `false`                                          | Internal                |
| `MAILPIT_UI_PORT`             | Local Docker Mailpit web UI port                 |         Docker only         | Dev/Test     | `8025`                                           | Internal                |
| `TWILIO_ACCOUNT_SID`          | Twilio Account SID (paired w/ auth token)        |           Paired            | All          | `<TWILIO_TEST_SID>`                              | Confidential            |
| `TWILIO_AUTH_TOKEN`           | Twilio Auth Token (paired w/ SID)                |           Paired            | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `TWILIO_FROM_NUMBER`          | E.164 sender phone number                        |          Optional           | All          | `<E164_SENDER_NUMBER>`                           | Internal                |
| `TURNSTILE_SITE_KEY`          | Cloudflare Turnstile public site key             |          Optional           | All          | `<CLOUDFLARE_TEST_SITE_KEY>`                     | Public                  |
| `TURNSTILE_SECRET_KEY`        | Cloudflare Turnstile server secret               |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `CLOUDFLARE_API_TOKEN`        | Custom domain TLS automation token               |          Optional           | All          | `<FROM_SECRETS_MANAGER>`                         | Secret (KMS)            |
| `CLOUDFLARE_ZONE_ID`          | Target Cloudflare DNS zone ID                    |          Optional           | All          | `<CLOUDFLARE_ZONE_ID>`                           | Internal                |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | OpenTelemetry OTLP collector URL                 |          Optional           | All          | `http://localhost:4318`                          | Internal                |
| `OTEL_SERVICE_NAME`           | OTel resource service name                       | Optional (`event-saas-api`) | All          | `event-saas-api`                                 | Public                  |
| `SENTRY_DSN`                  | Sentry error tracking DSN                        |          Optional           | All          | `<SENTRY_PROJECT_DSN>`                           | Confidential            |
| `QUEUE_PREFIX`                | BullMQ Redis key namespace prefix                |   Optional (`event-saas`)   | All          | `event-saas`                                     | Internal                |
| `QUEUE_DEFAULT_ATTEMPTS`      | Retry attempts per failed job (`1`–`10`)         |       Optional (`3`)        | All          | `3`                                              | Internal                |
| `QUEUE_BACKOFF_DELAY_MS`      | Exponential backoff base delay in ms             |      Optional (`1000`)      | All          | `1000`                                           | Internal                |
| `WORKER_CONCURRENCY`          | Concurrent jobs per worker process (`1`–`100`)   |       Optional (`5`)        | All          | `5`                                              | Internal                |
| `HEALTH_CHECK_TIMEOUT_MS`     | Readiness probe timeout in ms (`100`–`10000`)    |      Optional (`1500`)      | All          | `1500`                                           | Internal                |
| `ENABLE_SWAGGER_DOCS`         | Enables OpenAPI UI (forced `false` in stg/prod)  |      Optional (`true`)      | Dev/Test     | `true`                                           | Public                  |

---

## 7. Validation Commands

```bash
npm run check:env                    # Runtime + toolchain + leak check + current env
npm run check:env -- --env=test      # Simulate test profile
npm run check:env -- --env=staging   # Simulate strict staging rules
npm run check:env:strict             # Simulate strict production rules
npm run verify:repo                  # Files, dirs, .gitignore, engines.node, secret scan
npm run check:boundaries             # Driver confinement & runtime safety rules
npm run ci:check                     # Full local CI sequence
```
