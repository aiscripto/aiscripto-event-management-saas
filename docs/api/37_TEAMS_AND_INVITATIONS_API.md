# PROMPT 037 — Teams & Invitations API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Teams (`/api/v1/tenants/current/teams`)

| Method | Path | Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/current/teams` | `member:read` | Lists organization teams (`?includeArchived=true` optional). |
| `POST` | `/api/v1/tenants/current/teams` | `organization:update` | Creates a new organization-scoped team. |
| `GET` | `/api/v1/tenants/current/teams/:teamId` | `member:read` | Retrieves team details and members. |
| `PATCH` | `/api/v1/tenants/current/teams/:teamId` | `organization:update` | Updates team name, description, or type. |
| `POST` | `/api/v1/tenants/current/teams/:teamId/archive` | `organization:archive` | Archives an active team. |
| `POST` | `/api/v1/tenants/current/teams/:teamId/restore` | `organization:update` | Restores an archived team. |
| `DELETE` | `/api/v1/tenants/current/teams/:teamId` | `organization:delete` | Permanently deletes an archived team. |
| `GET` | `/api/v1/tenants/current/teams/:teamId/members` | `member:read` | Lists team members. |
| `POST` | `/api/v1/tenants/current/teams/:teamId/members` | `member:update` | Assigns an active org member (`LEAD` \| `MEMBER`). |
| `PATCH` | `/api/v1/tenants/current/teams/:teamId/members/:userId` | `member:update` | Updates a team member's role. |
| `DELETE` | `/api/v1/tenants/current/teams/:teamId/members/:userId` | `member:update` | Removes a member from the team. |

## Invitations (`/api/v1/tenants/current/invitations` & `/api/v1/invitations/*`)

| Method | Path | Policy / Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/current/invitations` | `member:read` | Lists organization invitations (never returns `tokenHash`). |
| `POST` | `/api/v1/tenants/current/invitations` | `member:create` | Creates & emails a 7-day expiring invitation (rate-limited). |
| `POST` | `/api/v1/tenants/current/invitations/:id/resend` | `member:create` | Rotates token hash, extends expiry, and resends email. |
| `DELETE` | `/api/v1/tenants/current/invitations/:id` | `member:delete` | Revokes a pending invitation. |
| `GET` | `/api/v1/invitations/preview?token=...` | Public token lookup | Validates token hash and returns masked preview. |
| `POST` | `/api/v1/invitations/accept` | `requireAuth`, `requireVerifiedEmail` | Atomically accepts invitation & activates membership. |
| `POST` | `/api/v1/invitations/decline` | `requireAuth` | Declines a pending invitation. |
