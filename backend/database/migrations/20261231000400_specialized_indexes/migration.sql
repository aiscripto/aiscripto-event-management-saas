-- ==============================================================================
-- Migration 0004 (Wave 10): Specialized Partial, Functional, Covering,
--                           GIN (pg_trgm / jsonb_path_ops / array) & HNSW Indexes
-- Note: On populated production tables (>1M rows), convert to CONCURRENTLY
--       outside a transaction block per docs/database/25_MIGRATION_OPERATIONS.md.
-- ==============================================================================

SET lock_timeout = '3s';
SET statement_timeout = '60s';

CREATE UNIQUE INDEX "uq_users_email_active" ON "users" ("email_normalized") WHERE "deleted_at" IS NULL;

CREATE INDEX "idx_tenants_slug_active" ON "tenants" ("slug") WHERE "purged_at" IS NULL;

CREATE UNIQUE INDEX "uq_tenant_domains_active_host" ON "tenant_domains" ("hostname") WHERE "is_active" = true AND "verification_status" = 'VERIFIED';

CREATE UNIQUE INDEX "uq_events_tenant_slug_active" ON "events" ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_forms_tenant_slug_active" ON "forms" ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_event_sites_tenant_slug_active" ON "event_sites" ("tenant_id", "slug") WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_event_sites_event_active" ON "event_sites" ("event_id") WHERE "event_id" IS NOT NULL AND "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_workflows_ws_slug_active" ON "workflows" ("tenant_id", "workspace_id", "slug") WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_crm_companies_domain_active" ON "crm_companies" ("tenant_id", "domain") WHERE "domain" IS NOT NULL AND "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_crm_contacts_email_active" ON "crm_contacts" ("tenant_id", "email_normalized") WHERE "deleted_at" IS NULL;

CREATE UNIQUE INDEX "uq_roles_tenant_code" ON "roles" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "code");

CREATE UNIQUE INDEX "uq_event_templates_scope_slug" ON "event_templates" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "slug");

CREATE UNIQUE INDEX "uq_form_themes_scope_slug" ON "form_themes" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "slug");

CREATE UNIQUE INDEX "uq_form_templates_scope_slug" ON "form_templates" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "slug");

CREATE UNIQUE INDEX "uq_site_themes_scope_slug" ON "site_themes" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "slug");

CREATE UNIQUE INDEX "uq_promo_codes_scope_code" ON "promo_codes" ("tenant_id", COALESCE("event_id", '00000000-0000-0000-0000-000000000000'::uuid), "code");

CREATE UNIQUE INDEX "uq_ai_providers_scope_code" ON "ai_provider_configs" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "provider_code", "env_name");

CREATE UNIQUE INDEX "uq_ai_assistants_scope_key" ON "ai_assistant_definitions" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "assistant_key");

CREATE UNIQUE INDEX "uq_ai_prompt_versions_semver" ON "ai_prompt_versions" ("assistant_id", COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "semver");

CREATE UNIQUE INDEX "uq_msg_templates_scope_ch_slug" ON "message_templates" (COALESCE("tenant_id", '00000000-0000-0000-0000-000000000000'::uuid), "channel", "slug");

CREATE UNIQUE INDEX "uq_waitlist_active_email" ON "waitlist_entries" ("ticket_type_id", "email_normalized") WHERE "status" IN ('WAITING', 'OFFERED');

CREATE UNIQUE INDEX "uq_waitlist_offer_hash" ON "waitlist_entries" ("offer_token_hash") WHERE "offer_token_hash" IS NOT NULL;

CREATE UNIQUE INDEX "uq_esign_envelopes_ext" ON "esign_envelopes" ("provider", "external_envelope_id") WHERE "external_envelope_id" IS NOT NULL;

CREATE UNIQUE INDEX "uq_billing_invoices_provider_id" ON "billing_invoices" ("provider", "provider_invoice_id") WHERE "provider_invoice_id" IS NOT NULL;

