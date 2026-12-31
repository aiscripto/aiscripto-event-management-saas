# PROMPT 013 (Companion) — Technology Decision Matrix

| Attribute | Value |
| :--- | :--- |
| **Document ID** | `DOC-013B-TECHNOLOGY-DECISION-MATRIX` |
| **Prompt Number** | `PROMPT 013` |
| **Prompt Title** | Technology Stack Selection and Validation — Decision Matrix |
| **Phase** | Phase 03 — Architecture (Batch 02: Prompts 011–020) |
| **Primary Companion** | [`docs/architecture/13_TECHNOLOGY_STACK.md`](./13_TECHNOLOGY_STACK.md) |
| **Upstream Dependencies** | `DOC-010`, `DOC-011` (`ADR-001`–`ADR-013`), `DOC-012` |
| **Status** | Completed — Awaiting User Approval *(Specification only; zero packages installed or code modified)* |

### Scoring Scale (`1` = Poor / High Risk · `3` = Adequate / Moderate · `5` = Excellent / Low Risk)
> **Note on Cost, Vendor Lock-In & Maintenance Burden**: All columns are normalized so **higher is better** (`5` = Lowest Cost / Lowest Lock-In / Lowest Maintenance Burden; `1` = Expensive / Heavy Lock-In / High Maintenance Burden).

---

## 1. Frontend & Client Ecosystem

### 1.1 Frontend Framework
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Next.js `16` (App Router)** | **5** | 4 | **5** | **5** | 4 | **5** | 3 | 4 | **5** | **40** | **SELECTED** — Unmatched SSR/ISR SEO microsites + studio flexibility. |
| **Vite + React SPA** *(Starter)* | 3 | **5** | **5** | 4 | 4 | **5** | **5** | **5** | 4 | **40** | Rejected — Lacks native SSR/ISR for custom-domain SEO microsites (`SITE-FR-004`, `PERF-01`). |
| **React Router 7 / Remix** | 4 | **5** | 4 | 4 | 4 | 4 | 4 | 4 | 4 | **37** | Viable, smaller ecosystem for Next/shadcn/ISR surrogate-key patterns. |

### 1.2 Styling & UI Component System
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Tailwind `4` + shadcn/ui (`Radix`)** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | 4 | **5** | **44** | **SELECTED** — Full source ownership, WCAG 2.2 AA, zero-runtime white-label tokens. |
| **MUI (Material UI)** | 4 | 3 | 4 | 4 | 4 | **5** | 3 | 4 | 4 | **35** | Heavy bundle for `web-public`; Pro/X grid licensing costs. |
| **Ant Design** | 4 | 4 | 4 | 4 | 4 | 4 | 3 | 4 | 3 | **34** | Opinionated enterprise aesthetic clashes with white-label theming. |

### 1.3 Form Management & Validation
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **React Hook Form `7` + Zod `4`** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **45** | **SELECTED** — 100% client/server parity, native JSON Schema for OpenAPI 3.1. |
| **TanStack Form + Valibot** | 4 | **5** | 4 | 5 | **5** | 3 | **5** | 4 | 4 | **39** | Strong emerging option, smaller ecosystem/resolver footprint than RHF+Zod. |
| **Formik + Yup** | 3 | **5** | 3 | 2 | 4 | 3 | **5** | 2 | 3 | **30** | Re-render bottlenecks on 100+ field forms; slower maintenance. |

### 1.4 Drag-and-Drop & Visual Workflow Builder
| Layer | Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **DnD** | **`@dnd-kit/core` `6.3`** | **5** | **5** | 4 | **5** | **5** | **5** | **5** | 4 | **5** | **43** | **SELECTED** — Accessible keyboard/touch drag-and-drop. |
| **DnD** | Pragmatic Drag & Drop | 4 | **5** | 4 | **5** | **5** | 4 | **5** | **5** | 4 | **41** | Strong runner-up; slightly less React-ergonomic sortable presets. |
| **DnD** | `react-beautiful-dnd` | 3 | **5** | 4 | 3 | 4 | 3 | **5** | **1** | 3 | **31** | Rejected — Archived/unmaintained. |
| **DAG** | **React Flow (`@xyflow/react` `13`)** | **5** | 4 | **5** | **5** | **5** | **5** | 4 | **5** | **5** | **43** | **SELECTED** — Standard React node-based DAG workflow canvas. |
| **DAG** | Rete.js | 4 | **5** | 3 | 4 | **5** | 3 | 4 | 3 | 3 | **34** | Steeper learning curve; weaker React 19 ergonomics. |
| **DAG** | JointJS+ | **5** | **2** | 3 | **5** | 4 | 3 | **2** | 3 | 3 | **30** | Expensive commercial license lock-in. |

