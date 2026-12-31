# CI/CD and Development Workflow Foundation (`PROMPT 022`)

| Attribute         | Value                                                                                                                   |
| :---------------- | :---------------------------------------------------------------------------------------------------------------------- |
| **Document ID**   | `DOC-022-CI-CD-WORKFLOW`                                                                                                |
| **Prompt Number** | `PROMPT 022`                                                                                                            |
| **Prompt Title**  | CI/CD and Development Workflow Foundation                                                                               |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 03: Prompts 021–030)                                                       |
| **Dependencies**  | `DOC-011`, `DOC-013`, `DOC-015`, Prompt 019 (`REPOSITORY_STRUCTURE.md`), Prompt 020 (`20_*.md`), Prompt 021 (`21_*.md`) |
| **Status**        | Active Foundation — Awaiting User Approval                                                                              |

---

## 1. Repository Baseline & Scope Boundary

Inspection prior to Prompt 022 confirmed:

- An existing single-job `.github/workflows/ci.yml` existed from Prompt 020 (upgraded in place here rather than replaced blindly).
- **No `.git` directory is initialized** inside this workspace sandbox; no Git branches, history, or remotes were modified, renamed, or fabricated.
- **No `package-lock.json` is committed** (only `bun.lock` exists). GitHub Actions workflows enforce deterministic `npm ci` once maintainers commit `package-lock.json` (or migrate CI to `pnpm` after `UD-01` approval).
- **No automated staging or production deployments** are performed by Prompt 022 workflows. Cloud infrastructure provisioning and deployment pipelines belong to **Phase 32 (`PROMPT 160–162`)**.

Companion release governance lives in [`docs/development/22_RELEASE_PROCESS.md`](./22_RELEASE_PROCESS.md).

---

## 2. Git Branching Strategy & Commit Standards

> **Rule**: Never rename existing branches, rewrite shared history, or force-push (`git push --force`) without explicit incident authorization.

### 2.1 Branch Taxonomy

| Branch Pattern        | Purpose                                           | Created From        | Merges Into                   | Direct Push? |
| :-------------------- | :------------------------------------------------ | :------------------ | :---------------------------- | :----------- |
| `main`                | Protected production-ready release line           | Initial repo branch | Tagged releases (`vX.Y.Z`)    | **Blocked**  |
| `develop`             | Protected integration branch for upcoming release | `main`              | `release/*` → `main`          | **Blocked**  |
| `feature/<id>-<slug>` | New features and prompt deliverables              | `develop`           | `develop` (via PR)            | Feature only |
| `bugfix/<id>-<slug>`  | Non-urgent defect fixes for upcoming release      | `develop`           | `develop` (via PR)            | Branch only  |
| `release/<version>`   | Release stabilization, docs & version bump only   | `develop`           | `main` + back-merge `develop` | **Blocked**  |
| `hotfix/<id>-<slug>`  | Urgent production-blocking security/bug fixes     | `main`              | `main` + back-merge `develop` | Branch only  |

_Note_: Until the team creates `develop` on the remote repository, feature PRs may target `main` directly while keeping `CI Required Gate` mandatory. Both `main` and `develop` are already wired in `.github/workflows/ci.yml` and `.github/workflows/pr-validation.yml`.

### 2.2 Commit Message Standard (Conventional Commits 1.0.0)

All PR titles (and squash-merge commits) must follow:

```text
<type>(<optional-scope>): <imperative summary>
```

Allowed types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.

Examples:

- `ci(workflow): add parallel quality, test, and build jobs`
- `feat(forms): validate conditional visibility expressions`
- `fix(auth)!: rotate refresh tokens on reuse detection`

Breaking changes use `!` before `:` and a `BREAKING CHANGE:` footer explaining migration steps.

---

## 3. Pull Request Process & Review Requirements

Every change entering `main` or `develop` must go through a Pull Request using [`.github/pull_request_template.md`](../../.github/pull_request_template.md):

