-- Bootstrap PostgreSQL extensions required by ADR-002, ADR-003, ADR-006, and ADR-010.
-- Full schema DDL, tables, indexes, and FORCE RLS policies are scheduled for Phase 06 (Prompts 023-025).

CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
