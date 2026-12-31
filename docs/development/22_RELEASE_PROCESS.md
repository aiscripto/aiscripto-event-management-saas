# Build, Release & Rollback Process (`PROMPT 022`)

| Attribute         | Value                                                                           |
| :---------------- | :------------------------------------------------------------------------------ |
| **Document ID**   | `DOC-022-RELEASE-PROCESS`                                                       |
| **Prompt Number** | `PROMPT 022`                                                                    |
| **Prompt Title**  | CI/CD and Development Workflow Foundation — Release Strategy                    |
| **Phase**         | Phase 05 — Development Infrastructure (Batch 03: Prompts 021–030)               |
| **Aligned Docs**  | `DOC-011`, `DOC-013`, `DOC-015`, `DOC-021`, `DOC-022-CI-CD-WORKFLOW`            |
| **Status**        | Policy Baseline — Automated Deployments Deferred to Phase 32 (`PROMPT 160–162`) |

---

## 1. Hosting & Deployment Strategy Alignment

Per `DOC-013` (`UD-02` **OPEN**):

- **Artifact standard**: Immutable, non-root OCI Docker containers (build once, promote through environments with environment-specific config injected at runtime — never rebuild per environment).
- **Recommended target hosting**: **AWS** (`ECS Fargate` → `EKS + KEDA`, `RDS PostgreSQL 18`, `ElastiCache / Valkey`, `S3`, `KMS`, `Secrets Manager`, `SES`) + **Cloudflare** (`CDN`, `WAF`, `Turnstile`, `R2`, `Cloudflare for SaaS` TLS).
- **Portability guarantee**: OpenTofu IaC + standard S3/PostgreSQL/Redis APIs preserve clean portability to **GCP** (`Cloud Run / GKE`, `Cloud SQL`) if `UD-02` selects GCP prior to Phase 32.
- **Current Prompt 022 boundary**: Zero cloud provider CLI deployment commands or production secrets are wired into CI today.

---

## 2. Build & Environment Promotion Strategy

| Stage / Build Type | Trigger / Source                                     | Config Profile (`NODE_ENV`) | Purpose & Verification                                                          | Automated?                  |
| :----------------- | :--------------------------------------------------- | :-------------------------- | :------------------------------------------------------------------------------ | :-------------------------- |
| **Development**    | Local workstation / `feature/*` branch               | `development`               | Rapid iteration via `npm run dev` + optional Docker Compose services            | Local                       |
| **Preview Build**  | Pull request targeting `main` or `develop`           | `test`                      | Verified artifact build (`dist/`, `server.js`) uploaded by `ci.yml`             | **Yes** (CI artifact only)  |
| **Staging Build**  | `develop` / `release/vX.Y.Z` candidate               | `staging`                   | Full strict env (`https://`, `sslmode=verify-full`, `rediss://`), QA/smoke runs | Phase 32 (`PROMPT 161–162`) |
| **Production**     | Signed Git tag `vX.Y.Z` on `main` (from `release/*`) | `production`                | Live customer traffic; requires manual approval + verified rollback target      | **Manual gate** (Phase 32)  |

---

## 3. Semantic Versioning & Release Tagging

The platform follows **Semantic Versioning 2.0.0** (`MAJOR.MINOR.PATCH[-PRERELEASE]`):

- **`MAJOR`** (`v2.0.0`): Incompatible public API changes, breaking webhook payloads, or major contract migrations (with documented deprecation window).
- **`MINOR`** (`v1.3.0`): Backward-compatible features, new modules, or non-breaking API additions.
- **`PATCH`** (`v1.3.1`): Backward-compatible bug fixes, security patches, and dependency updates.
- **Pre-release / RC** (`v1.4.0-rc.1`): Staging validation candidates cut from `release/v1.4.0`.

Tagging rules:

- Release tags are annotated Git tags (`git tag -a vX.Y.Z -m "Release vX.Y.Z"`) pointing exclusively to commits on `main` that passed **`CI Required Gate`**.
- Never move, delete, or force-overwrite a published release tag. Publish a new patch tag instead.
- Release candidate dry-runs can be executed anytime using `.github/workflows/release-dry-run.yml`.

---

## 4. Release Preparation & Promotion Flow

### 4.1 Release Dry-Run Workflow (Available Now)

Trigger `.github/workflows/release-dry-run.yml` manually via GitHub Actions **`workflow_dispatch`**:

1. Supply a valid SemVer `version` (e.g., `v0.1.0-rc.1`) and `target_profile` (`staging-dry-run` or `production-dry-run`).
2. Workflow validates SemVer format, executes full `npm run ci:check`, runs a synthetic strict-environment schema smoke check (no real secrets), packages `dist/`, `server.js`, and `package.json`, computes and verifies `SHA256SUMS.txt`, and uploads the artifact (`release-candidate-<version>`, 30-day retention).
3. Explicitly records **no deployment performed**.

### 4.2 Production Release Checklist (Effective Phase 32+)

Before promoting any release to **Production**:

