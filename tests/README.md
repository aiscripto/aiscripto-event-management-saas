# Automated Test Suites (`tests/`)

Organized test pyramid aligned with `DOC-013` §1 and Phase 31 (`Prompts 154–159`):

- `tests/unit/` — Fast Vitest unit tests (config, env validation, logging/redaction, RFC 7807 errors, storage, health probes, DB/Redis/queue foundations)
- `tests/integration/` — Supertest HTTP API tests against `createApp()` plus env-gated live PostgreSQL / Redis connectivity checks
- `tests/e2e/` — Playwright real-browser end-to-end & `@axe-core/playwright` WCAG 2.2 AA tests
- `tests/security/` — Multi-tenant `FORCE RLS` & RBAC isolation certification (`CT-01`–`CT-14`, Prompt 157)
- `tests/load/` — Grafana k6 flash-sale & submission ingestion benchmarks (Prompt 159)

Run tests with:

```bash
npm test                  # unit + integration
npm run test:unit         # unit only
npm run test:integration  # integration only
npm run test:coverage     # unit + integration with v8 coverage
```
