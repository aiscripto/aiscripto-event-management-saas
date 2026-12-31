# Engineering Standards (`PROMPT 020`)

| Attribute         | Value                                                             |
| :---------------- | :---------------------------------------------------------------- |
| **Document ID**   | `DOC-020-ENGINEERING-STANDARDS`                                   |
| **Prompt Number** | `PROMPT 020`                                                      |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 02)                  |
| **Status**        | Active Baseline — Awaiting User Approval                          |
| **Aligned Docs**  | `DOC-011`, `DOC-012`, `DOC-013`, `DOC-014`, `DOC-015`, Prompt 019 |

---

## 1. TypeScript & Type Safety

- Root `tsconfig.json` preserves compatibility with the existing starter UI in `src/`.
- `tsconfig.strict.json` enforces strict type safety across all backend, infrastructure, script, package, and test code (`server.ts`, `server/**/*.ts`, `scripts/**/*.ts`, `packages/**/*.ts`, `tests/**/*.ts`):
  - `strict: true`
  - `noUnusedLocals: true`
  - `noUnusedParameters: true`
  - `noImplicitReturns: true`
  - `noUncheckedIndexedAccess: true`
- Avoid `any`. Use `unknown` plus Zod validation or explicit type guards at trust boundaries.

## 2. Formatting & Code Style

- Prettier configuration lives in `.prettierrc.json`:
  - `semi: true`, `singleQuote: true`, `trailingComma: "es5"`, `printWidth: 100`, `tabWidth: 2`, `endOfLine: "lf"`.
- Shared editor defaults live in `.editorconfig`.
- Run `npm run format` to apply formatting and `npm run format:check` in CI and before PR submission.

> **ESLint Compatibility Note**: The repository ships TypeScript `7.0.2` (Go-based compiler) as verified in `DOC-013`. Traditional ESLint TypeScript parser plugins are deferred until TS 7 plugin parity is validated during the `UD-01` migration gate. In the interim, strict type checking (`npm run lint:strict`), Prettier formatting (`npm run format:check`), repository hygiene (`npm run verify:repo`), and static module boundary enforcement (`npm run check:boundaries`) serve as the active automated code-quality gates.

## 3. Naming Conventions

| Artifact              | Convention          | Example                                                 |
| :-------------------- | :------------------ | :------------------------------------------------------ |
| Files & directories   | `kebab-case`        | `request-context.ts`, `error-catalog.ts`                |
| Types & interfaces    | `PascalCase`        | `AppConfig`, `ProblemDetails`, `ObjectStoragePort`      |
| Classes               | `PascalCase`        | `AppError`, `LocalFilesystemStorageAdapter`             |
| Functions & variables | `camelCase`         | `loadConfig`, `buildTenantRedisKey`                     |
| Constants & enums     | `UPPER_SNAKE_CASE`  | `ERROR_CATALOG`, `QUEUE_NAMES`, `CORRELATION_ID_HEADER` |
| Test files            | `<subject>.test.ts` | `env-validation.test.ts`, `api-health.test.ts`          |

## 4. Import Organization

Order imports cleanly at the top of each module:

1. Node.js built-in modules (`node:crypto`, `node:fs/promises`, `node:path`)
2. External packages (`express`, `zod`, `pino`, `pg`, `ioredis`, `bullmq`)
3. Internal absolute/aliased modules or relative sibling modules (`../config/config.ts`, `../errors/app-error.ts`)
4. Type-only imports use `import type` where possible.

## 5. Module Boundary Rules (`scripts/check-boundaries.ts`)

Automated enforcement via `npm run check:boundaries` blocks:

- Direct `pg` imports outside `server/database/connection.ts`
- Direct `ioredis` imports outside `server/cache/redis.ts`
- Direct `bullmq` imports outside `server/queue/queue.ts` and `server/queue/worker.ts`
- Dynamic code execution (`eval`, `new Function`) in server code
- Shell execution (`child_process`) in server runtime code
- Raw `console.log`/`info`/`warn`/`debug` calls in server modules (use the structured Pino logger instead)

As business modules are introduced (Phase 07+), extend this script (or `dependency-cruiser` per `DOC-013`) to enforce domain boundaries and AI SDK isolation.

## 6. Error Handling Conventions

- Every server/API error flows through `server/errors/app-error.ts` and `server/middleware/error-handler.ts`.
- Wrap async Express route handlers with `asyncHandler(...)` so rejected promises never go unhandled.
- Throw typed `AppError` subclasses (`BadRequestError`, `ValidationError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`, `UnsupportedFileError`, `RateLimitError`, `ServiceUnavailableError`, `DatabaseError`).
- Return `application/problem+json; charset=utf-8` matching RFC 9457 / RFC 7807 and `docs/architecture/14_API_ERROR_STANDARDS.md`.
- Never return stack traces, SQL text, constraint names, internal hostnames, or credentials to clients.
- Conceal foreign-tenant resource lookups with `404 NOT_FOUND` instead of `403`.

## 7. Logging & Secret-Handling Conventions

- Obtain loggers through `createLoggerFromConfig(config)` or `getLogger()` (`server/logging/logger.ts`).
- Include structured `event` names (e.g., `http.request.completed`, `database.pool.error`, `worker.job.failed`) rather than concatenating untrusted data into message strings.
- Correlation IDs are automatically attached via `AsyncLocalStorage` and propagated in the `X-Correlation-Id` response header.
- Never log passwords, access/refresh tokens, API keys, private keys, cookies, `Authorization` headers, payment card numbers (`PAN`/`CVV`), or unmasked PII.
- Redaction runs automatically via `server/logging/redaction.ts` for both keys and known credential value patterns.

## 8. Code Review Expectations

Every pull request must confirm:

1. No secrets, `.env` files, or raw credentials committed.
2. Changes preserve existing module boundaries and approved architecture (`DOC-011`–`015`).
3. New server logic includes unit tests and, for HTTP endpoints, Supertest integration tests.
4. Errors follow RFC 7807 with zero internal data leakage.
5. Tenant-scoped keys (`Redis`, `ObjectStorage`, job envelopes) enforce `tenantId` isolation.
6. All CI checks (`npm run ci:check`) pass honestly with failures disclosed rather than bypassed.
