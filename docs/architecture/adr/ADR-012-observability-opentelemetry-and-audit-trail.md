# ADR-012: OpenTelemetry Vendor-Neutral Observability & Tamper-Evident Audit Spine

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-012` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-12` & §15) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `NFR-06`, `SEC-FR-003`, `ORG-FR-006`, `AUTH-FR-007`, `NEG-020`, `NEG-060`, `P152` |
| **Scope** | Tracing, Metrics, Logging, Alerting, Immutable Security/Compliance Audit Trails |

---

## Decision
Standardize **100% of telemetry** (traces, metrics, structured logs) on **OpenTelemetry (OTLP)** with an external Collector for zero vendor lock-in, completely separated from **PostgreSQL-persisted, append-only, hash-chained Audit Trails** used for enterprise compliance, forensics, and customer-facing activity history.

## Context
Operational observability (debugging slow queries, queue lag, 5xx spikes) has fundamentally different durability, query, and immutability requirements than compliance auditing (proving who accessed PII, changed RBAC, approved spend, or impersonated a tenant). Dumping compliance audit events into ephemeral log aggregators fails SOC 2/ISO 27001/GDPR accountability reviews, while querying high-cardinality observability spans inside PostgreSQL crushes OLTP performance.

## Alternatives
1. **Proprietary Vendor APM SDKs Directly in App Code (Datadog/New Relic)**:
   * *Rejected*: High vendor lock-in and unpredictable ingestion billing at scale.
2. **Store Compliance Audit Logs Only in Loki/ELK Log Files**:
   * *Rejected*: Short retention windows, hard to serve tenant-isolated customer-facing audit UIs (`ORG-FR-006`), weak transactional coupling with domain mutations.
3. **Unredacted Request/Payload Logging**:
   * *Rejected*: Leaks passwords, tokens, API keys, raw PANs, and PII into third-party observability platforms (`SEC-07`, `BR-105`).

## Selected Approach
* **Operational Telemetry Spine (OTel → Collector → Backend)**:
  * Unified context propagation: W3C `traceparent`, `correlation_id`, and non-PII `tenant_id` across HTTP → NestJS → Prisma → Outbox → BullMQ → AI/Payment adapters.
  * **Traces**: OTel → Tempo / Jaeger / (swappable SaaS APM).
  * **Metrics**: Prometheus → Grafana (RED Golden Signals, PgBouncer saturation, BullMQ depth/DLQ, AI TTFT/cost/failover, SSL expiry, RLS error counter).
  * **Logs**: Structured JSON (`Pino`) with mandatory **automatic PII/secret redaction serializer** (strips `authorization`, `cookie`, `password`, `apiKey`, PAN/CVV, sensitive form answers) → Loki / OpenSearch.
  * **Frontend RUM & Errors**: Sentry (or OTel Web SDK) capturing Core Web Vitals (`PERF-01`), PWA sync errors, and source-mapped exceptions.
  * **P0 Immediate Alerts**: Any RLS policy violation attempt, cross-tenant spoofing spike, payment webhook backlog, PG replication lag `>10s`, or 5xx error burn `>0.5%`.
* **Compliance & Customer Audit Spine (PostgreSQL Append-Only)**:
  * Separate domain tables: `auth_audit_logs`, `org_audit_logs`, `security_audit_logs`, `approval_decisions`, `checkin_logs`, `event_status_history`.
  * Enforced by **PostgreSQL append-only triggers** denying `UPDATE`/`DELETE` to `app_runtime` role (`NEG-020`).
  * `security_audit_logs` maintains a **SHA-256 hash chain** (`prev_hash`, `entry_hash`) enabling automated offline tamper-detection verification (`AC-136`).
  * Enterprise tenants can stream `security_audit_logs` / `org_audit_logs` to external SIEM sinks (Splunk/Sentinel/Datadog) via buffered async webhooks/export (`P137`).

## Advantages
* Swap observability vendors purely via OTel Collector config—zero app code edits.
* Transactional guarantee that every sensitive mutation writes its audit row inside the exact same DB commit.
* Zero accidental PII/secret leakage in developer logs or tracing spans.
* Cryptographically verifiable audit integrity for enterprise procurement.

## Disadvantages
* Operating an OTel Collector + Grafana stack (or paying managed APM) requires modest ongoing tuning of trace sampling ratios at high QPS.
* Hash-chaining `security_audit_logs` requires serialized tail reads/advisory lock per tenant/partition if strict linear chaining is desired under high write burst (mitigated by per-tenant chain heads or batched Merkle checkpoints).

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Trace ingestion cost explodes under 2,500 req/s viral forms | Head/tail-based sampling: sample `100%` of errors, slow requests (`>500ms`), payments, auth, and AI; sample `1–5%` of healthy `200 OK` public reads. |
| Telemetry outage stalls API latency | Async non-blocking OTel batch exporter with bounded drop-on-full buffer; observability never blocks HTTP checkout. |
| Accidental PII logged in exception message | Custom error sanitizer + CI regex tests asserting redaction of JWT, API key, email, and PAN patterns. |

## Future Migration Considerations
Audit log partitions older than active hot-query window (e.g., >12 months) archive automatically as signed Parquet/JSONL objects into immutable **S3 Object Lock (WORM)** Glacier storage retaining 7-year compliance accessibility at minimal cost.
