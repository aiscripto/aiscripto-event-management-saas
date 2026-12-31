# ADR-004: Independent Next.js Frontends & NestJS Backend Separation

| Attribute | Value |
| :--- | :--- |
| **ADR ID** | `ADR-004` |
| **Status** | **Proposed — Pending Formal Ratification in `PROMPT 012` (`R-09` / `URR-001`)** |
| **Date** | `2026-12-30` |
| **Upstream Refs** | `TDR-02`, `TDR-03`, `R-09` (`DOC-001`), `URR-001` (`DOC-009`), `DOC-010` §2 |
| **Scope** | Frontend/Backend Separation, Monorepo Structure, Runtime Frameworks |

---

## Decision
Separate the frontend and backend into **independently buildable and deployable TypeScript applications** within a pnpm/Turborepo monorepo:
* **Frontend Tier (`Next.js App Router + React 19 + TypeScript + Tailwind CSS + shadcn/ui + Radix UI`)**: `apps/web-portal`, `apps/web-public`, and `apps/web-pwa` (with optional `apps/web-admin` origin isolation).
* **Backend Tier (`NestJS + TypeScript + Fastify/Express adapter + OpenAPI 3.1 + Socket.IO`)**: `apps/api` deployed as `api-core` and `worker-*` roles.
* **Shared Pure Packages**: `packages/ui`, `packages/contracts`, `packages/form-engine`, `packages/pricing-math`, `packages/qr-crypto`, `packages/api-client`.

> **Critical Workspace Reconciliation Disclosure (`R-09` / `URR-001`)**: The current workspace root contains a starter Vite/React/Express template (`package.json`, `vite.config.ts`, `src/`). This ADR preserves the authoritative target architecture from `DOC-001` and `DOC-010` without modifying starter files. Final ratification and migration sequencing from starter Vite/Express to the Next.js/NestJS monorepo must be formally approved in **PROMPT 012 (Technology Decisions)** and executed in **Phase 05 (`P019–022`)**.

## Context
The platform serves sharply different runtime profiles simultaneously:
1. **SEO-critical public Event Websites & high-speed Form Renderer** (`PERF-01`: TTFB `≤200ms`, LCP `≤1.8s`, OpenGraph + `Schema.org/Event` JSON-LD across 10,000+ custom domains).
2. **Dense interactive Studio Portal** (Drag-and-drop Form Builder, Website Editor, React Flow Workflow Designer, BI dashboards, Security Console).
3. **Offline-first Mobile PWAs** (Attendee digital QR wallet and Staff Check-In scanner with encrypted IndexedDB).
4. **Enterprise Backend API** requiring dependency injection, layered guards/interceptors (Auth → Tenant → Entitlement → RBAC → RLS), OpenAPI 3.1 generation, WebSockets, SSE streaming, and clean module boundaries.

## Alternatives
1. **Keep Starter Vite SPA + Bare Express Server**:
   * *Rejected for target production*: Vite SPA lacks native SSR/ISR for SEO custom-domain Event Websites (`SITE-FR-004`, `PERF-01`); bare Express lacks standardized DI, guards, modular encapsulation, and declarative OpenAPI decorators—increasing drift risk across 38 domains.
2. **Full-Stack Next.js Only (API Routes + Server Actions, no NestJS)**:
   * *Rejected*: Weak fit for persistent BullMQ workers, Socket.IO rooms, dedicated `APP_ROLE` worker pools, Headless Chromium isolation, complex NestJS-style DI guards, and clean external API versioning (`/ext/v1`, `/hooks/v1`).
3. **Polyglot Backend (Go/Java/Python + React)**:
   * *Rejected*: Loses shared pure deterministic TypeScript packages (`@repo/form-engine` client+server AST logic parity `AC-029`, `@repo/pricing-math`, Zod contracts), doubling maintenance cost and risking subtle validation divergence.

## Selected Approach
* **Three Independently Deployable Next.js Apps**:
  * `apps/web-portal` (`app.*`, `dev.*`, and isolated origin/CSP `admin.*` or separate `apps/web-admin` build): Authenticated studio with TanStack Query, React Hook Form + Zod, Zustand (canvas state), React Flow (workflows), shadcn/ui + Radix (WCAG 2.2 AA).
  * `apps/web-public` (`*.events.*`, custom domains): SSR/ISR public event microsites, Classic/Conversational Form Renderer, live polls, and checkout UI cached aggressively at edge CDN.
  * `apps/web-pwa` (`m.*`, `checkin.*`): Installable PWAs with Workbox Service Workers, encrypted IndexedDB manifest cache, and WebRTC QR scanning.
* **Single NestJS Backend (`apps/api`)**: REST `/api/v1/*`, Public `/public/v1/*`, Developer `/ext/v1/*`, Webhooks `/hooks/v1/*`, SSE AI streaming, and Socket.IO WebSockets.
* **Strict Contract Coupling Only**: Frontends import **only** OpenAPI-generated typed clients (`@repo/api-client`) and pure logic packages (`@repo/form-engine`, `@repo/contracts`)—never backend modules or Prisma types.

## Advantages
* Independent frontend/backend CI/CD pipelines, scaling policies, and failure isolation (a public traffic spike on `web-public` cannot slow down organizer editing on `web-portal`).
* 100% deterministic logic parity between browser and server for conditional forms, formulas, and validation via shared TypeScript packages.
* Full SSR/ISR SEO performance for custom-domain event microsites.
* Strong enterprise guard/interceptor pipeline and built-in OpenAPI 3.1 contract generation.

## Disadvantages
* Monorepo tooling (`pnpm` workspaces + Turborepo) adds modest initial CI configuration complexity (`P019`).
* Next.js App Router caching semantics require disciplined `Cache-Control` / surrogate-key rules to avoid stale event pages.
* Migration step required to reconcile the starter Vite/Express repository before Phase 05 implementation.

## Risks
| Risk | Mitigation |
| :--- | :--- |
| Unratified runtime mismatch delays Phase 05 (`URR-001`) | Force explicit sign-off decision in `PROMPT 012` before running `P019` scaffolding. |
| Frontend/backend schema drift | Auto-generate `@repo/api-client` from NestJS OpenAPI 3.1 JSON in CI; fail build on uncommitted contract diff. |
| Bundle bloat in `web-public` lowering `LCP` | Isolate heavy studio dependencies (`React Flow`, rich editors) strictly inside `web-portal`, never `web-public`. |

## Future Migration Considerations
* `admin.*` Console can split cleanly out of `apps/web-portal` into a standalone VPC/VPN-restricted `apps/web-admin` deployment with zero code rewrite.
* Native mobile wrappers (iOS/Android App Store binaries, `OPT-03` post-Phase 33) can consume the exact same `/api/v1/*` and delta-sync contracts built for `apps/web-pwa`.
