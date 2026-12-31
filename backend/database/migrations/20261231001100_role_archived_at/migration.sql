-- ==============================================================================
-- Migration 0011: Custom Role Archival Support (PROMPT 038)
-- Additive, non-destructive archived_at column on public.roles so custom roles
-- can be safely archived without breaking historical audit references.
-- ==============================================================================

ALTER TABLE "roles"
  ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMPTZ(3);
