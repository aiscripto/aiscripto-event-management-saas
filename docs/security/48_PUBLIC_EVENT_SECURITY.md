# 48 — Public Event Security & Privacy Controls

**Prompt**: 048 — Event Public Pages and Event Discovery

---

## 1. Server-Verified Visibility & Tenant Boundaries

- `fn_lookup_public_event()` and `fn_discover_public_events()` execute as `SECURITY DEFINER` with `search_path = public` and strictly filter out `DRAFT`, `SCHEDULED`, `CANCELLED`, `ARCHIVED`, `PRIVATE`, soft-deleted events, and suspended/archived tenants (`404 Not Found` on unauthorized/cross-tenant slug combinations).
- Public media streaming (`getPublicEventMedia()`) verifies the requested `fileId` is explicitly referenced as the event's banner, logo, gallery asset, or public speaker photo before streaming from `ObjectStoragePort`.

## 2. Sensitive Data Redaction & Caching

- **Redacted Fields**: `privateAccessNotes`, `event_sessions.private_access_secret`, `speaker_profiles.private_email`, `speaker_profiles.private_notes`, and internal `registration_config_jsonb` settings are never included in public API responses.
- **XSS Prevention**: `descriptionHtml` is sanitized with `sanitizeEventHtml()` and page-builder theme tokens are validated via strict Zod schemas (no raw CSS/HTML/JS).
- **Safe Caching**: `PUBLIC` events return `Cache-Control: public, max-age=30, stale-while-revalidate=60`, while `UNLISTED` events return `Cache-Control: private, no-store` so unlisted URLs are never cached in shared CDN/proxy caches.
