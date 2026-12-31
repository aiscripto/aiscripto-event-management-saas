# Audit Prompts for EventFlow OS: Copy and Paste

All paths are pre-filled for `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas`.
Only fill in `<ANGLE BRACKETS>` where indicated.

## How to Run

1. Open your AI coding agent in `/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas`.
2. Paste one prompt below. The kit lives inside `audit/kit/`.
3. Review Checkpoint A (System Map) and Checkpoint B (Report Summary). Reports write to `audit/results/<date>_<name>/report.html`.

---

## 1. First Look (Quick)

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: quick (run installed scanners, trace top auth/proxy/DB flows, skip deep review)
Repos: backend and frontend, as in the config.

Stop at Checkpoint A and show me the System Map before you continue.
```

---

## 2. Standard Full Audit

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Repos: backend and frontend, as in the config.

Stop at Checkpoint A (System Map) and Checkpoint B (report summary).
```

---

## 3. Deep Audit

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: deep (every module, git history, all dimensions that apply)

Work module by module and save progress to progress.md after each one.
If you hit a limit (time, context, missing tool), write it in the coverage section. Do not hide it.
Stop at Checkpoint A and Checkpoint B.
```

---

## 4. Security Only

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Dimensions: security only, with the threat model stage.

Focus on: PostgreSQL FORCE RLS & withTenantContext(), Argon2id/EdDSA JWT/refresh cookie replay & CSRF,
Next.js /api/v1 BFF proxy SSRF & header forwarding, secret hygiene in git/bundles, and Docker/CSP headers.
Try each abuse case against the code. Other dimensions go in the report as "out of scope for this run".
Stop at Checkpoint A and Checkpoint B.
```

---

## 5. One Area at a Time

Change `<AREA>` before running.

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Review only this area: <AREA, e.g. backend/src/auth, backend/database, frontend/src/app/api>
Output folder: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/results/<AREA_NAME>

Do discovery for the whole workspace, but review only the area above.
Record everything else as "not reviewed" in coverage.
Stop at Checkpoint A and Checkpoint B.
```

---

## 6. Backend and Frontend as One System

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Repos: backend and frontend, audited as one system.

Set the "repo" field on every finding. Treat the /api/v1 BFF proxy contract between Next.js and Express as a
first-class check: cookie forwarding, CSRF headers, RFC 7807 error envelopes, and client/server validation parity.
In the plan, change the backend before the frontend.
Stop at Checkpoint A and Checkpoint B.
```

---

## 7. Audit and Write a Fix Plan per Wave

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT+PLAN
Depth: standard

After the report, write one file per wave in the run folder under waves/ (W0.md, W1.md, ...).
Never change any code in this mode.
Stop at Checkpoint A and Checkpoint B.
```

---

## 8. Resume a Stopped Audit

```
Resume the audit from <RUN FOLDER>/progress.md
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Read progress.md first. Continue from the stage after the last one marked done.
```

---

## 9. Re-Audit (Diff Mode)

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Also follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/reaudit/diff-mode.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Previous run: <PREVIOUS RUN FOLDER>

Keep the same IDs for issues that are still there. Re-check every old finding on today's code.
Stop at Checkpoint A and Checkpoint B.
```

---

## 10. Fix Wave 0

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/remediation/REMEDIATE.md
Audit run: <RUN FOLDER>
Wave: W0
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md

Base branch: main. Branch per wave: fix/<wave-id>-<short-name>.
Verify npm run ci:check passes before requesting merge approval.
Stop at the wave checkpoint and show me the summary.
```

---

## 11. Fix Next Wave

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/remediation/REMEDIATE.md
Audit run: <RUN FOLDER>
Wave: <W1 | W2 | ...>
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md

Base branch: main. Follow the order in findings.json and update REMEDIATION_LOG.md.
Stop at the wave checkpoint and show me the summary.
```

---

## 12. Rebuild Report From `findings.json`

```bash
node /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/tools/build-report.mjs <RUN FOLDER> --strict
```

---

## 13. Verify Baseline Audit Findings

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/core/01-principles.md
Then follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/core/06-verification.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md

Verify the findings in:
/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/audit-data.json
and /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/REMEDIATION_PLAN.md.

Mode: read-only. Write results to audit/results/verify-baseline/.
```

---

## 14. Pre-Release Check (What Changed)

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Audit only what changed between <BASE_COMMIT_OR_TAG> and main across frontend/ and backend/.
Give a clear verdict at the top: "safe to release", "release with these fixes", or "do not release", and why.
Stop at Checkpoint B.
```

---

## 16. Dependencies and Supply Chain Only

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Dimensions: dependencies, cicd-supply-chain

Run npm audit read-only on frontend/ and backend/, verify Dockerfiles (non-root USER node, healthchecks),
and check .github/workflows/ci.yml gates.
Stop at Checkpoint A and Checkpoint B.
```

---

## 17. UI, Accessibility and UX Only

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Repo: frontend only. Dimensions: accessibility, ux-design, performance.

Check against docs/design/16_INFORMATION_ARCHITECTURE.md, 17_DESIGN_SYSTEM.md, 18_RESPONSIVE_UX_AND_ACCESSIBILITY.md, and WCAG 2.2 AA.
Stop at Checkpoint A and Checkpoint B.
```

---

## 18. Data Integrity & PostgreSQL `FORCE RLS`

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/AUDIT.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md
Also load this project module at Stage 3: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md

Mode: AUDIT-ONLY
Depth: standard
Repo: backend only. Dimensions: data, reliability.

Read backend/database/prisma/schema/*.prisma and backend/database/migrations/**/*.sql directly.
Verify FORCE RLS coverage, composite (tenant_id, id) FKs, CHECK constraints, immutable audit/ledger triggers, and PgBouncer SET LOCAL rules.
Stop at Checkpoint A and Checkpoint B.
```

---

## 19. Project Rules Only (`project-standards.md`)

```
Follow /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/core/01-principles.md
Config: /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/config.md

Mode: AUDIT-ONLY, read-only.
Check both frontend/ and backend/ against every checklist item in
/Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/project-standards.md.
Write findings.json to audit/results/project-rules/ and run:
node /Users/waseemsattar/Documents/AIScriptoRepositories/aiscripto-event-management-saas/audit/kit/tools/build-report.mjs audit/results/project-rules --strict
```