### 1.5 Charts, Rich Text & Data Tables
| Layer | Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Charts** | **Recharts `3` + lazy ECharts `6`** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | 4 | **5** | **44** | **SELECTED** — Best React DX + canvas performance for dense BI. |
| **Charts** | Chart.js only | 3 | **5** | 4 | 4 | **5** | **5** | **5** | 4 | 4 | **39** | Weak for funnels/heatmaps/multi-axis enterprise BI. |
| **Rich Text** | **Tiptap `3` + DOMPurify `3`** | **5** | 4 | **5** | 4 | **5** | **5** | 4 | **5** | **5** | **42** | **SELECTED** — Custom merge-tag nodes, ProseMirror reliability. |
| **Rich Text** | Lexical | 4 | **5** | 3 | **5** | **5** | 4 | 4 | 4 | 4 | **38** | Powerful but steeper API for rapid custom block/tag authoring. |
| **Tables** | **TanStack Table `9`** | **5** | **5** | 4 | **5** | **5** | **5** | **5** | **5** | **5** | **44** | **SELECTED** — Headless, pairs with shadcn/ui, zero license tax. |
| **Tables** | AG Grid Enterprise | **5** | **1** | **5** | **5** | 4 | 4 | **2** | 4 | 4 | **34** | High per-developer commercial licensing fee. |

---

## 2. Backend, API, Real-Time & Async Ecosystem

### 2.1 Backend Framework
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **NestJS `12` (Modular Monolith)** | **5** | **5** | **5** | **5** | **5** | **5** | 4 | **5** | **5** | **44** | **SELECTED** — Ideal DI, guards, modular encapsulation for 48 modules. |
| **Bare Express** *(Starter)* | 3 | **5** | 3 | 4 | 3 | **5** | **5** | **2** | **5** | **35** | Rejected — Lacks structure/guard conventions across 160 FRs. |
| **Fastify Standalone** | 4 | **5** | 4 | **5** | 4 | 4 | **5** | 3 | 4 | **38** | Fast, but team must hand-build DI, OpenAPI & modular boundaries. |
| **Next.js API Routes Only** | 2 | **5** | 4 | 3 | 3 | **5** | 3 | 2 | 3 | **30** | Rejected — Poor fit for BullMQ workers, Socket.IO, Chromium & external APIs. |
| **Go / Java Spring Boot** | **5** | **5** | 3 | **5** | **5** | **5** | 4 | 3 | 4 | **39** | Rejected — Loses shared TS `@repo/form-engine` & Zod logic parity (`AC-029`). |

### 2.2 NestJS HTTP Adapter (`UD-03`)
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Fastify `5.12`** | **5** | **5** | 4 | **5** | **5** | 4 | **5** | **5** | 4 | **42** | **RECOMMENDED (`UD-03`)** — Higher throughput, native Pino, raw-body hooks. |
| **Express `4/5`** | 4 | **5** | **5** | 4 | 4 | **5** | **5** | 4 | **5** | **41** | Safe fallback if any SAML/middleware demands Express specifically. |

### 2.3 API Style
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **REST + OpenAPI `3.1` + SSE/WS** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **45** | **SELECTED** — Edge cacheable, universal partner API & MCP compatibility. |
| **GraphQL** | 4 | **5** | 3 | 3 | 3 | 4 | 4 | 3 | 4 | **33** | Harder HTTP caching, N+1 & query-complexity DoS surface. |
| **tRPC** | 3 | **5** | **5** | 4 | 4 | 4 | 3 | 4 | 2 | **34** | Great internally, poor fit for external Developer API & webhook docs. |

### 2.4 Async Processing & Queues
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **PG Outbox + BullMQ `6` (Redis)** | **5** | **5** | **5** | 4 | **5** | **5** | 4 | **5** | **5** | **43** | **SELECTED** — Sub-second dispatch, priority lanes, zero extra broker ops. |
| **Temporal** | **5** | 3 | 3 | **5** | **5** | 4 | 3 | 2 | 4 | **34** | Deferred behind `WorkflowOrchestratorPort` (overkill Day 1). |
| **Apache Kafka** | **5** | 2 | 2 | **5** | 4 | **5** | 4 | **1** | 4 | **32** | Rejected — Premature ops/cost below `>50K events/s`. |
| **AWS SQS + EventBridge** | 4 | 4 | 3 | **5** | **5** | 4 | **2** | **5** | 4 | **36** | Weak local parity & cloud vendor lock-in compared to BullMQ. |

