# 46 — Event Registration Configuration API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Prompt:** 046 of 168  
**Base Path:** `/api/v1/tenants/current/events/:eventId`  
**Authentication:** Bearer JWT + Trusted Tenant Context (`X-Tenant-Id`)  

---

## 1. Endpoint Summary

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/registration-config` | `events.read` | Retrieve full registration configuration, event status/window, linked form summary, and categories |
| `PUT` | `/registration-config` | `events.write` | Update registration configuration, status, window, rules, consent, and form binding |
| `POST` | `/registration-config/validate` | `events.read` | Validate current (or candidate) registration configuration without mutating state |
| `GET` | `/registration-config/preview` | `events.read` | Return attendee-facing registration preview (public categories, enabled fields, consent, instructions) |
| `GET` | `/available-forms` | `events.read` | List tenant-scoped forms eligible for registration form binding |
| `GET` | `/registration-categories` | `events.read` | List all registration categories for the event |
| `POST` | `/registration-categories` | `events.write` | Create a new registration category |
| `PATCH` | `/registration-categories/:categoryId` | `events.write` | Update an existing registration category |
| `DELETE` | `/registration-categories/:categoryId` | `events.write` | Delete a registration category |

---

## 2. Key Payloads & Responses

### `PUT /api/v1/tenants/current/events/:eventId/registration-config`
Strict Zod schema (unknown properties rejected with `400`).

```json
{
  "registrationStatus": "OPEN",
  "registrationOpensAt": "2027-01-10T09:00:00.000Z",
  "registrationClosesAt": "2027-02-01T18:00:00.000Z",
  "enabled": true,
  "registrationMode": "OPEN_PUBLIC",
  "visibility": "PUBLIC",
  "timezone": "America/New_York",
  "instructions": "Please register with your work email.",
  "confirmationMessage": "Thank you for registering!",
  "approvalRequired": false,
  "waitlistEnabled": true,
  "maxRegistrations": 500,
  "maxPerUser": 1,
  "duplicateEmailPolicy": "BLOCK",
  "minAge": 18,
  "orgRestrictionMode": "NONE",
  "allowedEmailDomains": [],
  "consentRequired": true,
  "consentText": "I agree to the event terms and privacy policy.",
  "registrationFormId": null,
  "defaultFields": [
    { "key": "full_name", "label": "Full Name", "enabled": true, "required": true },
    { "key": "email", "label": "Email Address", "enabled": true, "required": true }
  ]
}
```

### `POST /api/v1/tenants/current/events/:eventId/registration-categories`

```json
{
  "code": "VIP_PASS",
  "label": "VIP Pass",
  "description": "Priority seating and executive lounge access",
  "categoryType": "VIP",
  "status": "ACTIVE",
  "visibility": "PUBLIC",
  "maxCapacity": 50,
  "maxPerOrder": 2,
  "requiresApproval": true,
  "waitlistEligible": true,
  "sortOrder": 1
}
```

---

## 3. Error Responses (RFC 7807)

| HTTP Status | Error Code | Trigger |
| :--- | :--- | :--- |
| `400` | `ERR-003` | Zod validation error / malformed UUID / unexpected body field |
| `401` | `ERR-001` | Missing or invalid authentication token |
| `403` | `ERR-008` | Missing `events.read` or `events.write` permission |
| `404` | `ERR-014` | Event, category, or linked registration form not found in active tenant |
| `409` | `ERR-015` | Duplicate registration category `code` within the same event |
| `422` | `ERR-013` | Invalid registration status for current event status, invalid date window, or missing consent text |
