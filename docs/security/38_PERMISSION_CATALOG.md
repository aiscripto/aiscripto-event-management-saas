# PROMPT 038 — Organization Permission Catalog

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Authoritative Organization Permissions (`backend/src/tenancy/rbac-catalog.ts`)

| Domain | Permission Key | Sensitive | PII Unmask | Description |
| :--- | :--- | :---: | :---: | :--- |
| `organization` | `org.read` | No | No | View organization profile, workspaces, and settings |
| `organization` | `org.manage` | **Yes** | No | Update organization profile, settings, workspaces, teams, and lifecycle |
| `members` | `members.read` | No | No | List organization members, teams, and invitations |
| `members` | `members.invite` | **Yes** | No | Invite, add, suspend, reactivate, and remove members |
| `roles` | `roles.manage` | **Yes** | No | Create/edit custom roles and assign roles within delegation scope |
| `events` | `events.read` / `events.write` / `events.publish` | No | No | View, edit, and publish events |
| `forms` | `forms.read` / `forms.write` | No | No | View, build, and publish forms & surveys |
| `submissions` | `submissions.read` | No | No | View form/survey submissions (masked PII) |
| `submissions` | `submissions.unmask_pii` | **Yes** | **Yes** | Reveal sensitive PII submission fields |
| `submissions` | `submissions.export` | **Yes** | No | Export submission and attendee datasets |
| `ticketing` | `tickets.manage` | No | No | Configure ticket types, inventory, and promo codes |
| `orders` | `orders.read` | No | No | Inspect registration orders |
| `orders` | `orders.refund` | **Yes** | No | Issue order refunds and cancellations |
| `attendees` | `attendees.checkin` | No | No | Scan QR codes and manage on-site check-in |
| `workflows` | `workflows.manage` | No | No | Create and operate automated workflows |
| `ai` | `ai.use` / `ai.admin` | `ai.admin` | No | Use AI assistants / administer prompts & RAG sources |
| `crm` | `crm.read` / `crm.write` | No | No | View and manage CRM contacts & campaigns |
| `documents` | `docs.manage` | No | No | Manage document templates & e-signatures |
| `integrations` | `integrations.manage` | **Yes** | No | Manage OAuth connections, webhooks, and API keys |
| `analytics` | `analytics.read` | No | No | View dashboards and organization reports |
| `billing` | `billing.manage` | **Yes** | No | Manage SaaS subscription plans and billing |
| `audit` | `audit.read` | **Yes** | No | Inspect organization security and activity audit logs |