### 2.5 Authentication & Authorization
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **First-Party NestJS Auth (`Argon2id` + `jose` + `WebAuthn` + `SAML/OIDC`)** | **5** | **5** | 4 | **5** | **5** | 4 | **5** | 3 | **5** | **41** | **SELECTED** — Zero MAU tax on high-volume attendees; tight `FORCE RLS` control. |
| **Auth0 / Clerk / WorkOS** | **5** | **2** | **5** | **5** | **5** | **5** | **2** | **5** | 4 | **38** | Prohibitive MAU fees on attendee/respondent scale + weaker custom RLS coupling. |
| **Keycloak (Self-Hosted)** | **5** | 4 | 2 | 4 | **5** | 4 | 4 | **2** | 4 | **34** | Heavy JVM ops overhead for features cleanly handled inside `MOD-01`. |

---

## 3. Database, ORM, Search, Vector & Storage

### 3.1 Primary Database
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **PostgreSQL `18` GA (`RLS`+`pgvector`+`JSONB`)** | **5** | **5** | **5** | 4 | **5** | **5** | **5** | **5** | **5** | **44** | **SELECTED** — Mandatory ACID ledger/inventory + engine `FORCE RLS` (`CON-02`). |
| **MySQL `8`** | 3 | **5** | 4 | 4 | 3 | **5** | **5** | 4 | 4 | **37** | Lacks native `FORCE RLS` & `pgvector` equivalent. |
| **Cloud Firestore / MongoDB** | 2 | 3 | 4 | **5** | 2 | 4 | **2** | 4 | 3 | **29** | Rejected — Violates `CON-02`; lacks ACID SQL ledger/inventory constraints & RLS. |

### 3.2 ORM (`UD-08` — Confirm Before `P023`)
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Prisma ORM `7.x` (Pinned)** | **5** | **5** | **5** | 4 | 4 | **5** | 4 | **5** | **5** | **42** | **RECOMMENDED (`ADR-002`)** — Battle-tested NestJS DX, `schema.prisma`, `migrate`, driver adapters. |
| **Drizzle ORM** | 4 | **5** | 4 | **5** | **5** | 4 | **5** | **5** | 4 | **41** | Strong alternative (`pgPolicy()` native RLS schema + pure SQL closeness). |
| **Prisma ORM `8.0.1`** | 4 | **5** | 4 | **5** | 4 | 3 | 4 | 3 | 3 | **35** | Too early for GA enterprise launch (total rewrite, drops `$extends`). |
| **TypeORM** | 4 | **5** | 3 | 3 | 3 | 4 | 4 | 2 | 4 | **32** | Rejected — Slower type safety, historical migration drift bugs. |

### 3.3 Search & Vector Infrastructure
| Layer | Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Search** | **PG FTS + `pg_trgm`** *(Stage 1)* | 3 | **5** | **5** | 3 | **5** | **5** | **5** | **5** | **5** | **41** | **SELECTED (Stage 1)** — Inherits `FORCE RLS`, zero sync drift. |
| **Search** | OpenSearch `3.x` *(Stage 2)* | **5** | 3 | 3 | **5** | 4 | **5** | **5** | 3 | 4 | **37** | Deferred behind `SearchPort` (`>10M` records trigger). |
| **Search** | Algolia | **5** | **2** | **5** | **5** | 4 | **5** | **2** | **5** | 4 | **37** | High usage cost + tenant data leaves DB boundary. |
| **Vector** | **`pgvector` inside PG** *(Stage 1)* | 4 | **5** | **5** | 4 | **5** | **5** | **5** | **5** | **5** | **43** | **SELECTED** — Atomic DSR delete + RLS scoping (`BR-041`). |
| **Vector** | Pinecone | **5** | **2** | 4 | **5** | 4 | 4 | **2** | **5** | 4 | **35** | Separate bill + orphan PII chunk risk on rollback/delete. |
| **Vector** | Qdrant (Self-Hosted) | **5** | 4 | 4 | **5** | 4 | 4 | 4 | 3 | 4 | **37** | Clean Stage-2 candidate behind `VectorStorePort` (`>50M` vectors). |

### 3.4 Object Storage
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **AWS S3 (Private/WORM) + Cloudflare R2 (Public/Exports)** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **5** | **45** | **SELECTED** — Enterprise WORM/CRR compliance + `$0` public/export egress. |
| **AWS S3 Only** | **5** | 3 | **5** | **5** | **5** | **5** | 4 | **5** | **5** | **42** | High egress costs on viral event images & 1M-row exports. |
| **GCS Only** | **5** | 4 | 4 | **5** | **5** | 4 | 4 | **5** | 4 | **40** | Strong if GCP selected in `UD-02`. |

