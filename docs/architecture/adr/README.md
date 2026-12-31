# Architecture Decision Records (ADRs)

This directory contains the authoritative **Architecture Decision Records (ADRs)** created during **PROMPT 011 — Detailed Technical Architecture** (Phase 03: Architecture, Batch 02).

Each ADR documents a major, high-impact architectural decision with complete traceability to upstream approved baselines (`DOC-001` Vision, `DOC-006` PRD, `DOC-007` FRS, `DOC-009` Acceptance & Traceability, `DOC-010` High-Level System Architecture).

> **Governance Note**: Technology runtime alignment between the starter Vite/React/Express workspace template and the target Next.js/NestJS stack (`R-09` / `URR-001`) is tracked explicitly in `ADR-004` with status **Proposed (Pending Prompt 012 Ratification)**.

---

## ADR Index

| ADR ID | Title | Status | Upstream Ref | Target Phase(s) |
| :--- | :--- | :--- | :--- | :--- |
| [ADR-001](./ADR-001-modular-monolith-architecture.md) | Modular Monolith Backend Architecture (No Premature Microservices) | Accepted | `TDR-01`, `DOC-010` §3 | Ph 03, Ph 05–33 |
| [ADR-002](./ADR-002-postgresql-prisma-primary-database.md) | PostgreSQL 16+ with Prisma ORM as Sole Primary System of Record | Accepted | `TDR-04`, `CON-02` | Ph 06, Ph 07–33 |
| [ADR-003](./ADR-003-multi-tenant-rls-isolation.md) | Five-Layer Multi-Tenant Isolation with PostgreSQL `FORCE RLS` & PgBouncer | Accepted | `R-02`, `TENANT-FR-001..004` | Ph 06, Ph 08, Ph 31 |
| [ADR-004](./ADR-004-frontend-backend-separation-nextjs-nestjs.md) | Independent Next.js Frontends & NestJS Backend Separation | Proposed *(Ratify in P012)* | `TDR-02`, `TDR-03`, `R-09`, `URR-001` | Ph 03 (`P012`), Ph 05 (`P019–022`) |
| [ADR-005](./ADR-005-transactional-outbox-and-bullmq.md) | Transactional Outbox Pattern & BullMQ Priority Queues (Temporal Deferred) | Accepted | `TDR-06`, `R-08`, `NFR-05` | Ph 10, Ph 17, Ph 30 |
| [ADR-006](./ADR-006-centralized-ai-gateway-and-pgvector-rag.md) | Centralized Multi-Provider AI Gateway & RLS-Scoped `pgvector` RAG | Accepted | `TDR-05`, `TDR-11`, `AI-FR-001..006` | Ph 18–19, Ph 24 |
| [ADR-007](./ADR-007-payment-abstraction-and-double-entry-ledger.md) | Pluggable Payment Abstraction, Idempotent Webhooks & Double-Entry Ledger | Accepted | `R-04`, `SEC-07`, `PAYMENT-FR`, `LEDGER-FR` | Ph 20, Ph 26 |
| [ADR-008](./ADR-008-auth-jwt-rotation-sso-and-rbac.md) | Rotating JWT/Cookie Auth, MFA, SAML/OIDC SSO & Default-Deny RBAC + ACL | Accepted | `AUTH-FR-001..007`, `ORG-FR-004..005` | Ph 07, Ph 09 |
| [ADR-009](./ADR-009-object-storage-upload-quarantine-and-cdn.md) | S3-Compatible 3-Bucket Storage, Pre-Signed Quarantine Uploads & Isolated CDN | Accepted | `TDR-08`, `SUBM-FR-004`, `SEC-06` | Ph 12, Ph 21, Ph 27 |
| [ADR-010](./ADR-010-redis-caching-and-search-strategy.md) | Multi-Tier Redis Topology & Stage-1 PostgreSQL FTS behind `SearchPort` | Accepted | `TDR-07`, `TDR-10`, `PERF-07` | Ph 12, Ph 24, Ph 30 |
| [ADR-011](./ADR-011-custom-domain-tls-and-edge-routing.md) | Automated Multi-Tenant Custom Domain Routing & Managed Edge ACME TLS | Accepted | `TDR-13`, `SITE-FR-003`, `URR-011` | Ph 16, Ph 32 |
| [ADR-012](./ADR-012-observability-opentelemetry-and-audit-trail.md) | OpenTelemetry Vendor-Neutral Observability & Tamper-Evident Audit Spine | Accepted | `TDR-12`, `NFR-06`, `SEC-FR-003` | Ph 07–09, Ph 27, Ph 30 |
| [ADR-013](./ADR-013-pdf-rendering-and-async-exports.md) | Isolated Headless Chromium PDF/Badge Worker Pool & Streaming Exports | Accepted | `TDR-09`, `AR-11`, `DOC-FR`, `ANALYTICS-FR` | Ph 12, Ph 15, Ph 21, Ph 24 |

---

## ADR Template & Governance Rules
Every ADR must include:
1. **Decision** — Concise statement of the architectural ruling.
2. **Context** — Business, functional, security, and scale drivers forcing the decision.
3. **Alternatives** — Viable options evaluated with objective comparison criteria.
4. **Selected Approach** — Technical blueprint and binding invariants for implementers.
5. **Advantages** — Quantifiable or structural benefits gained.
6. **Disadvantages** — Honest trade-offs and added constraints accepted.
7. **Risks** — Operational/security failure modes and concrete mitigations.
8. **Future Migration Considerations** — Measurable triggers and clean exit/evolution paths.
