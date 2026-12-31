# Infrastructure & Local Service Orchestration

This directory houses container orchestration, IaC modules, and observability configuration aligned with `DOC-011` §5 and `DOC-013` §5.

## Contents

- `docker/docker-compose.yml` — Local PostgreSQL 18 (`pgvector`), PgBouncer (transaction pooling), dual isolated Redis 8 pools (`redis-cache` + `redis-queue`), MinIO 3-bucket S3 storage, Mailpit SMTP, plus optional `security` (`clamav`) and `observability` (`otel-collector`) profiles.
- `docker/init-postgres.sql` — Enables `vector`, `pg_trgm`, `citext`, and `pgcrypto` extensions on container bootstrap.

## Usage

Ensure Docker Desktop / Engine is installed and all required local variables (`POSTGRES_PASSWORD`, `POSTGRES_APP_PASSWORD`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`) are populated in `.env`:

```bash
docker compose -f infrastructure/docker/docker-compose.yml --env-file .env up -d
```

> **Note**: Full production OpenTofu IaC (`infrastructure/opentofu/`), CI/CD pipelines, and hardened multi-stage Dockerfiles are scheduled in **Prompt 021** (Docker) and **Phase 32** (Prompts 160–164).
