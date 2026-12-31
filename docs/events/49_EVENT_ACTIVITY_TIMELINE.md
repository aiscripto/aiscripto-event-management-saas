# 49 — Event Activity Timeline

**Prompt**: 049 — Event Management Dashboard and Operations

---

## 1. Audit-Backed Activity Stream

Both the organization-wide dashboard (`recentActivity`, latest 20 `EVENT_%` actions) and per-event workspace (`GET /api/v1/tenants/current/events/:eventId/activity`) read from `org_audit_logs` under `FORCE ROW LEVEL SECURITY`, joined with `users` (`email_normalized`) and `user_profiles` (`full_name`).

## 2. Covered Operations

- `EVENT_CREATED`, `EVENT_UPDATED`, `EVENT_DUPLICATED`
- `EVENT_PUBLISHED`, `EVENT_UNPUBLISHED`, `EVENT_CANCELLED`, `EVENT_ARCHIVED`, `EVENT_BULK_ARCHIVED`
- `EVENT_BULK_CATEGORY_ASSIGNED`, `EVENT_PUBLIC_PAGE_CONFIG_UPDATED`
- Session, venue, track, speaker, registration config, capacity allocation, and waitlist mutations (`after_jsonb->>'eventId' = eventId` or `target_id = eventId`).

Sensitive fields (`ip_hash`, raw credentials, tokens) are never exposed in timeline responses.
