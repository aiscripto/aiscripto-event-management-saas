# ADR-010: Multi-Tier Redis Topology & Stage-1 PostgreSQL FTS behind `SearchPort`

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-010` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-07`, `TDR-10` & §12) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `PERF-07`, `TENANT-FR-004`, `SURVEY-FR-002`, `SUBM-FR-005`, `AC-036`, `AC-038` |
| **Scope** | Caching, Ephemeral Counters, Distributed Locks, Rate Limits, Full-Text Search |

---

## Decision
Deploy **Redis 7+ Multi-AZ** logically/physically separated into **Cache/Ephemeral vs. Queue (BullMQ AOF)** pools (with mandatory `t:{tenant_id}:` key prefixing), and implement **Stage-1 Search using PostgreSQL Full-Text Search (`tsvector`) + `pg_trgm` + GIN indexes** behind a typed **`SearchPort`** abstraction (deferring OpenSearch/Meilisearch until measured scale triggers apply).

## Context
The platform mixes volatile cache needs (custom-domain lookups, RBAC permission sets, published form ASTs), atomic high-velocity ephemeral state (live poll vote tallies at 5,000 votes/3s, sliding-window rate limiters, distributed locks), and durable job queues (BullMQ). Mixing volatile LRU eviction caches with BullMQ keys on a single Redis instance risks evicting queued jobs under memory pressure! Meanwhile, operating OpenSearch/Elasticsearch from Day-1 introduces heavy JVM ops (~$400–$1,500/mo), dual-write sync bugs, and extra tenant-isolation failure surfaces.

## Alternatives
1. **Single Redis Instance with `allkeys-lru` for Cache + BullMQ**:
   * *Rejected*: Evicts BullMQ metadata keys when cache fills—causing catastrophic silent job corruption.
2. **Memcached for Cache + Separate MQ**:
   * *Rejected*: Lacks Lua scripts, Redis data structures (`HINCRBY`, sorted sets), Pub/Sub, and Socket.IO/BullMQ compatibility.
3. **OpenSearch / Elasticsearch Day-1**:
   * *Rejected*: Premature operational complexity and cost; PostgreSQL FTS + GIN handles millions of indexed rows with native `FORCE RLS` automatically.

## Selected Approach
* **Dual Redis Pools (Managed Multi-AZ)**:
  * **`redis-cache`** (`maxmemory-policy: volatile-lru`): Custom domain `dom:{host} → tenant_id`, RBAC sets `t:{tid}:rbac:{uid}`, entitlement snapshots, version-pinned form ASTs, rate limiters (`rl:{scope}:{key}`), Socket.IO Pub/Sub adapter, live poll hashes (`t:{tid}:poll:{id}`).
  * **`redis-queue`** (`maxmemory-policy: noeviction`, **AOF persistence enabled**): Dedicated exclusively to BullMQ queues, delayed timers, and per-tenant concurrency semaphores.
* **Strict Cache Governance**:
  * All tenant keys pass through `TenantRedisService` automatically prepending `t:{tenant_id}:` (`TENANT-FR-004`).
  * Redis is **never** the source of truth for ticket inventory, payment states, or ledger balances.
  * Immediate invalidation via Pub/Sub on RBAC/ACL/domain/suspension edits (`≤1s` convergence).
* **Stage-1 Search (`SearchPort` → PostgreSQL)**:
  * Weighted `tsvector` + `pg_trgm` trigram similarity + targeted JSONB GIN indexes for submissions, contacts, attendees, events, and audit logs.
  * Automatically inherits PostgreSQL **`FORCE RLS`** (`0` cross-tenant search leak surface) and transactional consistency (zero eventual-consistency lag after form submit or attendee creation).
  * Queries execute on **PostgreSQL Read Replicas** for heavy dashboards (`PERF-07`: `≤800ms` on 100K rows).

## Advantages
* Eliminates BullMQ eviction risk completely via `noeviction` pool separation.
* Zero extra search cluster ops, zero dual-write sync drift, and automatic RLS enforcement in Stage 1.
* Sub-millisecond RBAC/domain lookups and burst-absorbing live poll counters.

## Disadvantages
* Running two Redis clusters/instances modestly increases baseline managed cache cost vs. one tiny instance (still far cheaper than incident recovery from evicted queues).
* PostgreSQL FTS offers weaker faceted typo-tolerant global search than dedicated OpenSearch at >20M+ heterogeneous documents.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Cache stampede on viral event publish/invalidation | Singleflight/jittered TTLs + CDN layer absorbing majority of public reads ahead of Redis. |
| Loss of live poll tally during Redis restart | Periodically flush poll deltas to PG every 2–5s; vote log persists durably in PG/queue. |
| Unbounded JSONB GIN index write slowdown | Index only promoted/searchable extracted columns (`search_vector`) + selective GIN keys (`jsonb_path_ops`). |

## Future Migration Considerations
When cross-domain full-text queries exceed PostgreSQL Read Replica comfort (typically >10–20M searchable submission/contact records or heavy multi-facet fuzzy search SLAs), swap the `SearchPort` implementation to **OpenSearch / Meilisearch** fed asynchronously from the Transactional Outbox (`outbox_events`) with mandatory tenant-scoped index aliases/filters.
