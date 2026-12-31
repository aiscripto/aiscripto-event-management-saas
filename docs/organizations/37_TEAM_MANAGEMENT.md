# PROMPT 037 — Organization Team Management

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 09 — Organization  
**Date:** 2026-12-31  

---

## 1. Data Model & Isolation

- `public.teams` (extended in migration `20261231001000_team_status_and_invitation_resolver` with `status`, `archived_at`, `created_by_user_id`) is strictly tenant-owned (`FORCE ROW LEVEL SECURITY` on `app.current_tenant_id`) and bound to exactly one organization via composite FK `(tenant_id, organization_id)`.
- `public.team_memberships` links active organization members to teams with `team_role` (`LEAD` | `MEMBER`) and `UNIQUE (tenant_id, team_id, user_id)` to prevent duplicate assignments.
- **Organization Membership Guard:** `addTeamMember()` verifies inside the RLS transaction that the target `userId` already holds an `ACTIVE` `org_memberships` row in the exact same organization. A user can never become an organization member merely by being assigned to a team.

## 2. Lifecycle & Operations

- Supports `createTeam`, `listTeams`, `getTeamById`, `updateTeam`, `archiveTeam`, `restoreTeam`, and `deleteTeam` (requires team to be `ARCHIVED` first).
- Supports `listTeamMembers`, `listTeamsForMember`, `addTeamMember`, `updateTeamMemberRole`, and `removeTeamMember`.
- Every mutation writes an immutable `org_audit_logs` record (`team.created`, `team.updated`, `team.archived`, `team.restored`, `team.deleted`, `team.member_added`, `team.member_updated`, `team.member_removed`).
