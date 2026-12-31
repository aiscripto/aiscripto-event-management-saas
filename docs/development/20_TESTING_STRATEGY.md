# Testing Strategy (`PROMPT 020`)

| Attribute         | Value                                              |
| :---------------- | :------------------------------------------------- |
| **Document ID**   | `DOC-020-TESTING-STRATEGY`                         |
| **Prompt Number** | `PROMPT 020`                                       |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 02)   |
| **Status**        | Active Baseline — Awaiting User Approval           |
| **Runner**        | Vitest `5.1.x` + `@vitest/coverage-v8` + Supertest |

---

## 1. Test Pyramid & Directory Layout

| Layer                          | Location                         | Tooling                                  | Current Status                                                                                                                                     |
| :----------------------------- | :------------------------------- | :--------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unit Tests**                 | `tests/unit/**/*.test.ts`        | Vitest (`node` environment)              | Active — config, env validation, logging/redaction, RFC 7807 errors, storage confinement, health probes, DB/Redis/queue foundations                |
| **Integration / API Tests**    | `tests/integration/**/*.test.ts` | Vitest + Supertest against `createApp()` | Active — HTTP health probes, security headers, correlation IDs, RFC 7807 404/400/500 scrubbing; live PG/Redis ping tests env-gated via `it.skipIf` |
| **End-to-End / Accessibility** | `tests/e2e/`                     | Playwright + `@axe-core/playwright`      | Reserved (Phase 31, Prompt 158)                                                                                                                    |
| **Tenant Isolation & RBAC**    | `tests/security/`                | Real PG + `FORCE RLS` (`CT-01`–`CT-14`)  | Reserved (Phase 31, Prompt 157)                                                                                                                    |
| **Load & Performance**         | `tests/load/`                    | Grafana k6                               | Reserved (Phase 31, Prompt 159)                                                                                                                    |

## 2. Test Scripts

```bash
npm test                  # Run all unit + integration tests
npm run test:unit         # Run fast unit tests only
npm run test:integration  # Run Supertest API & connectivity integration tests
npm run test:coverage     # Run all tests with v8 coverage (text, lcov, json-summary)
npm run test:watch        # Watch mode during local development
npm run ci:check          # Full local CI sequence (repo, boundaries, env, format, lint, tests, builds)
```

## 3. Isolation & Repeatability Rules

- `tests/setup.ts` enforces deterministic test runtime defaults (`NODE_ENV=test`, `LOG_LEVEL=error`, `LOG_PRETTY=false`).
- Unit tests never touch production/external networks or shared mutable filesystems:
  - Storage tests create unique OS temp directories (`fs.mkdtemp`) and clean them up in `afterEach`.
  - Logger tests capture output via in-memory `Writable` streams.
  - API tests invoke `createApp()` in-process via Supertest without binding port `3000`.
- Vitest enables `clearMocks: true` and `restoreMocks: true` globally.
- No real credentials or production URLs may appear in test fixtures.

## 4. Test Database & Service Strategy

- **Local / CI with Docker**:
  - Provision an isolated ephemeral database (`event_saas_test`) using `infrastructure/docker/docker-compose.yml` or a GitHub Actions `services:` container (added when Phase 06 schema migrations land in Prompt 023–025).
  - Run tests using the non-superuser `app_runtime` role to catch RLS gaps early.
- **Environment-Gated Live Connectivity Tests**:
  - `tests/integration/api-health.test.ts` contains live `ping()` tests guarded by `it.skipIf(!process.env['DATABASE_URL'])` and `it.skipIf(!process.env['REDIS_CACHE_URL'])`.
  - When those services are not provisioned, Vitest explicitly reports those tests as **skipped** rather than faking a pass.

## 5. Coverage Reporting

- Configured in `vitest.config.ts` using `@vitest/coverage-v8`:
  - Included: `server/**/*.ts`
  - Excluded: `server/**/*.d.ts`, `server/queue/worker.ts` (CLI bootstrap entrypoint)
  - Output formats: `text` (console summary), `lcov` (`coverage/lcov.info`), `json-summary` (`coverage/coverage-summary.json`)
- Coverage directory `coverage/` is gitignored.
- Hard CI coverage threshold gates will be ratcheted upward once Phase 06–10 domain modules are added.

## 6. Security & Error-Contract Verification

Every API and infrastructure test suite verifies:

- No secret strings, DSN passwords, or raw SQL messages appear in logs or HTTP responses.
- Unexpected errors return `application/problem+json` with `errId: "ERR-000"` and a matching `X-Correlation-Id`.
- Foreign-tenant object storage keys return `404 Not Found` and traversal attempts fail closed.
