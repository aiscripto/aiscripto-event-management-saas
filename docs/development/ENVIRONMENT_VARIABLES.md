# Environment Variables & Configuration Guide

Startup validation is implemented in [`server/config/env.ts`](../../server/config/env.ts) using **Zod 4**. Validation failures list only variable names and reasons—never secret values.

Run validation anytime with:

```bash
npm run check:env           # checks current NODE_ENV rules
npm run check:env:strict    # simulates staging/production requirements
```

## Environment Matrix (`development`, `test`, `staging`, `production`)

| Concern                | `development`                      | `test`                          | `staging`                         | `production`                        |
| :--------------------- | :--------------------------------- | :------------------------------ | :-------------------------------- | :---------------------------------- |
| **Secret Source**      | Local `.env` (gitignored)          | CI ephemeral secrets / defaults | Cloud Secrets Manager / KMS       | Cloud Secrets Manager / KMS         |
| **Database TLS**       | Optional locally                   | Optional / ephemeral PG         | Required (`?sslmode=require`)     | Required (`?sslmode=require`)       |
| **Connection Pooling** | Direct or local PgBouncer          | Isolated test schema/DB         | PgBouncer txn pooling             | PgBouncer txn pooling (Multi-AZ)    |
| **Redis Topology**     | Local dual pools (`6379`/`6380`)   | Ephemeral namespaces            | Managed dual pools (TLS)          | Managed HA dual pools (`rediss://`) |
| **External Providers** | Sandbox / Mailpit / MinIO          | Mocked or sandboxed             | Sandbox keys only (zero real PII) | Verified live credentials           |
| **Startup Strictness** | Optional deps allowed (`degraded`) | Strict schema parsing           | Fail-fast on missing core vars    | Fail-fast on missing core vars      |
| **Swagger / OpenAPI**  | Enabled (`true`)                   | Enabled or off                  | Enabled behind auth               | Restricted / Developer Portal only  |

## Variable Reference

> **Security Note**: Real passwords, API keys, and private keys are **never** stored in documentation or `.env.example`. Place actual secrets in your gitignored local `.env` file, your CI/cloud secret manager, or the **AI Studio Settings → Secrets** panel (`GEMINI_API_KEY`, `APP_URL`).

### 1. Runtime & Server

| Variable     | Default                    | Local / Dev Example        | Staging / Production Format                                                                                    | Required | Secret | Notes                                                        |
| :----------- | :------------------------- | :------------------------- | :------------------------------------------------------------------------------------------------------------- | :------: | :----: | :----------------------------------------------------------- |
| `NODE_ENV`   | `development`              | `development`              | `staging` or `production`                                                                                      |    No    |   No   | Enables strict startup validation in `staging`/`production`  |
| `APP_NAME`   | `enterprise-ai-event-saas` | `enterprise-ai-event-saas` | `enterprise-ai-event-saas`                                                                                     |    No    |   No   | Reported in `/health/live` and `/health/ready`               |
| `APP_ROLE`   | `api`                      | `api`                      | `api` \| `worker-critical` \| `worker-workflows` \| `worker-rendering` \| `worker-campaigns` \| `worker-batch` |    No    |   No   | Runtime process role (`ADR-001`)                             |
| `HOST`       | `0.0.0.0`                  | `0.0.0.0`                  | `0.0.0.0`                                                                                                      |    No    |   No   | Bind interface                                               |
| `PORT`       | `3000`                     | `3000`                     | `3000` (or platform-injected)                                                                                  |    No    |   No   | Must be port `3000` in AI Studio preview                     |
| `LOG_LEVEL`  | `info`                     | `debug`                    | `info` (or `warn`)                                                                                             |    No    |   No   | `trace` \| `debug` \| `info` \| `warn` \| `error` \| `fatal` |
| `LOG_PRETTY` | `false`                    | `true`                     | `false`                                                                                                        |    No    |   No   | JSON structured logs required in staging/prod                |

### 2. URLs & Origins

