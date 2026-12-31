-- ==============================================================================
-- Migration 0001 (Wave 1): Extensions, Least-Privilege Roles & Base Functions
-- Target: PostgreSQL 18.x GA (strict compatibility down to PostgreSQL 16+)
-- Safety: Idempotent & non-destructive; safe to run via DIRECT_DATABASE_URL.
-- ==============================================================================

SET lock_timeout = '3s';
SET statement_timeout = '60s';
SET idle_in_transaction_session_timeout = '30s';

-- 1. Required PostgreSQL extensions (aligned with infrastructure/docker/init-postgres.sql)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "vector";

-- 2. Least-privilege application roles (no hardcoded passwords; bind via secrets/IAM)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'db_migrator') THEN
    CREATE ROLE db_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_runtime') THEN
    CREATE ROLE app_runtime NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_readonly') THEN
    CREATE ROLE app_readonly NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_audit_writer') THEN
    CREATE ROLE app_audit_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION;
  END IF;
END
$$;

-- Defensive enforcement in case pre-provisioned roles exist with elevated flags
ALTER ROLE app_runtime NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
ALTER ROLE app_readonly NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
ALTER ROLE app_audit_writer NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;

-- 3. Automatic updated_at timestamp helper
CREATE OR REPLACE FUNCTION public.fn_set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := clock_timestamp();
  RETURN NEW;
END;
$$;

-- 4. Strict append-only immutability guard (audit, ledger postings, consent, e-sign trail)
CREATE OR REPLACE FUNCTION public.fn_block_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only/immutable (% denied)', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

-- 5. Post-finalization delete guard (forms, journals, invoices)
CREATE OR REPLACE FUNCTION public.fn_block_published_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status IN ('PUBLISHED', 'POSTED', 'ISSUED', 'FINALIZED') AND TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Cannot delete finalized row in % (status=%)', TG_TABLE_NAME, OLD.status
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- 6. Tamper-evident SHA-256 hash chaining helper (security_audit_logs / esign_audit_events)
CREATE OR REPLACE FUNCTION public.fn_compute_chain_hash(p_prev CHAR(64), p_canonical TEXT)
RETURNS CHAR(64)
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT encode(digest(COALESCE(p_prev, repeat('0', 64)) || '|' || p_canonical, 'sha256'), 'hex')::char(64);
$$;

-- 7. Monthly declarative RANGE partition pre-creation utility (idempotent)
CREATE OR REPLACE FUNCTION public.fn_ensure_monthly_partitions(
  p_table_name TEXT,
  p_months_back INTEGER DEFAULT 1,
  p_months_ahead INTEGER DEFAULT 3
)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_month_offset INTEGER;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
  v_part_name TEXT;
  v_default_name TEXT;
  v_created INTEGER := 0;
BEGIN
  FOR v_month_offset IN -p_months_back..p_months_ahead LOOP
    v_start := date_trunc('month', now() AT TIME ZONE 'UTC') + make_interval(months => v_month_offset);
    v_end := v_start + INTERVAL '1 month';
    v_part_name := format('%s_%s', p_table_name, to_char(v_start, 'YYYY_MM'));

    IF to_regclass(format('public.%I', v_part_name)) IS NULL THEN
      EXECUTE format(
        'CREATE TABLE public.%I PARTITION OF public.%I FOR VALUES FROM (%L) TO (%L)',
        v_part_name,
        p_table_name,
        v_start,
        v_end
      );
      v_created := v_created + 1;
    END IF;
  END LOOP;

  v_default_name := format('%s_default', p_table_name);
  IF to_regclass(format('public.%I', v_default_name)) IS NULL THEN
    EXECUTE format(
      'CREATE TABLE public.%I PARTITION OF public.%I DEFAULT',
      v_default_name,
      p_table_name
    );
    v_created := v_created + 1;
  END IF;

  RETURN v_created;
END;
$$;