1. **Right-sized scope**: One logical concern or sequential prompt per PR.
2. **PR title validation**: Checked automatically by `PR Governance Validation` (`.github/workflows/pr-validation.yml`).
3. **Self-verification**: Run `npm run ci:check` locally before opening the PR and paste actual pass/skip results.
4. **Automated status gates**:
   - Required check: **`CI Required Gate`** (`ci-summary` job inside `ci.yml`)
   - Required check: **`Validate PR Title, Secrets & Migrations`** (`validate-pr` job inside `pr-validation.yml`)
5. **Code review minimums**:
   - Standard PRs: **1 approving review** from a maintainer other than the author.
   - Security, auth, RBAC, RLS, payment ledger, CI workflow, or `database/` schema PRs: **2 approving reviews** (including designated security/architecture owner).
   - Dismiss stale approvals automatically on new commits.
   - All review conversations must be resolved before merge.
6. **Merge method**: **Squash and merge** for `feature/*` and `bugfix/*` branches into `develop` (or `main`). Use merge commits when promoting `release/*` or `hotfix/*` back into `develop`.
7. **Failure reporting**: Do not bypass failing checks, add `--no-verify`, or delete failing tests. Document any environment-gated skips (e.g., live PostgreSQL/Redis tests without Docker).

---

## 4. Continuous Integration Pipeline Architecture

### 4.1 Workflows in `.github/workflows/`

| Workflow File                           | Triggers                                                         | Purpose                                                                                                     | Deploys? |
| :-------------------------------------- | :--------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :------: |
| `.github/workflows/ci.yml`              | `pull_request` / `push` (`main`, `develop`), `workflow_dispatch` | Parallel quality, boundary, env, format, type, test/coverage, build, client secret-scan & summary gate      |  **No**  |
| `.github/workflows/pr-validation.yml`   | `pull_request` (title, diff, label events)                       | Conventional Commit PR title check, blocked secret/state file guard, destructive SQL migration label guard  |  **No**  |
| `.github/workflows/release-dry-run.yml` | `workflow_dispatch` (manual SemVer + profile)                    | Non-deploying release verification, strict env schema smoke check, SHA-256 checksums, release artifact pack |  **No**  |

### 4.2 `ci.yml` Job DAG & Caching

```text
pull_request / push (main, develop)
  ├── hygiene-and-security   (verify:repo, check:workflows, check:boundaries, check:env dev/test, npm audit advisory)
  ├── code-quality           (format:check incl. YAML/MD, lint, lint:strict)
  ├── test                   (test:unit, test:integration, test:coverage → uploads coverage/ artifact, 14d)
  └── build                  (vite build, esbuild server.js, dist/ secret scan → uploads dist/+server.js, 7d)
            │
            ▼
       ci-summary            (if: always() — publishes Markdown table to GITHUB_STEP_SUMMARY & enforces single gate)
```

- **Caching**: `actions/cache@v4` caches `~/.npm` keyed by OS, `.nvmrc`, and `hashFiles('package-lock.json', 'package.json')` to speed up repeated runs without hiding lockfile drift.
- **Concurrency**: Pull requests cancel superseded in-progress runs (`cancel-in-progress: ${{ github.event_name == 'pull_request' }}`). Pushes to `main`/`develop` complete cleanly.
- **Timeouts**: Every job enforces an explicit `timeout-minutes` ceiling (5–20 minutes).
- **Artifacts**:
  - `test-coverage-<run_id>` (`coverage/lcov.info`, `coverage/coverage-summary.json`) — retained **14 days**.
  - `build-artifacts-<sha>` (`dist/`, `server.js`) — retained **7 days**.
  - `release-candidate-<version>` (`release-bundle/` + `SHA256SUMS.txt`) — retained **30 days** (dry-run workflow).

### 4.3 Planned Pipeline Expansions (Later Phases)

