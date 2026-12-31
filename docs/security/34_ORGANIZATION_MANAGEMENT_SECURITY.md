# PROMPT 034 — Organization Management Security

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Threat Controls Verified

1. **Creator Ownership Integrity:** Initial `ORG_OWNER` assignment is derived strictly from `req.auth.userId`. Zod `.strict()` rejects client-supplied `ownerId`, `creatorUserId`, `roleCode`, or `tenantId` (`422 Unprocessable Entity`).
2. **Concurrent Slug Race Protection:** `tenants.slug` has a PostgreSQL `UNIQUE` (`citext`) constraint; `mapPrismaError()` unwraps Prisma 7 `P2010` / PostgreSQL SQLSTATE `23505` into `409 Conflict` without leaking internal table or constraint names.
3. **Reserved Slug Protection:** `RESERVED_TENANT_SLUGS` prevents squatting on platform routes (`admin`, `api`, `auth`, `billing`, `docs`, `login`, `platform`, etc.).
4. **Profile Update Protection:** `PATCH /api/v1/tenants/current/organization` enforces `requireTenantContext` + `org.manage`, synchronizes slug updates atomically across `organizations` and `tenants`, and excludes billing/ownership fields.
5. **Lifecycle Transition Enforcement:** `VALID_TENANT_STATUS_TRANSITIONS` prevents illegal jumps; `ARCHIVED` and `SUSPENDED` tenants fail closed (`403 ERR-008`) on all operational routes; non-members cannot restore another tenant (`403 Forbidden`).
6. **Immutable Audit Trail:** Every creation, profile update, archive, suspension, and restoration writes to `org_audit_logs` and/or `tenant_lifecycle_events` inside the same RLS transaction.
