-- ==============================================================================
-- Migration 0002 (Waves 2–8): Complete Approved Baseline Schema (186 Tables)
-- Generated deterministically from database/prisma/schema (Prisma 7.10.1)
-- Post-processed for:
--   1. All 12 declarative RANGE monthly partitioned tables + initial partitions
--   2. PostgreSQL 15+ column-specific ON DELETE SET NULL ("<col>") on composite
--      tenant-scoped FKs (42 upgraded; tenant_id is never nullified)
--   3. Deferred FK application after all CREATE TABLE statements (resolves cycles)
-- Target: PostgreSQL 18.x GA (strict compatibility down to PostgreSQL 16+)
-- ==============================================================================

SET lock_timeout = '3s';
SET statement_timeout = '60s';
SET idle_in_transaction_session_timeout = '30s';

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email_normalized" citext NOT NULL,
    "email_verified_at" TIMESTAMPTZ(3),
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "is_platform_admin" BOOLEAN NOT NULL DEFAULT false,
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_credentials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "password_hash" TEXT NOT NULL,
    "pepper_version" SMALLINT NOT NULL DEFAULT 1,
    "password_changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "display_name" VARCHAR(80),
    "job_title" VARCHAR(120),
    "phone_e164" VARCHAR(24),
    "avatar_file_id" UUID,
    "locale" VARCHAR(16) NOT NULL DEFAULT 'en-US',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "a11y_prefs_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "default_tenant_id" UUID,
    "default_workspace_id" UUID,
    "theme_mode" VARCHAR(20) NOT NULL DEFAULT 'SYSTEM',
    "date_format" VARCHAR(24) NOT NULL DEFAULT 'YYYY-MM-DD',
    "time_format" VARCHAR(8) NOT NULL DEFAULT '24H',
    "notification_prefs_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_security_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "is_mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mfa_enforced_at" TIMESTAMPTZ(3),
    "require_step_up_for_exports" BOOLEAN NOT NULL DEFAULT false,
    "last_security_review_at" TIMESTAMPTZ(3),
    "known_device_hashes_jsonb" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_security_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_identities" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "sso_provider_id" UUID,
    "provider" VARCHAR(40) NOT NULL,
    "provider_subject" VARCHAR(255) NOT NULL,
    "provider_email" citext,
    "is_email_verified" BOOLEAN NOT NULL DEFAULT false,
    "linked_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(3),

    CONSTRAINT "user_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_mfa_factors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "factor_type" VARCHAR(20) NOT NULL,
    "label" VARCHAR(80) NOT NULL DEFAULT 'Authenticator',
    "totp_secret_ciphertext" BYTEA,
    "kms_key_id" VARCHAR(255),
    "encryption_version" SMALLINT,
    "last_used_timestep" BIGINT,
    "credential_id" BYTEA,
    "webauthn_public_key" BYTEA,
    "sign_count" BIGINT DEFAULT 0,
    "transports" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "verified_at" TIMESTAMPTZ(3),
    "last_used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_mfa_factors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_recovery_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_recovery_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "active_tenant_id" UUID,
    "family_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "previous_token_hash" TEXT,
    "previous_token_grace_until" TIMESTAMPTZ(3),
    "ip_prefix" VARCHAR(64),
    "user_agent" VARCHAR(512),
    "mfa_verified_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),
    "revoke_reason" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "account_verification_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_type" VARCHAR(32) NOT NULL,
    "token_hash" TEXT NOT NULL,
    "target_email" citext NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "account_verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "requested_ip_hash" TEXT,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "consumed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sso_providers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "protocol" VARCHAR(16) NOT NULL,
    "entity_id" VARCHAR(512),
    "sso_url" TEXT,
    "primary_x509_cert" TEXT,
    "secondary_x509_cert" TEXT,
    "client_id" VARCHAR(255),
    "client_secret_ciphertext" BYTEA,
    "kms_key_id" VARCHAR(255),
    "encryption_version" SMALLINT,
    "group_role_map_jsonb" JSONB NOT NULL DEFAULT '{}',
    "verified_domains" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "enforce_sso" BOOLEAN NOT NULL DEFAULT false,
    "is_jit_enabled" BOOLEAN NOT NULL DEFAULT true,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sso_providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID,
    "user_id" UUID,
    "event_type" VARCHAR(48) NOT NULL,
    "outcome" VARCHAR(16) NOT NULL,
    "failure_reason" VARCHAR(64),
    "ip_hash" TEXT,
    "user_agent" VARCHAR(512),
    "correlation_id" VARCHAR(64),
    "metadata_redacted_jsonb" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "auth_audit_logs_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateTable
CREATE TABLE "tenants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'PROVISIONING',
    "data_region" VARCHAR(24) NOT NULL DEFAULT 'us-east-1',
    "default_currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "default_timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "trial_ends_at" TIMESTAMPTZ(3),
    "deletion_scheduled_at" TIMESTAMPTZ(3),
    "purged_at" TIMESTAMPTZ(3),
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_domains" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "hostname" citext NOT NULL,
    "domain_type" VARCHAR(24) NOT NULL,
    "dns_txt_token" VARCHAR(128) NOT NULL,
    "verification_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "tls_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "verified_at" TIMESTAMPTZ(3),
    "last_checked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_entitlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "feature_key" VARCHAR(128) NOT NULL,
    "source" VARCHAR(16) NOT NULL DEFAULT 'PLAN',
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "limit_value" BIGINT,
    "override_reason" VARCHAR(255),
    "expires_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_quota_counters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "metric_key" VARCHAR(64) NOT NULL,
    "period_start" TIMESTAMPTZ(3) NOT NULL,
    "period_end" TIMESTAMPTZ(3),
    "used_value" BIGINT NOT NULL DEFAULT 0,
    "hard_limit" BIGINT,
    "soft_grace_pct" SMALLINT NOT NULL DEFAULT 10,
    "alert_80_sent_at" TIMESTAMPTZ(3),
    "alert_95_sent_at" TIMESTAMPTZ(3),
    "alert_100_sent_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_quota_counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_lifecycle_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "from_state" VARCHAR(24),
    "to_state" VARCHAR(24) NOT NULL,
    "reason" VARCHAR(512),
    "ticket_ref" VARCHAR(64),
    "metadata_jsonb" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_lifecycle_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "legal_name" VARCHAR(200),
    "tax_id" VARCHAR(64),
    "website_url" TEXT,
    "logo_file_id" UUID,
    "billing_address_jsonb" JSONB NOT NULL DEFAULT '{}',
    "brand_defaults_jsonb" JSONB NOT NULL DEFAULT '{}',
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "parent_department_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "depth" SMALLINT NOT NULL DEFAULT 1,
    "materialized_path" VARCHAR(256) NOT NULL,
    "cost_center_code" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspaces" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "department_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "budget_cap_minor" BIGINT,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "brand_kit_jsonb" JSONB NOT NULL DEFAULT '{}',
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspaces_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "teams" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "workspace_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(512),
    "team_type" VARCHAR(32) NOT NULL DEFAULT 'OPERATIONS',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "teams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "team_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "team_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "team_role" VARCHAR(16) NOT NULL DEFAULT 'MEMBER',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "team_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "invited_by_user_id" UUID,
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workspace_memberships" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workspace_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "email_normalized" citext NOT NULL,
    "role_id" UUID NOT NULL,
    "workspace_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "team_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "token_hash" TEXT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "invited_by_user_id" UUID,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "accepted_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "key" VARCHAR(128) NOT NULL,
    "domain" VARCHAR(32) NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL DEFAULT false,
    "is_pii_unmask" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "scope" VARCHAR(16) NOT NULL DEFAULT 'ORG',
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "mask_pii_default" BOOLEAN NOT NULL DEFAULT true,
    "description" VARCHAR(512),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_key" VARCHAR(128) NOT NULL,
    "tenant_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_key")
);

-- CreateTable
CREATE TABLE "resource_acls" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "resource_type" VARCHAR(32) NOT NULL,
    "resource_id" UUID NOT NULL,
    "principal_type" VARCHAR(16) NOT NULL,
    "principal_id" UUID NOT NULL,
    "access_level" VARCHAR(16) NOT NULL,
    "granted_by_user_id" UUID,
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resource_acls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "action" VARCHAR(64) NOT NULL,
    "target_type" VARCHAR(32) NOT NULL,
    "target_id" UUID,
    "before_jsonb" JSONB,
    "after_jsonb" JSONB,
    "ip_hash" TEXT,
    "user_agent" VARCHAR(512),
    "correlation_id" VARCHAR(64),

    CONSTRAINT "org_audit_logs_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateTable
CREATE TABLE "event_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "parent_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "color_hex" CHAR(7),
    "icon" VARCHAR(48),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "venue_type" VARCHAR(16) NOT NULL DEFAULT 'PHYSICAL',
    "name" VARCHAR(160) NOT NULL,
    "address_jsonb" JSONB NOT NULL DEFAULT '{}',
    "geo_lat" DECIMAL(9,6),
    "geo_lng" DECIMAL(9,6),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "max_capacity" INTEGER,
    "accessibility_notes" TEXT,
    "virtual_platform_meta_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "venue_id" UUID,
    "registration_form_id" UUID,
    "template_id" UUID,
    "slug" citext NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "subtitle" VARCHAR(300),
    "description_html" TEXT,
    "event_format" VARCHAR(16) NOT NULL DEFAULT 'IN_PERSON',
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "visibility" VARCHAR(16) NOT NULL DEFAULT 'PUBLIC',
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "capacity" INTEGER,
    "reg_open_at" TIMESTAMPTZ(3),
    "reg_close_at" TIMESTAMPTZ(3),
    "virtual_join_url" TEXT,
    "banner_file_id" UUID,
    "search_tsv" tsvector,
    "published_at" TIMESTAMPTZ(3),
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_category_links" (
    "event_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,

    CONSTRAINT "event_category_links_pkey" PRIMARY KEY ("event_id","category_id")
);

-- CreateTable
CREATE TABLE "event_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "allow_waitlist" BOOLEAN NOT NULL DEFAULT true,
    "allow_ticket_transfers" BOOLEAN NOT NULL DEFAULT true,
    "transfer_cutoff_hours" INTEGER NOT NULL DEFAULT 24,
    "allow_cancellations" BOOLEAN NOT NULL DEFAULT false,
    "refund_policy_jsonb" JSONB NOT NULL DEFAULT '{}',
    "checkin_mode" VARCHAR(16) NOT NULL DEFAULT 'SINGLE',
    "require_approval_to_publish" BOOLEAN NOT NULL DEFAULT false,
    "enable_ai_support" BOOLEAN NOT NULL DEFAULT false,
    "locale_codes" TEXT[] DEFAULT ARRAY['en-US']::TEXT[],
    "custom_meta_jsonb" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_tracks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "color_hex" CHAR(7),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_tracks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "track_id" UUID,
    "venue_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "session_type" VARCHAR(24) NOT NULL DEFAULT 'TALK',
    "room_name" VARCHAR(120),
    "virtual_url" TEXT,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "capacity" INTEGER,
    "allow_waitlist" BOOLEAN NOT NULL DEFAULT false,
    "requires_ticket_types" UUID[] DEFAULT ARRAY[]::UUID[],
    "ce_credits" DECIMAL(5,2),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_speakers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "contact_id" UUID,
    "photo_file_id" UUID,
    "full_name" VARCHAR(160) NOT NULL,
    "title" VARCHAR(140),
    "organization" VARCHAR(160),
    "bio" TEXT,
    "social_links_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_speakers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_session_speakers" (
    "session_id" UUID NOT NULL,
    "speaker_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "speaker_role" VARCHAR(24) NOT NULL DEFAULT 'PANELIST',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "event_session_speakers_pkey" PRIMARY KEY ("session_id","speaker_id")
);

