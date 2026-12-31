# 48 — Public Event Design & Accessibility

**Prompt**: 048 — Event Public Pages and Event Discovery

---

## 1. Semantic HTML & Accessibility

- Single `<h1>` per page with sequential `<h2>` / `<h3>` heading hierarchy.
- Semantic landmarks: `<header>`, `<nav aria-label="Primary">`, `<main id="main-content" tabIndex={-1}>`, `<search>` for discovery filters, and `<footer>`.
- Keyboard skip link (`Skip to main content`) visible on focus.
- Explicit `<label htmlFor=...>` bindings on all search, filter, and page-builder inputs.
- Responsive layouts across mobile, tablet, and desktop breakpoints.

## 2. Core Web Vitals & Media Loading

- Hero cover image on `/e/[orgSlug]/[eventSlug]` uses `fetchPriority="high"` with explicit `width` and `height` to prevent CLS and prioritize LCP.
- Below-the-fold discovery card covers and speaker avatars use `loading="lazy"` with explicit dimensions.
- Public media is served through `/api/v1/public/events/:orgSlug/:eventSlug/media/:fileId` with `Cache-Control: public, max-age=300, stale-while-revalidate=600`.