- **Phase 06 (`PROMPT 023–025`)**: Add ephemeral `pgvector/pgvector:pg18` and dual `redis:8-alpine` GitHub Actions `services:` containers to run Prisma migrations and integration tests as non-superuser `app_runtime`.
- **Post-`UD-01` Monorepo Migration**: Switch `npm ci` to `pnpm install --frozen-lockfile` + `turbo run` remote caching across `apps/*` and `packages/*`.
- **TS 7 ESLint Parity Gate**: Enable ESLint alongside `lint:strict`, `format:check`, and `check:boundaries` once TypeScript 7 parser plugin support is verified (`20_ENGINEERING_STANDARDS.md`).
- **Phase 27 & 31–32 (`PROMPT 135`, `157–162`)**: Promote dependency audits to hard blocking gates, add container image scanning (`Trivy`), `SBOM` + `Cosign` attestation, `Playwright` + `@axe-core` E2E, `CT-01`–`CT-14` RLS tests, and `k6` performance smoke tests.

---

## 5. Environment & Secret Protection

Aligned with `DOC-015` (`SC-001`–`057`) and `DOC-021`:

| Environment   | Secret Storage Mechanism                                         | CI Access Policy                                                              | Rotation / Protection                     |
| :------------ | :--------------------------------------------------------------- | :---------------------------------------------------------------------------- | :---------------------------------------- |
| `development` | Local gitignored `.env` (`.env.example` holds placeholders only) | Never uploaded or shared in CI                                                | Local developer sandbox credentials only  |
| `test`        | Ephemeral synthetic CI env values / test containers              | Non-sensitive values defined in workflow `env:`; no production keys allowed   | Stateless per run                         |
| `staging`     | Cloud Secrets Manager + KMS (`USD-01`: AWS recommended)          | **Keyless OIDC federation** (short-lived token; GitHub `staging` Environment) | `90-day` DB/Redis/SMTP; reviewer optional |
| `production`  | Cloud Secrets Manager + KMS (isolated AWS/GCP account/VPC)       | **Keyless OIDC federation**; **zero** long-lived cloud keys in GitHub Secrets | Required human approvers; `90-day` cycle  |

### Mandatory Secret-Handling Rules

1. **Zero secrets in Git, workflows, Docker images, or logs**: `verify:repo`, `check:workflows`, and `dist/` build scans reject AWS keys, `sk_live_`/`sk_test_` keys, GitHub PATs, and PEM private keys.
2. **No frontend secret leakage**: `server/config/env.ts` blocks sensitive variable names prefixed with `VITE_` or `NEXT_PUBLIC_`.
3. **No untrusted expression injection**: Workflows pass untrusted PR metadata (e.g. `github.event.pull_request.title`) through `env:` variables instead of interpolating `${{ ... }}` directly inside shell scripts.
4. **No `pull_request_target` with checkout**: All PR workflows use `pull_request` so forks never receive repository write tokens or secrets.
5. **Enable GitHub Native Controls** upon remote repo setup: Secret Scanning, Push Protection, Dependabot security updates, and `main`/`develop` branch protection.

---

## 6. Database Workflow & Safe Migration Strategy

> **Status**: PostgreSQL schema, Prisma 7 configuration, and `FORCE RLS` policies start in **Phase 06 (`PROMPT 023–025`)**. This section establishes the mandatory workflow gate ahead of Phase 06.

### 6.1 Expand-and-Contract Rule (Zero-Downtime Migrations)

Every breaking schema change MUST be split across releases:

1. **Expand**: Add nullable column / new table / new index (`CREATE INDEX CONCURRENTLY`) compatible with the currently running app version.
2. **Migrate / Dual-Write**: Deploy application code writing both old and new representations; backfill existing rows in bounded batches.
3. **Switch Reads**: Move application reads to the new column/table once verified.
4. **Contract (Separate Later Release)**: Remove obsolete column/table only after rollback window expires and zero running pods depend on it.

