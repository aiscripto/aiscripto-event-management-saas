# ADR-005: Transactional Outbox Pattern & BullMQ Priority Queues

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-005` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-06` & §7) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `R-08`, `NFR-05`, `PERF-06`, `WORKFLOW-FR-003..006`, `AC-060..063`, `AR-05` |
| **Scope** | Asynchronous Event-Driven Processing, Background Jobs, Retries, DLQ |

---

## Decision
Use the **PostgreSQL Transactional Outbox Pattern** paired with **Redis-backed BullMQ Priority Queues** and PostgreSQL-persisted workflow execution state as the primary event-driven and background processing architecture. **Defer Temporal** behind an internal orchestrator interface until empirical multi-month durable workflow requirements justify its operational cost.

## Context
Domain mutations frequently trigger downstream side effects across multiple modules: emitting `ticket.issued`, triggering visual workflows, sending Email/SMS/WhatsApp confirmations, rendering PDF badges, upserting CRM contacts, calling outbound HMAC webhooks, and indexing analytics/RAG chunks. Publishing directly to Redis/BullMQ inside an HTTP handler risks **dual-write inconsistency** (DB commits, broker fails → silent lost ticket/email; or broker publishes, DB rolls back → phantom email). Moreover, a single tenant launching a 200,000-email campaign must never starve another tenant's QR ticket issuance (`R-08`).

## Alternatives
1. **Direct Dual-Write to Redis/BullMQ from API Handler**:
   * *Rejected*: Violates `NFR-05` (zero silent loss); cannot participate atomically in PostgreSQL transactions.
2. **Temporal.io Day-1**:
   * *Rejected for launch*: Requires operating a separate Temporal cluster + persistence DB/Cassandra + Visibility index (~$500–$2,000/mo extra infra & specialized ops) before the platform even validates workloads requiring >30-day replayable sagas.
3. **Apache Kafka / AWS MSK Day-1**:
   * *Rejected*: Heavy operational footprint, lacks built-in delayed jobs/cron/priority-lane semantics needed by workflow `WAIT/DELAY` nodes and SLA reminders.

## Selected Approach
1. **Transactional Outbox (`outbox_events`)**: Every state-changing domain transaction writes business data AND an `outbox_events` row (`PENDING`, `event_id`, `event_type`, `schema_version`, `tenant_id`, `correlation_id`, `causation_id`, `hop_depth`, `payload`) in the **exact same ACID PostgreSQL transaction**.
2. **Outbox Relay Worker**: Dedicated `worker-critical` loop polls batches using `SELECT ... FOR UPDATE SKIP LOCKED` (accelerated by `LISTEN/NOTIFY` wakeup), publishes deterministically to BullMQ using `jobId = event_id` (deduplication), and marks `PUBLISHED`.
3. **Five Priority-Isolated BullMQ Queues**:
   * `q:critical`: Payment webhooks, QR ticket issuance, transactional receipts, auth emails.
   * `q:workflows`: DAG step executions, SLA timers, CRM enrichment, outbound HMAC webhooks.
   * `q:rendering`: Headless Chromium PDFs/badges, e-sign sealing, magic-byte/ClamAV scans.
   * `q:campaigns`: Bulk email/SMS/WhatsApp campaigns with per-tenant rate shapers.
   * `q:batch`: 100K+ exports, RAG chunking/embeddings, scheduled reports, DSR purges, analytics rollups.
4. **Fairness, Retries, Loop Guard & DLQ**:
   * Per-tenant active concurrency semaphores in Redis prevent noisy neighbors (`R-08`).
   * Up to **5× exponential backoff + jitter** on transient errors.
   * Exhausted jobs persist visibly in `workflow_dlq_entries` / `failed_jobs` with alerting and one-click single/bulk replay UI (`AC-063`).
   * `hop_depth` increments on workflow-emitted follow-up events; hard cap `hop_depth ≤ 5` halts recursive infinite loops (`ERR-050`).

## Advantages
* Guaranteed **at-least-once delivery with zero silent job loss** (`NFR-05`), even if Redis completely restarts or crashes (PostgreSQL outbox + `workflow_runs` allow full state reconstruction).
* Sub-second dispatch meeting `PERF-06` (`≤1.5s` p95 trigger-to-first-step).
* Zero extra cluster infrastructure beyond already-required PostgreSQL + Redis.
* Complete native TypeScript/NestJS ergonomics and unified correlation tracing.

## Disadvantages
* Polling adds minor steady DB write/read load (mitigated by partial index `WHERE status = 'PENDING'` and periodic purge of published rows >7 days).
* At-least-once semantics require **every consumer handler to be strictly idempotent**.
* BullMQ delayed jobs are less ergonomic than Temporal for very complex, months-long human+external compensating sagas with deterministic code replay.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Duplicate job execution on network flap / relay retry | Every consumer checks processed `event_id`/idempotency key inside PG transaction before side effects. |
| Infinite workflow loop (`A → B → A`) | Enforce `hop_depth ≤ 5` + cycle validator (`ERR-048`, `ERR-050`) + per-tenant run rate limit. |
| Outbox table bloat | Automated daily cleanup moves `PUBLISHED` rows >7 days old to archive or deletes after retention window. |

## Future Migration Considerations
All workflow orchestration sits behind an internal `WorkflowOrchestratorPort`. If post-launch usage requires complex cross-provider sagas lasting >30 days with versioned replay debugging, **Temporal** can be introduced cleanly as an alternate adapter for long-lived saga classes—and extreme high-fanout event telemetry (>50K events/s) can swap the relay publisher to **Kafka/NATS JetStream** without touching domain writers.
