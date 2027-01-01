# 51 — Event & Form Integration Architecture

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Explicit Tenant-Scoped Relationships

- **Standalone Forms**: `forms.event_id IS NULL`. Managed independently in `/forms`.
- **Event Registration Forms**:
  - `events.registration_form_id` references `forms(tenant_id, id)` (`EventRegForm` relation in `04_forms_files.prisma`).
  - `forms.event_id` optionally scopes an event-specific form to `events(tenant_id, id)` (`FormLinkedEvent` relation).
  - Prompt 046 (`registration-config-service.ts`) already enforces that `registrationFormId` must exist inside the same `ctx.tenantId`.

## 2. Event Capabilities Supported

- **Registration & Categories**: Event registration forms bind attendee fields (`fullName`, `email`, `phone`, `company`, dietary/accessibility) and category-specific conditional questions (`categoryId` hidden/context field).
- **Session Selection & Capacity**: Form fields can reference event sessions/tracks; on submission, event registration workflows (Batch 07) invoke `EventCapacityService.allocateCapacity()` atomically.
- **Approval & Invitations**: Submissions for `APPROVAL_REQUIRED` events set `form_submissions.status = 'PENDING_APPROVAL'` and trigger workflow/notification hooks.
- **Cross-Tenant Guard**: Composite FK `(tenant_id, event_id)` + PostgreSQL 18 `FORCE ROW LEVEL SECURITY` guarantees an event form cannot read or submit against another tenant's event.
