# PROMPT 043 — Event Publishing & Lifecycle API Reference

**Base Path:** `/api/v1/tenants/current/events/:eventId`  
**Auth Headers:** `Authorization: Bearer <accessToken>` + `X-Tenant-Id: <tenantUuid>`  
**Date:** 2026-12-31

---

## Endpoints

| Method | Path | Policy (`domain`, `action`) | Request Body | Response |
|---|---|---|---|---|
| `GET` | `/publish-checklist` | `('event', 'read')` | — | `{ checklist: { eventId, ready, checks[] } }` |
| `GET` | `/preview` | `('event', 'read')` | — | `{ preview: { isPreview, isPubliclyAccessible, publicLocation, checklist, ... } }` |
| `POST` | `/publish` | `('event', 'publish')` | `{ reason?, openRegistration?, expectedLockVersion? }` | `{ lifecycle: { status: 'PUBLISHED', lockVersion, domainEventEmitted, ... } }` |
| `POST` | `/schedule-publish` | `('event', 'publish')` | `{ scheduledPublishAt, reason?, expectedLockVersion? }` | `{ lifecycle: { status: 'SCHEDULED', jobKey, scheduledJobEnqueued, ... } }` |
| `POST` | `/unpublish` | `('event', 'publish')` | `{ reason?, expectedLockVersion? }` | `{ lifecycle: { status: 'DRAFT', registrationStatus: 'NOT_OPEN', ... } }` |
| `POST` | `/cancel` | `('event', 'publish')` | `{ reason, confirmCancellation: true, expectedLockVersion? }` | `{ lifecycle: { status: 'CANCELLED', registrationStatus: 'CLOSED', ... } }` |
| `POST` | `/status` | `('event', 'update')` | `{ targetStatus: 'ONGOING'\|'COMPLETED'\|'ARCHIVED'\|'DRAFT', reason?, expectedLockVersion? }` | `{ lifecycle: { ... } }` |
| `PATCH` | `/registration-status` | `('event', 'update')` | `{ registrationStatus, reason?, expectedLockVersion? }` | `{ lifecycle: { ... } }` |
| `GET` | `/status-history` | `('event', 'read')` | — | `{ history: [{ id, fromStatus, toStatus, reason, checklistSnapshot, occurredAt }] }` |
