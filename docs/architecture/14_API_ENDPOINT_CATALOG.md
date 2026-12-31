# PROMPT 014 — API Endpoint Catalog (All 23 Module Groups)

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-014-API-ENDPOINT-CATALOG` |
| **Prompt Number** | `PROMPT 014` *(Companion Deliverable to `14_API_ARCHITECTURE.md`)* |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Date** | `2026-12-30` |
| **Coverage** | **All 23 Required Module Endpoint Groups** mapped to `MOD-01`–`MOD-45` (`DOC-012`) & `ERR-001`–`ERR-118` (`DOC-007`) |
| **Implementation Status** | **CONTRACT SPECIFICATION ONLY — Zero endpoints implemented in code** |

> **Global Conventions Inherited from [`14_API_ARCHITECTURE.md`](./14_API_ARCHITECTURE.md)**:
> * All private `/api/v1/*` routes enforce `Authorization: Bearer <EdDSA-JWT>`, server-verified `RequestSecurityContext` (never trusting client `tenantId`), default-deny RBAC, and PostgreSQL `FORCE RLS`.
> * All list `GET` routes use **signed opaque cursor pagination** (`?limit=25&cursor=...`, max `100`), allowlisted `filter[field][op]`, and `sort`.
> * All non-2xx responses return **RFC 7807 Problem JSON** (`14_API_ERROR_STANDARDS.md`). Foreign tenant UUIDs always return `404`.
> * All monetary amounts use **integer minor units + ISO-4217 currency**. All timestamps use **ISO-8601 UTC**.
> * Key legend: **`[IDEM]`** = `Idempotency-Key` required · **`[ETAG]`** = `If-Match` optimistic lock required · **`[SSE]`** = `text/event-stream` · **`[EXT]`** = mirrored in `/ext/v1/*`.

---

## 1. Authentication (`MOD-01` — `A: AUTH`)

| Method | Path | Surface | Auth / Permission | Summary |
| :--- | :--- | :---: | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Auth | Public + Turnstile | Register user & optionally provision first tenant |
| `POST` | `/api/v1/auth/verify-email` | Auth | Public (signed token) | Confirm email (24h single-use token) |
| `POST` | `/api/v1/auth/login` | Auth | Public + Rate limit | Credential auth (returns JWT + cookie or `403 ERR-003` MFA challenge) |
| `POST` | `/api/v1/auth/mfa/verify` | Auth | `mfaChallengeToken` | Verify TOTP / WebAuthn / recovery code |
| `POST` | `/api/v1/auth/refresh` | Auth | `HttpOnly` Refresh Cookie + CSRF | Rotate refresh family (`5s` grace window) & mint access JWT |
| `POST` | `/api/v1/auth/logout` | Auth | Refresh Cookie / Bearer | Revoke current session (`204`) |
| `POST` | `/api/v1/auth/switch-tenant` | Private | Authenticated member | Re-scope active tenant JWT after membership check |
| `POST` | `/api/v1/auth/password/forgot` | Auth | Public + Turnstile | Always returns `202` (anti-enumeration) |
| `POST` | `/api/v1/auth/password/reset` | Auth | Reset token | Set new password & revoke all active sessions |
| `GET` | `/api/v1/auth/sso/init` | Auth | Public | Resolve org SSO (Google OAuth2/PKCE, OIDC, SAML 2.0) |
| `POST` | `/api/v1/auth/sso/saml/acs` | Auth | Signed SAMLResponse | Verify dual X.509 cert, DNS-claimed domain & JIT map |
| `GET` | `/api/v1/auth/sessions` | Private | `auth:session:manage_own` | List active sessions/devices |
| `DELETE` | `/api/v1/auth/sessions/:sessionId` | Private | `auth:session:manage_own` | Revoke remote device session |
| `POST` | `/api/v1/auth/sso/providers` | Private | `auth:sso:configure` | Configure Enterprise SAML/OIDC IdP & DNS claim |
| `GET` | `/.well-known/jwks.json` | Public | Public | Active & rotating `EdDSA`/`RS256` public verification keys |

* **Example — `POST /api/v1/auth/login`**:
  * Request: `{ "email": "maya@acme.com", "password": "••••••••••••" }`
  * Response (`200 OK`): `{ "data": { "accessToken": "eyJhbGc...", "expiresIn": 900, "tokenType": "Bearer", "activeTenantId": "0194e001-...", "requiresMfa": false }, "meta": { "correlationId": "..." } }` *(sets `HttpOnly; Secure; SameSite=Lax` refresh cookie)*.
* **Validation**: Email RFC 5322 normalized lowercase; password `12–128` chars checked against breached-password hash list on register/reset; `5` failures / `15m` triggers `423 ERR-002`; generic `401 ERR-001` prevents enumeration.

---

## 2. Users & Profiles (`MOD-02`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me` | Authenticated self | Get user identity, profile, active tenants summary & effective perms |
| `PATCH` | `/api/v1/users/me` | `user:profile:manage_own` | Update display name, job title, phone |
| `PATCH` | `/api/v1/users/me/preferences` | `user:profile:manage_own` | Update locale, IANA timezone, theme, accessibility, notification matrix |
| `POST` | `/api/v1/users/me/avatar/presign` | `user:profile:manage_own` | Pre-signed S3 quarantine PUT for avatar image |

* **Example — `PATCH /api/v1/users/me/preferences`**:
  * Request: `{ "locale": "en-US", "timezone": "America/New_York", "reducedMotion": true, "digestFrequency": "DAILY" }`
  * Response (`200 OK`): `{ "data": { "userId": "0194...", "locale": "en-US", "timezone": "America/New_York", "reducedMotion": true, "digestFrequency": "DAILY" } }`
* **Validation**: Valid BCP-47 locale; valid IANA timezone; avatar MIME allowlist (`image/png`, `image/jpeg`, `image/webp` `≤ 5 MB`).

---

## 3. Organizations, Tenancies & Hierarchy (`MOD-03`, `MOD-04`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/tenants` `[IDEM]` | Authenticated user | Atomic bootstrap: tenant + root org + default workspace + Owner role |
| `GET` | `/api/v1/tenants/current/usage` | `tenant:settings:read` | Current quota usage counters & soft-grace thresholds |
| `DELETE` | `/api/v1/tenants/current` | `tenant:lifecycle:delete` | Schedule tenant deletion (`30d` grace; Owner + MFA step-up) |
| `GET` | `/api/v1/org` | `org:settings:read` | Retrieve org profile, branding defaults, fiscal/tax ID |
| `PATCH` | `/api/v1/org` | `org:settings:update` | Update org metadata & default locale/currency |
| `GET` / `POST` | `/api/v1/departments` | `org:settings:read` / `org:hierarchy:manage` | List/create hierarchical department (`depth ≤ 3`, cycle-checked) |
| `GET` / `POST` | `/api/v1/workspaces` | `org:settings:read` / `org:hierarchy:manage` | List accessible workspaces / create workspace |
| `POST` | `/api/v1/workspaces/:workspaceId/archive` | `org:hierarchy:manage` | Archive workspace & pause active workflows (`BR-010`) |

* **Example — `POST /api/v1/workspaces`**:
  * Request: `{ "name": "EMEA Summit Operations", "departmentId": "0194d001-...", "currency": "EUR", "timezone": "Europe/London" }`
  * Response (`201 Created`): `{ "data": { "id": "0194w010-...", "name": "EMEA Summit Operations", "status": "ACTIVE", "currency": "EUR", "timezone": "Europe/London" } }`
* **Validation**: Slug `^[a-z0-9-]{3,63}$` unique (`409 ERR-009`); department depth `≤ 3` & acyclic (`400 ERR-016`); plan quota gate (`402 ERR-010`).

---

## 4. Teams, Memberships, Roles & ACLs (`MOD-05`, `MOD-06`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/org/members` | `org:member:manage` or `org:settings:read` | List org members (cursor paginated) |
| `PATCH` | `/api/v1/org/members/:membershipId` | `org:member:manage` | Assign roles/workspace access (blocks removing last Owner `ERR-012`) |
| `DELETE` | `/api/v1/org/members/:membershipId` | `org:member:manage` | Remove member & purge orphan ACLs/schedules |
| `POST` | `/api/v1/org/ownership/transfer` | `org:ownership:transfer` | Dual-confirmation Owner transfer (MFA required) |
| `POST` | `/api/v1/invitations` `[IDEM]` | `org:member:invite` | Send invite (or `/bulk` CSV `≤ 500`, `7d` TTL, seat quota check) |
| `POST` | `/api/v1/invitations/:token/accept` | Authenticated invitee | Accept invitation (email match enforced; `410 ERR-014` if expired) |
| `GET` | `/api/v1/permissions/registry` | `org:role:manage` | Canonical permission keys & descriptions |
| `GET` / `POST` | `/api/v1/roles` | `org:role:manage` | List/create custom role (anti-escalation ceiling `ERR-013`) |
| `POST` / `DELETE` | `/api/v1/acls` / `/api/v1/acls/:aclId` | `org:acl:share` | Grant/revoke time-bounded per-resource ACL (`VIEW|COMMENT|EDIT|APPROVE|MANAGE`) |

* **Example — `POST /api/v1/roles`**:
  * Request: `{ "name": "Check-In Lead", "description": "Manage attendees & scans", "permissions": ["event:core:read", "attendee:profile:read", "checkin:scan:execute", "checkin:scan:undo"] }`
  * Response (`201 Created`): `{ "data": { "id": "0194r009-...", "name": "Check-In Lead", "isSystem": false, "permissions": [...] } }`
* **Validation**: Every permission must exist in registry AND be held by caller (`403 ERR-013`); cannot reduce active Owners to `< 1` (`409 ERR-012`); seat quota check (`409 ERR-015`).

---

## 5. Events, Agenda, Templates & Collaborators (`MOD-07`, `MOD-08`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/events` `[EXT]` `[IDEM]` | `event:core:read` / `event:core:create` | Search/list events or create `DRAFT` event |
| `GET` / `PATCH` | `/api/v1/events/:eventId` `[EXT]` `[ETAG]` | `event:core:read` / `event:core:update` | Fetch/update event details |
| `DELETE` | `/api/v1/events/:eventId` | `event:core:delete` | Soft-delete (blocked if paid orders exist → `409 ERR-019`) |
| `POST` | `/api/v1/events/:eventId/publish` | `event:core:publish` | Run pre-publish checklist → `PUBLISHED` or `PENDING_APPROVAL` |
| `POST` | `/api/v1/events/:eventId/cancel` `[IDEM]` | `event:core:cancel` | Cancel event, expire holds, notify attendees |
| `POST` | `/api/v1/events/:eventId/sessions` | `event:core:update` | Add track/session/room/speaker slot |
| `POST` | `/api/v1/events/:eventId/save-as-template` | `event:template:manage` | Snapshot reusable template blueprint |
| `POST` | `/api/v1/event-templates/:templateId/instantiate` | `event:core:create` | Create new `DRAFT` event shifted to target start date |
| `POST` | `/api/v1/events/:eventId/collaborators` | `event:team:manage` | Add scoped event collaborator/check-in staff |
| `GET` | `/public/v1/events/:slug` | Public (cached) | Public published event summary, agenda & speakers |
| `GET` | `/public/v1/events/:slug/calendar.ics` | Public (cached) | RFC 5545 `.ics` calendar feed |

* **Example — `POST /api/v1/events`**:
  * Request: `{ "name": "Tech Forum 2027", "slug": "tech-forum-2027", "format": "HYBRID", "timezone": "America/Chicago", "startsAt": "2027-09-10T14:00:00.000Z", "endsAt": "2027-09-11T23:00:00.000Z", "capacity": 1200 }`
  * Response (`201 Created`): `{ "data": { "id": "0194e100-...", "status": "DRAFT", "slug": "tech-forum-2027", "format": "HYBRID", "timezone": "America/Chicago" } }`
* **Validation**: `endsAt > startsAt` (`400 ERR-017`); slug unique in workspace (`409 ERR-020`); publish requires valid venue/URL, dates, and ≥1 active ticket or registration form (`422 ERR-018`).

---

## 6. Forms (`MOD-14` — `E: FORM`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/forms` `[EXT]` `[IDEM]` | `form:builder:read` / `create` | List forms / create `DRAFT` form |
| `GET` | `/api/v1/forms/:formId` `[EXT]` | `form:builder:read` | Fetch current draft schema + ETag |
| `PUT` | `/api/v1/forms/:formId/draft` `[ETAG]` | `form:builder:update` | Optimistic-lock full AST draft save (`409 ERR-022` on stale ETag) |
| `POST` | `/api/v1/forms/:formId/validate` | `form:builder:read` | Validate AST, formulas, cycles & WCAG 2.2 AA rules |
| `POST` | `/api/v1/forms/:formId/publish` | `form:builder:publish` | Freeze immutable `form_versions` snapshot & purge CDN |
| `GET` | `/api/v1/forms/:formId/versions` | `form:builder:read` | List immutable published versions |
| `POST` | `/api/v1/forms/:formId/rollback` | `form:version:rollback` | Point live alias to previous immutable version |
| `GET` | `/public/v1/forms/:slug` | Public (cached) | Public rendered AST (CRM mappings & answer keys stripped) |

* **Example — `POST /api/v1/forms/:formId/publish`**:
  * Response (`200 OK`): `{ "data": { "formId": "0194f010-...", "versionNumber": 3, "versionId": "0194fv03-...", "status": "PUBLISHED", "publicUrl": "https://forms.<domain>/f/speaker-cfp-2027", "wcagWarnings": [] } }`
* **Validation**: Unique `fieldKey` (`422 ERR-024`); Kahn DAG cycle check on conditional logic/formulas (`422 ERR-021`); safe non-`eval` formula syntax (`422 ERR-023`); max `250` fields/form; `5 MB` body limit.

---

## 7. Form Submissions & File Uploads (`MOD-15`, `MOD-16`, `MOD-17`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/public/v1/forms/:slug/drafts` | Public + Rate limit | Create/update 30-day Save-and-Continue draft |
| `POST` | `/public/v1/uploads/presign` | Public / Auth | Issue `5m` pre-signed S3 `PUT` URL to `uploads-quarantine` |
| `POST` | `/public/v1/uploads/:fileId/finalize` | Public / Auth | Trigger magic-byte check, SVG sanitize & ClamAV scan |
| `POST` | `/public/v1/forms/:slug/submissions` `[IDEM]` | Public + Turnstile | Server re-validates AST, recomputes formulas, writes PG + Outbox (`201`) |
| `GET` | `/api/v1/forms/:formId/submissions` `[EXT]` | `form:submission:read` | GIN-filtered JSONB search/list (PII masked unless `pii:read_unmasked`) |
| `PATCH` | `/api/v1/submissions/:submissionId` | `form:submission:update` | Edit submission appending immutable `form_submission_revisions` |
| `POST` | `/api/v1/forms/:formId/submissions/export` | `form:submission:export` | Stream CSV/XLSX (`≤10K`) or enqueue `202` async job (`>10K`) |
| `GET` | `/api/v1/files/:fileId/download-url` | Owning resource ACL | Issue `5m` cookie-less signed `GET` (`files.<domain>`) |

* **Example — `POST /public/v1/forms/:slug/submissions`**:
  * Request (`Idempotency-Key: 9b2f...`): `{ "answers": { "fullName": "Alex Rivera", "email": "alex@co.com", "dietary": "vegan", "resumeFileId": "0194fl01-..." }, "captchaToken": "0.turnstile..." }`
  * Response (`201 Created`): `{ "data": { "submissionId": "0194s001-...", "formVersionId": "0194fv03-...", "submittedAt": "2026-12-30T23:01:00.000Z", "confirmation": { "type": "MESSAGE", "text": "Thank you for submitting!" } } }`
* **Validation**: Rejects unknown fields (`NEG-030`); closed/capped form returns `410 ERR-026`; bad file MIME/magic bytes returns `415 ERR-028`; rate limit `429 ERR-029`; server overwrites client-computed totals.

---

## 8. Surveys, Polls & Quizzes (`MOD-18` — `G: SURVEY`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `POST` / `GET` | `/api/v1/surveys` / `/api/v1/surveys/:id/analytics` | `survey:create` / `survey:analytics` | Create survey; read NPS, CSAT, Likert & cross-tabs (Read Replica) |
| `POST` | `/api/v1/polls/:pollId/status` | `poll:live:control` | Open/close/reset live audience poll |
| `POST` | `/public/v1/polls/:pollId/vote` `[IDEM]` | Public | High-concurrency Redis `HINCRBY` vote + Socket.IO push |
| `POST` | `/public/v1/quizzes/:quizId/start` | Public / Attendee | Start timed quiz attempt (server clock deadline; keys stripped!) |
| `POST` | `/public/v1/quizzes/:quizId/submit` `[IDEM]` | Public / Attendee | Server-side weighted rubric grading (`quiz.graded`/`quiz.passed`) |

* **Example — `POST /public/v1/polls/:pollId/vote`**:
  * Request: `{ "optionIds": ["opt_b"], "deviceFingerprint": "sha256..." }`
  * Response (`200 OK`): `{ "data": { "pollId": "0194p010-...", "accepted": true, "tallies": { "opt_a": 142, "opt_b": 289 } } }`
* **Validation**: Duplicate vote `409 ERR-030`; closed poll `410 ERR-031`; max attempts `403 ERR-032`; expired quiz timer `410 ERR-033`; anonymous surveys force `IP = NULL` & `contactId = NULL`.

---

## 9. Registrations & Checkout (`MOD-10` — `H: TICKET`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/public/v1/events/:slug/tickets` | Public (5s SWR cache) | Visible active tiers & remaining availability bands |
| `POST` | `/public/v1/checkout/holds` `[IDEM]` | Public + Turnstile | Atomic `15m` inventory hold (`SELECT ... FOR UPDATE` sorted UUIDs) |
| `POST` | `/public/v1/checkout/preview` | Public | Server-authoritative subtotal, Early-Bird, promo & tax calculation |
| `POST` | `/public/v1/checkout/submit` `[IDEM]` | Public + Turnstile | Confirm free order OR create `payment_intent` client secret |
| `GET` | `/public/v1/checkout/sessions/:sessionToken` | Capability token | Poll settlement status & retrieve issued ticket links |

* **Example — `POST /public/v1/checkout/holds`**:
  * Request: `{ "eventSlug": "tech-forum-2027", "items": [{ "ticketTypeId": "0194tt01-...", "quantity": 2 }], "promoCode": "EARLY20" }`
  * Response (`201 Created`): `{ "data": { "sessionToken": "chk_0194...", "expiresAt": "2026-12-30T23:16:00.000Z", "pricing": { "subtotalCents": 40000, "discountCents": 8000, "taxCents": 2560, "totalCents": 34560, "currency": "USD" } } }`
* **Validation**: Integer minor units only; `sold_qty + held_qty + qty <= capacity` (`409 ERR-034`); expired hold (`410 ERR-035`); invalid/exhausted promo (`422 ERR-036`); PAN/CVV fields globally rejected (`422`).

---

## 10. Tickets, Promos & Waitlists (`MOD-11` — `H: TICKET`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/events/:eventId/ticket-types` `[EXT]` | `event:core:read` / `ticket:catalog:manage` | Manage ticket tiers, capacity, sales windows & discounts |
| `GET` / `POST` | `/api/v1/events/:eventId/promos` | `ticket:promo:manage` | Create/manage percentage or fixed promo codes & redemptions |
| `GET` / `POST` | `/api/v1/events/:eventId/waitlist` | `ticket:catalog:manage` / Public join | View FIFO waitlist queue / trigger or join waitlist |
| `GET` | `/public/v1/tickets/:qrToken/verify` | Public | Minimal boolean check (`valid`, `tierName`, `initials` — zero PII!) |
| `POST` | `/public/v1/tickets/:accessToken/transfer` `[IDEM]` | Ticket holder token | Reassign attendee & bump `token_version` (old QR revoked!) |
| `POST` | `/public/v1/tickets/:accessToken/cancel` `[IDEM]` | Ticket holder token | Self-serve cancel within policy window (`422 ERR-038`) |
| `POST` | `/api/v1/tickets/:ticketId/revoke` | `ticket:issued:revoke` | Organizer revocation |

* **Validation**: Cannot transfer checked-in ticket (`409 ERR-037`); cannot reduce capacity below `sold_qty + held_qty`; `0%` platform ticket surcharge applied on paid tiers (`CON-04`).

---

## 11. Attendees, Check-In, Badges & Mobile PWA (`MOD-12`, `MOD-13`, `MOD-40`, `MOD-41`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/events/:eventId/attendees` `[EXT]` | `attendee:profile:read` | Search/segment attendees (masked PII unless `pii:read_unmasked`) |
| `GET` / `PATCH` | `/api/v1/attendees/:attendeeId` | `attendee:profile:read` / `update` | 360° profile view & tag/notes update |
| `POST` | `/api/v1/events/:eventId/segments` | `attendee:segment:manage` | Save dynamic attendee segment |
| `POST` | `/api/v1/checkin/events/:eventId/scan` `[IDEM]` | `checkin:scan:execute` | Online QR scan (`≤200ms` p95; append-only `checkin_logs`) |
| `POST` | `/api/v1/checkin/events/:eventId/undo` | `checkin:scan:undo` | Appends `UNDO_CHECK_IN` entry (`BR-028`) |
| `POST` | `/api/v1/checkin/events/:eventId/sessions/:sessionId/scan` | `checkin:session:scan` | Verify session entitlement & room capacity (`ERR-042`/`043`) |
| `POST` | `/api/v1/events/:eventId/badges/batch` | `checkin:badge:manage` | Enqueue `202` 300 DPI PDF badge batch (`worker-rendering`) |
| `GET` | `/api/v1/mobile/wallet` | Authenticated attendee | Own QR passes & bookmarked agenda |
| `POST` | `/api/v1/mobile/push-subscriptions` | Authenticated user | Register Web Push VAPID endpoint |
| `GET` | `/api/v1/checkin-pwa/events/:eventId/manifest` | `checkin:pwa:sync` | Gzipped encrypted manifest + event QR public key |
| `POST` | `/api/v1/checkin-pwa/events/:eventId/sync` `[IDEM]` | `checkin:pwa:sync` | Batched offline delta sync (`≤500` scans/req; conflict `ERR-099`) |

* **Example — `POST /api/v1/checkin/events/:eventId/scan`**:
  * Request: `{ "qrPayload": "v1.0194tk.1.sig_base64url", "gateName": "Main Hall A", "scannedAtClient": "2027-09-10T13:52:10.000Z" }`
  * Response (`200 OK`): `{ "data": { "result": "OK", "attendee": { "name": "Alex Rivera", "ticketTier": "VIP", "company": "Acme Corp" }, "checkedInAt": "2027-09-10T13:52:10.214Z" } }`
* **Validation**: Invalid signature `400 ERR-039`; duplicate `409 ERR-040`; revoked/transferred `403 ERR-041`; removed staff `403 ERR-098` (triggers PWA wipe); device clock skew `>300s` `422 ERR-100`.

---

## 12. Event Websites & Custom Domains (`MOD-09` — `J: SITE`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/sites` | `site:builder:read` / `create` | List/create event microsite |
| `PUT` | `/api/v1/sites/:siteId/pages/:pageId/draft` `[ETAG]` | `site:builder:update` | Save sanitized block tree draft |
| `POST` | `/api/v1/sites/:siteId/publish` | `site:builder:publish` | Publish snapshot & purge CDN `Surrogate-Key` |
| `POST` | `/api/v1/sites/:siteId/preview-token` | `site:builder:read` | Mint short-lived signed draft preview URL |
| `POST` | `/api/v1/domains` | `site:domain:manage` | Claim custom hostname & generate DNS TXT challenge |
| `POST` | `/api/v1/domains/:domainId/verify` | `site:domain:manage` | Verify DNS TXT/CNAME & provision ACME TLS (`DomainTlsPort`) |
| `GET` | `/public/v1/sites/by-host` | Public (cached) | Resolve published site JSON by verified `Host` header |

* **Validation**: Duplicate hostname `409 ERR-044`; pending DNS `422 ERR-045`; unsafe `<script>`/`on*` HTML `422 ERR-046`; custom domain plan entitlement `402 ERR-047`.

---

## 13. Workflows, Triggers, DLQ & Approvals (`MOD-19`, `MOD-20`, `MOD-21`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/workflows` | `workflow:builder:read` / `create` | List/create visual DAG workflow |
| `PUT` | `/api/v1/workflows/:id/draft` `[ETAG]` | `workflow:builder:update` | Save node/edge DAG JSON (`≤50` nodes, Kahn cycle check) |
| `POST` | `/api/v1/workflows/:id/dry-run` | `workflow:builder:update` | Simulate DAG execution (zero external side effects) |
| `POST` | `/api/v1/workflows/:id/publish` | `workflow:builder:publish` | Freeze immutable `workflow_versions` snapshot |
| `GET` | `/api/v1/workflow-runs` | `workflow:run:read` | Filter run history & secret-scrubbed step traces |
| `GET` / `POST` | `/api/v1/workflow-dlq` / `/api/v1/workflow-dlq/:id/replay` | `workflow:dlq:manage` | Inspect DLQ & trigger single/bulk replay |
| `GET` | `/api/v1/approvals` | `approval:inbox:read` | Unified pending Approval Inbox |
| `POST` | `/api/v1/approvals/:taskId/decide` `[IDEM]` | `approval:task:decide` | Submit `APPROVE` / `REJECT` / `REQUEST_CHANGES` (`FOR UPDATE` quorum) |
| `POST` | `/api/v1/approvals/delegations` | `approval:delegation:manage_own` | Configure cycle-checked OOO delegation |

* **Example — `POST /api/v1/approvals/:taskId/decide`**:
  * Request: `{ "decision": "REJECT", "comment": "Speaker travel budget exceeds approved cap by $1,200." }`
  * Response (`200 OK`): `{ "data": { "taskId": "0194ap12-...", "status": "REJECTED", "quorumMet": true, "workflowResumed": true } }`
* **Validation**: DAG cycle `422 ERR-048`; HTTP node SSRF URL `422 ERR-049`; `hopDepth > 5` `429 ERR-050`; self-approval blocked `403 ERR-052`; already resolved `409 ERR-053`; missing reject comment `422 ERR-054`.

---

## 14. AI Services & Specialized Assistants (`MOD-22`, `MOD-23`, `MOD-24`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/ai/event-planner/stream` `[SSE]` | `ai:assistant:event_plan` | Stream blueprint → draft event materialization |
| `POST` | `/api/v1/ai/form-generator/stream` `[SSE]` | `ai:assistant:form_gen` | NL/PDF/DOCX → validated `DRAFT` Form AST |
| `POST` | `/api/v1/ai/form-optimizer/analyze` | `ai:assistant:form_gen` | Funnel drop-off diagnostics (`≥30` starts `ERR-060`) |
| `POST` | `/api/v1/ai/workflow-generator/stream` `[SSE]` | `ai:assistant:workflow_gen` | NL → validated `DRAFT/INACTIVE` DAG |
| `POST` | `/api/v1/ai/bi/query` | `ai:assistant:bi_query` | Read-only Semantic AST query (zero raw SQL, PII masked) |
| `POST` | `/api/v1/ai/content/:type/stream` `[SSE]` | `ai:assistant:content_gen` | Draft report, site copy, email/SMS/WA campaign or doc |
| `POST` | `/public/v1/ai/support/stream` `[SSE]` | Public (`20 msgs/m`) | Cited `PUBLIC_EVENT` RAG Q&A (static FAQ fallback on cap) |
| `POST` | `/public/v1/ai/registration/stream` `[SSE]` | Public (`20 msgs/m`) | Conversational ticket/promo helper |
| `GET` / `POST` | `/api/v1/ai/knowledge-bases` | `ai:kb:manage` | Manage `PUBLIC_EVENT` vs `INTERNAL` RAG docs & chunks |
| `GET` / `POST` | `/api/v1/ai/prompts` | `ai:prompt:manage` | SemVer prompt registry (`DRAFT→STAGING→PROD`, rollback `≤5s`) |
| `GET` | `/api/v1/ai/usage` | `ai:usage:read` | Exact `ai_usage_ledger` token/USD breakdown by feature/model |

* **SSE Stream Format**:
  ```text
  event: delta
  data: {"text":"Added dietary preference field."}

  event: done
  data: {"usage":{"inputTokens":640,"outputTokens":185,"costUsdMicros":412},"draftId":"0194f099-..."}
  ```
* **Validation**: Hard tenant USD/token budget `402 ERR-055`; disabled policy `403 ERR-056`; prompt injection/PII block `422 ERR-057`; all LLM vendors down `503 ERR-058`; schema retry fail `422 ERR-059`. Zero unilateral payment/refund/e-sign tools (`BR-040`).

---

## 15. Payments & Refunds (`MOD-25` — `S: PAYMENT`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/payments/accounts` | `payment:account:manage` | Configure Stripe Connect / PayPal / Adyen merchant adapter |
| `GET` | `/api/v1/payments/transactions` `[EXT]` | `payment:transaction:read` | List intents, captures, fees, disputes & statuses |
| `POST` | `/api/v1/payments/:paymentId/refund` `[IDEM]` | `payment:refund:execute` | Full/partial refund (checks remaining refundable; optional approval gate) |
| `GET` | `/api/v1/payments/reconciliation` | `payment:transaction:read` | Daily gateway payout vs. ledger variance reports |
| `POST` | `/hooks/v1/payments/:provider` | Raw-body HMAC | Stripe/PayPal/Adyen callback (`UNIQUE` dedupe → `200 ACK ≤500ms`) |

* **Validation**: Zero raw PAN/CVV (`NEG-054`); invalid webhook HMAC `400 ERR-064`; gateway decline `402 ERR-065`; refund exceeds captured `409 ERR-066`; provider down `502 ERR-067`.

---

## 16. Orders, Invoices & Financial Ledger (`MOD-26`, `MOD-27`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/orders` `[EXT]` | `ticket:order:read` | Filter/search orders across events |
| `GET` | `/api/v1/orders/:orderId` `[EXT]` | `ticket:order:read` | Order line items, tax snapshot, tickets & linked invoice |
| `GET` | `/public/v1/orders/:receiptToken/receipt` | Capability token | Buyer receipt & invoice summary |
| `GET` | `/api/v1/invoices` / `/:invoiceId/pdf` | `ledger:invoice:read` / `download` | Gap-free sequential invoices (`INV-YYYY-######`) & PDF |
| `POST` | `/api/v1/invoices/:invoiceId/credit-note` `[IDEM]` | `payment:refund:execute` | Issue reversal credit note (original immutable `ERR-069`) |
| `GET` | `/api/v1/ledger/journals` | `ledger:journal:read` | Immutable double-entry journals (`DR == CR`) |
| `GET` | `/api/v1/ledger/trial-balance` | `ledger:report:export` | Multi-currency segregated trial balance / tax reports |
| `GET` / `POST` | `/api/v1/tax-rules` | `ledger:tax:manage` | Configure inclusive/exclusive VAT/tax rules (`0–5000 bps`) |

* **Validation**: Unbalanced journal rejected at DB/API (`500 ERR-068`); invoice edit blocked (`409 ERR-069`); invalid tax bps `422 ERR-070`.

---

## 17. Documents & E-Signatures (`MOD-30`, `MOD-31`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/doc-templates` | `doc:template:read` / `create` | Author merge-token document templates |
| `POST` | `/api/v1/documents/generate` `[IDEM]` | `doc:generated:create` | Render single PDF (`202` async or sync small receipt) |
| `POST` | `/api/v1/documents/batch` `[IDEM]` | `doc:generated:create` | Batch render `≤5,000` certificates/letters (`worker-rendering`) |
| `GET` | `/api/v1/documents/:docId/download` | `doc:generated:download` | Signed `files.<domain>` download URL + SHA-256 hash |
| `POST` | `/api/v1/esign/envelopes` `[IDEM]` | `esign:envelope:create` | Create sequential/parallel multi-signer envelope |
| `POST` | `/api/v1/esign/envelopes/:id/void` | `esign:envelope:void` | Void envelope & invalidate active signer tokens |
| `GET` / `POST` | `/public/v1/esign/sign/:token` | Signed signer token | View document, consent & apply signature |
| `POST` | `/hooks/v1/esign/:provider` | Provider HMAC | DocuSign / Dropbox Sign status callback |

* **Validation**: Missing merge token `422 ERR-071`; render timeout `504 ERR-072`; SSRF image asset blocked `422 ERR-073`; expired/voided envelope `410 ERR-074`; missing ESIGN consent `422 ERR-075`; out-of-turn signer `403 ERR-077`.

---

## 18. CRM (`MOD-32` — `W: CRM`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/crm/contacts` `[EXT]` `[IDEM]` | `crm:contact:read` / `create` | Search/create contact (auto-dedupe by email) |
| `GET` / `PATCH` | `/api/v1/crm/contacts/:contactId` `[EXT]` | `crm:contact:read` / `update` | 360° timeline & custom fields (PII masked w/o perm) |
| `POST` | `/api/v1/crm/contacts/merge` `[IDEM]` | `crm:contact:merge` | Atomic duplicate merge re-parenting all child records |
| `POST` | `/api/v1/crm/contacts/import` | `crm:contact:import` | Async `202` CSV import (`≤50K` rows + error CSV) |
| `GET` / `POST` | `/api/v1/crm/companies` | `crm:contact:read` / `create` | Company records & associated contacts |
| `GET` / `POST` | `/api/v1/crm/segments` | `crm:segment:manage` | Dynamic AST segment builder (`depth ≤ 5`) |
| `GET` / `POST` | `/api/v1/crm/consents` | `crm:consent:read` / `crm:contact:update` | Append-only consent ledger (checked pre-send by all channels) |

* **Validation**: Duplicate normalized email `409 ERR-078`; invalid segment operator `422 ERR-079`; CSV schema failure `422 ERR-080`.

---

## 19. Communications — Email, SMS, WhatsApp & Notifications (`MOD-33`, `MOD-34`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/email/domains` | `email:domain:manage` | Register & verify DKIM/SPF/DMARC sender domain |
| `GET` / `POST` | `/api/v1/email/templates` | `email:template:manage` | Author responsive templates w/ RFC 8058 unsubscribe |
| `POST` | `/api/v1/email/campaigns` / `/:id/send` | `email:campaign:create` / `send` | Schedule/send A/B marketing campaign (`202` `q:campaigns`) |
| `POST` | `/api/v1/email/campaigns/:id/cancel` | `email:campaign:cancel` | Mid-send cancel barrier |
| `GET` / `POST` | `/api/v1/messaging/sms/send` `[IDEM]` | `msg:sms:send` | Send E.164 SMS (consent + credits checked pre-send) |
| `GET` / `POST` | `/api/v1/messaging/whatsapp/send` `[IDEM]` | `msg:whatsapp:send` | Send approved WhatsApp template / 24h session reply |
| `GET` | `/api/v1/messaging/history` | `msg:history:read` | Unified Email + SMS + WA + Push timeline |
| `GET` / `POST` | `/api/v1/notifications` / `/:id/read` | `notif:own:read` | In-app notification bell inbox & mark read |
| `GET` / `PATCH` | `/public/v1/preferences/:token` | Signed token | Passwordless recipient Preference Center |
| `POST` | `/hooks/v1/{esp,twilio,whatsapp}` | Provider HMAC | Bounce/complaint/STOP opt-out (`≤5s`) & delivery callbacks |

* **Validation**: Unverified domain `422 ERR-081`; reputation auto-pause `403 ERR-082`; missing unsubscribe token `422 ERR-083`; quota `402 ERR-084`; opted-out recipient `403 ERR-085`; credits empty `402 ERR-086`; unapproved WA template `422 ERR-087`; invalid E.164 `422 ERR-088`.

---

## 20. Integrations, Webhooks & Developer Platform (`MOD-35`, `MOD-36`, `MOD-37`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/integrations/catalog` | `integ:marketplace:browse` | Curated SaaS connectors |
| `POST` | `/api/v1/integrations/oauth/init` | `integ:connection:create` | Start OAuth2+PKCE connection flow |
| `GET` | `/api/v1/integrations/oauth/callback` | CSRF `state` | Encrypt tokens in KMS vault (`NEEDS_REAUTH` safe) |
| `POST` | `/api/v1/integrations/connections/:id/test` | `integ:connection:test` | Live connector smoke test |
| `DELETE` | `/api/v1/integrations/connections/:id` | `integ:connection:delete` | Disconnect & immediately wipe encrypted tokens |
| `GET` / `POST` | `/api/v1/webhooks` | `webhook:endpoint:read` / `create` | Register outbound HMAC-SHA256 webhook (SSRF-checked) |
| `POST` | `/api/v1/webhooks/:id/rotate-secret` | `webhook:endpoint:update` | Activate dual-secret overlap window |
| `GET` / `POST` | `/api/v1/webhooks/:id/deliveries` / `/:delId/replay` | `webhook:endpoint:read` / `replay` | 30d delivery logs & single/bulk replay |
| `POST` | `/hooks/v1/inbound/:endpointId` | Endpoint HMAC/Bearer | Schema-validated inbound trigger (`≤5 MB`) |
| `GET` / `POST` / `DELETE` | `/api/v1/api-keys` / `/:id` | `dev:apikey:read` / `create` / `revoke` | Scoped `sk_live_*`/`sk_test_*` keys (shown once, `≤1s` revoke) |
| `POST` | `/ext/v1/oauth/token` | OAuth2 Client Creds | Mint `1h` B2B partner JWT |
| `GET` | `/ext/v1/openapi.json` | Public | Live OpenAPI 3.1 contract |
| `POST` | `/mcp/v1/messages` `[SSE]` | `dev:mcp:invoke` | RLS/RBAC-enforced MCP tool server |

* **Validation**: Invalid OAuth state `400 ERR-089`; expired connector `401 ERR-090`; SSRF blocked `422 ERR-049`; bad API key `401 ERR-092`; IP blocked `403 ERR-093`; rate limit `429 ERR-094`.

---

## 21. Analytics, Reports & Exports (`MOD-38`, `MOD-39`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `POST` | `/public/v1/telemetry/events` | Public (rate-limited) | Lightweight non-blocking view/funnel telemetry beacon |
| `GET` | `/api/v1/analytics/dashboards/:type` | `analytics:dashboard:read` | 7 pre-built dashboards (`portfolio|sales|funnel|checkin|surveys|finance|crm`) — Read Replica only |
| `POST` | `/api/v1/analytics/semantic-query` | `analytics:dashboard:read` | Structured AST metric/dimension query (`≤800ms` p95) |
| `GET` / `POST` | `/api/v1/reports` | `report:builder:read` / `create` | Custom multi-dataset reports & saved definitions |
| `POST` | `/api/v1/reports/:id/export` | `report:export:execute` | Sync stream (`≤10K`) or async `202` S3 CSV/XLSX/PDF (`>10K`) |
| `POST` | `/api/v1/reports/schedules` | `report:builder:share` | Recurring digest (`≤50` recipients, IANA TZ) |
| `GET` | `/public/v1/reports/shared/:token` | Signed token + optional pwd | Read-only white-label Agency client report |

* **Validation**: Scope denied `403 ERR-062`; query timeout `504 ERR-063` (suggests async export); invalid dimension join `422 ERR-095`; automatic PII masking when `!pii:read_unmasked`.

---

## 22. Subscriptions & SaaS Billing (`MOD-28`, `MOD-29`)

| Method | Path | Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/public/v1/plans` | Public (cached) | Versioned SaaS pricing plans & feature matrix |
| `GET` | `/api/v1/billing/subscription` | `billing:invoice:read` | Current plan, renewal date, grandfather version & dunning state |
| `POST` | `/api/v1/billing/subscription/checkout` `[IDEM]` | `billing:subscription:manage` | Start platform plan subscription checkout |
| `POST` | `/api/v1/billing/subscription/change-plan` `[IDEM]` | `billing:subscription:manage` | Prorated upgrade OR limit-checked downgrade (`409 ERR-102`) |
| `GET` | `/api/v1/billing/usage` | `billing:invoice:read` | Real-time metered consumption (submissions, AI, SMS, storage) |
| `GET` | `/api/v1/billing/invoices` | `billing:invoice:read` | Platform SaaS invoices & VAT details |
| `POST` | `/api/v1/billing/portal-session` | `billing:portal:manage` | Short-lived Customer Billing Portal URL |

* **Validation**: Payment failed `402 ERR-101` (enters `PAST_DUE_GRACE`, live events remain online!); over-limit downgrade `409 ERR-102`; unauthorized role `403 ERR-103`.

---

## 23. Platform Administration, Security, Audit & Privacy (`MOD-42`–`MOD-45`)

| Method | Path | Surface / Permission | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/audit-logs` | `auth:audit:read` / `org:audit:read` / `sec:audit:read` | Unified searchable audit view (`source=AUTH|ORG|SEC`) |
| `POST` | `/api/v1/audit-logs/verify-chain` | `sec:audit:read` | Verify SHA-256 hash-chain integrity on `security_audit_logs` |
| `GET` / `POST` | `/api/v1/security/retention-policies` | `sec:policy:manage` | Configure retention (`30–3650d`, ledger `≥7 yrs`) |
| `GET` / `POST` | `/api/v1/security/legal-holds` | `sec:legal_hold:manage` | Place/release Legal Hold blocking purge/erasure |
| `POST` | `/public/v1/privacy/dsr/verify` | Public OTP/token | Submit & verify GDPR/CCPA Access/Erasure request |
| `GET` / `POST` | `/api/v1/privacy/dsr` / `/:id/execute` | `privacy:dsr:manage` | Process DSR (30d/45d SLA, Legal Hold aware `ERR-105`) |
| `POST` | `/api/v1/compliance/evidence/export` | `compliance:evidence:export` | Export live SOC 2 / ISO / GDPR evidence bundle (`202`) |
| `GET` | `/admin/v1/tenants` | `admin.*` · `platform:admin:read` | Global tenant directory, health, MRR & AI margins |
| `POST` | `/admin/v1/impersonations` | `admin.*` · `platform:admin:impersonate` | Mint `≤30m` impersonation token (ticket ref `≥15` chars + WebAuthn MFA) |
| `POST` | `/admin/v1/tenants/:tenantId/suspend` | `admin.*` · `platform:admin:suspend` | Suspend tenant / issue phishing takedown (`451 ERR-113`) |
| `GET` / `PATCH` | `/admin/v1/flags/:flagKey` | `admin.*` · `platform:admin:flags` | Global/tier/tenant feature flags & kill-switches (`≤2s` propagation) |
| `POST` | `/admin/v1/incidents` | `admin.*` · `platform:admin:ops` | Toggle degraded-mode incident banners/controls |

* **Example — `POST /admin/v1/impersonations`**:
  * Request: `{ "tenantId": "0194e001-...", "ticketReference": "ZD-2026-0094812", "reason": "Investigating stuck webhook retry on Summit 2027", "durationMinutes": 20 }`
  * Response (`201 Created`): `{ "data": { "impersonationSessionId": "0194imp01-...", "expiresAt": "2026-12-30T23:17:45.000Z", "auditedInTenantLog": true } }`
* **Validation**: Hardware MFA / VPN required `403 ERR-111`; missing ticket ref `422 ERR-112`; immutable audit `UPDATE`/`DELETE` denied `403 ERR-104`; legal hold conflict `409 ERR-105`; expired DSR archive `410 ERR-108`.
