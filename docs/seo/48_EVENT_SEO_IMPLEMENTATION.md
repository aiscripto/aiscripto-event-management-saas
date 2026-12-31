# 48 — Event SEO & Structured Data Implementation

**Prompt**: 048 — Event Public Pages and Event Discovery

---

## 1. Dynamic Metadata & Canonical URLs

- `generateMetadata()` in `frontend/src/app/e/[orgSlug]/[eventSlug]/page.tsx` emits:
  - Front-loaded `<title>`: `{Event Title} | {Organization Name}`
  - Meta description from summary/subtitle
  - Canonical URL: `/e/{orgSlug}/{eventSlug}`
  - Open Graph (`title`, `description`, `type: 'website'`, `url`, `images`) and Twitter card metadata
  - **Robots directives**: `index, follow` for `PUBLIC` events; `noindex, nofollow` for `UNLISTED` events and `404` states.

## 2. Schema.org Event JSON-LD

Each public event page embeds a `<script type="application/ld+json">` payload with `@type: "Event"`, `name`, `description`, `startDate`, `endDate`, `eventAttendanceMode` (`OfflineEventAttendanceMode` / `OnlineEventAttendanceMode` / `MixedEventAttendanceMode`), `eventStatus` (`EventScheduled` / `EventCancelled`), `organizer`, and `location`.

## 3. Sitemap & Robots

- [sitemap.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/app/sitemap.ts) dynamically includes `/discover` and all `PUBLIC` published events from `GET /api/v1/public/events/sitemap` (never private, draft, or unlisted events).
- [robots.ts](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/app/robots.ts) allows `/discover` and `/e/`, and disallows `/workspace`, `/organizations`, `/events`, `/security`, `/api/`, `/login`, and `/register`.
