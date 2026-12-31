# Development Troubleshooting Guide

## Port `3000` Already in Use

Stop any stale process using port `3000`, or run temporarily on another port:

```bash
PORT=3005 npm run dev
```

## Startup Fails With `Invalid environment configuration`

1. Run `npm run check:env` to see which variables are missing or malformed (no secret values are printed).
2. Ensure `DATABASE_URL` starts with `postgres://` or `postgresql://`.
3. Ensure `REDIS_CACHE_URL` and `REDIS_QUEUE_URL` start with `redis://` or `rediss://`.
4. Ensure paired credentials (`S3_ACCESS_KEY_ID` + `S3_SECRET_ACCESS_KEY`, `GOOGLE_OAUTH_CLIENT_ID` + `GOOGLE_OAUTH_CLIENT_SECRET`, `JWT_PRIVATE_KEY` + `JWT_PUBLIC_KEY`) are either both set or both unset.
5. In `staging`/`production`, `DATABASE_URL` must include `?sslmode=require` (or equivalent TLS mode).

## `/health/ready` Shows `degraded` or `not_configured`

In `development`, this is expected and honest when Docker services (`postgres`, `redis-cache`, `redis-queue`, `minio`) are not configured in `.env` or not running. Start the Docker stack and set the matching URLs in `.env` to verify `reachable` status.

## Docker Compose Fails With `required variable ... is missing`

`infrastructure/docker/docker-compose.yml` intentionally refuses to start without local-only credentials in `.env`:

- `POSTGRES_PASSWORD`
- `POSTGRES_APP_PASSWORD`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`

Populate these in your gitignored `.env` and pass `--env-file .env`.

## Node.js / Package Manager Version Differences

- `.nvmrc` specifies `26` (the target production Node.js LTS line from `DOC-013`).
- The AI Studio sandbox container currently runs `Node.js v22.24.0` with `npm` `10.9.9` and `bun` `1.4.5` (`pnpm`, `docker`, and `psql` are not installed inside the sandbox).
- `npm run dev`, `npm run build`, `npm run lint`, `npm run lint:strict`, and `npm test` are verified compatible with Node.js `v22+`.

## Vite 8 `__dirname` Notice

Running `npm run build` logs a non-fatal deprecation notice from the preserved starter `vite.config.ts` recommending `import.meta.dirname` instead of `__dirname`. It does not affect builds; it can be updated when migrating `vite.config.ts` or approving `UD-01`.

## Prettier / Formatting Failures

Run `npm run format` to fix formatting issues automatically, then re-run `npm run format:check`.
