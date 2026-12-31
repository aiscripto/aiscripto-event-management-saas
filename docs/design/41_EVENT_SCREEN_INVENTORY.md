# PROMPT 041 — Event Management Frontend Screen Inventory & Navigation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Design System:** AIScripto "Architectural Precision" (Cool Slate & Signal Cobalt, Tailwind CSS 4, Next.js 16.5.3 App Router, WCAG 2.2 AA — Prompts 016–018). Original UI; zero Jotform visual copying.  
**Date:** 2026-12-31

---

## 1. Navigation Integration

Within the existing organization workspace shell (`/workspace` and `OrganizationSelector` from Prompt 039):
- **Primary Workspace Nav Item:** `Events` (`/events`) — visible when the `events` feature is enabled in `organization_settings` and user has `events.read`.
- **Secondary Sub-Nav (Event Studio Shell `/events/[eventId]/*`):** Contextual left rail (desktop) / collapsible drawer (mobile) with persistent event status badge, registration status pill, quick Publish/Preview CTA, and section links:
  1. Overview & Dashboard
  2. Details & Branding
  3. Venue & Rooms
  4. Schedule & Sessions
  5. Tracks, Speakers & Sponsors
  6. Registration & Capacity
  7. Publishing & Visibility
  8. Team & Collaborators
  9. Event Settings

---

## 2. Screen Inventory (Prompts 042–049)

| Route | Screen Name | Prompt | Primary Role / Permission | Key Capabilities & Required States |
|---|---|---|---|---|
| `/events` | **Event Directory & Dashboard** | 042 / 049 | `events.read` | KPI strip (Total, Published, Upcoming, Draft), search + status/format/date filters, grid/table toggle, quick actions (Edit, Publish, Duplicate, Archive), empty state CTA, loading skeletons, error recovery. |
| `/events/new` | **Event Creation Wizard** | 042 | `events.write` | Multi-step guided flow: (1) Basics & Type/Format, (2) Date, Timezone & Slug check, (3) Venue/Virtual setup & Capacity, (4) Review & Create Draft. Unsaved-change guard & inline validation. |
| `/events/[eventId]` | **Event Operational Dashboard** | 049 | `events.read` | Live capacity meter, publish readiness progress, countdown/status banner, upcoming sessions, recent audit timeline, quick action cards. |
| `/events/[eventId]/details` | **Event Details & Branding** | 042 | `events.write` | Edit title, slug, summary, sanitized rich description, categories, tags, cover banner, branding accents, organizer contact info, optimistic concurrency conflict alert. |
| `/events/[eventId]/venues` & `/venues` | **Venue & Room Manager** | 044 | `events.write` | Manage workspace physical/virtual/hybrid venues, interactive room capacity list, map/address details, virtual platform config (masked secrets). |
| `/events/[eventId]/schedule` | **Multi-Day Schedule Builder** | 044 | `events.write` | Day-by-day timeline & list views (keyboard + accessible controls), create/edit sessions, room & speaker conflict warnings, timezone display indicator. |
| `/events/[eventId]/tracks` | **Tracks, Speakers & Sponsors** | 045 | `events.write` | Track color/order management, speaker directory + session assignments, sponsor tier management, live Agenda preview tab. |
| `/events/[eventId]/registration` | **Registration & Capacity Config** | 046 / 047 | `events.write` | Registration status toggle, open/close window picker, linked registration form selector, capacity & overbooking rules, waitlist queue table & manual promote action. |
| `/events/[eventId]/publishing` | **Publishing & Visibility Center** | 043 | `events.publish` | Live pre-flight readiness checklist with direct fix links, Publish Now / Schedule Publish / Unpublish / Cancel / Archive controls, visibility selector (`PUBLIC`/`UNLISTED`/`PRIVATE`), immutable status history log. |
| `/events/[eventId]/collaborators` | **Event Team & Collaborators** | 049 | `events.write` | Assign/remove active organization members to event-specific roles; clear distinction between org-wide and event-scoped access. |
| `/events/[eventId]/settings` | **Event Operational Settings** | 042 / 046 | `events.write` | Waitlist/transfer/cancellation policies, check-in mode, approval-to-publish gate, AI support toggle, locale codes. |
| `/e` | **Public Event Discovery Directory** | 048 | Public | Searchable, filterable catalog of `PUBLIC` + `PUBLISHED`/`ONGOING` events across organizations, responsive cards, SEO metadata. |
| `/e/[orgSlug]/[eventSlug]` | **Public Event Landing Page** | 048 | Public / Unlisted / Private | Hero banner, date/timezone display (with local-time toggle), venue/virtual summary (zero private credentials), interactive multi-day agenda, speakers, sponsors, registration CTA / waitlist / private access-code gate. |

---

## 3. Responsive & Accessibility Commitments

- **Breakpoints:** Full support across Mobile (`320px–767px`), Tablet (`768px–1023px`), Laptop (`1024px–1439px`), and Desktop (`1440px+`).
- **Tenant Switch Isolation:** All `/events/*` views subscribe to `useTenant().tenantScopeKey` so switching organizations immediately clears cached event state and redirects `/events/[eventId]` to `/events` to prevent cross-tenant flash or stale `404` errors.
- **Permission-Aware UI:** Action buttons (`Create Event`, `Publish`, `Cancel`, `Delete`) are conditionally hidden/disabled based on `activePermissions` for clean UX while all mutations remain strictly enforced on the backend.
