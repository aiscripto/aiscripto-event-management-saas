# 48 — Public Event Discovery

**Prompt**: 048 — Event Public Pages and Event Discovery  
**Frontend Route**: `/discover` ([page.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/app/discover/page.tsx), [PublicEventDiscoveryView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/PublicEventDiscoveryView.tsx))  
**Backend Endpoint**: `GET /api/v1/public/events`

---

## 1. Discovery Query & Filtering

`public.fn_discover_public_events()` (`SECURITY DEFINER`, indexed via `idx_events_public_discovery`) supports:
- **Search (`q`)**: Case-insensitive match across event title, summary, and organization name.
- **Format (`format`)**: `IN_PERSON`, `VIRTUAL`, `HYBRID`.
- **Event Type (`type`)**: `CONFERENCE`, `WORKSHOP`, `WEBINAR`, `SEMINAR`, `NETWORKING`, `TRAINING`, etc.
- **Location (`city`)**: Case-insensitive match against venue or event location city.
- **Upcoming Filter (`upcoming=true`)**: Filters `end_at >= NOW()`.
- **Date Range (`dateFrom`, `dateTo`)**: Filters `start_at`.
- **Sorting (`sort`)**: `START_ASC`, `START_DESC`, `RECENTLY_PUBLISHED`.
- **Pagination (`page`, `limit`)**: Bounded up to `48` items per page with total count and page metadata.

## 2. Strict Discovery Visibility Rules

Discovery returns **only** events where:
- `tenants.status IN ('ACTIVE', 'TRIAL')`
- `events.deleted_at IS NULL`
- `events.status IN ('PUBLISHED', 'ONGOING', 'COMPLETED')`
- `events.visibility = 'PUBLIC'`

Draft, `UNLISTED`, `PRIVATE`, `CANCELLED`, `ARCHIVED`, and suspended-organization events are excluded.
