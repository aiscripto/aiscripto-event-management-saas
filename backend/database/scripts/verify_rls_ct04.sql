-- ==============================================================================
-- CT-04 Post-Migration Security & Integrity Audit Gate
-- Reference: docs/database/24_MIGRATION_PLAN.md §5.2
-- Run after every migration in dev, test, staging, and production.
-- ==============================================================================

-- 1. RLS Audit Gate: MUST return 0 rows!
--    Every table carrying tenant_id (except tenants root) MUST have ENABLE + FORCE RLS.
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       c.relforcerowsecurity AS rls_forced
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN information_schema.columns col
    ON col.table_schema = n.nspname
   AND col.table_name = c.relname
   AND col.column_name = 'tenant_id'
 WHERE n.nspname = 'public'
   AND c.relkind IN ('r', 'p')
   AND c.relname NOT IN ('tenants')
   AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity)
 ORDER BY c.relname;

-- 2. Verify all 12 expected monthly partitioned tables exist with child partitions
SELECT parent.relname AS partitioned_table,
       COUNT(child.oid) AS partition_count
  FROM pg_class parent
  JOIN pg_inherits i ON i.inhparent = parent.oid
  JOIN pg_class child ON child.oid = i.inhrelid
 WHERE parent.relkind = 'p'
 GROUP BY parent.relname
 ORDER BY parent.relname;

-- 3. Detect dangerous privileges on app_runtime (MUST return 0 rows!)
SELECT rolname, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole
  FROM pg_roles
 WHERE rolname = 'app_runtime'
   AND (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole);

-- 4. Detect unvalidated CHECK / FK constraints left behind after deploy (MUST return 0 rows!)
SELECT conname, conrelid::regclass AS table_name, contype
  FROM pg_constraint
 WHERE NOT convalidated
 ORDER BY table_name, conname;

-- 5. Detect foreign keys lacking a supporting leading index (performance audit)
SELECT c.conrelid::regclass AS table_name,
       c.conname AS fk_name,
       string_agg(a.attname, ', ' ORDER BY k.ord) AS fk_columns
  FROM pg_constraint c
  CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ord)
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
 WHERE c.contype = 'f'
   AND NOT EXISTS (
     SELECT 1 FROM pg_index i
      WHERE i.indrelid = c.conrelid
        AND i.indkey[0] = (c.conkey)[1]
   )
 GROUP BY c.conrelid, c.conname
 ORDER BY table_name, fk_name;
