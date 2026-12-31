# PROMPT 034 — Organization Management API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Endpoints (`/api/v1/tenants`)

| Method | Path | Auth & Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/slug-availability?slug=<value>` | `requireAuth` | Normalizes slug, checks format/reserved words and PostgreSQL uniqueness. |
| `POST` | `/api/v1/tenants` | `requireAuth`, `requireVerifiedEmail` | Creates organization, tenant, default workspace, and creator `ORG_OWNER` membership transactionally. |
| `GET` | `/api/v1/tenants` | `requireAuth` | Lists only organizations where the authenticated user has valid membership. |
| `GET` | `/api/v1/tenants/current` | `requireAuth`, `requireTenantContext`, `org.read` | Retrieves active tenant, full organization profile, and membership permissions. |
| `PATCH` | `/api/v1/tenants/current/organization` | `requireAuth`, `requireTenantContext`, `org.manage` | Updates organization profile (name, slug, legalName, type, industry, size, description, websiteUrl, contactEmail, contactPhone, logoUrl). |
| `PATCH` | `/api/v1/tenants/current/status` | `requireAuth`, `requireTenantContext`, `organization:admin` | Transitions lifecycle status (`ACTIVE`, `SUSPENDED`, `ARCHIVED`, `PENDING_DELETION`) per state machine. |
| `POST` | `/api/v1/tenants/current/archive` | `requireAuth`, `requireTenantContext`, `organization:archive` | Archives active organization and blocks operational access. |
| `POST` | `/api/v1/tenants/:tenantId/restore` | `requireAuth` + verified `ACTIVE` membership w/ `org.manage` | Restores an `ARCHIVED`, `SUSPENDED`, or `PENDING_DELETION` organization to `ACTIVE`. |
