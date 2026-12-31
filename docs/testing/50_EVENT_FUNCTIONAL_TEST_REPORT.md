# 50 — Event Functional Test Report

**Prompt**: 050 — Event Management Security, Testing and Validation

---

## Verified Functional Suites (Live PostgreSQL 18 + Unit)

| Prompt | Test Suite | Verified Functional Scope |
|---|---|---|
| **042** | `event-creation.test.ts` + `event-creation-live.test.ts` | Event CRUD, slug normalization/uniqueness, reserved slugs, HTML sanitization, magic-byte media upload, archive/restore/delete |
| **043** | `event-lifecycle.test.ts` + `event-lifecycle-live.test.ts` | State machine transitions, 8-point publish checklist, scheduled publish, unpublish/republish, cancellation, `event_status_history` |
| **044** | `event-scheduling.test.ts` + `event-scheduling-live.test.ts` | Venues, rooms, hybrid virtual credentials, multi-day/midnight/DST timezones, room conflict detection |
| **045** | `event-program-live.test.ts` | Tracks, reusable org speakers, session-speaker assignments, cross-event guards, public agenda |
| **046** | `event-registration-config-live.test.ts` | Registration config, window/consent/limit validation, categories, tenant-scoped form linking, preview |
| **047** | `event-capacity.test.ts` + `event-capacity-live.test.ts` | Availability engine, `FOR UPDATE` parallel allocation race, idempotency, release, waitlist ordering & expiration |
| **048** | `event-public-pages.test.ts` + `event-public-pages-live.test.ts` | Public discovery, filters, visibility/draft/archive/suspended privacy, redaction, page builder |
| **049** | `event-dashboard-live.test.ts` | Dashboard metrics, operational alerts, activity timeline, duplication, bulk archive/category, CSV export |
