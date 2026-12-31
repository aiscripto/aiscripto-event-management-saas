# PROMPT 041 — Event Management Security & Compliance Model

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prerequisites:** Aligned with Prompt 015 (Security Architecture), Prompt 030 (Auth Audit), Prompt 033 (Tenant Data Access), Prompt 038 (RBAC), and Prompt 040 (Multi-Tenant Audit).  
**Date:** 2026-12-31

---

## 1. Multi-Tenant & Ownership Isolation

1. **Mandatory Server-Side Tenant Context:** Every authenticated event, venue, room, track, session, speaker, sponsor, and setting route resolves `TrustedTenantContext` exclusively from the authenticated user's active membership and active tenant status via `requireTenantContext`.
2. **PostgreSQL `FORCE ROW LEVEL SECURITY`:** All 13 existing event tables and the new `venue_rooms` table enforce `FORCE RLS` under `app_runtime (NOBYPASSRLS)` using transaction-local `SET LOCAL app.current_tenant_id`.
3. **Composite Foreign Keys Prevent Cross-Tenant Linking:** Every child relation (`events -> venues`, `event_sessions -> event_tracks`, `event_sessions -> venue_rooms`, `event_category_links -> event_categories`, `events -> forms`) uses `(tenant_id, id)` composite FKs so PostgreSQL physically rejects cross-tenant references even if application code had a bug.
4. **Cross-Tenant Anti-Disclosure (`404`):** Any lookup by `:eventId`, `:venueId`, `:sessionId`, or `:speakerId` belonging to another tenant returns `404 Not Found` rather than `403 Forbidden`, preventing cross-tenant UUID enumeration.

---

## 2. RBAC & Event-Scoped Collaborator Authorization

### Organization-Level Permissions (Existing `rbac-catalog.ts`)
| Operation | Required Permission | Default Roles |
|---|---|---|
| View events, venues, sessions, agenda, dashboard | `events.read` | `ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER`, `STAFF`, `VIEWER` |
| Create/edit/archive events, venues, rooms, sessions, tracks, speakers, sponsors, registration config | `events.write` | `ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER` |
| Publish, schedule publish, unpublish, or cancel events | `events.publish` | `ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER` |
| Event analytics & reports | `analytics.read` | `ORG_OWNER`, `ORG_ADMIN`, `EVENT_MANAGER`, `VIEWER` |

### Event-Scoped Collaborator Access (`event_collaborators`)
- **Rule 1:** Only existing **ACTIVE** members of the same organization can be added to `event_collaborators`. Adding a collaborator never bypasses organization membership or invitation workflows.
- **Rule 2:** An event collaborator can be granted a scoped role (e.g., `EVENT_MANAGER` or `STAFF`) **for that single event only** without elevating their organization-wide permissions.
- **Rule 3:** Organization-level `events.write`/`events.publish` continues to authorize access across workspace events; event collaborators with a lower org role (e.g., `VIEWER`) gain scoped access strictly when `event_collaborators` matches `(tenant_id, event_id, user_id)`.
- **Rule 4:** Destructive cancellation of a published event with active registrations requires `events.publish` and logs actor, reason, and snapshot in both `event_status_history` and `org_audit_logs`.

---

## 3. Public Event Visibility & Credential Protection

| Visibility | Public Directory (`/api/v1/public/events`) | Direct Slug (`/e/:orgSlug/:eventSlug`) | Search Indexing |
|---|---|---|---|
| `PUBLIC` | Included (when `status IN ('PUBLISHED','ONGOING')`) | Allowed | `index, follow` |
| `UNLISTED` | Excluded | Allowed | `noindex, nofollow` |
| `PRIVATE` | Excluded | Denied (`403`) without valid verified access code / invitation / org membership | `noindex, nofollow` |

### Virtual Event Credential Protection
- **Encrypted at Rest:** Private meeting passcodes, host keys, and restricted join URLs are stored in `virtual_access_secret_encrypted` using the platform's AES-256-GCM AAD-bound encryption (bound to `tenant_id:event_id`, reusing the key-management pattern established in Prompt 029).
- **Never Exposed Publicly:** Public event projections and unauthenticated API responses **never** return `virtual_access_secret_encrypted`, private join URLs, or host keys. Join links are only released to verified/confirmed attendees (Batch 07) or authorized organizers (`events.write`).

---

## 4. Input Validation, XSS Defense & File Access

- **Strict Schemas:** All request payloads validated via Zod `.strict()` (rejecting mass-assignment keys like `tenantId`, `status`, `publishedAt`, `createdByUserId` with `422`).
- **Rich Text Sanitization:** `events.description_html` is sanitized server-side against an explicit safe-HTML allowlist (stripping `<script>`, `<iframe>`, `javascript:` URIs, and inline `on*` event handlers) before persistence and before rendering.
- **Tenant-Scoped File Assets:** Event banners (`banner_file_id`), speaker photos (`photo_file_id`), and sponsor logos (`logo_file_id`) must belong to the active tenant (`buildTenantStoragePath`), disallow active SVG/HTML uploads, and verify ownership before attachment.
- **Rate Limiting:** Public discovery (`GET /api/v1/public/events*`) and private access-code verification (`POST .../verify-access`) enforce IP sliding-window rate limits (`429`) to prevent scraping and code brute-forcing.

---

## 5. Audit & Compliance Logging

- **Lifecycle Audit (`event_status_history`):** Append-only PostgreSQL table recording `from_status`, `to_status`, `actor_user_id`, `reason`, `checklist_snapshot_jsonb`, and `occurred_at`.
- **Operational Audit (`org_audit_logs`):** Records `EVENT_CREATED`, `EVENT_UPDATED`, `EVENT_PUBLISHED`, `EVENT_CANCELLED`, `EVENT_ARCHIVED`, `EVENT_DELETED`, `VENUE_CREATED`, `VENUE_UPDATED`, `SESSION_CREATED`, `SESSION_UPDATED`, `COLLABORATOR_ADDED`, `COLLABORATOR_REMOVED`, and `REGISTRATION_CONFIG_UPDATED` without storing raw secrets or unmasked PII.