-- CreateTable
CREATE TABLE "event_sponsors" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "company_id" UUID,
    "logo_file_id" UUID,
    "name" VARCHAR(160) NOT NULL,
    "tier" VARCHAR(24) NOT NULL DEFAULT 'PARTNER',
    "website_url" TEXT,
    "booth_number" VARCHAR(32),
    "sponsorship_amount_minor" BIGINT,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "is_visible" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_sponsors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_collaborators" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "added_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_collaborators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "workspace_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "category" VARCHAR(64) NOT NULL DEFAULT 'CONFERENCE',
    "description" TEXT,
    "blueprint_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_status_history" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "actor_user_id" UUID,
    "from_status" VARCHAR(24),
    "to_status" VARCHAR(24) NOT NULL,
    "reason" VARCHAR(512),
    "checklist_snapshot_jsonb" JSONB NOT NULL DEFAULT '{}',
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_themes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "workspace_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "tokens_jsonb" JSONB NOT NULL DEFAULT '{}',
    "logo_file_id" UUID,
    "custom_css_sanitized" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "forms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "theme_id" UUID,
    "template_id" UUID,
    "active_version_id" UUID,
    "slug" citext NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "form_kind" VARCHAR(24) NOT NULL DEFAULT 'CLASSIC',
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "draft_schema_jsonb" JSONB NOT NULL DEFAULT '{}',
    "submission_limit" INTEGER,
    "closes_at" TIMESTAMPTZ(3),
    "requires_captcha" BOOLEAN NOT NULL DEFAULT true,
    "allow_save_continue" BOOLEAN NOT NULL DEFAULT false,
    "total_submissions_count" BIGINT NOT NULL DEFAULT 0,
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "schema_jsonb" JSONB NOT NULL,
    "schema_hash" CHAR(64) NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "change_summary" VARCHAR(300),
    "published_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_sections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "parent_section_id" UUID,
    "section_key" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL DEFAULT '',
    "section_type" VARCHAR(24) NOT NULL DEFAULT 'PAGE',
    "page_index" INTEGER NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "form_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_fields" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "section_id" UUID,
    "field_key" VARCHAR(80) NOT NULL,
    "field_type" VARCHAR(40) NOT NULL,
    "label" VARCHAR(300) NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden_default" BOOLEAN NOT NULL DEFAULT false,
    "pii_classification" VARCHAR(16) NOT NULL DEFAULT 'NONE',
    "is_indexed_for_bi" BOOLEAN NOT NULL DEFAULT false,
    "validation_jsonb" JSONB NOT NULL DEFAULT '{}',
    "options_jsonb" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "form_fields_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_logic_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "rule_key" VARCHAR(80) NOT NULL,
    "rule_type" VARCHAR(24) NOT NULL,
    "condition_ast_jsonb" JSONB NOT NULL,
    "action_jsonb" JSONB NOT NULL,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_logic_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_field_crm_mappings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "field_key" VARCHAR(80) NOT NULL,
    "crm_target_entity" VARCHAR(16) NOT NULL DEFAULT 'CONTACT',
    "crm_target_field" VARCHAR(80) NOT NULL,
    "upsert_strategy" VARCHAR(24) NOT NULL DEFAULT 'OVERWRITE_IF_SET',

    CONSTRAINT "form_field_crm_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "category" VARCHAR(64) NOT NULL DEFAULT 'EVENT',
    "form_kind" VARCHAR(24) NOT NULL DEFAULT 'CLASSIC',
    "description" TEXT,
    "schema_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_featured" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_drafts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "form_version_id" UUID NOT NULL,
    "resume_token_hash" TEXT NOT NULL,
    "respondent_email" citext,
    "partial_answers_jsonb" JSONB NOT NULL DEFAULT '{}',
    "current_page" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "form_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "form_version_id" UUID NOT NULL,
    "event_id" UUID,
    "contact_id" UUID,
    "idempotency_key" VARCHAR(128),
    "status" VARCHAR(16) NOT NULL DEFAULT 'SUBMITTED',
    "answers_jsonb" JSONB NOT NULL DEFAULT '{}',
    "computed_jsonb" JSONB NOT NULL DEFAULT '{}',
    "utm_jsonb" JSONB NOT NULL DEFAULT '{}',
    "submitter_ip_hash" TEXT,
    "user_agent" VARCHAR(512),
    "duration_seconds" INTEGER,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "form_submissions_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "form_submission_answers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "field_key" VARCHAR(80) NOT NULL,
    "row_index" INTEGER NOT NULL DEFAULT 0,
    "value_text" TEXT,
    "value_number" DECIMAL(20,6),
    "value_bool" BOOLEAN,
    "value_date" TIMESTAMPTZ(3),
    "value_jsonb" JSONB,

    CONSTRAINT "form_submission_answers_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "form_submission_revisions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "editor_user_id" UUID,
    "previous_answers_jsonb" JSONB NOT NULL,
    "new_answers_jsonb" JSONB NOT NULL,
    "edit_reason" VARCHAR(300),
    "edited_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "form_submission_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "file_objects" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID,
    "owner_entity_type" VARCHAR(40) NOT NULL,
    "owner_entity_id" UUID,
    "bucket" VARCHAR(32) NOT NULL DEFAULT 'QUARANTINE',
    "object_key" VARCHAR(512) NOT NULL,
    "original_filename" VARCHAR(255) NOT NULL,
    "declared_mime" VARCHAR(128) NOT NULL,
    "detected_mime" VARCHAR(128),
    "byte_size" BIGINT NOT NULL,
    "sha256_checksum" CHAR(64),
    "scan_status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "scan_detail" VARCHAR(255),
    "uploaded_by_user_id" UUID,
    "expires_at" TIMESTAMPTZ(3),
    "scanned_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "file_objects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "surveys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "event_id" UUID,
    "survey_mode" VARCHAR(16) NOT NULL DEFAULT 'STANDARD',
    "is_anonymous" BOOLEAN NOT NULL DEFAULT false,
    "randomize_questions" BOOLEAN NOT NULL DEFAULT false,
    "randomize_choices" BOOLEAN NOT NULL DEFAULT false,
    "piping_enabled" BOOLEAN NOT NULL DEFAULT false,
    "allow_multiple_responses" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "surveys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survey_questions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "survey_id" UUID NOT NULL,
    "form_field_key" VARCHAR(80) NOT NULL,
    "question_key" VARCHAR(80) NOT NULL,
    "question_type" VARCHAR(24) NOT NULL,
    "prompt_text" TEXT NOT NULL,
    "options_jsonb" JSONB NOT NULL DEFAULT '[]',
    "rubric_meta_jsonb" JSONB NOT NULL DEFAULT '{}',
    "points_possible" DECIMAL(7,2) NOT NULL DEFAULT 0,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "survey_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "survey_responses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "survey_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "event_session_id" UUID,
    "ticket_type_id" UUID,
    "contact_id" UUID,
    "nps_score" SMALLINT,
    "nps_bucket" VARCHAR(16),
    "csat_score" SMALLINT,
    "completed_duration_sec" INTEGER,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "survey_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "polls" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "session_id" UUID,
    "question" VARCHAR(400) NOT NULL,
    "options_jsonb" JSONB NOT NULL DEFAULT '[]',
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "allow_multi_select" BOOLEAN NOT NULL DEFAULT false,
    "max_selections" SMALLINT NOT NULL DEFAULT 1,
    "show_results_live" BOOLEAN NOT NULL DEFAULT true,
    "opened_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "polls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "poll_votes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "poll_id" UUID NOT NULL,
    "voter_token_hash" TEXT NOT NULL,
    "option_id" VARCHAR(64) NOT NULL,
    "voted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "poll_votes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "survey_id" UUID NOT NULL,
    "time_limit_seconds" INTEGER,
    "max_attempts" SMALLINT NOT NULL DEFAULT 1,
    "pass_threshold_pct" DECIMAL(5,2) NOT NULL DEFAULT 70.00,
    "allow_partial_credit" BOOLEAN NOT NULL DEFAULT true,
    "shuffle_options" BOOLEAN NOT NULL DEFAULT false,
    "show_feedback_mode" VARCHAR(20) NOT NULL DEFAULT 'IMMEDIATE',
    "issue_certificate_on_pass" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "survey_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "correct_answer_jsonb" JSONB NOT NULL,
    "scoring_rubric_jsonb" JSONB NOT NULL DEFAULT '{}',
    "negative_marking_points" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "explanation_text" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "survey_id" UUID NOT NULL,
    "participant_key" VARCHAR(128) NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "user_id" UUID,
    "contact_id" UUID,
    "submission_id" UUID,
    "status" VARCHAR(20) NOT NULL DEFAULT 'IN_PROGRESS',
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deadline_at" TIMESTAMPTZ(3),
    "submitted_at" TIMESTAMPTZ(3),
    "score_earned" DECIMAL(8,2),
    "score_possible" DECIMAL(8,2),
    "percentage" DECIMAL(7,4),
    "is_passed" BOOLEAN NOT NULL DEFAULT false,
    "grading_breakdown_jsonb" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "description" TEXT,
    "price_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "is_free" BOOLEAN NOT NULL DEFAULT false,
    "capacity" INTEGER NOT NULL,
    "sold_qty" INTEGER NOT NULL DEFAULT 0,
    "held_qty" INTEGER NOT NULL DEFAULT 0,
    "min_per_order" SMALLINT NOT NULL DEFAULT 1,
    "max_per_order" SMALLINT NOT NULL DEFAULT 10,
    "sales_start_at" TIMESTAMPTZ(3),
    "sales_end_at" TIMESTAMPTZ(3),
    "visibility" VARCHAR(16) NOT NULL DEFAULT 'PUBLIC',
    "allowed_session_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "early_bird_rules_jsonb" JSONB NOT NULL DEFAULT '[]',
    "group_discount_rules_jsonb" JSONB NOT NULL DEFAULT '[]',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "promo_codes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "code" citext NOT NULL,
    "discount_type" VARCHAR(16) NOT NULL,
    "discount_value" BIGINT NOT NULL,
    "currency_code" CHAR(3),
    "max_redemptions" INTEGER,
    "used_count" INTEGER NOT NULL DEFAULT 0,
    "per_buyer_limit" SMALLINT NOT NULL DEFAULT 1,
    "applicable_ticket_type_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "starts_at" TIMESTAMPTZ(3),
    "ends_at" TIMESTAMPTZ(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registration_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "session_token_hash" TEXT NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'SELECTING',
    "buyer_email" citext,
    "promo_code_id" UUID,
    "draft_attendees_jsonb" JSONB NOT NULL DEFAULT '[]',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "registration_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inventory_holds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "registration_session_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "order_id" UUID,
    "quantity" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "released_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "registration_session_id" UUID,
    "buyer_contact_id" UUID,
    "promo_code_id" UUID,
    "submission_id" UUID,
    "order_number" VARCHAR(48) NOT NULL,
    "idempotency_key" VARCHAR(128),
    "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING_PAYMENT',
    "subtotal_minor" BIGINT NOT NULL DEFAULT 0,
    "discount_minor" BIGINT NOT NULL DEFAULT 0,
    "tax_minor" BIGINT NOT NULL DEFAULT 0,
    "total_minor" BIGINT NOT NULL DEFAULT 0,
    "refunded_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "buyer_name" VARCHAR(160) NOT NULL,
    "buyer_email" citext NOT NULL,
    "billing_address_jsonb" JSONB NOT NULL DEFAULT '{}',
    "confirmed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "description_snapshot" VARCHAR(200) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price_minor" BIGINT NOT NULL,
    "discount_minor" BIGINT NOT NULL DEFAULT 0,
    "tax_minor" BIGINT NOT NULL DEFAULT 0,
    "tax_rate_bps" INTEGER NOT NULL DEFAULT 0,
    "line_total_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "waitlist_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "position_seq" BIGINT NOT NULL,
    "email_normalized" citext NOT NULL,
    "full_name" VARCHAR(160) NOT NULL,
    "quantity_requested" SMALLINT NOT NULL DEFAULT 1,
    "status" VARCHAR(16) NOT NULL DEFAULT 'WAITING',
    "offer_token_hash" TEXT,
    "offer_expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "waitlist_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "issued_tickets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "order_item_id" UUID NOT NULL,
    "ticket_type_id" UUID NOT NULL,
    "attendee_id" UUID,
    "ticket_number" VARCHAR(48) NOT NULL,
    "qr_token_hash" TEXT NOT NULL,
    "token_version" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(16) NOT NULL DEFAULT 'VALID',
    "holder_name" VARCHAR(160) NOT NULL,
    "holder_email" citext NOT NULL,
    "checked_in_at" TIMESTAMPTZ(3),
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issued_tickets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_transfers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "issued_ticket_id" UUID NOT NULL,
    "from_email" citext NOT NULL,
    "to_email" citext NOT NULL,
    "previous_token_version" INTEGER NOT NULL,
    "new_token_version" INTEGER NOT NULL,
    "initiated_by_actor" VARCHAR(64) NOT NULL,
    "transferred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ticket_cancellations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "issued_ticket_id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "refund_id" UUID,
    "reason" VARCHAR(512),
    "policy_snapshot_jsonb" JSONB NOT NULL DEFAULT '{}',
    "cancelled_by_actor" VARCHAR(64) NOT NULL,
    "cancelled_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ticket_cancellations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_attendees" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "contact_id" UUID,
    "order_id" UUID,
    "issued_ticket_id" UUID,
    "email_normalized" citext NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL DEFAULT '',
    "company" VARCHAR(160),
    "job_title" VARCHAR(140),
    "phone_e164" VARCHAR(24),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "custom_fields_jsonb" JSONB NOT NULL DEFAULT '{}',
    "checkin_status" VARCHAR(20) NOT NULL DEFAULT 'NOT_CHECKED_IN',
    "is_vip" BOOLEAN NOT NULL DEFAULT false,
    "dietary_notes" VARCHAR(255),
    "accessibility_needs" VARCHAR(255),
    "search_tsv" tsvector,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_attendees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendee_groups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "group_type" VARCHAR(16) NOT NULL DEFAULT 'STATIC',
    "filter_ast_jsonb" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendee_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendee_group_members" (
    "group_id" UUID NOT NULL,
    "attendee_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendee_group_members_pkey" PRIMARY KEY ("group_id","attendee_id")
);

-- CreateTable
CREATE TABLE "badge_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "width_mm" DECIMAL(7,2) NOT NULL DEFAULT 101.60,
    "height_mm" DECIMAL(7,2) NOT NULL DEFAULT 152.40,
    "orientation" VARCHAR(16) NOT NULL DEFAULT 'PORTRAIT',
    "layout_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "badge_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "issued_ticket_id" UUID,
    "staff_user_id" UUID,
    "device_session_id" UUID,
    "client_scan_id" UUID NOT NULL,
    "action" VARCHAR(24) NOT NULL,
    "gate_name" VARCHAR(80),
    "scan_mode" VARCHAR(16) NOT NULL DEFAULT 'ONLINE',
    "reason" VARCHAR(255),
    "scanned_at" TIMESTAMPTZ(3) NOT NULL,
    "synced_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkin_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_attendance_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "attendee_id" UUID NOT NULL,
    "issued_ticket_id" UUID,
    "client_scan_id" UUID NOT NULL,
    "direction" VARCHAR(8) NOT NULL DEFAULT 'IN',
    "verified_duration_minutes" INTEGER,
    "scanned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_attendance_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_device_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "staff_user_id" UUID NOT NULL,
    "device_token_hash" TEXT NOT NULL,
    "device_label" VARCHAR(120) NOT NULL,
    "last_sync_cursor" VARCHAR(128),
    "last_seen_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkin_device_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_sync_batches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "device_session_id" UUID NOT NULL,
    "batch_idempotency_key" VARCHAR(128) NOT NULL,
    "scan_count" INTEGER NOT NULL DEFAULT 0,
    "accepted_count" INTEGER NOT NULL DEFAULT 0,
    "conflict_count" INTEGER NOT NULL DEFAULT 0,
    "synced_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkin_sync_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checkin_conflicts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "issued_ticket_id" UUID NOT NULL,
    "sync_batch_id" UUID NOT NULL,
    "conflict_type" VARCHAR(32) NOT NULL,
    "details_jsonb" JSONB NOT NULL DEFAULT '{}',
    "resolution_status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "resolved_by_user_id" UUID,
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checkin_conflicts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "push_subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "contact_id" UUID,
    "endpoint_hash" TEXT NOT NULL,
    "endpoint_url" TEXT NOT NULL,
    "p256dh_key" TEXT NOT NULL,
    "auth_secret_ciphertext" BYTEA NOT NULL,
    "kms_key_id" VARCHAR(255) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendee_bookmarks" (
    "event_id" UUID NOT NULL,
    "attendee_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendee_bookmarks_pkey" PRIMARY KEY ("event_id","attendee_id","session_id")
);

-- CreateTable
CREATE TABLE "site_themes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "workspace_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "palette_jsonb" JSONB NOT NULL DEFAULT '{}',
    "fonts_jsonb" JSONB NOT NULL DEFAULT '{}',
    "spacing_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_white_label_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_themes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_sites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "theme_id" UUID,
    "custom_domain_id" UUID,
    "slug" citext NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "seo_meta_jsonb" JSONB NOT NULL DEFAULT '{}',
    "header_footer_jsonb" JSONB NOT NULL DEFAULT '{}',
    "hide_platform_badge" BOOLEAN NOT NULL DEFAULT false,
    "published_snapshot_jsonb" JSONB,
    "published_at" TIMESTAMPTZ(3),
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "event_sites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_pages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "site_id" UUID NOT NULL,
    "path" VARCHAR(160) NOT NULL DEFAULT '/',
    "title" VARCHAR(160) NOT NULL,
    "blocks_jsonb" JSONB NOT NULL DEFAULT '[]',
    "seo_override_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_home" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_preview_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "site_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_by_user_id" UUID,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_preview_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "active_version_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "draft_dag_jsonb" JSONB NOT NULL DEFAULT '{}',
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "dag_jsonb" JSONB NOT NULL,
    "dag_hash" CHAR(64) NOT NULL,
    "published_by_user_id" UUID,
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_triggers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "trigger_type" VARCHAR(24) NOT NULL,
    "event_type" VARCHAR(80),
    "filter_ast_jsonb" JSONB NOT NULL DEFAULT '{}',
    "cron_expr" VARCHAR(64),
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "webhook_path_token_hash" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_triggers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_actions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "node_key" VARCHAR(80) NOT NULL,
    "node_type" VARCHAR(24) NOT NULL,
    "label" VARCHAR(160) NOT NULL,
    "config_sanitized_jsonb" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "workflow_actions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_conditions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "source_node_key" VARCHAR(80) NOT NULL,
    "target_node_key" VARCHAR(80) NOT NULL,
    "branch_label" VARCHAR(64),
    "expression_ast_jsonb" JSONB NOT NULL DEFAULT '{}',
    "priority" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "workflow_conditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "workflow_version_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "trigger_event_id" UUID,
    "correlation_id" VARCHAR(64),
    "hop_depth" SMALLINT NOT NULL DEFAULT 0,
    "status" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
    "context_jsonb" JSONB NOT NULL DEFAULT '{}',
    "error_summary" TEXT,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),

    CONSTRAINT "workflow_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_execution_steps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_run_id" UUID NOT NULL,
    "node_key" VARCHAR(80) NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "status" VARCHAR(20) NOT NULL,
    "input_redacted_jsonb" JSONB NOT NULL DEFAULT '{}',
    "output_redacted_jsonb" JSONB NOT NULL DEFAULT '{}',
    "error_code" VARCHAR(64),
    "duration_ms" INTEGER,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "workflow_execution_steps_pkey" PRIMARY KEY ("id","started_at")
) PARTITION BY RANGE ("started_at");

