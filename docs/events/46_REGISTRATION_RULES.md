# 46 — Event Registration Rules & Lifecycle Validation

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prompt:** 046 of 168  
**Date:** 2026-12-31  

---

## 1. Separation of Event Status and Registration Status

Event lifecycle (`events.status`) and registration availability (`events.registration_status`) are modeled and validated independently.

### Allowed Registration Statuses by Event Status

| Event Status | Allowed `registration_status` Values |
| :--- | :--- |
| `DRAFT` | `NOT_OPEN`, `CLOSED` |
| `SCHEDULED` | `NOT_OPEN`, `OPEN`, `PAUSED`, `APPROVAL_REQUIRED`, `CLOSED` |
| `PUBLISHED` | `NOT_OPEN`, `OPEN`, `PAUSED`, `WAITLIST_ONLY`, `FULL`, `APPROVAL_REQUIRED`, `CLOSED` |
| `ONGOING` | `OPEN`, `PAUSED`, `WAITLIST_ONLY`, `FULL`, `APPROVAL_REQUIRED`, `CLOSED` |
| `COMPLETED` | `CLOSED` |
| `CANCELLED` | `CLOSED` |
| `ARCHIVED` | `CLOSED` |

Attempting to set an incompatible `registration_status` (for example, `OPEN` on a `DRAFT`, `CANCELLED`, or `COMPLETED` event) is rejected server-side with `422 ERR-013`.

---

## 2. Server-Side Validation Rules

Every `PUT /registration-config` and `POST /registration-config/validate` call evaluates:

1. **Registration Window Integrity**:
   - When both `registrationOpensAt` and `registrationClosesAt` are provided, `registrationClosesAt` must be strictly later than `registrationOpensAt` (`422 ERR-013`).
   - `registrationOpensAt` cannot be after the event's `endsAt`.
2. **Consent Enforcement**:
   - When `consentRequired` is `true`, non-empty `consentText` is mandatory (`422 ERR-013`).
3. **Organization Restriction Rules**:
   - When `orgRestrictionMode` is `ALLOWED_DOMAINS`, at least one valid domain must be configured in `allowedEmailDomains`.
4. **Eligibility Rules**:
   - `minAge`, when set, must be between `13` and `120`.
   - `duplicateEmailPolicy` must be one of `BLOCK`, `ALLOW_UPDATE`, or `ALLOW_MULTIPLE`.
   - `maxRegistrations`, when set, must be a positive integer (`>= 1`).
5. **Approval & Invite-Only Alignment**:
   - `registrationMode = APPROVAL_REQUIRED` automatically aligns with `approvalRequired = true`.
   - `registrationMode = INVITE_ONLY` flags private/invite-only registration behavior.
6. **Cross-Tenant Form Ownership**:
   - `registrationFormId`, if provided, must exist in `forms` with `tenant_id = ctx.tenantId` and `deleted_at IS NULL`. Foreign-tenant UUIDs are rejected with `404 ERR-014`.
7. **Category Window & Code Uniqueness**:
   - Category `code` is normalized and must be unique per `(tenant_id, event_id)` (`409 ERR-015`).
   - Category `salesEndAt` must be strictly after `salesStartAt` when both are provided (`422 ERR-013`).
   - Category `maxCapacity` cannot exceed the event's `maxRegistrations` when both are set (surfaced as validation warning/check).

---

## 3. Data Minimization & Privacy

- Standard default fields collect only operational event information (`full_name`, `email`, `phone`, `company`, `job_title`, `country`, optional `dietary_preferences`, optional `accessibility_requirements`).
- Sensitive personal data (government IDs, payment card data, health records) is explicitly excluded from default registration configuration.
- Public registration previews (`GET /registration-config/preview`) expose only active, `PUBLIC`-visibility categories and omit `HIDDEN` or `INVITE_ONLY` categories.