| Variable                  | Default | Local / Dev Example                                                 | Staging / Production Format                              |   Required   | Secret | Notes                                                            |
| :------------------------ | :------ | :------------------------------------------------------------------ | :------------------------------------------------------- | :----------: | :----: | :--------------------------------------------------------------- |
| `APP_URL`                 | —       | `http://localhost:3000`                                             | `https://app.<your-domain>`                              | Staging/Prod |   No   | Auto-injected by AI Studio (`MY_APP_URL` ignored as placeholder) |
| `API_BASE_URL`            | —       | `http://localhost:3000`                                             | `https://api.<your-domain>`                              |      No      |   No   | Backend API origin                                               |
| `PUBLIC_SITE_BASE_URL`    | —       | `http://localhost:3001`                                             | `https://events.<your-domain>`                           |      No      |   No   | Public event microsite origin                                    |
| `PORTAL_BASE_URL`         | —       | `http://localhost:3000`                                             | `https://app.<your-domain>`                              |      No      |   No   | Organizer portal origin                                          |
| `PWA_BASE_URL`            | —       | `http://localhost:3002`                                             | `https://checkin.<your-domain>`                          |      No      |   No   | Attendee / staff PWA origin                                      |
| `FILES_DOWNLOAD_BASE_URL` | —       | `http://localhost:9000`                                             | `https://files.<your-domain>`                            |      No      |   No   | Isolated cookie-less file download origin (`ADR-009`)            |
| `CORS_ALLOWED_ORIGINS`    | —       | `http://localhost:3000,http://localhost:3001,http://localhost:3002` | `https://app.<your-domain>,https://events.<your-domain>` |      No      |   No   | Comma-separated allowlist (never `*` on authenticated routes)    |

### 3. PostgreSQL & PgBouncer (`ADR-002`, `ADR-003`)

| Variable                        | Default          | Local / Dev (Docker) Example                                                     | Staging / Production Format                                                      |   Required   | Secret | Notes                                                          |
| :------------------------------ | :--------------- | :------------------------------------------------------------------------------- | :------------------------------------------------------------------------------- | :----------: | :----: | :------------------------------------------------------------- |
| `DATABASE_URL`                  | —                | `postgresql://app_runtime:<POSTGRES_APP_PASSWORD>@localhost:6432/event_saas_dev` | `postgresql://app_runtime:<PASSWORD>@<pgbouncer-host>:6432/<db>?sslmode=require` | Staging/Prod |  Yes   | Runtime URL via PgBouncer; `sslmode=` enforced in staging/prod |
| `DIRECT_DATABASE_URL`           | —                | `postgresql://postgres:<POSTGRES_PASSWORD>@localhost:5432/event_saas_dev`        | `postgresql://<migrator>:<PASSWORD>@<pg-primary>:5432/<db>?sslmode=require`      |      No      |  Yes   | Direct non-pooled URL for migrations only                      |
| `READ_REPLICA_URL`              | —                | `postgresql://app_runtime:<POSTGRES_APP_PASSWORD>@localhost:5432/event_saas_dev` | `postgresql://app_readonly:<PASSWORD>@<pg-replica>:5432/<db>?sslmode=require`    |      No      |  Yes   | Analytics dashboards, reports, and bulk exports                |
| `DATABASE_POOL_MAX`             | `10`             | `10`                                                                             | `10`–`25` (per pod)                                                              |      No      |   No   | Integer `1`–`200`                                              |
| `DATABASE_STATEMENT_TIMEOUT_MS` | `5000`           | `5000`                                                                           | `5000`                                                                           |      No      |   No   | Integer `100`–`60000` ms                                       |
| `POSTGRES_DB`                   | `event_saas_dev` | `event_saas_dev`                                                                 | Managed DB name                                                                  | Docker only  |   No   | Used by `docker-compose.yml`                                   |
| `POSTGRES_USER`                 | `postgres`       | `postgres`                                                                       | Managed admin user                                                               | Docker only  |   No   | Used by `docker-compose.yml`                                   |
| `POSTGRES_PASSWORD`             | —                | `<SET_LOCAL_PASSWORD>`                                                           | Managed via Secrets Manager                                                      | Docker only  |  Yes   | Required by `docker-compose.yml`                               |
| `POSTGRES_APP_USER`             | `app_runtime`    | `app_runtime`                                                                    | `app_runtime` (`NOBYPASSRLS`)                                                    | Docker only  |   No   | Non-superuser RLS role                                         |
| `POSTGRES_APP_PASSWORD`         | —                | `<SET_LOCAL_APP_PASSWORD>`                                                       | Managed via Secrets Manager                                                      | Docker only  |  Yes   | Required by `docker-compose.yml`                               |
| `POSTGRES_PORT`                 | `5432`           | `5432`                                                                           | `5432`                                                                           | Docker only  |   No   | Host port mapping                                              |
| `PGBOUNCER_PORT`                | `6432`           | `6432`                                                                           | `6432`                                                                           | Docker only  |   No   | Host port mapping                                              |