-- CreateTable
CREATE TABLE "workflow_jobs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workflow_run_id" UUID,
    "bullmq_job_id" VARCHAR(160) NOT NULL,
    "queue_name" VARCHAR(64) NOT NULL,
    "job_type" VARCHAR(64) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED',
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "max_attempts" SMALLINT NOT NULL DEFAULT 5,
    "next_run_at" TIMESTAMPTZ(3),
    "last_error" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "workflow_dlq_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workflow_run_id" UUID,
    "workflow_job_id" UUID,
    "queue_name" VARCHAR(64) NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "payload_redacted_jsonb" JSONB NOT NULL DEFAULT '{}',
    "error_summary" TEXT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "replayed_by_user_id" UUID,
    "replayed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "workflow_dlq_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_tasks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "workflow_run_id" UUID,
    "resource_type" VARCHAR(32),
    "resource_id" UUID,
    "requester_user_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "approval_mode" VARCHAR(16) NOT NULL DEFAULT 'SINGLE',
    "quorum_count" SMALLINT,
    "block_self_approval" BOOLEAN NOT NULL DEFAULT true,
    "eligible_principal_ids_jsonb" JSONB NOT NULL DEFAULT '[]',
    "payload_snapshot_jsonb" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "due_at" TIMESTAMPTZ(3),
    "resolved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_decisions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "approval_task_id" UUID NOT NULL,
    "voter_user_id" UUID NOT NULL,
    "delegated_from_user_id" UUID,
    "decision" VARCHAR(20) NOT NULL,
    "comment" TEXT,
    "step_up_mfa_verified" BOOLEAN NOT NULL DEFAULT false,
    "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_decisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_delegations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "delegator_user_id" UUID NOT NULL,
    "delegate_user_id" UUID NOT NULL,
    "scope_jsonb" JSONB NOT NULL DEFAULT '{}',
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_delegations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_provider_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "provider_code" VARCHAR(32) NOT NULL,
    "env_name" VARCHAR(24) NOT NULL DEFAULT 'production',
    "api_key_ciphertext" BYTEA NOT NULL,
    "kms_key_id" VARCHAR(255) NOT NULL,
    "encryption_version" SMALLINT NOT NULL DEFAULT 1,
    "endpoint_url" TEXT,
    "is_zdr" BOOLEAN NOT NULL DEFAULT false,
    "priority_order" SMALLINT NOT NULL DEFAULT 10,
    "circuit_state" VARCHAR(16) NOT NULL DEFAULT 'CLOSED',
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_provider_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_model_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "provider_config_id" UUID NOT NULL,
    "tier_class" VARCHAR(20) NOT NULL,
    "model_id" VARCHAR(120) NOT NULL,
    "display_name" VARCHAR(120) NOT NULL,
    "input_cost_per_1m_microusd" BIGINT NOT NULL DEFAULT 0,
    "output_cost_per_1m_microusd" BIGINT NOT NULL DEFAULT 0,
    "cached_cost_per_1m_microusd" BIGINT NOT NULL DEFAULT 0,
    "max_output_tokens" INTEGER NOT NULL DEFAULT 8192,
    "embedding_dim" INTEGER,
    "effective_from" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ai_model_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_assistant_definitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "assistant_key" VARCHAR(48) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "default_model_config_id" UUID NOT NULL,
    "allowed_tool_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "temperature" DECIMAL(3,2) NOT NULL DEFAULT 0.30,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_assistant_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_prompt_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "assistant_id" UUID NOT NULL,
    "semver" VARCHAR(32) NOT NULL,
    "stage" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "system_prompt" TEXT NOT NULL,
    "input_schema_jsonb" JSONB NOT NULL DEFAULT '{}',
    "output_schema_jsonb" JSONB NOT NULL DEFAULT '{}',
    "eval_pass_rate" DECIMAL(5,2),
    "promoted_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_prompt_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_tenant_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "monthly_budget_microusd" BIGINT NOT NULL DEFAULT 50000000,
    "hard_stop_enabled" BOOLEAN NOT NULL DEFAULT true,
    "pii_redaction_mode" VARCHAR(16) NOT NULL DEFAULT 'STRICT',
    "is_zdr_only" BOOLEAN NOT NULL DEFAULT false,
    "allowed_assistant_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_byok_enabled" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_tenant_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_knowledge_bases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "visibility_scope" VARCHAR(16) NOT NULL DEFAULT 'INTERNAL',
    "embedding_model" VARCHAR(120) NOT NULL DEFAULT 'text-embedding-004',
    "embedding_dim" INTEGER NOT NULL DEFAULT 1536,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_knowledge_bases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_kb_documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "kb_id" UUID NOT NULL,
    "source_file_id" UUID,
    "title" VARCHAR(240) NOT NULL,
    "source_type" VARCHAR(20) NOT NULL DEFAULT 'UPLOAD',
    "visibility_scope" VARCHAR(16) NOT NULL DEFAULT 'INTERNAL',
    "checksum" CHAR(64) NOT NULL,
    "ingestion_status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "chunk_count" INTEGER NOT NULL DEFAULT 0,
    "error_detail" VARCHAR(512),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_kb_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_kb_chunks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "kb_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "content_text" TEXT NOT NULL,
    "embedding" vector(1536),
    "embedding_model" VARCHAR(120) NOT NULL,
    "tsv" tsvector,
    "visibility_scope" VARCHAR(16) NOT NULL DEFAULT 'INTERNAL',
    "token_count" INTEGER NOT NULL DEFAULT 0,
    "metadata_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_kb_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "assistant_id" UUID NOT NULL,
    "user_id" UUID,
    "event_id" UUID,
    "session_kind" VARCHAR(20) NOT NULL DEFAULT 'PORTAL',
    "title" VARCHAR(200),
    "status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "message_count" INTEGER NOT NULL DEFAULT 0,
    "last_message_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" VARCHAR(16) NOT NULL,
    "content_redacted" TEXT NOT NULL,
    "citations_jsonb" JSONB NOT NULL DEFAULT '[]',
    "tool_calls_jsonb" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_execution_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "conversation_id" UUID,
    "prompt_version_id" UUID,
    "model_config_id" UUID,
    "provider_code" VARCHAR(32) NOT NULL,
    "model_id" VARCHAR(120) NOT NULL,
    "failover_from" VARCHAR(120),
    "ttft_ms" INTEGER,
    "total_ms" INTEGER,
    "guardrail_status" VARCHAR(24) NOT NULL DEFAULT 'PASS',
    "pii_redaction_count" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'SUCCEEDED',
    "error_code" VARCHAR(64),
    "correlation_id" VARCHAR(64),

    CONSTRAINT "ai_execution_logs_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "ai_usage_ledger" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID,
    "assistant_id" UUID,
    "model_config_id" UUID,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "cached_tokens" INTEGER NOT NULL DEFAULT 0,
    "embedding_tokens" INTEGER NOT NULL DEFAULT 0,
    "cost_microusd" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "is_byok" BOOLEAN NOT NULL DEFAULT false,
    "execution_log_id" UUID,

    CONSTRAINT "ai_usage_ledger_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "ai_eval_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "prompt_version_id" UUID NOT NULL,
    "model_config_id" UUID NOT NULL,
    "dataset_version" VARCHAR(64) NOT NULL,
    "total_cases" INTEGER NOT NULL,
    "pass_rate" DECIMAL(5,2) NOT NULL,
    "groundedness_score" DECIMAL(5,2),
    "schema_valid_rate" DECIMAL(5,2),
    "is_passed_gate" BOOLEAN NOT NULL DEFAULT false,
    "report_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_eval_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_form_optimization_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "form_id" UUID NOT NULL,
    "baseline_conversion_rate" DECIMAL(5,2),
    "findings_jsonb" JSONB NOT NULL DEFAULT '[]',
    "applied_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_form_optimization_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_support_escalations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "reason" VARCHAR(160) NOT NULL,
    "confidence_score" DECIMAL(4,3),
    "status" VARCHAR(16) NOT NULL DEFAULT 'OPEN',
    "assigned_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "ai_support_escalations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_business_insights" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "insight_type" VARCHAR(32) NOT NULL,
    "severity" VARCHAR(16) NOT NULL DEFAULT 'INFO',
    "title" VARCHAR(200) NOT NULL,
    "narrative" TEXT NOT NULL,
    "evidence_query_ast_jsonb" JSONB NOT NULL DEFAULT '{}',
    "dismissed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_business_insights_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ai_content_drafts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "event_id" UUID,
    "content_kind" VARCHAR(32) NOT NULL,
    "prompt_summary" VARCHAR(300),
    "draft_text" TEXT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_content_drafts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "provider" VARCHAR(24) NOT NULL,
    "external_account_id" VARCHAR(160) NOT NULL,
    "onboarding_status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "credentials_ciphertext" BYTEA,
    "kms_key_id" VARCHAR(255),
    "is_payouts_enabled" BOOLEAN NOT NULL DEFAULT false,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_intents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "flow_scope" VARCHAR(20) NOT NULL DEFAULT 'TENANT_COMMERCE',
    "order_id" UUID,
    "subscription_id" UUID,
    "payment_account_id" UUID,
    "provider" VARCHAR(24) NOT NULL,
    "provider_intent_id" VARCHAR(160),
    "idempotency_key" VARCHAR(128) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "status" VARCHAR(24) NOT NULL DEFAULT 'CREATED',
    "client_secret_hash" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_intents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_intent_id" UUID NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "provider_attempt_id" VARCHAR(160),
    "payment_method_brand" VARCHAR(32),
    "last4" CHAR(4),
    "decline_code" VARCHAR(64),
    "status" VARCHAR(24) NOT NULL,
    "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_intent_id" UUID NOT NULL,
    "order_id" UUID,
    "provider" VARCHAR(24) NOT NULL,
    "provider_txn_id" VARCHAR(160) NOT NULL,
    "txn_type" VARCHAR(20) NOT NULL DEFAULT 'CHARGE',
    "gross_minor" BIGINT NOT NULL,
    "processor_fee_minor" BIGINT NOT NULL DEFAULT 0,
    "platform_fee_minor" BIGINT NOT NULL DEFAULT 0,
    "net_minor" BIGINT NOT NULL,
    "refunded_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "settled_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_webhook_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "provider" VARCHAR(24) NOT NULL,
    "provider_event_id" VARCHAR(160) NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "is_signature_verified" BOOLEAN NOT NULL DEFAULT false,
    "payload_jsonb" JSONB NOT NULL,
    "processing_status" VARCHAR(20) NOT NULL DEFAULT 'RECEIVED',
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "error_detail" TEXT,
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(3),

    CONSTRAINT "payment_webhook_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refunds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_transaction_id" UUID NOT NULL,
    "order_id" UUID,
    "provider" VARCHAR(24) NOT NULL,
    "provider_refund_id" VARCHAR(160),
    "idempotency_key" VARCHAR(128) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "reason" VARCHAR(255),
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "requested_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refunds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_accounts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "account_type" VARCHAR(16) NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_journals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "journal_number" VARCHAR(48) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "source_type" VARCHAR(24) NOT NULL,
    "source_id" UUID,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "description" VARCHAR(300),
    "reversal_of_journal_id" UUID,
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "posted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_journals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_postings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "journal_id" UUID NOT NULL,
    "account_id" UUID NOT NULL,
    "debit_minor" BIGINT NOT NULL DEFAULT 0,
    "credit_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "memo" VARCHAR(255),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ledger_postings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_sequences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "series_key" VARCHAR(32) NOT NULL,
    "fiscal_year" SMALLINT NOT NULL,
    "last_value" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "order_id" UUID,
    "journal_id" UUID,
    "pdf_file_id" UUID,
    "invoice_number" VARCHAR(48) NOT NULL,
    "invoice_kind" VARCHAR(20) NOT NULL DEFAULT 'TENANT_ORDER',
    "status" VARCHAR(16) NOT NULL DEFAULT 'ISSUED',
    "subtotal_minor" BIGINT NOT NULL,
    "tax_minor" BIGINT NOT NULL DEFAULT 0,
    "total_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "snapshot_jsonb" JSONB NOT NULL,
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "refund_id" UUID,
    "pdf_file_id" UUID,
    "credit_note_number" VARCHAR(48) NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "reason" VARCHAR(255),
    "issued_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tax_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "order_id" UUID,
    "invoice_id" UUID,
    "provider" VARCHAR(32) NOT NULL DEFAULT 'INTERNAL',
    "country_code" CHAR(2) NOT NULL,
    "region_code" VARCHAR(16),
    "tax_rate_bps" INTEGER NOT NULL DEFAULT 0,
    "taxable_minor" BIGINT NOT NULL,
    "tax_amount_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "is_tax_id_validated" BOOLEAN NOT NULL DEFAULT false,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tax_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reconciliation_runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "payment_account_id" UUID,
    "period_start" TIMESTAMPTZ(3) NOT NULL,
    "period_end" TIMESTAMPTZ(3) NOT NULL,
    "matched_count" INTEGER NOT NULL DEFAULT 0,
    "mismatch_count" INTEGER NOT NULL DEFAULT 0,
    "diff_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "status" VARCHAR(16) NOT NULL DEFAULT 'COMPLETED',
    "report_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reconciliation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(32) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "monthly_price_minor" BIGINT NOT NULL DEFAULT 0,
    "annual_price_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "entitlements_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_public" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" SMALLINT NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_definitions" (
    "key" VARCHAR(128) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "value_type" VARCHAR(16) NOT NULL DEFAULT 'BOOLEAN',
    "unit" VARCHAR(32),
    "description" VARCHAR(255),

    CONSTRAINT "feature_definitions_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "provider" VARCHAR(24) NOT NULL DEFAULT 'STRIPE',
    "provider_subscription_id" VARCHAR(160),
    "status" VARCHAR(20) NOT NULL DEFAULT 'TRIALING',
    "billing_interval" VARCHAR(12) NOT NULL DEFAULT 'MONTHLY',
    "current_period_start" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "current_period_end" TIMESTAMPTZ(3) NOT NULL,
    "trial_ends_at" TIMESTAMPTZ(3),
    "cancel_at_period_end" BOOLEAN NOT NULL DEFAULT false,
    "canceled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "item_code" VARCHAR(64) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_amount_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',

    CONSTRAINT "subscription_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_meter_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "subscription_id" UUID,
    "metric_key" VARCHAR(64) NOT NULL,
    "quantity" BIGINT NOT NULL,
    "source_module" VARCHAR(32) NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,

    CONSTRAINT "usage_meter_events_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateTable
