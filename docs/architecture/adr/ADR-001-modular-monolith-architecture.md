# ADR-001: Modular Monolith Backend Architecture

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-001` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-01`) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `DOC-006` (All 12 PRD Groups), `DOC-007` (38 FRS Domains `A`–`AL`), `DOC-010` §3 & §17.4 |
| **Scope** | Backend Topology, Module Boundaries, Deployment Roles |

---

## Decision
Build the entire backend as a **strictly encapsulated NestJS Modular Monolith** compiled from a single codebase and deployed in **separate runtime roles** (`api-core` stateless HTTP/WS/SSE servers and specialized `worker-*` background queue processors). Do **not** split into distributed microservices.

## Context
The platform spans 38 functional domains (`A`–`AL`)—including Events, Ticketing, Forms, Surveys, Workflows, Approvals, AI Gateway + 8 Assistants, Payments, Double-Entry Ledger, Documents/E-Sign, CRM, Communications, Integrations, Analytics, Billing, Security, Developer Portal, and Super Admin. Critical business operations cut across multiple domains inside a single strict ACID boundary (e.g., ticket checkout + inventory hold + ledger posting + `outbox_events` insert; atomic tenant provisioning; approval quorum locking). Prematurely distributing these across network-separated microservices would introduce distributed transaction failures (2PC/sagas), severe operational toil, high latency, and duplicated auth/RLS infrastructure without measurable throughput justification.

## Alternatives
1. **Distributed Microservices (6–15 independent services day-1)**: Separate Event, Form, Workflow, AI, Payment, CRM, Auth, and Analytics services with per-service databases and gRPC/Kafka mesh.
   * *Rejected*: High infrastructure cost ($2K–$6K+/mo baseline overhead), saga complexity for checkout/ledger ACID flows, cross-service RLS/tenant-propagation bugs, slower refactoring during 33-phase construction.
2. **Serverless Function-per-Endpoint (Lambda/Cloud Functions)**: Stateless functions for each route and worker.
   * *Rejected*: Cold-start spikes violate `PERF-02`/`PERF-05` (`≤200ms` check-in scans), PostgreSQL connection storm risks, poor fit for WebSockets (Socket.IO live polls) and persistent SSE AI streams, hard to run isolated Headless Chromium pools.
3. **Unstructured Monolith (Flat MVC/Service Layer)**: Shared services freely querying all tables.
   * *Rejected*: Rapidly degrades into a "big ball of mud" across 168 prompts (`R-01`/`AR-03`).

## Selected Approach
* **One Codebase, 29 Encapsulated Module Packages** under `apps/api/src/modules/*` enforcing strict **one-writer-per-table ownership**.
* **Allowed Cross-Module Communication**:
  1. Synchronous calls strictly through exported `*.facade.ts` interfaces returning typed DTOs (never Prisma entities or repository classes).
  2. Asynchronous choreography via immutable Domain Events published through the **Transactional Outbox** (`outbox_events` → BullMQ).
* **CI-Enforced Boundaries**: `dependency-cruiser` and ESLint import restrictions fail CI builds on any cross-module deep import, circular dependency, or direct LLM SDK import outside `modules/ai-gateway`.
* **Multi-Role Deployment (`APP_ROLE`)**:
  * `api`: Serves `/api/v1/*`, `/public/v1/*`, `/ext/v1/*`, `/hooks/v1/*`, SSE, and WebSockets.
  * `worker-critical`: Outbox relay, payment webhooks, QR issuance, auth/transactional comms.
  * `worker-workflows`: Workflow DAG steps, approval SLA timers, CRM enrichment, outbound webhooks.
  * `worker-rendering`: Headless Chromium PDFs/badges, e-sign sealing, malware scan pipeline.
  * `worker-campaigns`: Bulk email/SMS/WhatsApp fan-out with per-tenant rate shapers.
  * `worker-batch`: 100K+ exports, RAG chunking/embeddings, scheduled reports, DSR purges, analytics rollups.

## Advantages
* Single-transaction ACID integrity across domain mutation + ledger journal + outbox event.
* Zero inter-service network serialization overhead for read-heavy facades (RBAC, Entitlements, Pricing).
* Unified deployment, local Docker Compose DX (`P021`), single OpenTelemetry trace process, and one TypeScript language boundary.
* Independent horizontal scaling of API vs. CPU/memory-heavy worker pools without splitting repositories.

## Disadvantages
* Shared CPU/memory blast radius inside `api-core` pods if heavy synchronous work accidentally leaks off worker queues.
* Requires engineering discipline and CI guardrails (`dependency-cruiser`) to prevent hidden coupling.
* Single runtime scaling ceiling for extreme outlier workloads (e.g., AI streaming saturation or huge OLAP analytics).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Module boundary erosion over 33 phases (`AR-03`) | Automated CI `dependency-cruiser` rules + code review gate rejecting cross-module repository imports. |
| Heavy PDF/export work starving HTTP API (`AR-11`) | Mandate zero Chromium/bulk export execution inside `APP_ROLE=api`; route strictly via BullMQ to `worker-rendering`/`worker-batch`. |
| Shared DB connection pool exhaustion | PgBouncer transaction pooling + separate pool size quotas per `APP_ROLE`. |

## Future Migration Considerations
Per `DOC-010` §17.4, a module may be extracted to a standalone service **only** when empirically proven by at least one trigger:
1. **Resource Isolation**: AI Gateway proxy or Chromium renderer saturates pods → first deploy as dedicated `APP_ROLE=ai-gateway` from the same monorepo; split repo only if runtime language changes.
2. **Compliance/Network Enclave**: Dedicated single-tenant VPC AI/RAG or isolated PCI enclave required by Fortune 500 contract.
3. **OLAP Hyper-Scale**: Analytics writes exceed PostgreSQL primary comfort (>100M events/mo) → extract analytics sink to ClickHouse while keeping PG authoritative.
4. **Org Scale**: >40–50 engineers encountering sustained deploy queue contention across independent domains.
