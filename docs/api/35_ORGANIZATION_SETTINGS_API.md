# PROMPT 035 — Organization Settings API Reference

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Endpoints (`/api/v1/tenants/current/settings`)

| Method | Path | Policy | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/tenants/current/settings` | `organization:read` | Retrieves persisted settings merged with defaults and current `lockVersion`. |
| `GET` | `/api/v1/tenants/current/settings/effective` | `organization:read` | Returns settings plus `effectiveFeatures` and `entitlementOverrides` overlaid from `tenant_entitlements`. |
| `POST` | `/api/v1/tenants/current/settings/validate` | `organization:update` | Dry-run schema + entitlement validation without writing to PostgreSQL. |
| `PATCH` | `/api/v1/tenants/current/settings` | `organization:update` | Atomically updates one or more categories with optional `expectedLockVersion` optimistic concurrency check. |
| `PATCH` | `/api/v1/tenants/current/settings/:category` | `organization:update` | Updates a single validated category (`general`..`enterprise`) with optimistic concurrency & audit logging. |
| `POST` | `/api/v1/tenants/current/settings/:category/reset` | `organization:update` | Resets a single category to canonical defaults with optimistic concurrency & audit logging. |
