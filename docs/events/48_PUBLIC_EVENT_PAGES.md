# 48 — Public Event Pages & Page Builder

**Prompt**: 048 — Event Public Pages and Event Discovery  
**Phase / Batch**: Phase 10 (Event Management) / Batch 05  
**Migration**: `backend/database/migrations/20261231001800_public_event_discovery_and_pages/migration.sql` (`0018`)

---

## 1. Public Event Routes

- **Public Event Detail Page**: `/e/[orgSlug]/[eventSlug]` ([page.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/app/e/%5BorgSlug%5D/%5BeventSlug%5D/page.tsx), [PublicEventDetailView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/PublicEventDetailView.tsx))
- **Organizer Page Builder**: `/events/[eventId]/public-page` ([page.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/app/events/%5BeventId%5D/public-page/page.tsx), [EventPublicPageBuilderView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/EventPublicPageBuilderView.tsx))
- **Backend Endpoints**:
  - `GET /api/v1/public/events/:orgSlug/:eventSlug`
  - `GET /api/v1/public/events/:orgSlug/:eventSlug/media/:fileId`
  - `GET /api/v1/tenants/current/events/:eventId/public-page-config`
  - `PUT /api/v1/tenants/current/events/:eventId/public-page-config`

## 2. Page Builder & Approved Themes

`event_settings.public_page_config_jsonb` stores structured, Zod-validated page configuration without allowing raw HTML/CSS/JS injection:
- **Theme Tokens**: `accentColor` (6-digit hex), `backgroundStyle` (`light` \| `slate` \| `warm`), `fontPair` (`modern` \| `editorial` \| `mono`), `buttonStyle` (`solid` \| `outline` \| `pill`), `ctaLabel`, `footerText`.
- **Section Toggles**: `showHero`, `showAbout`, `showSchedule`, `showSpeakers`, `showVenue`, `showSponsors`, `showRegistrationCta`, `showFooter`.
- **Sponsors**: Validated sponsor entries (`name`, `tier`, `https://` `websiteUrl`).
