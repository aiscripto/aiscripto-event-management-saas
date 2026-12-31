# 49 — Event Dashboard & Operations API

**Prompt**: 049 — Event Management Dashboard and Operations  
**Base Path**: `/api/v1/tenants/current/events`

---

## Endpoints

| Method | Path | Permission | Purpose |
|---|---|---|---|
| `GET` | `/dashboard` | `event:read` | Summary counts, status/format distributions, capacity utilization, alerts, recent activity |
| `POST` | `/bulk/archive` | `event:archive` | Transaction-safe bulk archive of selected events |
| `POST` | `/bulk/assign-category` | `event:update` | Bulk assign an organization category to selected events |
| `POST` | `/export` | `event:read` | Export organization events as RFC-4180 CSV (`text/csv`) |
| `POST` | `/:eventId/duplicate` | `event:create` | Duplicate an event into a fresh `DRAFT` |
| `GET` | `/:eventId/activity` | `event:read` | Event-scoped audit activity timeline |
| `GET` | `/:eventId/alerts` | `event:read` | Event-scoped operational alerts |

All endpoints enforce authenticated session, trusted tenant context (`X-Tenant-Id`), PostgreSQL 18 `FORCE ROW LEVEL SECURITY`, and `Cache-Control: no-store`.