CREATE TABLE "billing_invoices" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subscription_id" UUID NOT NULL,
    "provider" VARCHAR(24) NOT NULL DEFAULT 'STRIPE',
    "provider_invoice_id" VARCHAR(160),
    "invoice_number" VARCHAR(64),
    "status" VARCHAR(20) NOT NULL DEFAULT 'OPEN',
    "amount_due_minor" BIGINT NOT NULL,
    "amount_paid_minor" BIGINT NOT NULL DEFAULT 0,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "hosted_url" TEXT,
    "due_at" TIMESTAMPTZ(3),
    "paid_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_transactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "billing_invoice_id" UUID NOT NULL,
    "provider" VARCHAR(24) NOT NULL DEFAULT 'STRIPE',
    "provider_txn_id" VARCHAR(160) NOT NULL,
    "txn_type" VARCHAR(20) NOT NULL DEFAULT 'CHARGE',
    "amount_minor" BIGINT NOT NULL,
    "currency_code" CHAR(3) NOT NULL DEFAULT 'USD',
    "status" VARCHAR(16) NOT NULL DEFAULT 'SUCCEEDED',
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "billing_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dunning_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "billing_invoice_id" UUID NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "status" VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED',
    "failure_reason" VARCHAR(255),
    "next_retry_at" TIMESTAMPTZ(3),
    "attempted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dunning_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doc_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "active_version_id" UUID,
    "slug" citext NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "doc_type" VARCHAR(24) NOT NULL DEFAULT 'CONTRACT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doc_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doc_template_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "html_sanitized" TEXT NOT NULL,
    "merge_tokens" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "css_styles" TEXT,
    "page_size" VARCHAR(16) NOT NULL DEFAULT 'LETTER',
    "published_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "doc_template_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "generated_docs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "file_id" UUID,
    "source_entity_type" VARCHAR(32) NOT NULL,
    "source_entity_id" UUID NOT NULL,
    "render_status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "sha256_hash" CHAR(64),
    "error_detail" VARCHAR(255),
    "rendered_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "generated_docs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "esign_envelopes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "sealed_file_id" UUID,
    "provider" VARCHAR(24) NOT NULL DEFAULT 'NATIVE',
    "external_envelope_id" VARCHAR(160),
    "routing_mode" VARCHAR(16) NOT NULL DEFAULT 'SEQUENTIAL',
    "status" VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    "sealed_sha256" CHAR(64),
    "expires_at" TIMESTAMPTZ(3),
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "esign_envelopes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "esign_signers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "envelope_id" UUID NOT NULL,
    "routing_order" SMALLINT NOT NULL DEFAULT 1,
    "full_name" VARCHAR(160) NOT NULL,
    "email_normalized" citext NOT NULL,
    "role_label" VARCHAR(64) NOT NULL DEFAULT 'SIGNER',
    "access_token_hash" TEXT NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "signature_file_id" UUID,
    "consent_accepted_at" TIMESTAMPTZ(3),
    "signed_at" TIMESTAMPTZ(3),

    CONSTRAINT "esign_signers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "esign_audit_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "envelope_id" UUID NOT NULL,
    "signer_id" UUID,
    "event_type" VARCHAR(32) NOT NULL,
    "ip_address" INET,
    "user_agent" VARCHAR(512),
    "doc_sha256" CHAR(64) NOT NULL,
    "prev_hash" CHAR(64) NOT NULL,
    "entry_hash" CHAR(64) NOT NULL,
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "esign_audit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_companies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "domain" citext,
    "industry" VARCHAR(80),
    "size_tier" VARCHAR(32),
    "website_url" TEXT,
    "custom_fields_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "crm_companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "company_id" UUID,
    "email_normalized" citext NOT NULL,
    "first_name" VARCHAR(100) NOT NULL DEFAULT '',
    "last_name" VARCHAR(100) NOT NULL DEFAULT '',
    "phone_e164" VARCHAR(24),
    "job_title" VARCHAR(140),
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "custom_fields_jsonb" JSONB NOT NULL DEFAULT '{}',
    "search_tsv" tsvector,
    "lock_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "crm_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crm_segments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "slug" citext NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "filter_ast_jsonb" JSONB NOT NULL DEFAULT '{}',
    "cached_count" INTEGER NOT NULL DEFAULT 0,
    "refreshed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "crm_segments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "consent_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "channel" VARCHAR(24) NOT NULL,
    "action" VARCHAR(16) NOT NULL,
    "source_type" VARCHAR(32) NOT NULL,
    "source_ref_id" UUID,
    "source_ip_hash" TEXT,
    "policy_version" VARCHAR(32) NOT NULL DEFAULT '1.0',
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "consent_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_preferences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "email_marketing" BOOLEAN NOT NULL DEFAULT false,
    "sms_enabled" BOOLEAN NOT NULL DEFAULT false,
    "whatsapp_enabled" BOOLEAN NOT NULL DEFAULT false,
    "event_reminders" BOOLEAN NOT NULL DEFAULT true,
    "preferred_locale" VARCHAR(16) NOT NULL DEFAULT 'en-US',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "channel" VARCHAR(16) NOT NULL DEFAULT 'EMAIL',
    "slug" citext NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "subject" VARCHAR(240),
    "body_sanitized" TEXT NOT NULL,
    "provider_template_id" VARCHAR(160),
    "approval_status" VARCHAR(16) NOT NULL DEFAULT 'APPROVED',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sender_domains" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "domain" citext NOT NULL,
    "verification_status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "dkim_records_jsonb" JSONB NOT NULL DEFAULT '[]',
    "spf_verified" BOOLEAN NOT NULL DEFAULT false,
    "dmarc_verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sender_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaigns" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "segment_id" UUID,
    "event_id" UUID,
    "name" VARCHAR(160) NOT NULL,
    "channel" VARCHAR(16) NOT NULL DEFAULT 'EMAIL',
    "status" VARCHAR(16) NOT NULL DEFAULT 'DRAFT',
    "scheduled_at" TIMESTAMPTZ(3),
    "recipient_count" INTEGER NOT NULL DEFAULT 0,
    "sent_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "campaign_id" UUID,
    "contact_id" UUID,
    "template_id" UUID,
    "channel" VARCHAR(16) NOT NULL,
    "provider" VARCHAR(32) NOT NULL,
    "provider_message_id" VARCHAR(160),
    "recipient_masked" VARCHAR(160) NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    "error_code" VARCHAR(64),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_logs_pkey" PRIMARY KEY ("id","created_at")
) PARTITION BY RANGE ("created_at");

-- CreateTable
CREATE TABLE "suppression_list" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "channel" VARCHAR(16) NOT NULL,
    "address_hash" TEXT NOT NULL,
    "reason" VARCHAR(32) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "suppression_list_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "in_app_notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "notification_type" VARCHAR(48) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "body" VARCHAR(500) NOT NULL,
    "action_url" TEXT,
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "in_app_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "preference_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "contact_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "preference_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_definitions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "connector_key" VARCHAR(48) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "category" VARCHAR(32) NOT NULL,
    "auth_type" VARCHAR(20) NOT NULL DEFAULT 'OAUTH2',
    "capabilities_jsonb" JSONB NOT NULL DEFAULT '{}',
    "icon_url" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "integration_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_connections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "integration_id" UUID NOT NULL,
    "external_account_id" VARCHAR(160) NOT NULL,
    "display_label" VARCHAR(160),
    "status" VARCHAR(16) NOT NULL DEFAULT 'CONNECTED',
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "connected_by_user_id" UUID,
    "last_sync_at" TIMESTAMPTZ(3),
    "last_error_code" VARCHAR(64),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_credentials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "access_token_ciphertext" BYTEA,
    "refresh_token_ciphertext" BYTEA,
    "api_secret_ciphertext" BYTEA,
    "kms_key_id" VARCHAR(255) NOT NULL,
    "encryption_version" SMALLINT NOT NULL DEFAULT 1,
    "token_expires_at" TIMESTAMPTZ(3),
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_sync_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "connection_id" UUID NOT NULL,
    "object_type" VARCHAR(48) NOT NULL,
    "direction" VARCHAR(12) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'RUNNING',
    "records_processed" INTEGER NOT NULL DEFAULT 0,
    "records_failed" INTEGER NOT NULL DEFAULT 0,
    "cursor_token" VARCHAR(512),
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(3),

    CONSTRAINT "integration_sync_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_endpoints" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "target_url" TEXT NOT NULL,
    "description" VARCHAR(240),
    "signing_secret_ciphertext" BYTEA NOT NULL,
    "kms_key_id" VARCHAR(255) NOT NULL,
    "subscribed_events" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "consecutive_failures" SMALLINT NOT NULL DEFAULT 0,
    "disabled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "endpoint_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "attempt_number" SMALLINT NOT NULL DEFAULT 1,
    "http_status" SMALLINT,
    "latency_ms" INTEGER,
    "status" VARCHAR(16) NOT NULL,
    "response_excerpt_sanitized" VARCHAR(1024),

    CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id","attempted_at")
) PARTITION BY RANGE ("attempted_at");

-- CreateTable
CREATE TABLE "inbound_webhooks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workflow_id" UUID,
    "source_name" VARCHAR(80) NOT NULL,
    "endpoint_token_hash" TEXT NOT NULL,
    "hmac_header_name" VARCHAR(64),
    "signing_secret_ciphertext" BYTEA,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inbound_webhooks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "api_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "environment" VARCHAR(8) NOT NULL DEFAULT 'LIVE',
    "key_prefix" VARCHAR(20) NOT NULL,
    "key_hash" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "ip_allowlist_cidrs" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_by_user_id" UUID,
    "last_used_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "developer_apps" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "client_id" VARCHAR(80) NOT NULL,
    "client_secret_hash" TEXT NOT NULL,
    "redirect_uris" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "scopes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "developer_apps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "analytics_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID,
    "event_id" UUID,
    "event_name" VARCHAR(64) NOT NULL,
    "entity_type" VARCHAR(32),
    "entity_id" UUID,
    "actor_anon_id" VARCHAR(64),
    "properties_jsonb" JSONB NOT NULL DEFAULT '{}',

    CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateTable
CREATE TABLE "analytics_rollups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID,
    "event_id" UUID,
    "metric_key" VARCHAR(64) NOT NULL,
    "bucket_granularity" VARCHAR(12) NOT NULL DEFAULT 'DAY',
    "bucket_start" TIMESTAMPTZ(3) NOT NULL,
    "dimension_hash" CHAR(32) NOT NULL,
    "dimensions_jsonb" JSONB NOT NULL DEFAULT '{}',
    "metric_value" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "sample_count" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "analytics_rollups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "query_ast_jsonb" JSONB NOT NULL DEFAULT '{}',
    "chart_config_jsonb" JSONB NOT NULL DEFAULT '{}',
    "visibility" VARCHAR(16) NOT NULL DEFAULT 'WORKSPACE',
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "custom_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scheduled_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "report_id" UUID NOT NULL,
    "cron_expr" VARCHAR(64) NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "format" VARCHAR(8) NOT NULL DEFAULT 'CSV',
    "recipient_emails" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_run_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scheduled_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "async_exports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "requested_by_user_id" UUID,
    "output_file_id" UUID,
    "export_type" VARCHAR(32) NOT NULL,
    "format" VARCHAR(8) NOT NULL DEFAULT 'CSV',
    "status" VARCHAR(16) NOT NULL DEFAULT 'QUEUED',
    "row_count" BIGINT,
    "includes_unmasked_pii" BOOLEAN NOT NULL DEFAULT false,
    "filters_jsonb" JSONB NOT NULL DEFAULT '{}',
    "expires_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "async_exports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_retention_policies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "data_class" VARCHAR(48) NOT NULL,
    "retain_days" INTEGER NOT NULL,
    "action" VARCHAR(16) NOT NULL DEFAULT 'ARCHIVE',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_retention_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "legal_holds" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "scope_type" VARCHAR(24) NOT NULL,
    "scope_ref_id" VARCHAR(128),
    "matter_reference" VARCHAR(120) NOT NULL,
    "reason" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_user_id" UUID,
    "released_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "legal_holds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dsr_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "request_type" VARCHAR(16) NOT NULL,
    "subject_email_hash" TEXT NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
    "is_legal_hold_blocked" BOOLEAN NOT NULL DEFAULT false,
    "requested_by_user_id" UUID,
    "proof_file_id" UUID,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dsr_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "occurred_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tenant_id" UUID,
    "actor_user_id" UUID,
    "actor_type" VARCHAR(16) NOT NULL DEFAULT 'USER',
    "impersonation_session_id" UUID,
    "severity" VARCHAR(12) NOT NULL DEFAULT 'INFO',
    "event_category" VARCHAR(48) NOT NULL,
    "target_ref" VARCHAR(200),
    "ip_hash" TEXT,
    "correlation_id" VARCHAR(64),
    "metadata_redacted_jsonb" JSONB NOT NULL DEFAULT '{}',
    "prev_hash" CHAR(64) NOT NULL,
    "entry_hash" CHAR(64) NOT NULL,

    CONSTRAINT "security_audit_logs_pkey" PRIMARY KEY ("id","occurred_at")
) PARTITION BY RANGE ("occurred_at");

