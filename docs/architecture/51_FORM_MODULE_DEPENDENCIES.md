# 51 — Form Module Dependencies & Integration Contracts

**Prompt**: 051 — Form Builder Architecture and Domain Model

---

## 1. Internal Platform Dependencies

- **Database & RLS**: `backend/src/database/prisma.ts`, `withTenantContext()` (`FORCE ROW LEVEL SECURITY`).
- **Identity & Tenancy**: `backend/src/auth/middleware.ts`, `backend/src/tenancy/middleware.ts`, `backend/src/tenancy/authorization.ts` (`form` domain -> `forms.read`, `forms.write`).
- **Object Storage**: `backend/src/storage/storage.ts` (`ObjectStoragePort`) + `file_objects` for theme logos and form file uploads.
- **Audit Logging**: `org_audit_logs` (`FORM_*` actions).
- **Event Management**: `backend/src/events/registration-config-service.ts` (`events.registration_form_id`) and `backend/src/events/capacity-service.ts`.

## 2. Downstream Integration Contracts (Later Batches)

- **Workflow Automation (Batch 08–09)**: Emit `form.submitted`, `form.approved`, `form.rejected`, `form.published` domain events (idempotent outbox) to trigger approval gates, notifications, and webhooks.
- **CRM (Batch 11)**: `FormFieldCrmMapping` maps submitted answers to `CrmContact` upsert pipelines.
- **Payments (Batch 10–11)**: `CALCULATION` / fee fields feed checkout totals without coupling form builder to Stripe internals.
- **AI Assistants (Batch 09–10)**: `AiFormOptimizationReport` and AI form generation emit structured `draft_schema_jsonb` validated through the same Zod form schema.
