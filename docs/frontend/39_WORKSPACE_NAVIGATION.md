# PROMPT 039 — Workspace Navigation & Organization Selector

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 04 — Multi-Tenancy and Organizations  
**Date:** 2026-12-31  

---

## 1. Searchable Organization Selector (`frontend/src/components/OrganizationSelector.tsx`)
- Accessible listbox (`aria-haspopup="listbox"`, `aria-expanded`, `Escape` and outside-click dismissal).
- Displays organization initials avatar, name, role name, status badge, active checkmark, and inline search filter when a user belongs to >3 organizations.
- Populated exclusively from authorized backend `GET /api/v1/tenants` responses.

## 2. Permission-Aware Module Navigation
- `UserWorkspaceView` filters organization module links (`Organization Profile`, `Members`, `Teams`, `Invitations`, `Roles & Permissions`, `Settings`) against `activePermissions` returned by `GET /api/v1/tenants/current/workspace-summary`.
- Unimplemented modules are never exposed as fake working screens; backend guards remain the authoritative security boundary.