### 6.2 Migration Lifecycle

1. **Author**: Generate versioned SQL migration files with descriptive timestamped names under `database/` (non-pooled `DIRECT_DATABASE_URL` only — never run DDL through PgBouncer transaction pooling).
2. **Review**: PR triggers automated destructive-SQL scanning in `pr-validation.yml`. Any `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or unguarded `DELETE FROM` fails CI unless a DBA/tech lead reviews the rollback plan and adds the **`migration-reviewed`** label.
3. **Test**: Run migrations cleanly from empty DB **and** from previous schema snapshot in CI against an isolated PostgreSQL instance. Execute integration & RLS tests using the non-superuser **`app_runtime`** role.
4. **Staging Deploy**: Apply migration against staging with pre-migration snapshot check; verify `/health/ready` and critical flows.
5. **Production Deploy (Phase 32+)**:
   - **Never** execute destructive production migrations automatically on merge.
   - Confirm automated backup/PITR freshness (`RPO ≤ 5m`) before executing migrations.
   - Execute inside a controlled release job with lock timeouts (`SET lock_timeout = '3s'`), statement timeouts, and explicit human approval.
6. **Rollback / Recovery**:
   - For additive migrations (Expand): keep the schema in place and roll back the application container version.
   - For failed non-destructive migrations: roll back transaction or apply tested forward-fix migration.
   - For data-corrupting incidents: isolate traffic and execute tested PITR restore (`RTO ≤ 30m` target).

---

## 7. Quality Gates Matrix

| Gate                               | Command / Workflow Step                   | Blocking?     | Scope                                                               |
| :--------------------------------- | :---------------------------------------- | :------------ | :------------------------------------------------------------------ |
| Repository hygiene & secret scan   | `npm run verify:repo`                     | **Yes**       | Required files, dirs, `.gitignore`, `engines.node`, secret regexes  |
| GitHub Actions policy validation   | `npm run check:workflows`                 | **Yes**       | `permissions`, `timeout-minutes`, `needs:`, no deploy/force-push    |
| Module boundaries & code safety    | `npm run check:boundaries`                | **Yes**       | `pg`/`ioredis`/`bullmq` confinement, no `eval`/`child_process`      |
| Environment schema validation      | `npm run check:env`                       | **Yes**       | Runtime compatibility, Zod schema, TLS/isolation/leak checks        |
| Formatting (TS, YAML, MD)          | `npm run format:check`                    | **Yes**       | Server, scripts, tests, `.github/**/*.{yml,yaml,md}`, dev docs      |
| Workspace TypeScript check         | `npm run lint`                            | **Yes**       | `tsconfig.json` across full repo including `src/`                   |
| Strict backend/script/test types   | `npm run lint:strict`                     | **Yes**       | `tsconfig.strict.json` (`strict`, `noUncheckedIndexedAccess`, etc.) |
| Unit & API integration tests       | `npm test` / `npm run test:coverage`      | **Yes**       | Vitest + Supertest (`coverage/` uploaded; live DB tests env-gated)  |
| Frontend & server production build | `npm run build && npm run build:server`   | **Yes**       | Vite `dist/` + esbuild `server.js` + client bundle secret scan      |
| PR title, secret file & SQL guard  | `.github/workflows/pr-validation.yml`     | **Yes (PRs)** | Conventional Commits, blocked `.env`/`.pem`/`.tfstate`, SQL label   |
| Runtime dependency audit           | `npm audit --omit=dev --audit-level=high` | **Advisory**  | Upgraded to blocking gate in Phase 27 (`PROMPT 135`)                |

---

## 8. Required Repository Permissions & Branch Protection Setup

When connecting this repository to a remote GitHub organization/repo, configure:

1. **Workflow `GITHUB_TOKEN` default**: _Read repository contents and packages permissions_ (never read-write default). Workflows explicitly declare minimal `permissions:`.
2. **Branch protection rules** for `main` and `develop`:
   - Require a pull request before merging (1 review standard; 2 for protected code areas).
   - Dismiss stale pull request approvals when new commits are pushed.
   - Require status checks to pass: **`CI Required Gate`** and **`Validate PR Title, Secrets & Migrations`**.
   - Require branches to be up to date before merging.
   - Require conversation resolution before merging.
   - Block force pushes and branch deletions.
   - Do not allow bypassing settings for routine development (restrict bypass to break-glass org admins with audit trail).
3. **Security settings**: Enable Dependabot alerts, Secret Scanning, and Push Protection.
4. **Optional `CODEOWNERS`**: Add `.github/CODEOWNERS` mapped to real GitHub org team handles (e.g., `@<org>/platform`, `@<org>/security`, `@<org>/database`) once the org exists. Do not commit placeholder handles.
5. **Environments**: Create GitHub Environments `staging` and `production` with deployment branch restrictions (`main` / `release/*`) and required reviewers for `production` when Phase 32 deploys are enabled.

---

## 9. Troubleshooting Common CI Failures

| Symptom / Error                                    | Likely Cause                                             | Resolution                                                                                      |
| :------------------------------------------------- | :------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| `Missing package-lock.json` in GitHub Actions      | Only `bun.lock` exists in workspace baseline             | Commit `package-lock.json` (`npm install --package-lock-only`) or ratify `pnpm` (`UD-01`).      |
| `setup-node` fails resolving `.nvmrc` version `26` | Runner mirror lacks Node 26 LTS or network issue         | Confirm runner Node 26 availability; sandbox runs `v22.24.0` (`engines.node: >=22.12.0`).       |
| `format:check` fails                               | Formatting drift in `.ts`, `.yml`, or `.md`              | Run `npm run format` locally, inspect diff, and re-run `npm run format:check`.                  |
| `check:boundaries` fails                           | Direct `pg`/`ioredis`/`bullmq` import or `console.log`   | Route via `server/database/`, `server/cache/`, `server/queue/`, and `server/logging/logger.ts`. |
| `check:workflows` fails                            | Missing `permissions:`/`timeout-minutes:` or bad `needs` | Fix the flagged workflow rule and re-run `npm run check:workflows`.                             |
| `PR title must follow Conventional Commits`        | PR title missing valid type prefix                       | Update PR title (e.g., `fix(api): handle empty pagination cursor`).                             |
| `Destructive SQL statement detected`               | `DROP`/`TRUNCATE`/`DELETE FROM` added in SQL diff        | Convert to expand-and-contract migration or get DBA approval + `migration-reviewed` label.      |
| `lint:strict` fails on `tests/` or `server/`       | Implicit `any`, unused var, or unchecked array index     | Narrow types with Zod/guards and handle `undefined` safely.                                     |
| Live PostgreSQL/Redis tests show `2 skipped`       | No `DATABASE_URL`/`REDIS_CACHE_URL` provisioned locally  | Expected in sandbox without Docker; start Docker Compose or CI `services:` (Phase 06+).         |

---

## 10. Honest Verification Boundary

- **Locally verified in this sandbox**: `npm run verify:repo`, `npm run check:workflows`, `npm run check:boundaries`, `npm run check:env`, `npm run format:check` (including Prettier YAML parsing of all `.github/workflows/*.yml`), `npm run lint`, `npm run lint:strict`, `npm test`, `npm run build`, `npm run build:server`, and synthetic strict-env validation smoke checks.
- **Requires a remote GitHub Actions run (NOT executed in sandbox)**: `actions/checkout@v4`, `actions/setup-node@v4` with `.nvmrc`, `actions/cache@v4`, `npm ci` against a committed `package-lock.json`, `npm audit`, `actions/upload-artifact@v4`, `GITHUB_STEP_SUMMARY`, PR title/diff/label event triggers, and branch protection enforcement.
