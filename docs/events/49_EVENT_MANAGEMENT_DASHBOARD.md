# 49 — Event Management Dashboard

**Prompt**: 049 — Event Management Dashboard and Operations  
**Phase / Batch**: Phase 10 (Event Management) / Batch 05  
**Frontend Routes**: `/events` ([EventsListView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/EventsListView.tsx)), `/events/[eventId]` ([EventDetailView.tsx](file:///Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/frontend/src/components/EventDetailView.tsx))

---

## 1. Dashboard Overview & Real Metrics

`GET /api/v1/tenants/current/events/dashboard` aggregates persisted organization-scoped metrics in PostgreSQL 18 under `FORCE ROW LEVEL SECURITY` (`withTenantContext`):
- **Counts**: `totalEvents`, `draftEvents`, `scheduledEvents`, `publishedEvents`, `upcomingEvents`, `ongoingEvents`, `completedEvents`, `cancelledEvents`, `archivedEvents`.
- **Distributions**: `byStatus` and `byFormat`.
- **Capacity Utilization**: `configuredEvents`, `totalConfiguredCapacity`, `totalCommittedCapacity`, and `utilizationPct` computed strictly from events with configured capacity (`capacity IS NOT NULL`). No attendance or revenue figures are fabricated.

## 2. Event List Management

- **View Modes**: Table view and responsive Card view.
- **Filtering & Sorting**: Search (`q`), Status, Event Type, Event Format, Show Archived toggle, Sort (`startAt`, `createdAt`, `title`), and Pagination.
- **Event Detail Workspace**: Centralized administration view linking Overview, Public Page, Capacity & Waitlists, Registration, Tracks & Agenda, Schedule & Sessions, and Lifecycle & Publishing alongside per-event Operational Alerts and Activity Timeline.
