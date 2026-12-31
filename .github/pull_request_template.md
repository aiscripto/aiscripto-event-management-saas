## Summary

<!-- Describe what this PR changes and why. Link the prompt number or issue ID. -->

- **Prompt / Issue**:
- **Type**: `feat` | `fix` | `docs` | `refactor` | `perf` | `test` | `build` | `ci` | `chore`

## Changes Made

-

## Verification Evidence

<!-- Report actual commands run and real results. Mark skipped checks explicitly. -->

- [ ] `npm run ci:check` executed locally (or document which steps ran and any skips)
- [ ] Unit / integration tests added or updated for behavior changes
- [ ] Build artifacts verified (`npm run build` and `npm run build:server`)

## Security, Configuration & Architecture Checklist

- [ ] No secrets, `.env` files, private keys, or credentials committed
- [ ] No server-only secrets prefixed with `VITE_` or `NEXT_PUBLIC_`
- [ ] Module boundaries preserved (`npm run check:boundaries` passes)
- [ ] Any new env variables are added to `.env.example`, `server/config/env.ts`, and docs
- [ ] Errors follow RFC 7807 with zero stack/SQL/credential leakage
- [ ] Tenant-scoped storage, cache, and job keys preserve `tenantId` isolation

## Database Migration Checklist (if applicable)

- [ ] No SQL/schema changes in this PR _(check this or complete items below)_
- [ ] Uses backward-compatible expand-and-contract pattern
- [ ] Tested against an isolated test DB using the non-superuser `app_runtime` role
- [ ] Rollback / forward-fix recovery plan documented in this PR description
- [ ] `migration-reviewed` label applied for any destructive SQL operation

## Notes / Follow-Ups

-