- [ ] Release branch `release/vX.Y.Z` frozen; only bug fixes/docs accepted.
- [ ] **`CI Required Gate`** green on the exact commit SHA to be tagged.
- [ ] Release dry-run artifact checksums (`SHA256SUMS.txt`) verified.
- [ ] Any new environment variables documented (`docs/development/21_ENVIRONMENT_VALIDATION.md`) and provisioned in Cloud Secrets Manager / KMS **before** deploy.
- [ ] Staging smoke tests pass (`/health/live`, `/health/ready`, auth, core workflows, error rates normal).
- [ ] Database migrations follow expand-and-contract, tested against staging snapshot, with backup/PITR freshness confirmed (`RPO ≤ 5m`).
- [ ] Release notes prepared and reviewed (see §5).
- [ ] Previous production artifact/image digest recorded for instant rollback.
- [ ] Named on-call engineer acknowledged and human production approval granted in GitHub Environment.

### 4.3 Recommended Rollout Strategy (Phase 32+)

1. Deploy **database expand migrations** (if any) separately and verify health.
2. Roll out **backend API & worker containers** progressively (canary / rolling blue-green with readiness gating on `/health/ready`).
3. Monitor golden signals (5xx error rate, p95 latency, queue backlog, auth/RLS faults) for a bake window before full traffic cutover.
4. Promote **frontend assets** and purge CDN cache selectively if needed.
5. Tag release on `main`, publish GitHub Release notes, and back-merge `release/vX.Y.Z` into `develop`.

---

## 5. Release Notes Standard

Every release uses categorized release notes (aligned with _Keep a Changelog_ and Conventional Commits):

- **Highlights**: Brief plain-language summary for operators and stakeholders.
- **Added** (`feat`): New user-facing or API capabilities.
- **Changed / Deprecated**: Behavior updates and upcoming deprecations with sunset dates.
- **Fixed** (`fix`): Resolved bugs with issue/PR references.
- **Security**: Vulnerability fixes (coordinate disclosure timing with security owner).
- **Database & Configuration Notes**: Required env vars, feature flags, and migration order.
- **Rollback Notes**: Whether rolling back the app image alone is safe or requires feature-flag toggle.

---

## 6. Rollback & Recovery Procedures

### 6.1 Trigger Criteria

Initiate rollback immediately upon any sustained post-release regression:

- `5xx` error rate spikes beyond SLO baseline or `/health/ready` stays `503`.
- Any tenant-isolation / `ERR-011` RLS alert, ledger imbalance (`ERR-068`), or auth failure surge (**P0**).
- Checkout, ticket issuance, or form submission failure affecting live customer events.
- Unbounded queue retry storm or severe p95 latency regression.

### 6.2 Rollback Decision Matrix

| Scenario                                             | Primary Action                                                                                | Target Recovery        |
| :--------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :--------------------- |
| **Application bug / bad config (no schema break)**   | Re-deploy previous immutable container digest / task revision + restore previous env revision | `< 5–10 min`           |
| **Broken new feature behind flag**                   | Flip feature flag OFF immediately via runtime config (Phase 29 `PROMPT 147`)                  | `< 1 min`              |
| **Additive ("Expand") DB migration already applied** | Leave DB columns/tables untouched; roll back application container only                       | `< 10 min`             |
| **Failed non-destructive DB migration mid-run**      | Abort, verify schema lock released, deploy targeted forward-fix migration                     | `< 30 min`             |
| **Destructive / data-corrupting incident**           | Enter maintenance/read-only mode, preserve forensic snapshot, execute tested PITR restore     | `RTO ≤ 30m / RPO ≤ 5m` |

### 6.3 Post-Rollback Requirements

1. Verify `/health/live`, `/health/ready`, error rates, and synthetic smoke checks return green.
2. Notify affected stakeholders / incident channel honestly.
3. Open a blameless Post-Mortem within **5 business days** capturing root cause, detection gap, and preventive CI/CD or test gate.
4. Keep the broken release tag intact (never overwrite); ship the fix in a new patch version.

---

## 7. Hotfix Process

For urgent **SEV-0 / SEV-1** production defects or critical security fixes:

1. Branch `hotfix/<id>-<slug>` directly from `main`.
2. Apply minimal targeted fix + regression test covering the defect.
3. Obtain expedited peer + security review and full green **`CI Required Gate`**.
4. Merge to `main`, execute release dry-run & controlled patch release (`vX.Y.(Z+1)`).
5. **Mandatory back-merge** into `develop` (and any active `release/*` branch) so the fix is never lost in the next release.

---

## 8. Roadmap Traceability

| Capability                                                      | Status     | Prompt / Phase              |
| :-------------------------------------------------------------- | :--------- | :-------------------------- |
| CI quality, test, build & PR governance workflows               | **Active** | `PROMPT 022` (Phase 05)     |
| Manual non-deploying release dry-run & SHA-256 packaging        | **Active** | `PROMPT 022` (Phase 05)     |
| Release, versioning, migration & rollback policy documentation  | **Active** | `PROMPT 022` (Phase 05)     |
| Ephemeral PG/Redis CI containers & migration tests              | Planned    | `PROMPT 023–025` (Phase 06) |
| Feature flags & global runtime kill-switches                    | Planned    | `PROMPT 147` (Phase 29)     |
| Cloud IaC (OpenTofu), staging/prod envs & OIDC deploy pipelines | Planned    | `PROMPT 160–162` (Phase 32) |
| Automated backup verification & production runbook              | Planned    | `PROMPT 163–164` (Phase 32) |
