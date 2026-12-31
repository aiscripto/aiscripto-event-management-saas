# PROMPT 039 — Organization Workspace Architecture

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Phase:** 09 — Organization  
**Date:** 2026-12-31  

---

## 1. Central Workspace Hub (`/workspace`)

The user workspace hub (`frontend/src/components/UserWorkspaceView.tsx`) provides a single, organization-aware entry point backed by real PostgreSQL 18 data via `GET /api/v1/tenants/current/workspace-summary`:
- **Live Tenant-Scoped Telemetry:** Displays active workspaces, active members, active teams, pending invitations, custom roles, and the latest 8 `org_audit_logs` events strictly isolated to `ctx.tenantId` under `FORCE ROW LEVEL SECURITY`.
- **Onboarding & Recovery States:** Handles unauthenticated access, users with 0 organizations (first-use onboarding CTA), 1 organization, multiple organizations, suspended/archived organizations (with restore/switch recovery actions), and revoked memberships (auto-refreshing authorized tenants on `403`).
- **Responsive Design:** Adapts cleanly across mobile, tablet, laptop, and desktop viewports with keyboard-accessible navigation and focus rings.
