# Applications (`apps/`)

Target application boundaries per `DOC-011` §2 and `ADR-004` (independent Next.js frontends + NestJS modular monolith backend).

| Directory | Responsibility | Target Framework | Activation |
| :--- | :--- | :--- | :--- |
| `apps/api/` | Single modular monolith backend (`APP_ROLE=api` & `worker-*`), 28 module packages | NestJS 12 + Fastify 5 + Prisma 7 | Post-`UD-01` approval (Prompts 020–026+) |
| `apps/web-portal/` | Authenticated organizer studio, form/site/workflow builders, BI, billing | Next.js 16 + React 19 + Tailwind 4 | Post-`UD-01` approval |
| `apps/web-public/` | SSR/ISR event microsites, custom domains, public form renderer, checkout | Next.js 16 + React 19 + Tailwind 4 | Post-`UD-01` approval |
| `apps/web-pwa/` | Attendee digital QR wallet & offline-first staff check-in scanner | Next.js 16 + Serwist + IndexedDB | Phase 25 (Prompts 126–129) |
| `apps/web-admin/` | Isolated Platform Super Admin console (optional standalone origin per `UD-04`) | Next.js 16 + MFA/IP allowlist | Phase 29 (Prompts 145–148) |

> **Current Workspace State**: The working starter application in root `src/` (React 19 + Vite 8 + Tailwind 4) and `server.ts` (Express 4 + Vite middleware + Zod env validation + health probes) is intentionally preserved until `UD-01` migration sign-off.
