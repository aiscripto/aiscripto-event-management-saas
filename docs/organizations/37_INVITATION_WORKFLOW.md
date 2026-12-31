# PROMPT 037 — Organization Invitation Workflow

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## End-to-End Flow (`backend/src/tenancy/invitation-service.ts`)

1. **Creation:** Authorized admin (`member:create`) creates an invitation for a normalized email and permitted role (enforcing `getRoleRank()` anti-escalation and 20-per-15m rate limit). Rejects active members (`409`) and duplicate active `PENDING` invitations (`409`).
2. **Token Storage:** Generates a 32-byte CSPRNG token (`base64url`) and stores ONLY its `SHA-256` hex hash in `invitations.token_hash` (7-day expiry). Raw tokens are never stored in PostgreSQL or logged.
3. **Email Delivery:** Renders `renderOrganizationInvitationEmail()` (HTML-escaped) and delivers via the existing `EmailService` (`sendWithRetry`). Reports honest delivery status (`emailDelivered`, `emailProvider`) — never fakes success when unconfigured.
4. **Recipient Preview:** `GET /api/v1/invitations/preview?token=...` validates the hash via `SECURITY DEFINER` function `fn_lookup_invitation_by_token_hash` (migration `0010`), returning a safe preview (`organizationName`, `roleName`, `maskedEmail`, `status`, `expired`, `organizationActive`).
5. **Acceptance & Onboarding:** `POST /api/v1/invitations/accept` requires an authenticated, email-verified user (`requireAuth` + `requireVerifiedEmail`) whose live DB email matches `invitations.email_normalized`. Executes an atomic conditional update (`WHERE status = 'PENDING' AND expires_at > CURRENT_TIMESTAMP`) so concurrent acceptances resolve safely (`[200, 409]`), creates/activates `org_memberships`, assigns any pre-selected `team_ids`, and writes `org_audit_logs` (`invitation.accepted`).
6. **Management:** Admins can list invitations, resend (rotates token hash + extends expiry), and revoke (`PENDING` → `REVOKED`); recipients can decline (`PENDING` → `DECLINED`).