CREATE UNIQUE INDEX "uq_msg_logs_provider_id" ON "message_logs" ("provider", "provider_message_id", "created_at") WHERE "provider_message_id" IS NOT NULL;

CREATE INDEX "idx_events_live_start" ON "events" ("tenant_id", "start_at") WHERE "status" IN ('PUBLISHED','LIVE') AND "deleted_at" IS NULL;

CREATE INDEX "gin_events_search_tsv" ON "events" USING GIN ("search_tsv");

CREATE INDEX "gin_events_title_trgm" ON "events" USING GIN ("title" gin_trgm_ops);

CREATE INDEX "gin_forms_title_trgm" ON "forms" USING GIN ("title" gin_trgm_ops);

CREATE INDEX "idx_form_subm_inbox" ON "form_submissions" ("tenant_id", "form_id", "created_at" DESC) WHERE "deleted_at" IS NULL;

CREATE INDEX "gin_form_subm_answers" ON "form_submissions" USING GIN ("answers_jsonb" jsonb_path_ops);

CREATE INDEX "idx_issued_tickets_qr_cover" ON "issued_tickets" ("tenant_id", "qr_token_hash") INCLUDE ("id", "event_id", "status", "token_version", "ticket_type_id", "attendee_id");

CREATE INDEX "gin_event_attendees_tsv" ON "event_attendees" USING GIN ("search_tsv");

CREATE INDEX "gin_event_attendees_name_trgm" ON "event_attendees" USING GIN (("first_name" || ' ' || "last_name") gin_trgm_ops);

CREATE INDEX "idx_checkin_conflicts_open" ON "checkin_conflicts" ("tenant_id", "event_id", "created_at") WHERE "resolution_status" = 'OPEN';

CREATE INDEX "hnsw_ai_kb_chunks_emb" ON "ai_kb_chunks" USING HNSW ("embedding" vector_cosine_ops) WITH (m = 16, ef_construction = 64);

CREATE INDEX "gin_ai_kb_chunks_tsv" ON "ai_kb_chunks" USING GIN ("tsv");

CREATE INDEX "idx_dunning_due" ON "dunning_attempts" ("next_retry_at") WHERE "status" = 'SCHEDULED';

CREATE INDEX "gin_crm_companies_name_trgm" ON "crm_companies" USING GIN ("name" gin_trgm_ops);

CREATE INDEX "gin_crm_contacts_tsv" ON "crm_contacts" USING GIN ("search_tsv");

CREATE INDEX "gin_crm_contacts_tags" ON "crm_contacts" USING GIN ("tags");

CREATE INDEX "idx_campaigns_due" ON "campaigns" ("scheduled_at") WHERE "status" = 'SCHEDULED';

CREATE INDEX "idx_in_app_notif_unread" ON "in_app_notifications" ("tenant_id", "user_id", "created_at" DESC) WHERE "read_at" IS NULL;

CREATE INDEX "idx_webhook_endpoints_active" ON "webhook_endpoints" ("tenant_id") WHERE "is_active" = true;

CREATE INDEX "gin_webhook_endpoints_events" ON "webhook_endpoints" USING GIN ("subscribed_events");

CREATE INDEX "idx_api_keys_tenant_active" ON "api_keys" ("tenant_id") WHERE "revoked_at" IS NULL;

CREATE INDEX "idx_legal_holds_active" ON "legal_holds" ("tenant_id", "scope_type") WHERE "is_active" = true;

CREATE INDEX "idx_sec_audit_sev_time" ON "security_audit_logs" ("severity", "occurred_at" DESC) WHERE "severity" IN ('HIGH','CRITICAL');

CREATE INDEX "idx_outbox_relay_pending" ON "outbox_events" ("next_attempt_at", "id") WHERE "status" = 'PENDING';

CREATE INDEX "idx_outbox_purge" ON "outbox_events" ("published_at") WHERE "status" = 'PUBLISHED';

CREATE INDEX "idx_pw_reset_tokens_user_active" ON "password_reset_tokens" ("user_id") WHERE "consumed_at" IS NULL;