---

## 4. AI Infrastructure

| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Custom `AiProviderPort` (`Gemini` primary + `OpenAI`/`Anthropic` failover)** | **5** | **5** | 4 | **5** | **5** | 4 | **5** | 4 | **5** | **42** | **SELECTED** — Full control over metering, PII scrub, SSE, BYOK & zero vendor lock-in. |
| **LangChain / LlamaIndex** | 4 | **5** | 4 | 3 | 3 | **5** | 4 | **2** | 4 | **34** | Rejected — Churn-heavy abstractions obscuring token accounting & guardrails. |
| **Single-Vendor SDK Direct (OpenAI/Gemini only)** | 4 | 4 | **5** | 4 | 4 | **5** | **2** | **5** | 4 | **37** | Rejected — Single-point outage & pricing risk; violates `BR-039`. |

---

## 5. Cloud, Orchestration, IaC, CDN & Observability

### 5.1 Cloud & Container Orchestration (`UD-02`)
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **AWS (`ECS Fargate` → `EKS+KEDA`) + Cloudflare** | **5** | 4 | 4 | **5** | **5** | **5** | 4 | 4 | **5** | **41** | **RECOMMENDED (`UD-02`)** — Low Day-1 ops, seamless K8s scale path, SOC 2/enterprise trust. |
| **GCP (`Cloud Run`/`GKE` + `Cloud SQL`) + Cloudflare** | **5** | 4 | **5** | **5** | **5** | 4 | 4 | **5** | **5** | **42** | Equally strong alternative — verify Vertex AI ZDR & team preference in `UD-02`. |
| **Self-Managed Bare-Metal K8s Day 1** | **5** | **5** | **2** | **5** | 3 | 4 | **5** | **1** | 3 | **33** | Rejected — Excessive SRE burden & slower compliance readiness. |
| **PaaS Only (Vercel/Render/Railway)** | 3 | 3 | **5** | 3 | 3 | 4 | **2** | **5** | 3 | **31** | Rejected — Weak VPC/KMS/private-subnet/ClamAV/custom-TLS control for enterprise SaaS. |

### 5.2 Infrastructure as Code & CI/CD
| Layer | Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **IaC** | **OpenTofu `1.13`** | **5** | **5** | 4 | **5** | **5** | **5** | **5** | 4 | **5** | **43** | **SELECTED** — HCL standard, MPL-2.0 OSS, zero BSL risk. |
| **IaC** | Terraform `1.17` | **5** | 4 | 4 | **5** | **5** | **5** | 3 | 4 | **5** | **40** | BSL license considerations vs. OpenTofu. |
| **IaC** | Pulumi / CDK | **5** | 4 | **5** | **5** | 4 | 4 | 3 | 4 | 4 | **38** | Viable alternative; OpenTofu has broader DevOps hiring pool. |
| **CI/CD** | **GitHub Actions (OIDC)** | **5** | 4 | **5** | **5** | **5** | **5** | 4 | **5** | **5** | **43** | **SELECTED** — Native PR gates, Trivy/Cosign, zero static secrets. |

### 5.3 Observability & Error Tracking
| Option | Functionality | Cost | Dev Prod | Scalability | Security | Community | Lock-In | Maintenance | Integration | Total (`/45`) | Verdict |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **OTel `3.2` + Grafana LGTM + Sentry `11`** | **5** | **5** | 4 | **5** | **5** | **5** | **5** | 4 | **5** | **43** | **SELECTED** — Vendor-neutral OTLP, predictable cost at scale. |
| **Datadog / New Relic** | **5** | **1** | **5** | **5** | **5** | **5** | **2** | **5** | **5** | **38** | Rejected — Severe telemetry bill scaling across high-volume workers/pods. |
| **CloudWatch Logs Only** | 2 | 4 | 2 | 4 | 4 | 4 | **2** | **5** | 3 | **30** | Poor distributed trace UX & multi-service correlation. |

---

## 6. Summary Decision Rule
Technologies scoring **≥40/45** and satisfying **zero conflict with `ADR-001`–`013` and `CON-01`–`04`** are selected as the approved baseline. Lower-scoring options requiring heavy ops (`Kafka`, `Temporal`, `K8s Day-1`, `OpenSearch`, `ClickHouse`, `Qdrant`) are explicitly **deferred behind ports** until empirical load triggers occur.