-- CreateTable
CREATE TABLE "compliance_evidence_snapshots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "control_id" VARCHAR(32) NOT NULL,
    "result" VARCHAR(12) NOT NULL,
    "artifact_file_id" UUID,
    "summary_jsonb" JSONB NOT NULL DEFAULT '{}',
    "captured_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compliance_evidence_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feature_flags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "flag_key" VARCHAR(128) NOT NULL,
    "description" VARCHAR(255),
    "default_enabled" BOOLEAN NOT NULL DEFAULT false,
    "rollout_pct" SMALLINT NOT NULL DEFAULT 0,
    "target_plan_codes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tenant_overrides_jsonb" JSONB NOT NULL DEFAULT '{}',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "system_settings" (
    "key" VARCHAR(128) NOT NULL,
    "value_jsonb" JSONB NOT NULL DEFAULT '{}',
    "is_secret_ref" BOOLEAN NOT NULL DEFAULT false,
    "description" VARCHAR(255),
    "updated_by_user_id" UUID,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "impersonation_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "admin_user_id" UUID NOT NULL,
    "target_tenant_id" UUID NOT NULL,
    "support_ticket_ref" VARCHAR(64) NOT NULL,
    "reason" VARCHAR(512) NOT NULL,
    "mfa_verified_at" TIMESTAMPTZ(3) NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "ended_at" TIMESTAMPTZ(3),

    CONSTRAINT "impersonation_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "incident_code" VARCHAR(32) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "severity" VARCHAR(8) NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'INVESTIGATING',
    "affected_services" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "owner_user_id" UUID,
    "postmortem_url" TEXT,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ(3),

    CONSTRAINT "incident_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "abuse_takedowns" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "target_tenant_id" UUID NOT NULL,
    "resource_type" VARCHAR(32) NOT NULL,
    "resource_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "action_taken" VARCHAR(32) NOT NULL,
    "actor_user_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "abuse_takedowns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "outbox_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID,
    "event_type" VARCHAR(100) NOT NULL,
    "schema_version" SMALLINT NOT NULL DEFAULT 1,
    "correlation_id" VARCHAR(64),
    "causation_id" UUID,
    "hop_depth" SMALLINT NOT NULL DEFAULT 0,
    "idempotency_key" VARCHAR(160),
    "payload_jsonb" JSONB NOT NULL DEFAULT '{}',
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "attempts" SMALLINT NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "next_attempt_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "outbox_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idempotency_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "scope" VARCHAR(48) NOT NULL,
    "idempotency_key" VARCHAR(160) NOT NULL,
    "request_sha256" CHAR(64) NOT NULL,
    "response_status" SMALLINT,
    "response_body_jsonb" JSONB,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dr_drill_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "drill_date" DATE NOT NULL,
    "environment" VARCHAR(24) NOT NULL DEFAULT 'isolated-dr',
    "rpo_achieved_sec" INTEGER NOT NULL,
    "rto_achieved_sec" INTEGER NOT NULL,
    "is_rls_check_passed" BOOLEAN NOT NULL DEFAULT false,
    "is_smoke_test_passed" BOOLEAN NOT NULL DEFAULT false,
    "report_summary_jsonb" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dr_drill_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_normalized_key" ON "users"("email_normalized");

-- CreateIndex
CREATE UNIQUE INDEX "user_credentials_user_id_key" ON "user_credentials"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_profiles_user_id_key" ON "user_profiles"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_preferences_user_id_key" ON "user_preferences"("user_id");

-- CreateIndex
CREATE INDEX "user_preferences_default_tenant_id_idx" ON "user_preferences"("default_tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_security_settings_user_id_key" ON "user_security_settings"("user_id");

-- CreateIndex
CREATE INDEX "user_identities_user_id_idx" ON "user_identities"("user_id");

-- CreateIndex
CREATE INDEX "user_identities_sso_provider_id_idx" ON "user_identities"("sso_provider_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_identities_provider_provider_subject_key" ON "user_identities"("provider", "provider_subject");

-- CreateIndex
CREATE INDEX "user_mfa_factors_user_id_verified_at_idx" ON "user_mfa_factors"("user_id", "verified_at");

-- CreateIndex
CREATE UNIQUE INDEX "user_recovery_codes_user_id_code_hash_key" ON "user_recovery_codes"("user_id", "code_hash");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_refresh_token_hash_key" ON "auth_sessions"("refresh_token_hash");

-- CreateIndex
CREATE INDEX "auth_sessions_family_id_idx" ON "auth_sessions"("family_id");

-- CreateIndex
CREATE INDEX "auth_sessions_expires_at_idx" ON "auth_sessions"("expires_at");

-- CreateIndex
CREATE INDEX "auth_sessions_active_tenant_id_idx" ON "auth_sessions"("active_tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "account_verification_tokens_token_hash_key" ON "account_verification_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "account_verification_tokens_expires_at_idx" ON "account_verification_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_expires_at_idx" ON "password_reset_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "sso_providers_tenant_id_is_enabled_idx" ON "sso_providers"("tenant_id", "is_enabled");

-- CreateIndex
CREATE UNIQUE INDEX "sso_providers_tenant_id_id_key" ON "sso_providers"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sso_providers_tenant_id_slug_key" ON "sso_providers"("tenant_id", "slug");

-- CreateIndex
CREATE INDEX "auth_audit_logs_tenant_id_occurred_at_idx" ON "auth_audit_logs"("tenant_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "auth_audit_logs_user_id_occurred_at_idx" ON "auth_audit_logs"("user_id", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE INDEX "tenants_status_idx" ON "tenants"("status");

-- CreateIndex
CREATE INDEX "tenant_domains_tenant_id_domain_type_idx" ON "tenant_domains"("tenant_id", "domain_type");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_domains_tenant_id_id_key" ON "tenant_domains"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_entitlements_tenant_id_feature_key_key" ON "tenant_entitlements"("tenant_id", "feature_key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_quota_counters_tenant_id_metric_key_period_start_key" ON "tenant_quota_counters"("tenant_id", "metric_key", "period_start");

-- CreateIndex
CREATE INDEX "tenant_lifecycle_events_tenant_id_occurred_at_idx" ON "tenant_lifecycle_events"("tenant_id", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "organizations_tenant_id_id_key" ON "organizations"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "organizations_tenant_id_slug_key" ON "organizations"("tenant_id", "slug");

-- CreateIndex
CREATE INDEX "departments_tenant_id_parent_department_id_idx" ON "departments"("tenant_id", "parent_department_id");

-- CreateIndex
CREATE INDEX "departments_tenant_id_materialized_path_idx" ON "departments"("tenant_id", "materialized_path");

-- CreateIndex
CREATE UNIQUE INDEX "departments_tenant_id_id_key" ON "departments"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_tenant_id_organization_id_slug_key" ON "departments"("tenant_id", "organization_id", "slug");

-- CreateIndex
CREATE INDEX "workspaces_tenant_id_organization_id_status_idx" ON "workspaces"("tenant_id", "organization_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "workspaces_tenant_id_id_key" ON "workspaces"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "workspaces_tenant_id_slug_key" ON "workspaces"("tenant_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "teams_tenant_id_id_key" ON "teams"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "teams_tenant_id_slug_key" ON "teams"("tenant_id", "slug");

-- CreateIndex
CREATE INDEX "team_memberships_tenant_id_user_id_idx" ON "team_memberships"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "team_memberships_tenant_id_team_id_user_id_key" ON "team_memberships"("tenant_id", "team_id", "user_id");

-- CreateIndex
CREATE INDEX "org_memberships_user_id_status_idx" ON "org_memberships"("user_id", "status");

-- CreateIndex
CREATE INDEX "org_memberships_tenant_id_role_id_idx" ON "org_memberships"("tenant_id", "role_id");

-- CreateIndex
CREATE UNIQUE INDEX "org_memberships_tenant_id_organization_id_user_id_key" ON "org_memberships"("tenant_id", "organization_id", "user_id");

-- CreateIndex
CREATE INDEX "workspace_memberships_tenant_id_user_id_idx" ON "workspace_memberships"("tenant_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "workspace_memberships_tenant_id_workspace_id_user_id_key" ON "workspace_memberships"("tenant_id", "workspace_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "invitations_token_hash_key" ON "invitations"("token_hash");

-- CreateIndex
CREATE INDEX "invitations_tenant_id_status_expires_at_idx" ON "invitations"("tenant_id", "status", "expires_at");

-- CreateIndex
CREATE INDEX "permissions_domain_idx" ON "permissions"("domain");

-- CreateIndex
CREATE INDEX "roles_tenant_id_scope_idx" ON "roles"("tenant_id", "scope");

-- CreateIndex
CREATE INDEX "role_permissions_permission_key_idx" ON "role_permissions"("permission_key");

-- CreateIndex
CREATE INDEX "resource_acls_tenant_id_principal_type_principal_id_resourc_idx" ON "resource_acls"("tenant_id", "principal_type", "principal_id", "resource_type");

-- CreateIndex
CREATE UNIQUE INDEX "resource_acls_tenant_id_resource_type_resource_id_principal_key" ON "resource_acls"("tenant_id", "resource_type", "resource_id", "principal_type", "principal_id");

-- CreateIndex
CREATE INDEX "org_audit_logs_tenant_id_occurred_at_idx" ON "org_audit_logs"("tenant_id", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_tenant_id_id_key" ON "event_categories"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "event_categories_tenant_id_slug_key" ON "event_categories"("tenant_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "venues_tenant_id_id_key" ON "venues"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "venues_tenant_id_workspace_id_slug_key" ON "venues"("tenant_id", "workspace_id", "slug");

-- CreateIndex
CREATE INDEX "events_tenant_id_workspace_id_status_start_at_idx" ON "events"("tenant_id", "workspace_id", "status", "start_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "events_tenant_id_id_key" ON "events"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "event_category_links_tenant_id_category_id_idx" ON "event_category_links"("tenant_id", "category_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_settings_tenant_id_event_id_key" ON "event_settings"("tenant_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_tracks_tenant_id_id_key" ON "event_tracks"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "event_tracks_event_id_slug_key" ON "event_tracks"("event_id", "slug");

-- CreateIndex
CREATE INDEX "event_sessions_tenant_id_event_id_start_at_idx" ON "event_sessions"("tenant_id", "event_id", "start_at");

-- CreateIndex
CREATE UNIQUE INDEX "event_sessions_tenant_id_id_key" ON "event_sessions"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "event_speakers_tenant_id_event_id_is_featured_sort_order_idx" ON "event_speakers"("tenant_id", "event_id", "is_featured" DESC, "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "event_speakers_tenant_id_id_key" ON "event_speakers"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "event_sponsors_tenant_id_event_id_tier_sort_order_idx" ON "event_sponsors"("tenant_id", "event_id", "tier", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "event_collaborators_event_id_user_id_key" ON "event_collaborators"("event_id", "user_id");

-- CreateIndex
CREATE INDEX "event_status_history_tenant_id_event_id_occurred_at_idx" ON "event_status_history"("tenant_id", "event_id", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "forms_tenant_id_workspace_id_status_updated_at_idx" ON "forms"("tenant_id", "workspace_id", "status", "updated_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "forms_tenant_id_id_key" ON "forms"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "form_versions_tenant_id_id_key" ON "form_versions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "form_versions_form_id_version_number_key" ON "form_versions"("form_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "form_sections_tenant_id_id_key" ON "form_sections"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "form_sections_form_id_section_key_key" ON "form_sections"("form_id", "section_key");

-- CreateIndex
CREATE UNIQUE INDEX "form_fields_form_id_field_key_key" ON "form_fields"("form_id", "field_key");

-- CreateIndex
CREATE UNIQUE INDEX "form_logic_rules_form_id_rule_key_key" ON "form_logic_rules"("form_id", "rule_key");

-- CreateIndex
CREATE UNIQUE INDEX "form_field_crm_mappings_form_id_field_key_crm_target_entity_key" ON "form_field_crm_mappings"("form_id", "field_key", "crm_target_entity", "crm_target_field");

-- CreateIndex
CREATE UNIQUE INDEX "form_drafts_resume_token_hash_key" ON "form_drafts"("resume_token_hash");

-- CreateIndex
CREATE INDEX "form_drafts_expires_at_idx" ON "form_drafts"("expires_at");

-- CreateIndex
CREATE INDEX "form_submissions_tenant_id_form_id_created_at_idx" ON "form_submissions"("tenant_id", "form_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "form_submission_answers_submission_id_field_key_row_index_c_key" ON "form_submission_answers"("submission_id", "field_key", "row_index", "created_at");

-- CreateIndex
CREATE INDEX "form_submission_revisions_tenant_id_submission_id_edited_at_idx" ON "form_submission_revisions"("tenant_id", "submission_id", "edited_at" DESC);

-- CreateIndex
CREATE INDEX "file_objects_tenant_id_owner_entity_type_owner_entity_id_idx" ON "file_objects"("tenant_id", "owner_entity_type", "owner_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "file_objects_tenant_id_id_key" ON "file_objects"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "file_objects_bucket_object_key_key" ON "file_objects"("bucket", "object_key");

-- CreateIndex
CREATE UNIQUE INDEX "surveys_tenant_id_id_key" ON "surveys"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "surveys_tenant_id_form_id_key" ON "surveys"("tenant_id", "form_id");

-- CreateIndex
CREATE UNIQUE INDEX "survey_questions_tenant_id_id_key" ON "survey_questions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "survey_questions_survey_id_question_key_key" ON "survey_questions"("survey_id", "question_key");

-- CreateIndex
CREATE INDEX "survey_responses_tenant_id_survey_id_nps_bucket_submitted_a_idx" ON "survey_responses"("tenant_id", "survey_id", "nps_bucket", "submitted_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "survey_responses_survey_id_submission_id_key" ON "survey_responses"("survey_id", "submission_id");

-- CreateIndex
CREATE INDEX "polls_tenant_id_event_id_status_idx" ON "polls"("tenant_id", "event_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "polls_tenant_id_id_key" ON "polls"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "poll_votes_tenant_id_poll_id_option_id_idx" ON "poll_votes"("tenant_id", "poll_id", "option_id");

-- CreateIndex
CREATE UNIQUE INDEX "poll_votes_poll_id_voter_token_hash_option_id_key" ON "poll_votes"("poll_id", "voter_token_hash", "option_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_configs_survey_id_key" ON "quiz_configs"("survey_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_configs_tenant_id_survey_id_key" ON "quiz_configs"("tenant_id", "survey_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_keys_question_id_key" ON "quiz_keys"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_keys_tenant_id_question_id_key" ON "quiz_keys"("tenant_id", "question_id");

-- CreateIndex
CREATE INDEX "quiz_attempts_tenant_id_survey_id_status_idx" ON "quiz_attempts"("tenant_id", "survey_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "quiz_attempts_survey_id_participant_key_attempt_number_key" ON "quiz_attempts"("survey_id", "participant_key", "attempt_number");

-- CreateIndex
CREATE INDEX "ticket_types_tenant_id_event_id_is_active_sort_order_idx" ON "ticket_types"("tenant_id", "event_id", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_types_tenant_id_id_key" ON "ticket_types"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_types_event_id_code_key" ON "ticket_types"("event_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_tenant_id_id_key" ON "promo_codes"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "registration_sessions_session_token_hash_key" ON "registration_sessions"("session_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "registration_sessions_tenant_id_id_key" ON "registration_sessions"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "inventory_holds_tenant_id_ticket_type_id_status_idx" ON "inventory_holds"("tenant_id", "ticket_type_id", "status");

-- CreateIndex
CREATE INDEX "orders_tenant_id_event_id_status_created_at_idx" ON "orders"("tenant_id", "event_id", "status", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "orders_tenant_id_id_key" ON "orders"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "orders_tenant_id_order_number_key" ON "orders"("tenant_id", "order_number");

-- CreateIndex
CREATE INDEX "order_items_tenant_id_order_id_idx" ON "order_items"("tenant_id", "order_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_items_tenant_id_id_key" ON "order_items"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "waitlist_entries_tenant_id_ticket_type_id_status_position_s_idx" ON "waitlist_entries"("tenant_id", "ticket_type_id", "status", "position_seq");

-- CreateIndex
CREATE UNIQUE INDEX "issued_tickets_qr_token_hash_key" ON "issued_tickets"("qr_token_hash");

-- CreateIndex
CREATE INDEX "issued_tickets_tenant_id_event_id_status_idx" ON "issued_tickets"("tenant_id", "event_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "issued_tickets_tenant_id_id_key" ON "issued_tickets"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "issued_tickets_tenant_id_ticket_number_key" ON "issued_tickets"("tenant_id", "ticket_number");

-- CreateIndex
CREATE INDEX "ticket_transfers_tenant_id_issued_ticket_id_transferred_at_idx" ON "ticket_transfers"("tenant_id", "issued_ticket_id", "transferred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ticket_cancellations_issued_ticket_id_key" ON "ticket_cancellations"("issued_ticket_id");

-- CreateIndex
CREATE UNIQUE INDEX "ticket_cancellations_tenant_id_issued_ticket_id_key" ON "ticket_cancellations"("tenant_id", "issued_ticket_id");

-- CreateIndex
CREATE INDEX "event_attendees_tenant_id_event_id_checkin_status_idx" ON "event_attendees"("tenant_id", "event_id", "checkin_status");

-- CreateIndex
CREATE UNIQUE INDEX "event_attendees_tenant_id_id_key" ON "event_attendees"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "attendee_groups_tenant_id_id_key" ON "attendee_groups"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "attendee_groups_event_id_slug_key" ON "attendee_groups"("event_id", "slug");

-- CreateIndex
CREATE INDEX "checkin_logs_tenant_id_event_id_scanned_at_idx" ON "checkin_logs"("tenant_id", "event_id", "scanned_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "checkin_logs_tenant_id_client_scan_id_key" ON "checkin_logs"("tenant_id", "client_scan_id");

-- CreateIndex
CREATE UNIQUE INDEX "session_attendance_logs_session_id_attendee_id_client_scan__key" ON "session_attendance_logs"("session_id", "attendee_id", "client_scan_id");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_device_sessions_device_token_hash_key" ON "checkin_device_sessions"("device_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_device_sessions_tenant_id_id_key" ON "checkin_device_sessions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_sync_batches_tenant_id_id_key" ON "checkin_sync_batches"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "checkin_sync_batches_device_session_id_batch_idempotency_ke_key" ON "checkin_sync_batches"("device_session_id", "batch_idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "push_subscriptions_endpoint_hash_key" ON "push_subscriptions"("endpoint_hash");

-- CreateIndex
CREATE UNIQUE INDEX "event_sites_tenant_id_id_key" ON "event_sites"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "event_sites_tenant_id_event_id_key" ON "event_sites"("tenant_id", "event_id");

-- CreateIndex
CREATE UNIQUE INDEX "site_pages_site_id_path_key" ON "site_pages"("site_id", "path");

-- CreateIndex
CREATE UNIQUE INDEX "site_preview_tokens_token_hash_key" ON "site_preview_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "site_preview_tokens_expires_at_idx" ON "site_preview_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "workflows_tenant_id_workspace_id_status_idx" ON "workflows"("tenant_id", "workspace_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "workflows_tenant_id_id_key" ON "workflows"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_versions_tenant_id_id_key" ON "workflow_versions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_versions_workflow_id_version_number_key" ON "workflow_versions"("workflow_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_actions_workflow_version_id_node_key_key" ON "workflow_actions"("workflow_version_id", "node_key");

-- CreateIndex
CREATE INDEX "workflow_conditions_tenant_id_workflow_version_id_source_no_idx" ON "workflow_conditions"("tenant_id", "workflow_version_id", "source_node_key", "priority");

-- CreateIndex
CREATE INDEX "workflow_runs_tenant_id_workflow_id_status_started_at_idx" ON "workflow_runs"("tenant_id", "workflow_id", "status", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "workflow_runs_tenant_id_id_key" ON "workflow_runs"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_runs_tenant_id_idempotency_key_key" ON "workflow_runs"("tenant_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "workflow_execution_steps_tenant_id_workflow_run_id_started__idx" ON "workflow_execution_steps"("tenant_id", "workflow_run_id", "started_at");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_jobs_bullmq_job_id_key" ON "workflow_jobs"("bullmq_job_id");

-- CreateIndex
CREATE UNIQUE INDEX "workflow_jobs_tenant_id_id_key" ON "workflow_jobs"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "approval_tasks_tenant_id_id_key" ON "approval_tasks"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "approval_decisions_approval_task_id_voter_user_id_key" ON "approval_decisions"("approval_task_id", "voter_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_model_configs_tier_class_model_id_key" ON "ai_model_configs"("tier_class", "model_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_tenant_configs_tenant_id_key" ON "ai_tenant_configs"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_knowledge_bases_tenant_id_id_key" ON "ai_knowledge_bases"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_knowledge_bases_tenant_id_workspace_id_slug_key" ON "ai_knowledge_bases"("tenant_id", "workspace_id", "slug");

-- CreateIndex
CREATE INDEX "ai_kb_documents_tenant_id_kb_id_ingestion_status_idx" ON "ai_kb_documents"("tenant_id", "kb_id", "ingestion_status");

-- CreateIndex
CREATE UNIQUE INDEX "ai_kb_documents_tenant_id_id_key" ON "ai_kb_documents"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "ai_kb_chunks_tenant_id_kb_id_visibility_scope_embedding_mod_idx" ON "ai_kb_chunks"("tenant_id", "kb_id", "visibility_scope", "embedding_model");

-- CreateIndex
CREATE UNIQUE INDEX "ai_kb_chunks_document_id_chunk_index_key" ON "ai_kb_chunks"("document_id", "chunk_index");

-- CreateIndex
CREATE INDEX "ai_conversations_tenant_id_user_id_last_message_at_idx" ON "ai_conversations"("tenant_id", "user_id", "last_message_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ai_conversations_tenant_id_id_key" ON "ai_conversations"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "ai_messages_tenant_id_conversation_id_created_at_idx" ON "ai_messages"("tenant_id", "conversation_id", "created_at");

-- CreateIndex
CREATE INDEX "ai_execution_logs_tenant_id_created_at_idx" ON "ai_execution_logs"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ai_usage_ledger_tenant_id_created_at_idx" ON "ai_usage_ledger"("tenant_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "payment_accounts_tenant_id_id_key" ON "payment_accounts"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_accounts_tenant_id_provider_external_account_id_key" ON "payment_accounts"("tenant_id", "provider", "external_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intents_tenant_id_id_key" ON "payment_intents"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_intents_tenant_id_idempotency_key_key" ON "payment_intents"("tenant_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "payment_attempts_payment_intent_id_attempt_number_key" ON "payment_attempts"("payment_intent_id", "attempt_number");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_tenant_id_id_key" ON "payment_transactions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_provider_provider_txn_id_key" ON "payment_transactions"("provider", "provider_txn_id");

-- CreateIndex
CREATE UNIQUE INDEX "payment_webhook_events_provider_provider_event_id_key" ON "payment_webhook_events"("provider", "provider_event_id");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_tenant_id_id_key" ON "refunds"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "refunds_tenant_id_idempotency_key_key" ON "refunds"("tenant_id", "idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_tenant_id_id_key" ON "ledger_accounts"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_accounts_tenant_id_code_currency_code_key" ON "ledger_accounts"("tenant_id", "code", "currency_code");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_journals_tenant_id_id_key" ON "ledger_journals"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_journals_tenant_id_journal_number_key" ON "ledger_journals"("tenant_id", "journal_number");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_journals_tenant_id_idempotency_key_key" ON "ledger_journals"("tenant_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "ledger_postings_tenant_id_journal_id_idx" ON "ledger_postings"("tenant_id", "journal_id");

-- CreateIndex
CREATE INDEX "ledger_postings_tenant_id_account_id_created_at_idx" ON "ledger_postings"("tenant_id", "account_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "tenant_sequences_tenant_id_series_key_fiscal_year_key" ON "tenant_sequences"("tenant_id", "series_key", "fiscal_year");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_id_key" ON "invoices"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_tenant_id_invoice_number_key" ON "invoices"("tenant_id", "invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "credit_notes_tenant_id_credit_note_number_key" ON "credit_notes"("tenant_id", "credit_note_number");

-- CreateIndex
CREATE UNIQUE INDEX "plans_code_key" ON "plans"("code");

-- CreateIndex
CREATE INDEX "subscriptions_tenant_id_status_idx" ON "subscriptions"("tenant_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "subscriptions_tenant_id_id_key" ON "subscriptions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_items_subscription_id_item_code_key" ON "subscription_items"("subscription_id", "item_code");

-- CreateIndex
CREATE INDEX "usage_meter_events_tenant_id_metric_key_occurred_at_idx" ON "usage_meter_events"("tenant_id", "metric_key", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "usage_meter_events_tenant_id_idempotency_key_occurred_at_key" ON "usage_meter_events"("tenant_id", "idempotency_key", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "billing_invoices_tenant_id_id_key" ON "billing_invoices"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "billing_transactions_provider_provider_txn_id_key" ON "billing_transactions"("provider", "provider_txn_id");

-- CreateIndex
CREATE UNIQUE INDEX "doc_templates_tenant_id_id_key" ON "doc_templates"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "doc_template_versions_tenant_id_id_key" ON "doc_template_versions"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "doc_template_versions_template_id_version_number_key" ON "doc_template_versions"("template_id", "version_number");

-- CreateIndex
CREATE INDEX "idx_generated_docs_source" ON "generated_docs"("tenant_id", "source_entity_type", "source_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "generated_docs_tenant_id_id_key" ON "generated_docs"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_esign_envelopes_status" ON "esign_envelopes"("tenant_id", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "esign_envelopes_tenant_id_id_key" ON "esign_envelopes"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "esign_signers_access_token_hash_key" ON "esign_signers"("access_token_hash");

-- CreateIndex
CREATE INDEX "idx_esign_signers_envelope" ON "esign_signers"("tenant_id", "envelope_id", "routing_order");

-- CreateIndex
CREATE UNIQUE INDEX "esign_signers_tenant_id_id_key" ON "esign_signers"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_esign_audit_envelope_time" ON "esign_audit_events"("tenant_id", "envelope_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "crm_companies_tenant_id_id_key" ON "crm_companies"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "crm_contacts_tenant_id_id_key" ON "crm_contacts"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "crm_segments_tenant_id_id_key" ON "crm_segments"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_consent_records_contact_channel" ON "consent_records"("tenant_id", "contact_id", "channel", "recorded_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "communication_preferences_tenant_id_contact_id_key" ON "communication_preferences"("tenant_id", "contact_id");

-- CreateIndex
CREATE INDEX "idx_campaigns_ws_status" ON "campaigns"("tenant_id", "workspace_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campaigns_tenant_id_id_key" ON "campaigns"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_msg_logs_tenant_campaign" ON "message_logs"("tenant_id", "campaign_id", "status");

-- CreateIndex
CREATE INDEX "idx_msg_logs_contact" ON "message_logs"("tenant_id", "contact_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "suppression_list_tenant_id_channel_address_hash_key" ON "suppression_list"("tenant_id", "channel", "address_hash");

-- CreateIndex
CREATE UNIQUE INDEX "preference_tokens_token_hash_key" ON "preference_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "idx_preference_tokens_ttl" ON "preference_tokens"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "integration_definitions_connector_key_key" ON "integration_definitions"("connector_key");

-- CreateIndex
CREATE UNIQUE INDEX "integration_connections_tenant_id_id_key" ON "integration_connections"("tenant_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "integration_connections_tenant_id_integration_id_external_a_key" ON "integration_connections"("tenant_id", "integration_id", "external_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "integration_credentials_connection_id_key" ON "integration_credentials"("connection_id");

-- CreateIndex
CREATE UNIQUE INDEX "integration_credentials_tenant_id_connection_id_key" ON "integration_credentials"("tenant_id", "connection_id");

-- CreateIndex
CREATE INDEX "idx_integ_sync_conn_time" ON "integration_sync_records"("tenant_id", "connection_id", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "webhook_endpoints_tenant_id_id_key" ON "webhook_endpoints"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_webhook_deliv_endpoint_time" ON "webhook_deliveries"("tenant_id", "endpoint_id", "attempted_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "inbound_webhooks_endpoint_token_hash_key" ON "inbound_webhooks"("endpoint_token_hash");

-- CreateIndex
CREATE UNIQUE INDEX "api_keys_key_prefix_key_hash_key" ON "api_keys"("key_prefix", "key_hash");

-- CreateIndex
CREATE UNIQUE INDEX "developer_apps_client_id_key" ON "developer_apps"("client_id");

-- CreateIndex
CREATE INDEX "idx_analytics_events_tenant_name_time" ON "analytics_events"("tenant_id", "event_name", "occurred_at" DESC);

-- CreateIndex
CREATE INDEX "idx_analytics_rollups_lookup" ON "analytics_rollups"("tenant_id", "event_id", "metric_key", "bucket_start" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "analytics_rollups_tenant_id_metric_key_bucket_granularity_b_key" ON "analytics_rollups"("tenant_id", "metric_key", "bucket_granularity", "bucket_start", "dimension_hash");

-- CreateIndex
CREATE UNIQUE INDEX "custom_reports_tenant_id_id_key" ON "custom_reports"("tenant_id", "id");

-- CreateIndex
CREATE INDEX "idx_async_exports_tenant_status" ON "async_exports"("tenant_id", "status", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "data_retention_policies_tenant_id_data_class_key" ON "data_retention_policies"("tenant_id", "data_class");

-- CreateIndex
CREATE INDEX "idx_dsr_requests_due" ON "dsr_requests"("tenant_id", "status", "due_at");

-- CreateIndex
CREATE INDEX "idx_sec_audit_tenant_time" ON "security_audit_logs"("tenant_id", "occurred_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "feature_flags_flag_key_key" ON "feature_flags"("flag_key");

-- CreateIndex
CREATE INDEX "idx_impersonation_admin_time" ON "impersonation_sessions"("admin_user_id", "started_at" DESC);

-- CreateIndex
CREATE INDEX "idx_impersonation_target" ON "impersonation_sessions"("target_tenant_id", "started_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "incident_records_incident_code_key" ON "incident_records"("incident_code");

-- CreateIndex
CREATE UNIQUE INDEX "outbox_events_event_id_key" ON "outbox_events"("event_id");

-- CreateIndex
CREATE INDEX "idx_idempotency_keys_ttl" ON "idempotency_keys"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "idempotency_keys_tenant_id_scope_idempotency_key_key" ON "idempotency_keys"("tenant_id", "scope", "idempotency_key");

-- AddForeignKey
ALTER TABLE "user_credentials" ADD CONSTRAINT "user_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_profiles" ADD CONSTRAINT "user_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_default_tenant_id_fkey" FOREIGN KEY ("default_tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_default_workspace_id_fkey" FOREIGN KEY ("default_workspace_id") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_security_settings" ADD CONSTRAINT "user_security_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_identities" ADD CONSTRAINT "user_identities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_identities" ADD CONSTRAINT "user_identities_sso_provider_id_fkey" FOREIGN KEY ("sso_provider_id") REFERENCES "sso_providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mfa_factors" ADD CONSTRAINT "user_mfa_factors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_recovery_codes" ADD CONSTRAINT "user_recovery_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_active_tenant_id_fkey" FOREIGN KEY ("active_tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "account_verification_tokens" ADD CONSTRAINT "account_verification_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_reset_tokens" ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sso_providers" ADD CONSTRAINT "sso_providers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_domains" ADD CONSTRAINT "tenant_domains_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_entitlements" ADD CONSTRAINT "tenant_entitlements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_entitlements" ADD CONSTRAINT "tenant_entitlements_feature_key_fkey" FOREIGN KEY ("feature_key") REFERENCES "feature_definitions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_quota_counters" ADD CONSTRAINT "tenant_quota_counters_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tenant_lifecycle_events" ADD CONSTRAINT "tenant_lifecycle_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_tenant_id_organization_id_fkey" FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "organizations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_tenant_id_parent_department_id_fkey" FOREIGN KEY ("tenant_id", "parent_department_id") REFERENCES "departments"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_tenant_id_organization_id_fkey" FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "organizations"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspaces" ADD CONSTRAINT "workspaces_tenant_id_department_id_fkey" FOREIGN KEY ("tenant_id", "department_id") REFERENCES "departments"("tenant_id", "id") ON DELETE SET NULL ("department_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tenant_id_organization_id_fkey" FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "organizations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teams" ADD CONSTRAINT "teams_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE SET NULL ("workspace_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_tenant_id_team_id_fkey" FOREIGN KEY ("tenant_id", "team_id") REFERENCES "teams"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "team_memberships" ADD CONSTRAINT "team_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_memberships" ADD CONSTRAINT "org_memberships_tenant_id_organization_id_fkey" FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "organizations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_memberships" ADD CONSTRAINT "org_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_memberships" ADD CONSTRAINT "org_memberships_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workspace_memberships" ADD CONSTRAINT "workspace_memberships_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_tenant_id_organization_id_fkey" FOREIGN KEY ("tenant_id", "organization_id") REFERENCES "organizations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invitations" ADD CONSTRAINT "invitations_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_key_fkey" FOREIGN KEY ("permission_key") REFERENCES "permissions"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_categories" ADD CONSTRAINT "event_categories_tenant_id_parent_id_fkey" FOREIGN KEY ("tenant_id", "parent_id") REFERENCES "event_categories"("tenant_id", "id") ON DELETE SET NULL ("parent_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venues" ADD CONSTRAINT "venues_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_tenant_id_venue_id_fkey" FOREIGN KEY ("tenant_id", "venue_id") REFERENCES "venues"("tenant_id", "id") ON DELETE SET NULL ("venue_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_tenant_id_registration_form_id_fkey" FOREIGN KEY ("tenant_id", "registration_form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE SET NULL ("registration_form_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "event_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_category_links" ADD CONSTRAINT "event_category_links_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_category_links" ADD CONSTRAINT "event_category_links_tenant_id_category_id_fkey" FOREIGN KEY ("tenant_id", "category_id") REFERENCES "event_categories"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_settings" ADD CONSTRAINT "event_settings_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_tracks" ADD CONSTRAINT "event_tracks_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sessions" ADD CONSTRAINT "event_sessions_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sessions" ADD CONSTRAINT "event_sessions_tenant_id_track_id_fkey" FOREIGN KEY ("tenant_id", "track_id") REFERENCES "event_tracks"("tenant_id", "id") ON DELETE SET NULL ("track_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sessions" ADD CONSTRAINT "event_sessions_tenant_id_venue_id_fkey" FOREIGN KEY ("tenant_id", "venue_id") REFERENCES "venues"("tenant_id", "id") ON DELETE SET NULL ("venue_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_speakers" ADD CONSTRAINT "event_speakers_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_speakers" ADD CONSTRAINT "event_speakers_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE SET NULL ("contact_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_session_speakers" ADD CONSTRAINT "event_session_speakers_tenant_id_session_id_fkey" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "event_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_session_speakers" ADD CONSTRAINT "event_session_speakers_tenant_id_speaker_id_fkey" FOREIGN KEY ("tenant_id", "speaker_id") REFERENCES "event_speakers"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sponsors" ADD CONSTRAINT "event_sponsors_tenant_id_company_id_fkey" FOREIGN KEY ("tenant_id", "company_id") REFERENCES "crm_companies"("tenant_id", "id") ON DELETE SET NULL ("company_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_collaborators" ADD CONSTRAINT "event_collaborators_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_collaborators" ADD CONSTRAINT "event_collaborators_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_collaborators" ADD CONSTRAINT "event_collaborators_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_status_history" ADD CONSTRAINT "event_status_history_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE SET NULL ("event_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "form_themes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "form_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "forms" ADD CONSTRAINT "forms_tenant_id_active_version_id_fkey" FOREIGN KEY ("tenant_id", "active_version_id") REFERENCES "form_versions"("tenant_id", "id") ON DELETE SET NULL ("active_version_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_versions" ADD CONSTRAINT "form_versions_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_sections" ADD CONSTRAINT "form_sections_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_sections" ADD CONSTRAINT "form_sections_tenant_id_parent_section_id_fkey" FOREIGN KEY ("tenant_id", "parent_section_id") REFERENCES "form_sections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fields" ADD CONSTRAINT "form_fields_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_fields" ADD CONSTRAINT "form_fields_tenant_id_section_id_fkey" FOREIGN KEY ("tenant_id", "section_id") REFERENCES "form_sections"("tenant_id", "id") ON DELETE SET NULL ("section_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_logic_rules" ADD CONSTRAINT "form_logic_rules_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_field_crm_mappings" ADD CONSTRAINT "form_field_crm_mappings_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_drafts" ADD CONSTRAINT "form_drafts_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "form_drafts" ADD CONSTRAINT "form_drafts_tenant_id_form_version_id_fkey" FOREIGN KEY ("tenant_id", "form_version_id") REFERENCES "form_versions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE SET NULL ("event_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_questions" ADD CONSTRAINT "survey_questions_tenant_id_survey_id_fkey" FOREIGN KEY ("tenant_id", "survey_id") REFERENCES "surveys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_responses" ADD CONSTRAINT "survey_responses_tenant_id_survey_id_fkey" FOREIGN KEY ("tenant_id", "survey_id") REFERENCES "surveys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_responses" ADD CONSTRAINT "survey_responses_tenant_id_event_session_id_fkey" FOREIGN KEY ("tenant_id", "event_session_id") REFERENCES "event_sessions"("tenant_id", "id") ON DELETE SET NULL ("event_session_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "polls" ADD CONSTRAINT "polls_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "polls" ADD CONSTRAINT "polls_tenant_id_session_id_fkey" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "event_sessions"("tenant_id", "id") ON DELETE SET NULL ("session_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "poll_votes" ADD CONSTRAINT "poll_votes_tenant_id_poll_id_fkey" FOREIGN KEY ("tenant_id", "poll_id") REFERENCES "polls"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_configs" ADD CONSTRAINT "quiz_configs_tenant_id_survey_id_fkey" FOREIGN KEY ("tenant_id", "survey_id") REFERENCES "surveys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_keys" ADD CONSTRAINT "quiz_keys_tenant_id_survey_id_fkey" FOREIGN KEY ("tenant_id", "survey_id") REFERENCES "surveys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_keys" ADD CONSTRAINT "quiz_keys_tenant_id_question_id_fkey" FOREIGN KEY ("tenant_id", "question_id") REFERENCES "survey_questions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_tenant_id_survey_id_fkey" FOREIGN KEY ("tenant_id", "survey_id") REFERENCES "surveys"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_types" ADD CONSTRAINT "ticket_types_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "promo_codes" ADD CONSTRAINT "promo_codes_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_sessions" ADD CONSTRAINT "registration_sessions_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registration_sessions" ADD CONSTRAINT "registration_sessions_tenant_id_promo_code_id_fkey" FOREIGN KEY ("tenant_id", "promo_code_id") REFERENCES "promo_codes"("tenant_id", "id") ON DELETE SET NULL ("promo_code_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_tenant_id_registration_session_id_fkey" FOREIGN KEY ("tenant_id", "registration_session_id") REFERENCES "registration_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_tenant_id_ticket_type_id_fkey" FOREIGN KEY ("tenant_id", "ticket_type_id") REFERENCES "ticket_types"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inventory_holds" ADD CONSTRAINT "inventory_holds_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE SET NULL ("order_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_registration_session_id_fkey" FOREIGN KEY ("tenant_id", "registration_session_id") REFERENCES "registration_sessions"("tenant_id", "id") ON DELETE SET NULL ("registration_session_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_buyer_contact_id_fkey" FOREIGN KEY ("tenant_id", "buyer_contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE SET NULL ("buyer_contact_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tenant_id_promo_code_id_fkey" FOREIGN KEY ("tenant_id", "promo_code_id") REFERENCES "promo_codes"("tenant_id", "id") ON DELETE SET NULL ("promo_code_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_tenant_id_ticket_type_id_fkey" FOREIGN KEY ("tenant_id", "ticket_type_id") REFERENCES "ticket_types"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_tenant_id_ticket_type_id_fkey" FOREIGN KEY ("tenant_id", "ticket_type_id") REFERENCES "ticket_types"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issued_tickets" ADD CONSTRAINT "issued_tickets_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issued_tickets" ADD CONSTRAINT "issued_tickets_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issued_tickets" ADD CONSTRAINT "issued_tickets_tenant_id_order_item_id_fkey" FOREIGN KEY ("tenant_id", "order_item_id") REFERENCES "order_items"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issued_tickets" ADD CONSTRAINT "issued_tickets_tenant_id_ticket_type_id_fkey" FOREIGN KEY ("tenant_id", "ticket_type_id") REFERENCES "ticket_types"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issued_tickets" ADD CONSTRAINT "issued_tickets_tenant_id_attendee_id_fkey" FOREIGN KEY ("tenant_id", "attendee_id") REFERENCES "event_attendees"("tenant_id", "id") ON DELETE SET NULL ("attendee_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_transfers" ADD CONSTRAINT "ticket_transfers_tenant_id_issued_ticket_id_fkey" FOREIGN KEY ("tenant_id", "issued_ticket_id") REFERENCES "issued_tickets"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_cancellations" ADD CONSTRAINT "ticket_cancellations_tenant_id_issued_ticket_id_fkey" FOREIGN KEY ("tenant_id", "issued_ticket_id") REFERENCES "issued_tickets"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_cancellations" ADD CONSTRAINT "ticket_cancellations_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ticket_cancellations" ADD CONSTRAINT "ticket_cancellations_tenant_id_refund_id_fkey" FOREIGN KEY ("tenant_id", "refund_id") REFERENCES "refunds"("tenant_id", "id") ON DELETE SET NULL ("refund_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE SET NULL ("contact_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE SET NULL ("order_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_attendees" ADD CONSTRAINT "event_attendees_tenant_id_issued_ticket_id_fkey" FOREIGN KEY ("tenant_id", "issued_ticket_id") REFERENCES "issued_tickets"("tenant_id", "id") ON DELETE SET NULL ("issued_ticket_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendee_groups" ADD CONSTRAINT "attendee_groups_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendee_group_members" ADD CONSTRAINT "attendee_group_members_tenant_id_group_id_fkey" FOREIGN KEY ("tenant_id", "group_id") REFERENCES "attendee_groups"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendee_group_members" ADD CONSTRAINT "attendee_group_members_tenant_id_attendee_id_fkey" FOREIGN KEY ("tenant_id", "attendee_id") REFERENCES "event_attendees"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "badge_templates" ADD CONSTRAINT "badge_templates_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_logs" ADD CONSTRAINT "checkin_logs_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_logs" ADD CONSTRAINT "checkin_logs_tenant_id_device_session_id_fkey" FOREIGN KEY ("tenant_id", "device_session_id") REFERENCES "checkin_device_sessions"("tenant_id", "id") ON DELETE SET NULL ("device_session_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_attendance_logs" ADD CONSTRAINT "session_attendance_logs_tenant_id_session_id_fkey" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "event_sessions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_attendance_logs" ADD CONSTRAINT "session_attendance_logs_tenant_id_attendee_id_fkey" FOREIGN KEY ("tenant_id", "attendee_id") REFERENCES "event_attendees"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_attendance_logs" ADD CONSTRAINT "session_attendance_logs_tenant_id_issued_ticket_id_fkey" FOREIGN KEY ("tenant_id", "issued_ticket_id") REFERENCES "issued_tickets"("tenant_id", "id") ON DELETE SET NULL ("issued_ticket_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_device_sessions" ADD CONSTRAINT "checkin_device_sessions_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_sync_batches" ADD CONSTRAINT "checkin_sync_batches_tenant_id_device_session_id_fkey" FOREIGN KEY ("tenant_id", "device_session_id") REFERENCES "checkin_device_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_conflicts" ADD CONSTRAINT "checkin_conflicts_tenant_id_issued_ticket_id_fkey" FOREIGN KEY ("tenant_id", "issued_ticket_id") REFERENCES "issued_tickets"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checkin_conflicts" ADD CONSTRAINT "checkin_conflicts_tenant_id_sync_batch_id_fkey" FOREIGN KEY ("tenant_id", "sync_batch_id") REFERENCES "checkin_sync_batches"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendee_bookmarks" ADD CONSTRAINT "attendee_bookmarks_tenant_id_attendee_id_fkey" FOREIGN KEY ("tenant_id", "attendee_id") REFERENCES "event_attendees"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendee_bookmarks" ADD CONSTRAINT "attendee_bookmarks_tenant_id_session_id_fkey" FOREIGN KEY ("tenant_id", "session_id") REFERENCES "event_sessions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sites" ADD CONSTRAINT "event_sites_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sites" ADD CONSTRAINT "event_sites_theme_id_fkey" FOREIGN KEY ("theme_id") REFERENCES "site_themes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_sites" ADD CONSTRAINT "event_sites_tenant_id_custom_domain_id_fkey" FOREIGN KEY ("tenant_id", "custom_domain_id") REFERENCES "tenant_domains"("tenant_id", "id") ON DELETE SET NULL ("custom_domain_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_tenant_id_site_id_fkey" FOREIGN KEY ("tenant_id", "site_id") REFERENCES "event_sites"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_preview_tokens" ADD CONSTRAINT "site_preview_tokens_tenant_id_site_id_fkey" FOREIGN KEY ("tenant_id", "site_id") REFERENCES "event_sites"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_tenant_id_workspace_id_fkey" FOREIGN KEY ("tenant_id", "workspace_id") REFERENCES "workspaces"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflows" ADD CONSTRAINT "workflows_tenant_id_active_version_id_fkey" FOREIGN KEY ("tenant_id", "active_version_id") REFERENCES "workflow_versions"("tenant_id", "id") ON DELETE SET NULL ("active_version_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_versions" ADD CONSTRAINT "workflow_versions_tenant_id_workflow_id_fkey" FOREIGN KEY ("tenant_id", "workflow_id") REFERENCES "workflows"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_triggers" ADD CONSTRAINT "workflow_triggers_tenant_id_workflow_id_fkey" FOREIGN KEY ("tenant_id", "workflow_id") REFERENCES "workflows"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_triggers" ADD CONSTRAINT "workflow_triggers_tenant_id_workflow_version_id_fkey" FOREIGN KEY ("tenant_id", "workflow_version_id") REFERENCES "workflow_versions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_actions" ADD CONSTRAINT "workflow_actions_tenant_id_workflow_version_id_fkey" FOREIGN KEY ("tenant_id", "workflow_version_id") REFERENCES "workflow_versions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_conditions" ADD CONSTRAINT "workflow_conditions_tenant_id_workflow_version_id_fkey" FOREIGN KEY ("tenant_id", "workflow_version_id") REFERENCES "workflow_versions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_tenant_id_workflow_id_fkey" FOREIGN KEY ("tenant_id", "workflow_id") REFERENCES "workflows"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_tenant_id_workflow_version_id_fkey" FOREIGN KEY ("tenant_id", "workflow_version_id") REFERENCES "workflow_versions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_jobs" ADD CONSTRAINT "workflow_jobs_tenant_id_workflow_run_id_fkey" FOREIGN KEY ("tenant_id", "workflow_run_id") REFERENCES "workflow_runs"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_dlq_entries" ADD CONSTRAINT "workflow_dlq_entries_tenant_id_workflow_run_id_fkey" FOREIGN KEY ("tenant_id", "workflow_run_id") REFERENCES "workflow_runs"("tenant_id", "id") ON DELETE SET NULL ("workflow_run_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workflow_dlq_entries" ADD CONSTRAINT "workflow_dlq_entries_tenant_id_workflow_job_id_fkey" FOREIGN KEY ("tenant_id", "workflow_job_id") REFERENCES "workflow_jobs"("tenant_id", "id") ON DELETE SET NULL ("workflow_job_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_tasks" ADD CONSTRAINT "approval_tasks_tenant_id_workflow_run_id_fkey" FOREIGN KEY ("tenant_id", "workflow_run_id") REFERENCES "workflow_runs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_decisions" ADD CONSTRAINT "approval_decisions_tenant_id_approval_task_id_fkey" FOREIGN KEY ("tenant_id", "approval_task_id") REFERENCES "approval_tasks"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_model_configs" ADD CONSTRAINT "ai_model_configs_provider_config_id_fkey" FOREIGN KEY ("provider_config_id") REFERENCES "ai_provider_configs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_assistant_definitions" ADD CONSTRAINT "ai_assistant_definitions_default_model_config_id_fkey" FOREIGN KEY ("default_model_config_id") REFERENCES "ai_model_configs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_prompt_versions" ADD CONSTRAINT "ai_prompt_versions_assistant_id_fkey" FOREIGN KEY ("assistant_id") REFERENCES "ai_assistant_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_tenant_configs" ADD CONSTRAINT "ai_tenant_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_knowledge_bases" ADD CONSTRAINT "ai_knowledge_bases_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE SET NULL ("event_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_kb_documents" ADD CONSTRAINT "ai_kb_documents_tenant_id_kb_id_fkey" FOREIGN KEY ("tenant_id", "kb_id") REFERENCES "ai_knowledge_bases"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_kb_documents" ADD CONSTRAINT "ai_kb_documents_tenant_id_source_file_id_fkey" FOREIGN KEY ("tenant_id", "source_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE SET NULL ("source_file_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_kb_chunks" ADD CONSTRAINT "ai_kb_chunks_tenant_id_kb_id_fkey" FOREIGN KEY ("tenant_id", "kb_id") REFERENCES "ai_knowledge_bases"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_kb_chunks" ADD CONSTRAINT "ai_kb_chunks_tenant_id_document_id_fkey" FOREIGN KEY ("tenant_id", "document_id") REFERENCES "ai_kb_documents"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_assistant_id_fkey" FOREIGN KEY ("assistant_id") REFERENCES "ai_assistant_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_conversations" ADD CONSTRAINT "ai_conversations_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE SET NULL ("event_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_messages" ADD CONSTRAINT "ai_messages_tenant_id_conversation_id_fkey" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "ai_conversations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_eval_runs" ADD CONSTRAINT "ai_eval_runs_prompt_version_id_fkey" FOREIGN KEY ("prompt_version_id") REFERENCES "ai_prompt_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_eval_runs" ADD CONSTRAINT "ai_eval_runs_model_config_id_fkey" FOREIGN KEY ("model_config_id") REFERENCES "ai_model_configs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_form_optimization_reports" ADD CONSTRAINT "ai_form_optimization_reports_tenant_id_form_id_fkey" FOREIGN KEY ("tenant_id", "form_id") REFERENCES "forms"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_support_escalations" ADD CONSTRAINT "ai_support_escalations_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_support_escalations" ADD CONSTRAINT "ai_support_escalations_tenant_id_conversation_id_fkey" FOREIGN KEY ("tenant_id", "conversation_id") REFERENCES "ai_conversations"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_business_insights" ADD CONSTRAINT "ai_business_insights_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ai_content_drafts" ADD CONSTRAINT "ai_content_drafts_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_tenant_id_subscription_id_fkey" FOREIGN KEY ("tenant_id", "subscription_id") REFERENCES "subscriptions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_intents" ADD CONSTRAINT "payment_intents_tenant_id_payment_account_id_fkey" FOREIGN KEY ("tenant_id", "payment_account_id") REFERENCES "payment_accounts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_attempts" ADD CONSTRAINT "payment_attempts_tenant_id_payment_intent_id_fkey" FOREIGN KEY ("tenant_id", "payment_intent_id") REFERENCES "payment_intents"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_payment_intent_id_fkey" FOREIGN KEY ("tenant_id", "payment_intent_id") REFERENCES "payment_intents"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_tenant_id_payment_transaction_id_fkey" FOREIGN KEY ("tenant_id", "payment_transaction_id") REFERENCES "payment_transactions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_journals" ADD CONSTRAINT "ledger_journals_tenant_id_reversal_of_journal_id_fkey" FOREIGN KEY ("tenant_id", "reversal_of_journal_id") REFERENCES "ledger_journals"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_postings" ADD CONSTRAINT "ledger_postings_tenant_id_journal_id_fkey" FOREIGN KEY ("tenant_id", "journal_id") REFERENCES "ledger_journals"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_postings" ADD CONSTRAINT "ledger_postings_tenant_id_account_id_fkey" FOREIGN KEY ("tenant_id", "account_id") REFERENCES "ledger_accounts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_journal_id_fkey" FOREIGN KEY ("tenant_id", "journal_id") REFERENCES "ledger_journals"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenant_id_pdf_file_id_fkey" FOREIGN KEY ("tenant_id", "pdf_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_tenant_id_invoice_id_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_tenant_id_refund_id_fkey" FOREIGN KEY ("tenant_id", "refund_id") REFERENCES "refunds"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "credit_notes" ADD CONSTRAINT "credit_notes_tenant_id_pdf_file_id_fkey" FOREIGN KEY ("tenant_id", "pdf_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_records" ADD CONSTRAINT "tax_records_tenant_id_order_id_fkey" FOREIGN KEY ("tenant_id", "order_id") REFERENCES "orders"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tax_records" ADD CONSTRAINT "tax_records_tenant_id_invoice_id_fkey" FOREIGN KEY ("tenant_id", "invoice_id") REFERENCES "invoices"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliation_runs" ADD CONSTRAINT "reconciliation_runs_tenant_id_payment_account_id_fkey" FOREIGN KEY ("tenant_id", "payment_account_id") REFERENCES "payment_accounts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_items" ADD CONSTRAINT "subscription_items_tenant_id_subscription_id_fkey" FOREIGN KEY ("tenant_id", "subscription_id") REFERENCES "subscriptions"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_invoices" ADD CONSTRAINT "billing_invoices_tenant_id_subscription_id_fkey" FOREIGN KEY ("tenant_id", "subscription_id") REFERENCES "subscriptions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "billing_transactions" ADD CONSTRAINT "billing_transactions_tenant_id_billing_invoice_id_fkey" FOREIGN KEY ("tenant_id", "billing_invoice_id") REFERENCES "billing_invoices"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dunning_attempts" ADD CONSTRAINT "dunning_attempts_tenant_id_billing_invoice_id_fkey" FOREIGN KEY ("tenant_id", "billing_invoice_id") REFERENCES "billing_invoices"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doc_templates" ADD CONSTRAINT "doc_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "doc_template_versions" ADD CONSTRAINT "doc_template_versions_tenant_id_template_id_fkey" FOREIGN KEY ("tenant_id", "template_id") REFERENCES "doc_templates"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generated_docs" ADD CONSTRAINT "generated_docs_tenant_id_template_version_id_fkey" FOREIGN KEY ("tenant_id", "template_version_id") REFERENCES "doc_template_versions"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "generated_docs" ADD CONSTRAINT "generated_docs_tenant_id_file_id_fkey" FOREIGN KEY ("tenant_id", "file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_envelopes" ADD CONSTRAINT "esign_envelopes_tenant_id_document_id_fkey" FOREIGN KEY ("tenant_id", "document_id") REFERENCES "generated_docs"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_envelopes" ADD CONSTRAINT "esign_envelopes_tenant_id_sealed_file_id_fkey" FOREIGN KEY ("tenant_id", "sealed_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_signers" ADD CONSTRAINT "esign_signers_tenant_id_envelope_id_fkey" FOREIGN KEY ("tenant_id", "envelope_id") REFERENCES "esign_envelopes"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_signers" ADD CONSTRAINT "esign_signers_tenant_id_signature_file_id_fkey" FOREIGN KEY ("tenant_id", "signature_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE SET NULL ("signature_file_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_audit_events" ADD CONSTRAINT "esign_audit_events_tenant_id_envelope_id_fkey" FOREIGN KEY ("tenant_id", "envelope_id") REFERENCES "esign_envelopes"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "esign_audit_events" ADD CONSTRAINT "esign_audit_events_tenant_id_signer_id_fkey" FOREIGN KEY ("tenant_id", "signer_id") REFERENCES "esign_signers"("tenant_id", "id") ON DELETE SET NULL ("signer_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_companies" ADD CONSTRAINT "crm_companies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_contacts" ADD CONSTRAINT "crm_contacts_tenant_id_company_id_fkey" FOREIGN KEY ("tenant_id", "company_id") REFERENCES "crm_companies"("tenant_id", "id") ON DELETE SET NULL ("company_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "crm_segments" ADD CONSTRAINT "crm_segments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "consent_records" ADD CONSTRAINT "consent_records_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_preferences" ADD CONSTRAINT "communication_preferences_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sender_domains" ADD CONSTRAINT "sender_domains_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "message_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_id_segment_id_fkey" FOREIGN KEY ("tenant_id", "segment_id") REFERENCES "crm_segments"("tenant_id", "id") ON DELETE SET NULL ("segment_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_id_event_id_fkey" FOREIGN KEY ("tenant_id", "event_id") REFERENCES "events"("tenant_id", "id") ON DELETE SET NULL ("event_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suppression_list" ADD CONSTRAINT "suppression_list_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "in_app_notifications" ADD CONSTRAINT "in_app_notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "in_app_notifications" ADD CONSTRAINT "in_app_notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "preference_tokens" ADD CONSTRAINT "preference_tokens_tenant_id_contact_id_fkey" FOREIGN KEY ("tenant_id", "contact_id") REFERENCES "crm_contacts"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_connections" ADD CONSTRAINT "integration_connections_integration_id_fkey" FOREIGN KEY ("integration_id") REFERENCES "integration_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_credentials" ADD CONSTRAINT "integration_credentials_tenant_id_connection_id_fkey" FOREIGN KEY ("tenant_id", "connection_id") REFERENCES "integration_connections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_sync_records" ADD CONSTRAINT "integration_sync_records_tenant_id_connection_id_fkey" FOREIGN KEY ("tenant_id", "connection_id") REFERENCES "integration_connections"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "webhook_endpoints" ADD CONSTRAINT "webhook_endpoints_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_webhooks" ADD CONSTRAINT "inbound_webhooks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inbound_webhooks" ADD CONSTRAINT "inbound_webhooks_tenant_id_workflow_id_fkey" FOREIGN KEY ("tenant_id", "workflow_id") REFERENCES "workflows"("tenant_id", "id") ON DELETE SET NULL ("workflow_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "developer_apps" ADD CONSTRAINT "developer_apps_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "analytics_rollups" ADD CONSTRAINT "analytics_rollups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_reports" ADD CONSTRAINT "custom_reports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "scheduled_reports" ADD CONSTRAINT "scheduled_reports_tenant_id_report_id_fkey" FOREIGN KEY ("tenant_id", "report_id") REFERENCES "custom_reports"("tenant_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "async_exports" ADD CONSTRAINT "async_exports_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "async_exports" ADD CONSTRAINT "async_exports_tenant_id_output_file_id_fkey" FOREIGN KEY ("tenant_id", "output_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE SET NULL ("output_file_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_retention_policies" ADD CONSTRAINT "data_retention_policies_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "legal_holds" ADD CONSTRAINT "legal_holds_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dsr_requests" ADD CONSTRAINT "dsr_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dsr_requests" ADD CONSTRAINT "dsr_requests_tenant_id_proof_file_id_fkey" FOREIGN KEY ("tenant_id", "proof_file_id") REFERENCES "file_objects"("tenant_id", "id") ON DELETE SET NULL ("proof_file_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "impersonation_sessions" ADD CONSTRAINT "impersonation_sessions_target_tenant_id_fkey" FOREIGN KEY ("target_tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "abuse_takedowns" ADD CONSTRAINT "abuse_takedowns_target_tenant_id_fkey" FOREIGN KEY ("target_tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Initialize monthly partitions (current - 1m .. current + 3m + DEFAULT)
SELECT public.fn_ensure_monthly_partitions('auth_audit_logs', 1, 3);
SELECT public.fn_ensure_monthly_partitions('org_audit_logs', 1, 3);
SELECT public.fn_ensure_monthly_partitions('security_audit_logs', 1, 3);
SELECT public.fn_ensure_monthly_partitions('form_submissions', 1, 3);
SELECT public.fn_ensure_monthly_partitions('form_submission_answers', 1, 3);
SELECT public.fn_ensure_monthly_partitions('workflow_execution_steps', 1, 3);
SELECT public.fn_ensure_monthly_partitions('ai_execution_logs', 1, 3);
SELECT public.fn_ensure_monthly_partitions('ai_usage_ledger', 1, 3);
SELECT public.fn_ensure_monthly_partitions('usage_meter_events', 1, 3);
SELECT public.fn_ensure_monthly_partitions('message_logs', 1, 3);
SELECT public.fn_ensure_monthly_partitions('webhook_deliveries', 1, 3);
SELECT public.fn_ensure_monthly_partitions('analytics_events', 1, 3);
