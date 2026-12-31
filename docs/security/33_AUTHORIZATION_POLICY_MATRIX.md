# PROMPT 033 — Resource Authorization Policy Matrix

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Policy Evaluation Rules

`evaluateResourcePolicy(ctx, request)` in `backend/src/tenancy/authorization.ts` applies three deterministic checks in order:

1. **Tenant Ownership Check:** If `resourceTenantId` is provided and `resourceTenantId !== ctx.tenantId`, deny with **`404 Not Found`** (`CROSS_TENANT_RESOURCE`) so callers cannot probe whether a UUID belongs to another organization.
2. **Workspace Scope Check:** If both `ctx.workspaceId` and `resourceWorkspaceId` are set and differ, deny with **`404 Not Found`** (`CROSS_WORKSPACE_RESOURCE`).
3. **Permission Check:** Look up `RESOURCE_POLICY_MATRIX[domain][action]` and verify `ctx.permissions.has(requiredPermission)`. If missing, deny with **`403 Forbidden`** (`MISSING_PERMISSION`).

---

## 2. Canonical Domain × Action Policy Matrix

| Domain | `read` | `create` | `update` | `delete` | `publish` | `archive` | `export` | `share` | `admin` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `organization` | `org.read` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.manage` |
| `workspace` | `org.read` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.manage` | `org.read` | `org.manage` | `org.manage` |
| `member` | `members.read` | `members.invite` | `members.invite` | `members.invite` | `members.invite` | `members.invite` | `members.read` | `members.invite` | `roles.manage` |
| `role` | `members.read` | `roles.manage` | `roles.manage` | `roles.manage` | `roles.manage` | `roles.manage` | `roles.manage` | `roles.manage` | `roles.manage` |
| `event` | `events.read` | `events.write` | `events.write` | `events.write` | `events.publish` | `events.write` | `events.read` | `events.publish` | `org.manage` |
| `form` | `forms.read` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `forms.read` | `forms.write` | `org.manage` |
| `submission` | `submissions.read` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `submissions.export` | `submissions.read` | `submissions.unmask_pii` |
| `survey` | `forms.read` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `forms.write` | `submissions.export` | `forms.write` | `org.manage` |
| `ticket` | `events.read` | `tickets.manage` | `tickets.manage` | `tickets.manage` | `tickets.manage` | `tickets.manage` | `orders.read` | `tickets.manage` | `tickets.manage` |
| `order` | `orders.read` | `tickets.manage` | `orders.refund` | `orders.refund` | `orders.read` | `orders.refund` | `orders.read` | `orders.read` | `orders.refund` |
| `attendee` | `events.read` | `attendees.checkin` | `attendees.checkin` | `events.write` | `events.write` | `events.write` | `submissions.export` | `events.read` | `events.write` |
| `workflow` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` | `workflows.manage` |
| `document` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` | `docs.manage` |
| `crm` | `crm.read` | `crm.write` | `crm.write` | `crm.write` | `crm.write` | `crm.write` | `crm.read` | `crm.write` | `crm.write` |
| `integration` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` | `integrations.manage` |
| `ai` | `ai.use` | `ai.use` | `ai.admin` | `ai.admin` | `ai.admin` | `ai.admin` | `ai.admin` | `ai.admin` | `ai.admin` |
| `analytics` | `analytics.read` | `analytics.read` | `analytics.read` | `org.manage` | `analytics.read` | `org.manage` | `analytics.read` | `analytics.read` | `org.manage` |
| `billing` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` | `billing.manage` |
| `notification` | `crm.read` | `crm.write` | `crm.write` | `crm.write` | `crm.write` | `crm.write` | `crm.read` | `crm.write` | `org.manage` |
| `audit` | `audit.read` | `audit.read` | `audit.read` | `audit.read` | `audit.read` | `audit.read` | `audit.read` | `audit.read` | `audit.read` |

---

## 3. Security Audit Logging

Denials emit structured Pino warnings with zero secrets or raw PII:
- `tenancy.policy.cross_tenant_blocked`
- `tenancy.policy.permission_denied`