### 4. Dual Isolated Redis Pools (`ADR-010`)

| Variable           | Default | Local / Dev (Docker) Example | Staging / Production Format           |   Required   | Secret | Notes                                            |
| :----------------- | :------ | :--------------------------- | :------------------------------------ | :----------: | :----: | :----------------------------------------------- |
| `REDIS_CACHE_URL`  | —       | `redis://localhost:6379`     | `rediss://:<TOKEN>@<cache-host>:6379` | Staging/Prod |  Yes   | `volatile-lru` pool for cache, RBAC, rate limits |
| `REDIS_QUEUE_URL`  | —       | `redis://localhost:6380`     | `rediss://:<TOKEN>@<queue-host>:6379` | Staging/Prod |  Yes   | `noeviction` + AOF pool for BullMQ queues        |
| `REDIS_CACHE_PORT` | `6379`  | `6379`                       | `6379`                                | Docker only  |   No   | Host port mapping                                |
| `REDIS_QUEUE_PORT` | `6380`  | `6380`                       | `6379`                                | Docker only  |   No   | Host port mapping                                |

### 5. Object Storage — S3 / MinIO (`ADR-009`) & Malware Scan

| Variable               | Default                 | Local / Dev (Docker) Example | Staging / Production Format                          |  Required   | Secret | Notes                                            |
| :--------------------- | :---------------------- | :--------------------------- | :--------------------------------------------------- | :---------: | :----: | :----------------------------------------------- |
| `S3_ENDPOINT`          | —                       | `http://localhost:9000`      | `https://s3.<region>.amazonaws.com` (or R2 endpoint) |     No      |   No   | `http:` or `https:` URL                          |
| `S3_REGION`            | `us-east-1`             | `us-east-1`                  | `us-east-1` (or `auto` for R2)                       |     No      |   No   | Bucket region                                    |
| `S3_FORCE_PATH_STYLE`  | `true`                  | `true`                       | `false` (AWS S3) / `true` (MinIO)                    |     No      |   No   | Boolean flag                                     |
| `S3_ACCESS_KEY_ID`     | —                       | `<SET_LOCAL_MINIO_USER>`     | IAM Role (preferred) or `<KEY_ID>`                   |   Paired    |  Yes   | Must be set together with `S3_SECRET_ACCESS_KEY` |
| `S3_SECRET_ACCESS_KEY` | —                       | `<SET_LOCAL_MINIO_PASSWORD>` | IAM Role (preferred) or `<SECRET>`                   |   Paired    |  Yes   | Must be set together with `S3_ACCESS_KEY_ID`     |
| `S3_BUCKET_QUARANTINE` | `uploads-quarantine`    | `uploads-quarantine`         | `<env>-uploads-quarantine`                           |     No      |   No   | Pre-signed PUT quarantine bucket (7d expiry)     |
| `S3_BUCKET_PRIVATE`    | `tenant-assets-private` | `tenant-assets-private`      | `<env>-tenant-assets-private`                        |     No      |   No   | Private KMS-encrypted attachments & PDFs         |
| `S3_BUCKET_PUBLIC`     | `public-media-cdn`      | `public-media-cdn`           | `<env>-public-media-cdn`                             |     No      |   No   | CDN-backed public event media                    |
| `MINIO_API_PORT`       | `9000`                  | `9000`                       | N/A                                                  | Docker only |   No   | MinIO S3 API port                                |
| `MINIO_CONSOLE_PORT`   | `9001`                  | `9001`                       | N/A                                                  | Docker only |   No   | MinIO web console port                           |
| `CLAMAV_HOST`          | —                       | `localhost`                  | Internal ClamAV service host                         |     No      |   No   | Active with `--profile security`                 |
| `CLAMAV_PORT`          | `3310`                  | `3310`                       | `3310`                                               |     No      |   No   | ClamAV daemon port                               |

