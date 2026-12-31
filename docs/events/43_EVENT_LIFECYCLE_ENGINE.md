# PROMPT 043 — Event Lifecycle Engine

**Project:** AIScripto Unified Enterprise SaaS Platform  
**Batch:** 05 — Event Management (Phase 10)  
**Implementation:** `backend/src/events/lifecycle-service.ts`, Migration `0013`  
**Date:** 2026-12-31

---

## 1. Architecture Overview

The Event Lifecycle Engine (`createEventLifecycleService`) extends `backend/src/events/` without introducing any competing state-management or workflow framework. It enforces:

1. **Separated State Axes:**
   - **Event Lifecycle Status (`events.status`):** `DRAFT`, `SCHEDULED`, `PUBLISHED`, `ONGOING`, `COMPLETED`, `CANCELLED`, `ARCHIVED`.
   - **Registration Availability (`events.registration_status`):** `NOT_OPEN`, `OPEN`, `PAUSED`, `WAITLIST_ONLY`, `CLOSED`.
2. **Transactional Row Locking + Optimistic Concurrency:** Every mutation runs inside `withTenantContext()` (`FORCE RLS`) using `SELECT ... FOR UPDATE` plus optional `expectedLockVersion` (`lock_version` increment) to prevent lost concurrent status transitions (`409 Conflict`).
3. **Immutable History & Dual Audit Trail:** Every transition appends a row to PostgreSQL-immutable `event_status_history` (with `checklist_snapshot_jsonb`) and `org_audit_logs`.
4. **Idempotent Scheduled Publishing:** `schedulePublish()` stores a deterministic `last_lifecycle_job_key` (`publish:<tenantId>:<eventId>:<isoTimestamp>`), enqueues a delayed BullMQ job on `q-workflows` (with `jobId` deduplication when Redis is configured), and `executeScheduledPublish()` verifies `status = 'SCHEDULED'` and `last_lifecycle_job_key = jobKey` inside `FOR UPDATE` — returning `NOOP_ALREADY_PROCESSED` on retries or duplicate deliveries.
5. **Idempotent Domain Event Dispatch:** Every transition emits a typed domain event (`event.published`, `event.republished`, `event.scheduled`, `event.unpublished`, `event.cancelled`, `event.ongoing`, `event.completed`, `event.registration.*`) keyed by `idempotencyKey` so retries never fire duplicate notifications or workflow triggers.
