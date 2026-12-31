# PROMPT 036 — Organization Membership Lifecycle

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Lifecycle States & Transitions (`VALID_MEMBERSHIP_STATUS_TRANSITIONS`)

| Status | Permitted Next States | Protected API Access |
| :--- | :--- | :---: |
| `PENDING` | `ACTIVE`, `DECLINED`, `EXPIRED`, `REMOVED` | Blocked (`403`) |
| `ACTIVE` | `SUSPENDED`, `REMOVED` | **Allowed** |
| `SUSPENDED` | `ACTIVE`, `REMOVED` | Blocked (`403`) |
| `REMOVED` | `ACTIVE` (explicit admin reactivation) | Blocked (`403`) |
| `DECLINED` | `PENDING` | Blocked (`403`) |
| `EXPIRED` | `PENDING` | Blocked (`403`) |

Every transition records an immutable `org_audit_logs` entry (`member.added`, `member.role_updated`, `member.suspended`, `member.reactivated`, `member.removed`).
