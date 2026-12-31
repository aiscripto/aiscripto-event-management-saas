# 48 — Public Event Pages & Discovery Test Report

**Prompt**: 048 — Event Public Pages and Discovery

---

## 1. Automated Verification Summary

| Suite | Command | Result |
|---|---|---|
| **Backend Typecheck** | `cd backend && npm run type-check` | Passed (`0` errors) |
| **Backend Boundaries** | `cd backend && npm run check:boundaries` | Passed (`74` server files, `7` rules enforced) |
| **Backend Build** | `cd backend && npm run build` | Passed (`dist/server.js`, `dist/worker.js`) |
| **Backend Unit Suite** | `cd backend && npm run test:unit` | Passed (`22/22` files, `112/112` tests incl. `3` in `event-public-pages.test.ts`) |
| **Backend Integration Suite (Live PG 18)** | `cd backend && npm run test:integration` | Passed (`18` passed, `1` skipped of `19` files; `34` passed, `6` skipped tests incl. `event-public-pages-live.test.ts`) |
| **Frontend Typecheck & Build** | `cd frontend && npm run type-check && npm run build` | Passed (`30` routes incl. `/discover`, `/e/[orgSlug]/[eventSlug]`, `/events/[eventId]/public-page`, `/sitemap.xml`, `/robots.txt`) |

## 2. Verified Scenarios (`event-public-pages.test.ts` & `event-public-pages-live.test.ts`)

1. Published `PUBLIC` event appears in discovery (`/api/v1/public/events`), sitemap (`/api/v1/public/events/sitemap`), and detail (`/api/v1/public/events/:orgSlug/:eventSlug`) with `Cache-Control: public`.
2. `DRAFT`, `PRIVATE`, and `ARCHIVED` events are excluded from discovery/sitemap and return `404` on public detail.
3. `UNLISTED` published event is excluded from discovery/sitemap and returns `Cache-Control: private, no-store` on direct access.
4. `SUSPENDED` tenant events are hidden from both discovery and public detail (`404`).
5. Private fields (`privateAccessNotes`, `privateNotes`) are redacted from public payloads.
6. Search (`q`), city (`Austin`), and format (`HYBRID`) filters plus cross-tenant slug mismatches (`404`) and page-builder RBAC (`VIEWER` `403`, `OWNER` `200`).
