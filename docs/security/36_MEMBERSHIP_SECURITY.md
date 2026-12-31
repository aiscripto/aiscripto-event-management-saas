# PROMPT 036 — Organization Membership Security

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Security Protections Enforced Server-Side (`backend/src/tenancy/membership-service.ts`)

1. **Privilege Escalation Prevention:** `getRoleRank()` enforces a strict hierarchy (`ORG_OWNER: 100 > ORG_ADMIN: 80 > EVENT_MANAGER: 60 > FINANCE_MANAGER: 50 > STAFF: 30 > VIEWER: 10`). No user can assign a role higher than their own or self-elevate (`403 Forbidden`).
2. **Owner Modification Protection:** Only an `ORG_OWNER` can assign the `ORG_OWNER` role or modify/suspend/remove another `ORG_OWNER` (`403 Forbidden`).
3. **Last Active Owner Protection:** Demoting, suspending, or removing the sole active `ORG_OWNER` in an organization is rejected with `409 Conflict`.
4. **Immediate Access Revocation:** Suspending or removing a member immediately blocks all protected API requests for that organization (`403 Forbidden`) because `fn_verify_user_tenant_membership` requires `m.status = 'ACTIVE'`.
5. **Multi-Organization Isolation:** Suspending a user in Organization A does not affect their active membership or access in Organization B. Cross-tenant membership ID lookups return `404 Not Found` under PostgreSQL 18 `FORCE RLS`.
6. **Immutable Audit History:** All membership actions log to `org_audit_logs` (protected by append-only immutability triggers).
