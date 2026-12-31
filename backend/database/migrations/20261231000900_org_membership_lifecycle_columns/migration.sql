-- ==============================================================================
-- Migration 0009: Organization Membership Lifecycle Columns (PROMPT 036)
-- Additive, non-destructive lifecycle timestamps and reason metadata on
-- public.org_memberships to preserve complete membership history.
-- ==============================================================================

ALTER TABLE "org_memberships"
  ADD COLUMN IF NOT EXISTS "invited_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "suspended_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "removed_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "last_active_at" TIMESTAMPTZ(3),
  ADD COLUMN IF NOT EXISTS "status_reason" VARCHAR(512);
