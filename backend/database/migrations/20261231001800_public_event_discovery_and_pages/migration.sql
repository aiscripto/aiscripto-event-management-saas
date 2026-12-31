-- PROMPT 048: Public Event Pages & Event Discovery

ALTER TABLE "event_settings"
  ADD COLUMN IF NOT EXISTS "public_page_config_jsonb" JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Partial index for fast public event discovery queries
CREATE INDEX IF NOT EXISTS "idx_events_public_discovery"
  ON "events" ("status", "visibility", "start_at", "published_at")
  WHERE "deleted_at" IS NULL AND "visibility" = 'PUBLIC';

-- SECURITY DEFINER lookup for a single public/unlisted published event across tenants
CREATE OR REPLACE FUNCTION public.fn_lookup_public_event(
  p_org_slug CITEXT,
  p_event_slug CITEXT
)
RETURNS TABLE (
  event_id UUID,
  tenant_id UUID,
  organization_name VARCHAR(200),
  organization_slug TEXT,
  event_slug TEXT,
  title VARCHAR(200),
  subtitle VARCHAR(300),
  summary TEXT,
  description_html TEXT,
  event_type VARCHAR(32),
  event_format VARCHAR(16),
  status VARCHAR(24),
  visibility VARCHAR(16),
  registration_status VARCHAR(24),
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  timezone VARCHAR(64),
  reg_open_at TIMESTAMPTZ,
  reg_close_at TIMESTAMPTZ,
  capacity INTEGER,
  reserved_capacity INTEGER,
  occupied_capacity INTEGER,
  allow_waitlist BOOLEAN,
  banner_file_id UUID,
  branding_jsonb JSONB,
  organizer_meta_jsonb JSONB,
  location_details_jsonb JSONB,
  tags TEXT[],
  published_at TIMESTAMPTZ,
  venue_name VARCHAR(160),
  venue_address_jsonb JSONB,
  venue_accessibility_notes TEXT,
  public_page_config_jsonb JSONB,
  registration_enabled BOOLEAN
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    e."id" AS event_id,
    e."tenant_id",
    o."name" AS organization_name,
    o."slug"::text AS organization_slug,
    e."slug"::text AS event_slug,
    e."title",
    e."subtitle",
    e."summary",
    e."description_html",
    e."event_type",
    e."event_format",
    e."status",
    e."visibility",
    e."registration_status",
    e."start_at",
    e."end_at",
    e."timezone",
    e."reg_open_at",
    e."reg_close_at",
    e."capacity",
    e."reserved_capacity",
    e."occupied_capacity",
    COALESCE(es."allow_waitlist", true) AS allow_waitlist,
    e."banner_file_id",
    e."branding_jsonb",
    e."organizer_meta_jsonb",
    e."location_details_jsonb",
    e."tags",
    e."published_at",
    v."name" AS venue_name,
    v."address_jsonb" AS venue_address_jsonb,
    v."accessibility_notes" AS venue_accessibility_notes,
    COALESCE(es."public_page_config_jsonb", '{}'::jsonb) AS public_page_config_jsonb,
    COALESCE((es."registration_config_jsonb"->>'enabled')::boolean, true) AS registration_enabled
  FROM "events" e
  JOIN "tenants" t ON t."id" = e."tenant_id"
  JOIN "organizations" o ON o."tenant_id" = e."tenant_id"
  LEFT JOIN "event_settings" es ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
  LEFT JOIN "venues" v ON v."tenant_id" = e."tenant_id" AND v."id" = e."venue_id"
  WHERE o."slug" = p_org_slug
    AND e."slug" = p_event_slug
    AND t."status" IN ('ACTIVE', 'TRIAL')
    AND e."deleted_at" IS NULL
    AND e."status" IN ('PUBLISHED', 'ONGOING', 'COMPLETED')
    AND e."visibility" IN ('PUBLIC', 'UNLISTED')
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.fn_lookup_public_event(CITEXT, CITEXT) TO app_runtime;

-- SECURITY DEFINER public discovery listing (only visibility = 'PUBLIC' and active/trial tenants)
CREATE OR REPLACE FUNCTION public.fn_discover_public_events(
  p_q TEXT DEFAULT NULL,
  p_event_format VARCHAR(16) DEFAULT NULL,
  p_event_type VARCHAR(32) DEFAULT NULL,
  p_city TEXT DEFAULT NULL,
  p_upcoming_only BOOLEAN DEFAULT FALSE,
  p_date_from TIMESTAMPTZ DEFAULT NULL,
  p_date_to TIMESTAMPTZ DEFAULT NULL,
  p_sort VARCHAR(24) DEFAULT 'START_ASC',
  p_limit INTEGER DEFAULT 24,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  event_id UUID,
  organization_name VARCHAR(200),
  organization_slug TEXT,
  event_slug TEXT,
  title VARCHAR(200),
  subtitle VARCHAR(300),
  summary TEXT,
  event_type VARCHAR(32),
  event_format VARCHAR(16),
  status VARCHAR(24),
  registration_status VARCHAR(24),
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  timezone VARCHAR(64),
  reg_open_at TIMESTAMPTZ,
  reg_close_at TIMESTAMPTZ,
  capacity INTEGER,
  reserved_capacity INTEGER,
  occupied_capacity INTEGER,
  allow_waitlist BOOLEAN,
  banner_file_id UUID,
  branding_jsonb JSONB,
  tags TEXT[],
  published_at TIMESTAMPTZ,
  city TEXT,
  country TEXT,
  total_count BIGINT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  WITH filtered AS (
    SELECT
      e."id" AS event_id,
      o."name" AS organization_name,
      o."slug"::text AS organization_slug,
      e."slug"::text AS event_slug,
      e."title",
      e."subtitle",
      e."summary",
      e."event_type",
      e."event_format",
      e."status",
      e."registration_status",
      e."start_at",
      e."end_at",
      e."timezone",
      e."reg_open_at",
      e."reg_close_at",
      e."capacity",
      e."reserved_capacity",
      e."occupied_capacity",
      COALESCE(es."allow_waitlist", true) AS allow_waitlist,
      e."banner_file_id",
      e."branding_jsonb",
      e."tags",
      e."published_at",
      COALESCE(v."address_jsonb"->>'city', e."location_details_jsonb"->>'city')::text AS city,
      COALESCE(v."address_jsonb"->>'country', e."location_details_jsonb"->>'country')::text AS country
    FROM "events" e
    JOIN "tenants" t ON t."id" = e."tenant_id"
    JOIN "organizations" o ON o."tenant_id" = e."tenant_id"
    LEFT JOIN "event_settings" es ON es."tenant_id" = e."tenant_id" AND es."event_id" = e."id"
    LEFT JOIN "venues" v ON v."tenant_id" = e."tenant_id" AND v."id" = e."venue_id"
    WHERE t."status" IN ('ACTIVE', 'TRIAL')
      AND e."deleted_at" IS NULL
      AND e."status" IN ('PUBLISHED', 'ONGOING', 'COMPLETED')
      AND e."visibility" = 'PUBLIC'
      AND (
        p_q IS NULL OR BTRIM(p_q) = '' OR
        e."title" ILIKE ('%' || BTRIM(p_q) || '%') OR
        COALESCE(e."summary", '') ILIKE ('%' || BTRIM(p_q) || '%') OR
        o."name" ILIKE ('%' || BTRIM(p_q) || '%')
      )
      AND (p_event_format IS NULL OR e."event_format" = p_event_format)
      AND (p_event_type IS NULL OR e."event_type" = p_event_type)
      AND (
        p_city IS NULL OR BTRIM(p_city) = '' OR
        COALESCE(v."address_jsonb"->>'city', e."location_details_jsonb"->>'city', '') ILIKE ('%' || BTRIM(p_city) || '%')
      )
      AND (NOT p_upcoming_only OR e."end_at" >= NOW())
      AND (p_date_from IS NULL OR e."start_at" >= p_date_from)
      AND (p_date_to IS NULL OR e."start_at" <= p_date_to)
  ),
  counted AS (
    SELECT COUNT(*)::bigint AS total_count FROM filtered
  )
  SELECT
    f.*,
    c.total_count
  FROM filtered f
  CROSS JOIN counted c
  ORDER BY
    CASE WHEN p_sort = 'RECENTLY_PUBLISHED' THEN f.published_at END DESC NULLS LAST,
    CASE WHEN p_sort = 'START_DESC' THEN f.start_at END DESC,
    f.start_at ASC
  LIMIT LEAST(GREATEST(p_limit, 1), 100)
  OFFSET GREATEST(p_offset, 0);
$$;

GRANT EXECUTE ON FUNCTION public.fn_discover_public_events(TEXT, VARCHAR, VARCHAR, TEXT, BOOLEAN, TIMESTAMPTZ, TIMESTAMPTZ, VARCHAR, INTEGER, INTEGER) TO app_runtime;