### 6. Security, Auth & Cryptography (`ADR-008`)

| Variable                        | Default                    | Local / Dev Example             | Staging / Production Format     |   Required   | Secret | Notes                                          |
| :------------------------------ | :------------------------- | :------------------------------ | :------------------------------ | :----------: | :----: | :--------------------------------------------- |
| `AUTH_ACCESS_TOKEN_TTL_SECONDS` | `900`                      | `900`                           | `900` (15 min)                  |      No      |   No   | Integer `60`–`3600`                            |
| `AUTH_REFRESH_TOKEN_TTL_DAYS`   | `30`                       | `30`                            | `7`–`30`                        |      No      |   No   | Integer `1`–`90`                               |
| `AUTH_ISSUER`                   | `enterprise-ai-event-saas` | `enterprise-ai-event-saas`      | `https://auth.<your-domain>`    |      No      |   No   | JWT `iss` claim                                |
| `AUTH_AUDIENCE`                 | `event-saas-api`           | `event-saas-api`                | `event-saas-api`                |      No      |   No   | JWT `aud` claim                                |
| `JWT_PRIVATE_KEY`               | —                          | `<GENERATED_LOCAL_ED25519_PEM>` | `<FROM_KMS_OR_SECRETS_MANAGER>` |    Paired    |  Yes   | Must be set together with `JWT_PUBLIC_KEY`     |
| `JWT_PUBLIC_KEY`                | —                          | `<GENERATED_LOCAL_ED25519_PUB>` | `<FROM_KMS_OR_SECRETS_MANAGER>` |    Paired    |   No   | Published via JWKS endpoint                    |
| `ENCRYPTION_MASTER_KEY`         | —                          | `<LOCAL_DEV_32BYTE_KEY>`        | `<KMS_KEY_ARN_OR_REF>`          | Staging/Prod |  Yes   | Envelope encryption for OAuth/MFA/BYOK secrets |
| `GOOGLE_OAUTH_CLIENT_ID`        | —                          | `<GOOGLE_CLOUD_CLIENT_ID>`      | `<GOOGLE_CLOUD_CLIENT_ID>`      |    Paired    |   No   | Must be set with `GOOGLE_OAUTH_CLIENT_SECRET`  |
| `GOOGLE_OAUTH_CLIENT_SECRET`    | —                          | `<GOOGLE_CLOUD_CLIENT_SECRET>`  | `<FROM_SECRETS_MANAGER>`        |    Paired    |  Yes   | Must be set with `GOOGLE_OAUTH_CLIENT_ID`      |

### 7. AI Gateway, Payments, Comms, Edge & Observability

