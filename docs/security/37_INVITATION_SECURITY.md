# PROMPT 037 — Invitation & Team Security

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## Security Controls Implemented

1. **Cryptographic Token Protection:** 32-byte CSPRNG tokens (`base64url`); only `SHA-256` hashes are stored in `invitations.token_hash`. Raw tokens are never written to PostgreSQL, logs, or API list responses.
2. **One-Time Atomic Acceptance:** `UPDATE invitations SET status = 'ACCEPTED' WHERE id = $1 AND status = 'PENDING' AND expires_at > CURRENT_TIMESTAMP RETURNING id` prevents both sequential replay and concurrent double-acceptance races (`[200, 409]`).
3. **Authentication & Verification Required:** Accepting an invitation requires `requireAuth` + `requireVerifiedEmail` AND exact email match against `users.email_normalized` (`403 Forbidden` on mismatch).
4. **Privilege Escalation Prevention:** Inviters cannot invite a role higher than their own rank; only `ORG_OWNER` can invite `ORG_OWNER`.
5. **Organization Status Validation:** Invitations to `SUSPENDED`, `ARCHIVED`, or `PENDING_DELETION` organizations cannot be accepted (`403 ERR-008`).
6. **Rate Limiting & Enumeration Protection:** Per-tenant+actor sliding-window rate limit (20 requests / 15 min) on create/resend; preview masks recipient email (`ab***@domain.com`); audit logs store hashed invitee email (`emailHash`).
7. **Team Org-Membership Boundary:** Assigning a user outside the organization to a team fails with `409 Conflict`.
