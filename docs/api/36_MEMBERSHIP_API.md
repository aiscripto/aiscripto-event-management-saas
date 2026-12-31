# PROMPT 036 — Organization Membership API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Endpoints

| Method | Path | Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/users/me/memberships` | `requireAuth` | Lists all active organizations & memberships for the authenticated user. |
| `GET` | `/api/v1/tenants/current/members/me` | `requireAuth`, `requireTenantContext` | Returns the current user's membership, role, and permissions in the active organization. |
| `GET` | `/api/v1/tenants/current/members` | `member:read` | Lists & searches (`?q=&status=&limit=&cursor=`) organization members. |
| `POST` | `/api/v1/tenants/current/members` | `member:create` | Adds an existing platform user by email with an authorized role (`409` on duplicate). |
| `GET` | `/api/v1/tenants/current/members/:membershipId` | `member:read` | Retrieves a single member's details (`404` on cross-tenant ID). |
| `PATCH` | `/api/v1/tenants/current/members/:membershipId/role` | `member:admin` | Updates member role with privilege-escalation, owner, and last-owner guards. |
| `POST` | `/api/v1/tenants/current/members/:membershipId/suspend` | `member:update` | Suspends active member (`409` on last active owner). |
| `POST` | `/api/v1/tenants/current/members/:membershipId/reactivate` | `member:update` | Reactivates a `SUSPENDED` or `REMOVED` member to `ACTIVE`. |
| `DELETE` | `/api/v1/tenants/current/members/:membershipId` | `member:delete` | Marks membership `REMOVED` (preserving history; `409` on last active owner). |