| Variable                      | Default                      | Local / Dev Example               | Staging / Production Format               |  Required   | Secret | Notes                                             |
| :---------------------------- | :--------------------------- | :-------------------------------- | :---------------------------------------- | :---------: | :----: | :------------------------------------------------ |
| `GEMINI_API_KEY`              | —                            | Set in AI Studio Secrets / `.env` | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Primary AI provider (`MY_GEMINI_API_KEY` ignored) |
| `OPENAI_API_KEY`              | —                            | `<OPENAI_KEY>` (optional)         | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Failover AI provider                              |
| `ANTHROPIC_API_KEY`           | —                            | `<ANTHROPIC_KEY>` (optional)      | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Tertiary AI provider                              |
| `AI_DEFAULT_PROVIDER`         | `gemini`                     | `gemini`                          | `gemini` \| `openai` \| `anthropic`       |     No      |   No   | Default router tier                               |
| `STRIPE_SECRET_KEY`           | —                            | `<STRIPE_TEST_SECRET_KEY>`        | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Test mode locally/staging; live only in prod      |
| `STRIPE_WEBHOOK_SECRET`       | —                            | `<STRIPE_CLI_WEBHOOK_SECRET>`     | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Raw-body HMAC verification                        |
| `TAX_PROVIDER`                | `none`                       | `none`                            | `none` \| `stripe_tax` \| `avalara`       |     No      |   No   | Tax engine adapter                                |
| `EMAIL_PROVIDER`              | `smtp`                       | `smtp` (Mailpit)                  | `ses` \| `resend` \| `postmark` \| `smtp` |     No      |   No   | Email adapter                                     |
| `EMAIL_FROM_ADDRESS`          | `no-reply@localhost.invalid` | `no-reply@localhost.invalid`      | `no-reply@<verified-domain>`              |     No      |   No   | Must pass SPF/DKIM/DMARC in prod                  |
| `SMTP_HOST`                   | —                            | `localhost`                       | ESP SMTP hostname                         |     No      |   No   | Mailpit locally                                   |
| `SMTP_PORT`                   | `1025`                       | `1025`                            | `587` (or `465` TLS)                      |     No      |   No   | Mailpit SMTP port                                 |
| `SMTP_USER`                   | —                            | _(leave empty for Mailpit)_       | `<ESP_SMTP_USER>`                         |     No      |  Yes   | Optional locally                                  |
| `SMTP_PASSWORD`               | —                            | _(leave empty for Mailpit)_       | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Optional locally                                  |
| `SMTP_SECURE`                 | `false`                      | `false`                           | `true`                                    |     No      |   No   | TLS flag                                          |
| `MAILPIT_UI_PORT`             | `8025`                       | `8025`                            | N/A                                       | Docker only |   No   | Local captured email web UI                       |
| `TWILIO_ACCOUNT_SID`          | —                            | `<TWILIO_TEST_SID>`               | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | SMS / WhatsApp integration                        |
| `TWILIO_AUTH_TOKEN`           | —                            | `<TWILIO_TEST_TOKEN>`             | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | SMS / WhatsApp integration                        |
| `TWILIO_FROM_NUMBER`          | —                            | `<TWILIO_TEST_NUMBER>`            | `<E164_SENDER_NUMBER>`                    |     No      |   No   | E.164 format                                      |
| `TURNSTILE_SITE_KEY`          | —                            | `<CLOUDFLARE_TEST_SITE_KEY>`      | `<TURNSTILE_SITE_KEY>`                    |     No      |   No   | Public bot-protection site key                    |
| `TURNSTILE_SECRET_KEY`        | —                            | `<CLOUDFLARE_TEST_SECRET>`        | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Server-side verification secret                   |
| `CLOUDFLARE_API_TOKEN`        | —                            | _(optional locally)_              | `<FROM_SECRETS_MANAGER>`                  |     No      |  Yes   | Custom domain TLS automation (`ADR-011`)          |
| `CLOUDFLARE_ZONE_ID`          | —                            | _(optional locally)_              | `<CLOUDFLARE_ZONE_ID>`                    |     No      |   No   | Target DNS zone ID                                |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | —                            | `http://localhost:4318`           | `https://otlp.<collector-host>`           |     No      |   No   | Active with `--profile observability`             |
| `OTEL_SERVICE_NAME`           | `event-saas-api`             | `event-saas-api`                  | `event-saas-api`                          |     No      |   No   | Service resource name                             |
| `SENTRY_DSN`                  | —                            | _(optional locally)_              | `<SENTRY_PROJECT_DSN>`                    |     No      |   No   | Error tracking & release monitoring               |
| `HEALTH_CHECK_TIMEOUT_MS`     | `1500`                       | `1500`                            | `1500`                                    |     No      |   No   | Integer `100`–`10000` ms                          |
| `ENABLE_SWAGGER_DOCS`         | `true`                       | `true`                            | `false` (or internal auth only)           |     No      |   No   | Toggles interactive OpenAPI UI                    |

## Security Rules

1. Never commit `.env` or any file containing real credentials.
2. Never prefix server-side secrets with `VITE_` or `NEXT_PUBLIC_`.
3. Template placeholders (`MY_GEMINI_API_KEY`, `MY_APP_URL`) are ignored at runtime and reported as `PLACEHOLDER` by `npm run check:env`.
