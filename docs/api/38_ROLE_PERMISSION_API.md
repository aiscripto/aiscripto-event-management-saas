# PROMPT 038 — Role & Permission API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Endpoints (`/api/v1/tenants/current`)

| Method | Path | Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/current/permissions` | `role:read` | Returns the full grouped organization permission catalog with sensitivity markers. |
| `GET` | `/api/v1/tenants/current/roles` | `role:read` | Lists built-in and custom roles for the active tenant with permissions and member counts. |
| `GET` | `/api/v1/tenants/current/roles/:roleId` | `role:read` | Retrieves a single role's details (`404` on cross-tenant custom role ID). |
| `POST` | `/api/v1/tenants/current/roles` | `role:create` | Creates a custom tenant-scoped role (enforcing delegation anti-escalation). |
| `PATCH` | `/api/v1/tenants/current/roles/:roleId` | `role:update` | Updates a custom role's name, description, and permissions (`403` on built-in roles). |
| `DELETE` | `/api/v1/tenants/current/roles/:roleId` | `role:archive` | Archives an unassigned custom role (`409` if still assigned, `403` on built-in). |
| `POST` | `/api/v1/tenants/current/roles/:roleId/assign` | `role:admin` | Assigns a built-in or custom role to an organization membership. |
