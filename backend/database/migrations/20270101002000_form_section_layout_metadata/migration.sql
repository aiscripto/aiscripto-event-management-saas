-- PROMPT 055: Form Layout, Sections and Page Management
-- Adds description and layout_jsonb to form_sections for multi-page and section layout persistence.

ALTER TABLE "form_sections"
  ADD COLUMN IF NOT EXISTS "description" VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS "layout_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb;
