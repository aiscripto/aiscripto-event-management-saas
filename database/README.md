# Database (`database/`)

Authoritative home for PostgreSQL 18+ / Prisma 7 schema architecture, checked-in SQL migrations (including `FORCE ROW LEVEL SECURITY` policies, triggers, and declarative partitions), and synthetic development seeds (`ADR-002`, `ADR-003`).

## Planned Subdirectories (Phase 06: Prompts 023–025)

- `prisma/schema.prisma` — Prisma 7 data model definition
- `migrations/` — Zero-downtime Expand → Backfill → Contract SQL migrations
- `rls/` — Mandatory `FORCE ROW LEVEL SECURITY` policy definitions & `pg_class` verification checks
- `seeds/` — Strictly synthetic local development/test fixtures (never production data)

Bootstrap extensions for local Docker Compose currently live in `infrastructure/docker/init-postgres.sql`.
