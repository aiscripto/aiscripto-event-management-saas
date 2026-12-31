-- ==============================================================================
-- Migration 0007: Organization Profile Fields (PROMPT 034)
-- Additive, non-destructive columns on public.organizations for organization
-- creation and profile management (type, industry, size, description, contact, logo).
-- ==============================================================================

ALTER TABLE "organizations"
  ADD COLUMN IF NOT EXISTS "organization_type" VARCHAR(48),
  ADD COLUMN IF NOT EXISTS "industry" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "organization_size" VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "contact_email" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "contact_phone" VARCHAR(40),
  ADD COLUMN IF NOT EXISTS "logo_url" TEXT;
