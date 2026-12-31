# ADR-006: Centralized Multi-Provider AI Gateway & RLS-Scoped `pgvector` RAG

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-006` |
| **Status** | Accepted (Aligned with `DOC-010` `TDR-05`, `TDR-11` & §8) |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `R-03`, `BO-04`, `BO-05`, `AI-FR-001..006`, `BR-039..042`, `AC-069..074`, `AR-06` |
| **Scope** | LLM Routing, Prompt Versioning, Cost Metering, RAG Embeddings, Tool Guardrails |

---

## Decision
Route **100% of AI/LLM, embedding, moderation, and RAG traffic** through a single **Centralized AI Model Gateway (`modules/ai-gateway`)** supporting multi-provider failover (Gemini primary, OpenAI/Anthropic/Regional ZDR fallbacks), and store Knowledge Base vector embeddings in **PostgreSQL `pgvector`** behind mandatory **`FORCE ROW LEVEL SECURITY`**. Direct LLM vendor SDK imports outside `modules/ai-gateway` are strictly prohibited.

## Context
The platform delivers **8 specialized AI assistants** (`P092–099`), AI workflow nodes (`P082`), and AI Business Insights (`P125`). Without a centralized gateway:
* Uncapped LLM usage destroys SaaS gross margins (`R-03`, target `≥75%` GM `HY-04`).
* Single-provider `429`/`503` outages break core AI copilots (`EC-042`).
* Storing RAG vectors in an external vector database without PG RLS risks leaking confidential tenant or `INTERNAL`-only documents to public attendee chatbots (`BR-041`, `BR-049`).
* Allowing LLMs direct mutating access to payments, refunds, ticket inventory, or signatures creates severe financial/prompt-injection liability (`BR-040`).

## Alternatives
1. **Direct Provider SDK Calls per Assistant Module**:
   * *Rejected*: Fragmented API keys, inconsistent PII scrubbing, broken cost accounting, no unified prompt rollback or failover (`BR-039`).
2. **External Dedicated Vector DB (Pinecone / Weaviate / Qdrant) Day-1**:
   * *Rejected*: Extra vendor cost, dual-write deletion lag on GDPR DSR erasures/doc deletes, lacks native PostgreSQL `FORCE RLS` guarantee alongside relational tables. *(Clean `VectorStorePort` retained for future swap).*
3. **Single AI Vendor Hardcoding**:
   * *Rejected*: Vendor lock-in, poor cost/latency tiering (expensive reasoning model used for trivial tasks), zero outage resilience.

## Selected Approach
Seven-stage pipeline inside `modules/ai-gateway`:
1. **Entitlement & Budget Gate**: Checks tenant feature access (`403 ERR-056`) and monthly USD/token cap (80%/95% alerts, hard block `402 ERR-055` without impacting public checkout).
2. **Input Guardrails & PII Redactor**: Prompt-injection classifier + secret/PII scrubbing prior to outbound provider calls (`422 ERR-057`).
3. **Versioned Prompt Registry**: SemVer templates (`DEV`/`STAGE`/`PROD`) with strict input variable schemas enabling instant rollback in `≤5s` without code redeploys (`AC-071`).
4. **RLS-Scoped `pgvector` RAG Retriever**: Stores `embedding vector(1536)` with HNSW index; queries enforce `tenant_id`, `workspace_id`, and `visibility_scope` (`PUBLIC_EVENT` vs `INTERNAL`) via PostgreSQL `FORCE RLS`. Deleted documents cascade-delete chunks atomically.
5. **Multi-Provider Router & Circuit Breaker**: Tiered model classes (`flash` for low-latency chat/classification, `reasoning` for planning/DAG/BI synthesis). Primary: **Google Gemini**; Fallbacks: **OpenAI**, **Anthropic**, and **Enterprise Regional ZDR / KMS-encrypted BYOK** endpoints. Automatic failover before stream starts.
6. **Typed JSON-Schema Tool Registry**: Exposes strictly read-only lookup tools, semantic BI AST builders (never raw SQL — `BR-052`), and draft creators (never auto-publish, auto-pay, auto-refund, or auto-sign — `BR-040`).
7. **Token & Cost Metering Ledger**: Records exact `prompt_tokens`, `completion_tokens`, `embedding_tokens`, latency, provider, model, and calculated USD cost to immutable partitioned `ai_usage_ledger`.

## Advantages
* Zero vendor lock-in with transparent cost/quality routing and automatic outage failover.
* Strongest possible RAG isolation guarantee (`FORCE RLS` + transactional document deletion).
* Predictable SaaS unit economics with real-time per-tenant cost visibility.
* Single enforcement point for security, evaluation harnesses (`P091`), and compliance audits.

## Disadvantages
* Gateway adds a thin (~5–20ms) pre/post processing latency overhead (negligible against LLM TTFT of 500–3,500ms).
* `pgvector` HNSW indexes require RAM sizing once embeddings exceed ~5–10M rows.
* Multi-provider abstraction must normalize subtle differences in tool-calling and streaming formats.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Prompt injection exfiltrates secrets or `INTERNAL` docs (`NEG-052/053`) | Strict RAG scope filter in SQL/RLS, zero mutating financial tools, output scrubbing, automated golden-set AI-Eval suite (`≥95%` pass gate in CI). |
| Long SSE AI streams exhaust API worker threads | Dedicated HTTP/2 SSE timeout config + optional `APP_ROLE=ai-gateway` deployment role isolation. |
| Provider pricing changes skew USD metering | Store versioned provider pricing table in DB; recalculate ledger accuracy within `±1%` of vendor invoices (`AC-072`). |

## Future Migration Considerations
* `VectorStorePort` enables seamless migration to **Qdrant / managed OpenSearch Vector / dedicated `pgvector` read replica** if total vectors exceed 10M+ or dedicated high-QPS ANN tuning becomes necessary.
* Heavy AI traffic can deploy as an isolated `APP_ROLE=ai-gateway` container group from the same monorepo with zero code rewrite.
