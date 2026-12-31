-- ==============================================================================
-- Weekly Monthly Partition Pre-Creation Runner (all 12 partitioned tables)
-- Reference: docs/database/24_MIGRATION_PLAN.md §2.1
-- Safe & idempotent: safe to re-run at any time.
-- ==============================================================================

SELECT table_name,
       public.fn_ensure_monthly_partitions(table_name, 1, 3) AS partitions_created
  FROM unnest(ARRAY[
    'auth_audit_logs',
    'org_audit_logs',
    'security_audit_logs',
    'form_submissions',
    'form_submission_answers',
    'workflow_execution_steps',
    'ai_execution_logs',
    'ai_usage_ledger',
    'usage_meter_events',
    'message_logs',
    'webhook_deliveries',
    'analytics_events'
  ]) AS table_name
 ORDER BY table_name;
