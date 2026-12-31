-- ==============================================================================
-- Canonical PostgreSQL FORCE ROW LEVEL SECURITY Policies
-- Standard GUCs:
--   current_setting('app.current_tenant_id', true)::uuid
--   current_setting('app.current_workspace_id', true)::uuid
-- Reconciles DOC-024-PRISMA-SCHEMA-SPEC §1.4 & DOC-024C §4.1 on one GUC name.
-- ==============================================================================

-- Tenant root isolation (tenants table matches id = app.current_tenant_id)
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenants" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenants_self_isolation" ON "tenants";
CREATE POLICY "pol_tenants_self_isolation" ON "tenants"
  FOR ALL TO app_runtime
  USING ("id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_assistant_definitions
ALTER TABLE "ai_assistant_definitions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_assistant_definitions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_assistant_definitions_hybrid_select" ON "ai_assistant_definitions";
DROP POLICY IF EXISTS "pol_ai_assistant_definitions_hybrid_insert" ON "ai_assistant_definitions";
DROP POLICY IF EXISTS "pol_ai_assistant_definitions_hybrid_update" ON "ai_assistant_definitions";
DROP POLICY IF EXISTS "pol_ai_assistant_definitions_hybrid_delete" ON "ai_assistant_definitions";
CREATE POLICY "pol_ai_assistant_definitions_hybrid_select" ON "ai_assistant_definitions"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_assistant_definitions_hybrid_insert" ON "ai_assistant_definitions"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_assistant_definitions_hybrid_update" ON "ai_assistant_definitions"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_assistant_definitions_hybrid_delete" ON "ai_assistant_definitions"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_business_insights
ALTER TABLE "ai_business_insights" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_business_insights" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_business_insights_workspace_isolation" ON "ai_business_insights";
CREATE POLICY "pol_ai_business_insights_workspace_isolation" ON "ai_business_insights"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_content_drafts
ALTER TABLE "ai_content_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_content_drafts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_content_drafts_workspace_isolation" ON "ai_content_drafts";
CREATE POLICY "pol_ai_content_drafts_workspace_isolation" ON "ai_content_drafts"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_conversations
ALTER TABLE "ai_conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_conversations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_conversations_workspace_isolation" ON "ai_conversations";
CREATE POLICY "pol_ai_conversations_workspace_isolation" ON "ai_conversations"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_eval_runs
ALTER TABLE "ai_eval_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_eval_runs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_eval_runs_hybrid_select" ON "ai_eval_runs";
DROP POLICY IF EXISTS "pol_ai_eval_runs_hybrid_insert" ON "ai_eval_runs";
DROP POLICY IF EXISTS "pol_ai_eval_runs_hybrid_update" ON "ai_eval_runs";
DROP POLICY IF EXISTS "pol_ai_eval_runs_hybrid_delete" ON "ai_eval_runs";
CREATE POLICY "pol_ai_eval_runs_hybrid_select" ON "ai_eval_runs"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_eval_runs_hybrid_insert" ON "ai_eval_runs"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_eval_runs_hybrid_update" ON "ai_eval_runs"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_eval_runs_hybrid_delete" ON "ai_eval_runs"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_execution_logs
ALTER TABLE "ai_execution_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_execution_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_execution_logs_tenant_isolation" ON "ai_execution_logs";
CREATE POLICY "pol_ai_execution_logs_tenant_isolation" ON "ai_execution_logs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_form_optimization_reports
ALTER TABLE "ai_form_optimization_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_form_optimization_reports" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_form_optimization_reports_workspace_isolation" ON "ai_form_optimization_reports";
CREATE POLICY "pol_ai_form_optimization_reports_workspace_isolation" ON "ai_form_optimization_reports"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_kb_chunks
ALTER TABLE "ai_kb_chunks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_kb_chunks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_kb_chunks_workspace_isolation" ON "ai_kb_chunks";
CREATE POLICY "pol_ai_kb_chunks_workspace_isolation" ON "ai_kb_chunks"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_kb_documents
ALTER TABLE "ai_kb_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_kb_documents" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_kb_documents_workspace_isolation" ON "ai_kb_documents";
CREATE POLICY "pol_ai_kb_documents_workspace_isolation" ON "ai_kb_documents"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_knowledge_bases
ALTER TABLE "ai_knowledge_bases" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_knowledge_bases" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_knowledge_bases_workspace_isolation" ON "ai_knowledge_bases";
CREATE POLICY "pol_ai_knowledge_bases_workspace_isolation" ON "ai_knowledge_bases"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_messages
ALTER TABLE "ai_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_messages" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_messages_workspace_isolation" ON "ai_messages";
CREATE POLICY "pol_ai_messages_workspace_isolation" ON "ai_messages"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_prompt_versions
ALTER TABLE "ai_prompt_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_prompt_versions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_prompt_versions_hybrid_select" ON "ai_prompt_versions";
DROP POLICY IF EXISTS "pol_ai_prompt_versions_hybrid_insert" ON "ai_prompt_versions";
DROP POLICY IF EXISTS "pol_ai_prompt_versions_hybrid_update" ON "ai_prompt_versions";
DROP POLICY IF EXISTS "pol_ai_prompt_versions_hybrid_delete" ON "ai_prompt_versions";
CREATE POLICY "pol_ai_prompt_versions_hybrid_select" ON "ai_prompt_versions"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_prompt_versions_hybrid_insert" ON "ai_prompt_versions"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_prompt_versions_hybrid_update" ON "ai_prompt_versions"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_prompt_versions_hybrid_delete" ON "ai_prompt_versions"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_provider_configs
ALTER TABLE "ai_provider_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_provider_configs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_provider_configs_hybrid_select" ON "ai_provider_configs";
DROP POLICY IF EXISTS "pol_ai_provider_configs_hybrid_insert" ON "ai_provider_configs";
DROP POLICY IF EXISTS "pol_ai_provider_configs_hybrid_update" ON "ai_provider_configs";
DROP POLICY IF EXISTS "pol_ai_provider_configs_hybrid_delete" ON "ai_provider_configs";
CREATE POLICY "pol_ai_provider_configs_hybrid_select" ON "ai_provider_configs"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_provider_configs_hybrid_insert" ON "ai_provider_configs"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_provider_configs_hybrid_update" ON "ai_provider_configs"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_ai_provider_configs_hybrid_delete" ON "ai_provider_configs"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_support_escalations
ALTER TABLE "ai_support_escalations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_support_escalations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_support_escalations_workspace_isolation" ON "ai_support_escalations";
CREATE POLICY "pol_ai_support_escalations_workspace_isolation" ON "ai_support_escalations"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ai_tenant_configs
ALTER TABLE "ai_tenant_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_tenant_configs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_tenant_configs_tenant_isolation" ON "ai_tenant_configs";
CREATE POLICY "pol_ai_tenant_configs_tenant_isolation" ON "ai_tenant_configs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ai_usage_ledger
ALTER TABLE "ai_usage_ledger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_usage_ledger" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ai_usage_ledger_workspace_isolation" ON "ai_usage_ledger";
CREATE POLICY "pol_ai_usage_ledger_workspace_isolation" ON "ai_usage_ledger"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: analytics_events
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_analytics_events_workspace_isolation" ON "analytics_events";
CREATE POLICY "pol_analytics_events_workspace_isolation" ON "analytics_events"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: analytics_rollups
ALTER TABLE "analytics_rollups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_rollups" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_analytics_rollups_workspace_isolation" ON "analytics_rollups";
CREATE POLICY "pol_analytics_rollups_workspace_isolation" ON "analytics_rollups"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: api_keys
ALTER TABLE "api_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "api_keys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_api_keys_tenant_isolation" ON "api_keys";
CREATE POLICY "pol_api_keys_tenant_isolation" ON "api_keys"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: approval_decisions
ALTER TABLE "approval_decisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "approval_decisions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_approval_decisions_workspace_isolation" ON "approval_decisions";
CREATE POLICY "pol_approval_decisions_workspace_isolation" ON "approval_decisions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: approval_delegations
ALTER TABLE "approval_delegations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "approval_delegations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_approval_delegations_tenant_isolation" ON "approval_delegations";
CREATE POLICY "pol_approval_delegations_tenant_isolation" ON "approval_delegations"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: approval_tasks
ALTER TABLE "approval_tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "approval_tasks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_approval_tasks_workspace_isolation" ON "approval_tasks";
CREATE POLICY "pol_approval_tasks_workspace_isolation" ON "approval_tasks"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: async_exports
ALTER TABLE "async_exports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "async_exports" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_async_exports_tenant_isolation" ON "async_exports";
CREATE POLICY "pol_async_exports_tenant_isolation" ON "async_exports"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: attendee_bookmarks
ALTER TABLE "attendee_bookmarks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendee_bookmarks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_attendee_bookmarks_workspace_isolation" ON "attendee_bookmarks";
CREATE POLICY "pol_attendee_bookmarks_workspace_isolation" ON "attendee_bookmarks"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: attendee_group_members
ALTER TABLE "attendee_group_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendee_group_members" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_attendee_group_members_workspace_isolation" ON "attendee_group_members";
CREATE POLICY "pol_attendee_group_members_workspace_isolation" ON "attendee_group_members"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: attendee_groups
ALTER TABLE "attendee_groups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "attendee_groups" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_attendee_groups_workspace_isolation" ON "attendee_groups";
CREATE POLICY "pol_attendee_groups_workspace_isolation" ON "attendee_groups"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: auth_audit_logs
ALTER TABLE "auth_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "auth_audit_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_auth_audit_logs_hybrid_select" ON "auth_audit_logs";
DROP POLICY IF EXISTS "pol_auth_audit_logs_hybrid_insert" ON "auth_audit_logs";
DROP POLICY IF EXISTS "pol_auth_audit_logs_hybrid_update" ON "auth_audit_logs";
DROP POLICY IF EXISTS "pol_auth_audit_logs_hybrid_delete" ON "auth_audit_logs";
CREATE POLICY "pol_auth_audit_logs_hybrid_select" ON "auth_audit_logs"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_auth_audit_logs_hybrid_insert" ON "auth_audit_logs"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_auth_audit_logs_hybrid_update" ON "auth_audit_logs"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_auth_audit_logs_hybrid_delete" ON "auth_audit_logs"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: badge_templates
ALTER TABLE "badge_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "badge_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_badge_templates_workspace_isolation" ON "badge_templates";
CREATE POLICY "pol_badge_templates_workspace_isolation" ON "badge_templates"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: billing_invoices
ALTER TABLE "billing_invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_invoices" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_billing_invoices_tenant_isolation" ON "billing_invoices";
CREATE POLICY "pol_billing_invoices_tenant_isolation" ON "billing_invoices"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: billing_transactions
ALTER TABLE "billing_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "billing_transactions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_billing_transactions_tenant_isolation" ON "billing_transactions";
CREATE POLICY "pol_billing_transactions_tenant_isolation" ON "billing_transactions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: campaigns
ALTER TABLE "campaigns" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "campaigns" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_campaigns_workspace_isolation" ON "campaigns";
CREATE POLICY "pol_campaigns_workspace_isolation" ON "campaigns"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: checkin_conflicts
ALTER TABLE "checkin_conflicts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "checkin_conflicts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_checkin_conflicts_workspace_isolation" ON "checkin_conflicts";
CREATE POLICY "pol_checkin_conflicts_workspace_isolation" ON "checkin_conflicts"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: checkin_device_sessions
ALTER TABLE "checkin_device_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "checkin_device_sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_checkin_device_sessions_workspace_isolation" ON "checkin_device_sessions";
CREATE POLICY "pol_checkin_device_sessions_workspace_isolation" ON "checkin_device_sessions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: checkin_logs
ALTER TABLE "checkin_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "checkin_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_checkin_logs_workspace_isolation" ON "checkin_logs";
CREATE POLICY "pol_checkin_logs_workspace_isolation" ON "checkin_logs"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: checkin_sync_batches
ALTER TABLE "checkin_sync_batches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "checkin_sync_batches" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_checkin_sync_batches_workspace_isolation" ON "checkin_sync_batches";
CREATE POLICY "pol_checkin_sync_batches_workspace_isolation" ON "checkin_sync_batches"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: communication_preferences
ALTER TABLE "communication_preferences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "communication_preferences" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_communication_preferences_tenant_isolation" ON "communication_preferences";
CREATE POLICY "pol_communication_preferences_tenant_isolation" ON "communication_preferences"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: compliance_evidence_snapshots
ALTER TABLE "compliance_evidence_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "compliance_evidence_snapshots" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_compliance_evidence_snapshots_hybrid_select" ON "compliance_evidence_snapshots";
DROP POLICY IF EXISTS "pol_compliance_evidence_snapshots_hybrid_insert" ON "compliance_evidence_snapshots";
DROP POLICY IF EXISTS "pol_compliance_evidence_snapshots_hybrid_update" ON "compliance_evidence_snapshots";
DROP POLICY IF EXISTS "pol_compliance_evidence_snapshots_hybrid_delete" ON "compliance_evidence_snapshots";
CREATE POLICY "pol_compliance_evidence_snapshots_hybrid_select" ON "compliance_evidence_snapshots"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_compliance_evidence_snapshots_hybrid_insert" ON "compliance_evidence_snapshots"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_compliance_evidence_snapshots_hybrid_update" ON "compliance_evidence_snapshots"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_compliance_evidence_snapshots_hybrid_delete" ON "compliance_evidence_snapshots"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: consent_records
ALTER TABLE "consent_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "consent_records" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_consent_records_tenant_isolation" ON "consent_records";
CREATE POLICY "pol_consent_records_tenant_isolation" ON "consent_records"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: credit_notes
ALTER TABLE "credit_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_notes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_credit_notes_tenant_isolation" ON "credit_notes";
CREATE POLICY "pol_credit_notes_tenant_isolation" ON "credit_notes"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: crm_companies
ALTER TABLE "crm_companies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_companies" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_crm_companies_tenant_isolation" ON "crm_companies";
CREATE POLICY "pol_crm_companies_tenant_isolation" ON "crm_companies"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: crm_contacts
ALTER TABLE "crm_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_contacts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_crm_contacts_tenant_isolation" ON "crm_contacts";
CREATE POLICY "pol_crm_contacts_tenant_isolation" ON "crm_contacts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: crm_segments
ALTER TABLE "crm_segments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "crm_segments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_crm_segments_tenant_isolation" ON "crm_segments";
CREATE POLICY "pol_crm_segments_tenant_isolation" ON "crm_segments"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: custom_reports
ALTER TABLE "custom_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "custom_reports" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_custom_reports_workspace_isolation" ON "custom_reports";
CREATE POLICY "pol_custom_reports_workspace_isolation" ON "custom_reports"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: data_retention_policies
ALTER TABLE "data_retention_policies" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "data_retention_policies" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_data_retention_policies_tenant_isolation" ON "data_retention_policies";
CREATE POLICY "pol_data_retention_policies_tenant_isolation" ON "data_retention_policies"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: departments
ALTER TABLE "departments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "departments" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_departments_tenant_isolation" ON "departments";
CREATE POLICY "pol_departments_tenant_isolation" ON "departments"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: developer_apps
ALTER TABLE "developer_apps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "developer_apps" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_developer_apps_tenant_isolation" ON "developer_apps";
CREATE POLICY "pol_developer_apps_tenant_isolation" ON "developer_apps"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: doc_template_versions
ALTER TABLE "doc_template_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doc_template_versions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_doc_template_versions_workspace_isolation" ON "doc_template_versions";
CREATE POLICY "pol_doc_template_versions_workspace_isolation" ON "doc_template_versions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: doc_templates
ALTER TABLE "doc_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "doc_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_doc_templates_workspace_isolation" ON "doc_templates";
CREATE POLICY "pol_doc_templates_workspace_isolation" ON "doc_templates"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: dsr_requests
ALTER TABLE "dsr_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dsr_requests" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_dsr_requests_tenant_isolation" ON "dsr_requests";
CREATE POLICY "pol_dsr_requests_tenant_isolation" ON "dsr_requests"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: dunning_attempts
ALTER TABLE "dunning_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dunning_attempts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_dunning_attempts_tenant_isolation" ON "dunning_attempts";
CREATE POLICY "pol_dunning_attempts_tenant_isolation" ON "dunning_attempts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: esign_audit_events
ALTER TABLE "esign_audit_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "esign_audit_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_esign_audit_events_workspace_isolation" ON "esign_audit_events";
CREATE POLICY "pol_esign_audit_events_workspace_isolation" ON "esign_audit_events"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: esign_envelopes
ALTER TABLE "esign_envelopes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "esign_envelopes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_esign_envelopes_workspace_isolation" ON "esign_envelopes";
CREATE POLICY "pol_esign_envelopes_workspace_isolation" ON "esign_envelopes"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: esign_signers
ALTER TABLE "esign_signers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "esign_signers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_esign_signers_workspace_isolation" ON "esign_signers";
CREATE POLICY "pol_esign_signers_workspace_isolation" ON "esign_signers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_attendees
ALTER TABLE "event_attendees" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_attendees" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_attendees_workspace_isolation" ON "event_attendees";
CREATE POLICY "pol_event_attendees_workspace_isolation" ON "event_attendees"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_categories
ALTER TABLE "event_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_categories" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_categories_tenant_isolation" ON "event_categories";
CREATE POLICY "pol_event_categories_tenant_isolation" ON "event_categories"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: event_category_links
ALTER TABLE "event_category_links" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_category_links" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_category_links_workspace_isolation" ON "event_category_links";
CREATE POLICY "pol_event_category_links_workspace_isolation" ON "event_category_links"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_collaborators
ALTER TABLE "event_collaborators" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_collaborators" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_collaborators_workspace_isolation" ON "event_collaborators";
CREATE POLICY "pol_event_collaborators_workspace_isolation" ON "event_collaborators"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_session_speakers
ALTER TABLE "event_session_speakers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_session_speakers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_session_speakers_workspace_isolation" ON "event_session_speakers";
CREATE POLICY "pol_event_session_speakers_workspace_isolation" ON "event_session_speakers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_sessions
ALTER TABLE "event_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_sessions_workspace_isolation" ON "event_sessions";
CREATE POLICY "pol_event_sessions_workspace_isolation" ON "event_sessions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_settings
ALTER TABLE "event_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_settings" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_settings_workspace_isolation" ON "event_settings";
CREATE POLICY "pol_event_settings_workspace_isolation" ON "event_settings"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_sites
ALTER TABLE "event_sites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_sites" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_sites_workspace_isolation" ON "event_sites";
CREATE POLICY "pol_event_sites_workspace_isolation" ON "event_sites"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_speakers
ALTER TABLE "event_speakers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_speakers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_speakers_workspace_isolation" ON "event_speakers";
CREATE POLICY "pol_event_speakers_workspace_isolation" ON "event_speakers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_sponsors
ALTER TABLE "event_sponsors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_sponsors" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_sponsors_workspace_isolation" ON "event_sponsors";
CREATE POLICY "pol_event_sponsors_workspace_isolation" ON "event_sponsors"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_status_history
ALTER TABLE "event_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_status_history" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_status_history_workspace_isolation" ON "event_status_history";
CREATE POLICY "pol_event_status_history_workspace_isolation" ON "event_status_history"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: event_templates
ALTER TABLE "event_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_templates_hybrid_select" ON "event_templates";
DROP POLICY IF EXISTS "pol_event_templates_hybrid_insert" ON "event_templates";
DROP POLICY IF EXISTS "pol_event_templates_hybrid_update" ON "event_templates";
DROP POLICY IF EXISTS "pol_event_templates_hybrid_delete" ON "event_templates";
CREATE POLICY "pol_event_templates_hybrid_select" ON "event_templates"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_event_templates_hybrid_insert" ON "event_templates"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_event_templates_hybrid_update" ON "event_templates"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_event_templates_hybrid_delete" ON "event_templates"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: event_tracks
ALTER TABLE "event_tracks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_tracks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_event_tracks_workspace_isolation" ON "event_tracks";
CREATE POLICY "pol_event_tracks_workspace_isolation" ON "event_tracks"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: events
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_events_workspace_isolation" ON "events";
CREATE POLICY "pol_events_workspace_isolation" ON "events"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: file_objects
ALTER TABLE "file_objects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "file_objects" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_file_objects_workspace_isolation" ON "file_objects";
CREATE POLICY "pol_file_objects_workspace_isolation" ON "file_objects"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_drafts
ALTER TABLE "form_drafts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_drafts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_drafts_workspace_isolation" ON "form_drafts";
CREATE POLICY "pol_form_drafts_workspace_isolation" ON "form_drafts"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_field_crm_mappings
ALTER TABLE "form_field_crm_mappings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_field_crm_mappings" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_field_crm_mappings_workspace_isolation" ON "form_field_crm_mappings";
CREATE POLICY "pol_form_field_crm_mappings_workspace_isolation" ON "form_field_crm_mappings"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_fields
ALTER TABLE "form_fields" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_fields" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_fields_workspace_isolation" ON "form_fields";
CREATE POLICY "pol_form_fields_workspace_isolation" ON "form_fields"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_logic_rules
ALTER TABLE "form_logic_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_logic_rules" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_logic_rules_workspace_isolation" ON "form_logic_rules";
CREATE POLICY "pol_form_logic_rules_workspace_isolation" ON "form_logic_rules"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_sections
ALTER TABLE "form_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_sections" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_sections_workspace_isolation" ON "form_sections";
CREATE POLICY "pol_form_sections_workspace_isolation" ON "form_sections"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_submission_answers
ALTER TABLE "form_submission_answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_submission_answers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_submission_answers_workspace_isolation" ON "form_submission_answers";
CREATE POLICY "pol_form_submission_answers_workspace_isolation" ON "form_submission_answers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_submission_revisions
ALTER TABLE "form_submission_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_submission_revisions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_submission_revisions_workspace_isolation" ON "form_submission_revisions";
CREATE POLICY "pol_form_submission_revisions_workspace_isolation" ON "form_submission_revisions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_submissions
ALTER TABLE "form_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_submissions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_submissions_workspace_isolation" ON "form_submissions";
CREATE POLICY "pol_form_submissions_workspace_isolation" ON "form_submissions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: form_templates
ALTER TABLE "form_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_templates_hybrid_select" ON "form_templates";
DROP POLICY IF EXISTS "pol_form_templates_hybrid_insert" ON "form_templates";
DROP POLICY IF EXISTS "pol_form_templates_hybrid_update" ON "form_templates";
DROP POLICY IF EXISTS "pol_form_templates_hybrid_delete" ON "form_templates";
CREATE POLICY "pol_form_templates_hybrid_select" ON "form_templates"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_templates_hybrid_insert" ON "form_templates"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_templates_hybrid_update" ON "form_templates"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_templates_hybrid_delete" ON "form_templates"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: form_themes
ALTER TABLE "form_themes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_themes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_themes_hybrid_select" ON "form_themes";
DROP POLICY IF EXISTS "pol_form_themes_hybrid_insert" ON "form_themes";
DROP POLICY IF EXISTS "pol_form_themes_hybrid_update" ON "form_themes";
DROP POLICY IF EXISTS "pol_form_themes_hybrid_delete" ON "form_themes";
CREATE POLICY "pol_form_themes_hybrid_select" ON "form_themes"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_themes_hybrid_insert" ON "form_themes"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_themes_hybrid_update" ON "form_themes"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_form_themes_hybrid_delete" ON "form_themes"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: form_versions
ALTER TABLE "form_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "form_versions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_form_versions_workspace_isolation" ON "form_versions";
CREATE POLICY "pol_form_versions_workspace_isolation" ON "form_versions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: forms
ALTER TABLE "forms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "forms" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_forms_workspace_isolation" ON "forms";
CREATE POLICY "pol_forms_workspace_isolation" ON "forms"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: generated_docs
ALTER TABLE "generated_docs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "generated_docs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_generated_docs_workspace_isolation" ON "generated_docs";
CREATE POLICY "pol_generated_docs_workspace_isolation" ON "generated_docs"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: idempotency_keys
ALTER TABLE "idempotency_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "idempotency_keys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_idempotency_keys_tenant_isolation" ON "idempotency_keys";
CREATE POLICY "pol_idempotency_keys_tenant_isolation" ON "idempotency_keys"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: in_app_notifications
ALTER TABLE "in_app_notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "in_app_notifications" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_in_app_notifications_tenant_isolation" ON "in_app_notifications";
CREATE POLICY "pol_in_app_notifications_tenant_isolation" ON "in_app_notifications"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: inbound_webhooks
ALTER TABLE "inbound_webhooks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inbound_webhooks" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_inbound_webhooks_tenant_isolation" ON "inbound_webhooks";
CREATE POLICY "pol_inbound_webhooks_tenant_isolation" ON "inbound_webhooks"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: integration_connections
ALTER TABLE "integration_connections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "integration_connections" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_integration_connections_tenant_isolation" ON "integration_connections";
CREATE POLICY "pol_integration_connections_tenant_isolation" ON "integration_connections"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: integration_credentials
ALTER TABLE "integration_credentials" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "integration_credentials" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_integration_credentials_tenant_isolation" ON "integration_credentials";
CREATE POLICY "pol_integration_credentials_tenant_isolation" ON "integration_credentials"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: integration_sync_records
ALTER TABLE "integration_sync_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "integration_sync_records" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_integration_sync_records_tenant_isolation" ON "integration_sync_records";
CREATE POLICY "pol_integration_sync_records_tenant_isolation" ON "integration_sync_records"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: inventory_holds
ALTER TABLE "inventory_holds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "inventory_holds" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_inventory_holds_workspace_isolation" ON "inventory_holds";
CREATE POLICY "pol_inventory_holds_workspace_isolation" ON "inventory_holds"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: invitations
ALTER TABLE "invitations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invitations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_invitations_tenant_isolation" ON "invitations";
CREATE POLICY "pol_invitations_tenant_isolation" ON "invitations"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: invoices
ALTER TABLE "invoices" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "invoices" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_invoices_tenant_isolation" ON "invoices";
CREATE POLICY "pol_invoices_tenant_isolation" ON "invoices"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: issued_tickets
ALTER TABLE "issued_tickets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "issued_tickets" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_issued_tickets_workspace_isolation" ON "issued_tickets";
CREATE POLICY "pol_issued_tickets_workspace_isolation" ON "issued_tickets"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ledger_accounts
ALTER TABLE "ledger_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_accounts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ledger_accounts_tenant_isolation" ON "ledger_accounts";
CREATE POLICY "pol_ledger_accounts_tenant_isolation" ON "ledger_accounts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ledger_journals
ALTER TABLE "ledger_journals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_journals" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ledger_journals_tenant_isolation" ON "ledger_journals";
CREATE POLICY "pol_ledger_journals_tenant_isolation" ON "ledger_journals"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ledger_postings
ALTER TABLE "ledger_postings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ledger_postings" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ledger_postings_tenant_isolation" ON "ledger_postings";
CREATE POLICY "pol_ledger_postings_tenant_isolation" ON "ledger_postings"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: legal_holds
ALTER TABLE "legal_holds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "legal_holds" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_legal_holds_tenant_isolation" ON "legal_holds";
CREATE POLICY "pol_legal_holds_tenant_isolation" ON "legal_holds"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: message_logs
ALTER TABLE "message_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_message_logs_tenant_isolation" ON "message_logs";
CREATE POLICY "pol_message_logs_tenant_isolation" ON "message_logs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: message_templates
ALTER TABLE "message_templates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "message_templates" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_message_templates_hybrid_select" ON "message_templates";
DROP POLICY IF EXISTS "pol_message_templates_hybrid_insert" ON "message_templates";
DROP POLICY IF EXISTS "pol_message_templates_hybrid_update" ON "message_templates";
DROP POLICY IF EXISTS "pol_message_templates_hybrid_delete" ON "message_templates";
CREATE POLICY "pol_message_templates_hybrid_select" ON "message_templates"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_message_templates_hybrid_insert" ON "message_templates"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_message_templates_hybrid_update" ON "message_templates"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_message_templates_hybrid_delete" ON "message_templates"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: order_items
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_order_items_workspace_isolation" ON "order_items";
CREATE POLICY "pol_order_items_workspace_isolation" ON "order_items"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: orders
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_orders_workspace_isolation" ON "orders";
CREATE POLICY "pol_orders_workspace_isolation" ON "orders"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: org_audit_logs
ALTER TABLE "org_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "org_audit_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_org_audit_logs_tenant_isolation" ON "org_audit_logs";
CREATE POLICY "pol_org_audit_logs_tenant_isolation" ON "org_audit_logs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: org_memberships
ALTER TABLE "org_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "org_memberships" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_org_memberships_tenant_isolation" ON "org_memberships";
CREATE POLICY "pol_org_memberships_tenant_isolation" ON "org_memberships"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: organizations
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_organizations_tenant_isolation" ON "organizations";
CREATE POLICY "pol_organizations_tenant_isolation" ON "organizations"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: outbox_events
ALTER TABLE "outbox_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "outbox_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_outbox_events_hybrid_select" ON "outbox_events";
DROP POLICY IF EXISTS "pol_outbox_events_hybrid_insert" ON "outbox_events";
DROP POLICY IF EXISTS "pol_outbox_events_hybrid_update" ON "outbox_events";
DROP POLICY IF EXISTS "pol_outbox_events_hybrid_delete" ON "outbox_events";
CREATE POLICY "pol_outbox_events_hybrid_select" ON "outbox_events"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_outbox_events_hybrid_insert" ON "outbox_events"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_outbox_events_hybrid_update" ON "outbox_events"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_outbox_events_hybrid_delete" ON "outbox_events"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: payment_accounts
ALTER TABLE "payment_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_accounts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_payment_accounts_tenant_isolation" ON "payment_accounts";
CREATE POLICY "pol_payment_accounts_tenant_isolation" ON "payment_accounts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: payment_attempts
ALTER TABLE "payment_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_attempts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_payment_attempts_tenant_isolation" ON "payment_attempts";
CREATE POLICY "pol_payment_attempts_tenant_isolation" ON "payment_attempts"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: payment_intents
ALTER TABLE "payment_intents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_intents" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_payment_intents_tenant_isolation" ON "payment_intents";
CREATE POLICY "pol_payment_intents_tenant_isolation" ON "payment_intents"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: payment_transactions
ALTER TABLE "payment_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_transactions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_payment_transactions_tenant_isolation" ON "payment_transactions";
CREATE POLICY "pol_payment_transactions_tenant_isolation" ON "payment_transactions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: payment_webhook_events
ALTER TABLE "payment_webhook_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payment_webhook_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_payment_webhook_events_hybrid_select" ON "payment_webhook_events";
DROP POLICY IF EXISTS "pol_payment_webhook_events_hybrid_insert" ON "payment_webhook_events";
DROP POLICY IF EXISTS "pol_payment_webhook_events_hybrid_update" ON "payment_webhook_events";
DROP POLICY IF EXISTS "pol_payment_webhook_events_hybrid_delete" ON "payment_webhook_events";
CREATE POLICY "pol_payment_webhook_events_hybrid_select" ON "payment_webhook_events"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_payment_webhook_events_hybrid_insert" ON "payment_webhook_events"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_payment_webhook_events_hybrid_update" ON "payment_webhook_events"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_payment_webhook_events_hybrid_delete" ON "payment_webhook_events"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: poll_votes
ALTER TABLE "poll_votes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "poll_votes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_poll_votes_workspace_isolation" ON "poll_votes";
CREATE POLICY "pol_poll_votes_workspace_isolation" ON "poll_votes"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: polls
ALTER TABLE "polls" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "polls" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_polls_workspace_isolation" ON "polls";
CREATE POLICY "pol_polls_workspace_isolation" ON "polls"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: preference_tokens
ALTER TABLE "preference_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "preference_tokens" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_preference_tokens_tenant_isolation" ON "preference_tokens";
CREATE POLICY "pol_preference_tokens_tenant_isolation" ON "preference_tokens"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: promo_codes
ALTER TABLE "promo_codes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "promo_codes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_promo_codes_workspace_isolation" ON "promo_codes";
CREATE POLICY "pol_promo_codes_workspace_isolation" ON "promo_codes"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: push_subscriptions
ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "push_subscriptions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_push_subscriptions_tenant_isolation" ON "push_subscriptions";
CREATE POLICY "pol_push_subscriptions_tenant_isolation" ON "push_subscriptions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: quiz_attempts
ALTER TABLE "quiz_attempts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quiz_attempts" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_quiz_attempts_workspace_isolation" ON "quiz_attempts";
CREATE POLICY "pol_quiz_attempts_workspace_isolation" ON "quiz_attempts"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: quiz_configs
ALTER TABLE "quiz_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quiz_configs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_quiz_configs_workspace_isolation" ON "quiz_configs";
CREATE POLICY "pol_quiz_configs_workspace_isolation" ON "quiz_configs"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: quiz_keys
ALTER TABLE "quiz_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "quiz_keys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_quiz_keys_workspace_isolation" ON "quiz_keys";
CREATE POLICY "pol_quiz_keys_workspace_isolation" ON "quiz_keys"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: reconciliation_runs
ALTER TABLE "reconciliation_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reconciliation_runs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_reconciliation_runs_tenant_isolation" ON "reconciliation_runs";
CREATE POLICY "pol_reconciliation_runs_tenant_isolation" ON "reconciliation_runs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: refunds
ALTER TABLE "refunds" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "refunds" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_refunds_tenant_isolation" ON "refunds";
CREATE POLICY "pol_refunds_tenant_isolation" ON "refunds"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: registration_sessions
ALTER TABLE "registration_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "registration_sessions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_registration_sessions_workspace_isolation" ON "registration_sessions";
CREATE POLICY "pol_registration_sessions_workspace_isolation" ON "registration_sessions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: resource_acls
ALTER TABLE "resource_acls" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "resource_acls" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_resource_acls_tenant_isolation" ON "resource_acls";
CREATE POLICY "pol_resource_acls_tenant_isolation" ON "resource_acls"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: role_permissions
ALTER TABLE "role_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "role_permissions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_role_permissions_hybrid_select" ON "role_permissions";
DROP POLICY IF EXISTS "pol_role_permissions_hybrid_insert" ON "role_permissions";
DROP POLICY IF EXISTS "pol_role_permissions_hybrid_update" ON "role_permissions";
DROP POLICY IF EXISTS "pol_role_permissions_hybrid_delete" ON "role_permissions";
CREATE POLICY "pol_role_permissions_hybrid_select" ON "role_permissions"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_role_permissions_hybrid_insert" ON "role_permissions"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_role_permissions_hybrid_update" ON "role_permissions"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_role_permissions_hybrid_delete" ON "role_permissions"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: roles
ALTER TABLE "roles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roles" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_roles_hybrid_select" ON "roles";
DROP POLICY IF EXISTS "pol_roles_hybrid_insert" ON "roles";
DROP POLICY IF EXISTS "pol_roles_hybrid_update" ON "roles";
DROP POLICY IF EXISTS "pol_roles_hybrid_delete" ON "roles";
CREATE POLICY "pol_roles_hybrid_select" ON "roles"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_roles_hybrid_insert" ON "roles"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_roles_hybrid_update" ON "roles"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_roles_hybrid_delete" ON "roles"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: scheduled_reports
ALTER TABLE "scheduled_reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scheduled_reports" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_scheduled_reports_workspace_isolation" ON "scheduled_reports";
CREATE POLICY "pol_scheduled_reports_workspace_isolation" ON "scheduled_reports"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: security_audit_logs
ALTER TABLE "security_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "security_audit_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_security_audit_logs_hybrid_select" ON "security_audit_logs";
DROP POLICY IF EXISTS "pol_security_audit_logs_hybrid_insert" ON "security_audit_logs";
DROP POLICY IF EXISTS "pol_security_audit_logs_hybrid_update" ON "security_audit_logs";
DROP POLICY IF EXISTS "pol_security_audit_logs_hybrid_delete" ON "security_audit_logs";
CREATE POLICY "pol_security_audit_logs_hybrid_select" ON "security_audit_logs"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_security_audit_logs_hybrid_insert" ON "security_audit_logs"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_security_audit_logs_hybrid_update" ON "security_audit_logs"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_security_audit_logs_hybrid_delete" ON "security_audit_logs"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: sender_domains
ALTER TABLE "sender_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sender_domains" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_sender_domains_tenant_isolation" ON "sender_domains";
CREATE POLICY "pol_sender_domains_tenant_isolation" ON "sender_domains"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: session_attendance_logs
ALTER TABLE "session_attendance_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "session_attendance_logs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_session_attendance_logs_workspace_isolation" ON "session_attendance_logs";
CREATE POLICY "pol_session_attendance_logs_workspace_isolation" ON "session_attendance_logs"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: site_pages
ALTER TABLE "site_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_pages" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_site_pages_workspace_isolation" ON "site_pages";
CREATE POLICY "pol_site_pages_workspace_isolation" ON "site_pages"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: site_preview_tokens
ALTER TABLE "site_preview_tokens" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_preview_tokens" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_site_preview_tokens_workspace_isolation" ON "site_preview_tokens";
CREATE POLICY "pol_site_preview_tokens_workspace_isolation" ON "site_preview_tokens"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: site_themes
ALTER TABLE "site_themes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_themes" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_site_themes_hybrid_select" ON "site_themes";
DROP POLICY IF EXISTS "pol_site_themes_hybrid_insert" ON "site_themes";
DROP POLICY IF EXISTS "pol_site_themes_hybrid_update" ON "site_themes";
DROP POLICY IF EXISTS "pol_site_themes_hybrid_delete" ON "site_themes";
CREATE POLICY "pol_site_themes_hybrid_select" ON "site_themes"
  FOR SELECT TO app_runtime
  USING ("tenant_id" IS NULL OR "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_site_themes_hybrid_insert" ON "site_themes"
  FOR INSERT TO app_runtime
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_site_themes_hybrid_update" ON "site_themes"
  FOR UPDATE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
CREATE POLICY "pol_site_themes_hybrid_delete" ON "site_themes"
  FOR DELETE TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: sso_providers
ALTER TABLE "sso_providers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sso_providers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_sso_providers_tenant_isolation" ON "sso_providers";
CREATE POLICY "pol_sso_providers_tenant_isolation" ON "sso_providers"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: subscription_items
ALTER TABLE "subscription_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscription_items" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_subscription_items_tenant_isolation" ON "subscription_items";
CREATE POLICY "pol_subscription_items_tenant_isolation" ON "subscription_items"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: subscriptions
ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "subscriptions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_subscriptions_tenant_isolation" ON "subscriptions";
CREATE POLICY "pol_subscriptions_tenant_isolation" ON "subscriptions"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: suppression_list
ALTER TABLE "suppression_list" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "suppression_list" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_suppression_list_tenant_isolation" ON "suppression_list";
CREATE POLICY "pol_suppression_list_tenant_isolation" ON "suppression_list"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: survey_questions
ALTER TABLE "survey_questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "survey_questions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_survey_questions_workspace_isolation" ON "survey_questions";
CREATE POLICY "pol_survey_questions_workspace_isolation" ON "survey_questions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: survey_responses
ALTER TABLE "survey_responses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "survey_responses" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_survey_responses_workspace_isolation" ON "survey_responses";
CREATE POLICY "pol_survey_responses_workspace_isolation" ON "survey_responses"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: surveys
ALTER TABLE "surveys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "surveys" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_surveys_workspace_isolation" ON "surveys";
CREATE POLICY "pol_surveys_workspace_isolation" ON "surveys"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: tax_records
ALTER TABLE "tax_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tax_records" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tax_records_tenant_isolation" ON "tax_records";
CREATE POLICY "pol_tax_records_tenant_isolation" ON "tax_records"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: team_memberships
ALTER TABLE "team_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "team_memberships" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_team_memberships_tenant_isolation" ON "team_memberships";
CREATE POLICY "pol_team_memberships_tenant_isolation" ON "team_memberships"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: teams
ALTER TABLE "teams" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "teams" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_teams_workspace_isolation" ON "teams";
CREATE POLICY "pol_teams_workspace_isolation" ON "teams"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: tenant_domains
ALTER TABLE "tenant_domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_domains" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenant_domains_tenant_isolation" ON "tenant_domains";
CREATE POLICY "pol_tenant_domains_tenant_isolation" ON "tenant_domains"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: tenant_entitlements
ALTER TABLE "tenant_entitlements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_entitlements" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenant_entitlements_tenant_isolation" ON "tenant_entitlements";
CREATE POLICY "pol_tenant_entitlements_tenant_isolation" ON "tenant_entitlements"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: tenant_lifecycle_events
ALTER TABLE "tenant_lifecycle_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_lifecycle_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenant_lifecycle_events_tenant_isolation" ON "tenant_lifecycle_events";
CREATE POLICY "pol_tenant_lifecycle_events_tenant_isolation" ON "tenant_lifecycle_events"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: tenant_quota_counters
ALTER TABLE "tenant_quota_counters" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_quota_counters" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenant_quota_counters_tenant_isolation" ON "tenant_quota_counters";
CREATE POLICY "pol_tenant_quota_counters_tenant_isolation" ON "tenant_quota_counters"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: tenant_sequences
ALTER TABLE "tenant_sequences" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_sequences" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_tenant_sequences_tenant_isolation" ON "tenant_sequences";
CREATE POLICY "pol_tenant_sequences_tenant_isolation" ON "tenant_sequences"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: ticket_cancellations
ALTER TABLE "ticket_cancellations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_cancellations" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ticket_cancellations_workspace_isolation" ON "ticket_cancellations";
CREATE POLICY "pol_ticket_cancellations_workspace_isolation" ON "ticket_cancellations"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ticket_transfers
ALTER TABLE "ticket_transfers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_transfers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ticket_transfers_workspace_isolation" ON "ticket_transfers";
CREATE POLICY "pol_ticket_transfers_workspace_isolation" ON "ticket_transfers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: ticket_types
ALTER TABLE "ticket_types" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ticket_types" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_ticket_types_workspace_isolation" ON "ticket_types";
CREATE POLICY "pol_ticket_types_workspace_isolation" ON "ticket_types"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: usage_meter_events
ALTER TABLE "usage_meter_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "usage_meter_events" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_usage_meter_events_tenant_isolation" ON "usage_meter_events";
CREATE POLICY "pol_usage_meter_events_tenant_isolation" ON "usage_meter_events"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: venues
ALTER TABLE "venues" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "venues" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_venues_workspace_isolation" ON "venues";
CREATE POLICY "pol_venues_workspace_isolation" ON "venues"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: waitlist_entries
ALTER TABLE "waitlist_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "waitlist_entries" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_waitlist_entries_workspace_isolation" ON "waitlist_entries";
CREATE POLICY "pol_waitlist_entries_workspace_isolation" ON "waitlist_entries"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: webhook_deliveries
ALTER TABLE "webhook_deliveries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_deliveries" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_webhook_deliveries_tenant_isolation" ON "webhook_deliveries";
CREATE POLICY "pol_webhook_deliveries_tenant_isolation" ON "webhook_deliveries"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: webhook_endpoints
ALTER TABLE "webhook_endpoints" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "webhook_endpoints" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_webhook_endpoints_tenant_isolation" ON "webhook_endpoints";
CREATE POLICY "pol_webhook_endpoints_tenant_isolation" ON "webhook_endpoints"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: workflow_actions
ALTER TABLE "workflow_actions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_actions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_actions_workspace_isolation" ON "workflow_actions";
CREATE POLICY "pol_workflow_actions_workspace_isolation" ON "workflow_actions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflow_conditions
ALTER TABLE "workflow_conditions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_conditions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_conditions_workspace_isolation" ON "workflow_conditions";
CREATE POLICY "pol_workflow_conditions_workspace_isolation" ON "workflow_conditions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflow_dlq_entries
ALTER TABLE "workflow_dlq_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_dlq_entries" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_dlq_entries_tenant_isolation" ON "workflow_dlq_entries";
CREATE POLICY "pol_workflow_dlq_entries_tenant_isolation" ON "workflow_dlq_entries"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: workflow_execution_steps
ALTER TABLE "workflow_execution_steps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_execution_steps" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_execution_steps_workspace_isolation" ON "workflow_execution_steps";
CREATE POLICY "pol_workflow_execution_steps_workspace_isolation" ON "workflow_execution_steps"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflow_jobs
ALTER TABLE "workflow_jobs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_jobs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_jobs_tenant_isolation" ON "workflow_jobs";
CREATE POLICY "pol_workflow_jobs_tenant_isolation" ON "workflow_jobs"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- Table: workflow_runs
ALTER TABLE "workflow_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_runs" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_runs_workspace_isolation" ON "workflow_runs";
CREATE POLICY "pol_workflow_runs_workspace_isolation" ON "workflow_runs"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflow_triggers
ALTER TABLE "workflow_triggers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_triggers" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_triggers_workspace_isolation" ON "workflow_triggers";
CREATE POLICY "pol_workflow_triggers_workspace_isolation" ON "workflow_triggers"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflow_versions
ALTER TABLE "workflow_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflow_versions" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflow_versions_workspace_isolation" ON "workflow_versions";
CREATE POLICY "pol_workflow_versions_workspace_isolation" ON "workflow_versions"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workflows
ALTER TABLE "workflows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workflows" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workflows_workspace_isolation" ON "workflows";
CREATE POLICY "pol_workflows_workspace_isolation" ON "workflows"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workspace_memberships
ALTER TABLE "workspace_memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workspace_memberships" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workspace_memberships_workspace_isolation" ON "workspace_memberships";
CREATE POLICY "pol_workspace_memberships_workspace_isolation" ON "workspace_memberships"
  FOR ALL TO app_runtime
  USING (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  )
  WITH CHECK (
    "tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid
    AND (NULLIF(current_setting('app.current_workspace_id', true), '') IS NULL OR "workspace_id" = NULLIF(current_setting('app.current_workspace_id', true), '')::uuid)
  );

-- Table: workspaces
ALTER TABLE "workspaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "workspaces" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "pol_workspaces_tenant_isolation" ON "workspaces";
CREATE POLICY "pol_workspaces_tenant_isolation" ON "workspaces"
  FOR ALL TO app_runtime
  USING ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
  WITH CHECK ("tenant_id" = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
