import { Writable } from 'node:stream';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../server/app.ts';
import { createRedisManager } from '../../server/cache/redis.ts';
import { buildAppConfig } from '../../server/config/config.ts';
import { loadEnvOrThrow } from '../../server/config/env.ts';
import { createDatabaseManager } from '../../server/database/connection.ts';
import { createLogger } from '../../server/logging/logger.ts';
import { asyncHandler } from '../../server/middleware/error-handler.ts';
import { createQueueManager } from '../../server/queue/queue.ts';

function buildTestApp(rawEnv: Record<string, string | undefined> = { NODE_ENV: 'test' }) {
  const env = loadEnvOrThrow(rawEnv);
  const config = buildAppConfig(env);
  const logger = createLogger({
    level: 'silent',
    destination: new Writable({
      write(_chunk, _enc, cb) {
        cb();
      },
    }),
  });

  const database = createDatabaseManager(config, logger);
  const redis = createRedisManager(config, logger);
  const queue = createQueueManager(config, logger);

  const app = createApp({
    env,
    config,
    logger,
    dependencies: { database, redis, queue },
    registerRoutes: (instance) => {
      instance.get(
        '/api/v1/__test/boom',
        asyncHandler(async () => {
          throw new Error('SECRET_SQL_SELECT_FROM_USERS');
        })
      );
    },
  });

  return { app, database, redis, queue };
}

describe('HTTP API & health integration tests (supertest)', () => {
  it('returns 200 ok on /health/live with security headers and generated correlation ID', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/health/live');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-correlation-id']).toMatch(/^[A-Za-z0-9._-]{8,128}$/);
  });

  it('echoes a valid incoming X-Correlation-Id header', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .get('/health/live')
      .set('X-Correlation-Id', 'trace-integration-001');

    expect(res.status).toBe(200);
    expect(res.headers['x-correlation-id']).toBe('trace-integration-001');
  });

  it('reports unconfigured dependencies honestly on /health/ready and /api/v1/health', async () => {
    const { app } = buildTestApp();
    const readyRes = await request(app).get('/health/ready');
    const apiRes = await request(app).get('/api/v1/health');

    expect(readyRes.status).toBe(200);
    expect(readyRes.body.status).toBe('degraded');
    expect(readyRes.body.backgroundQueue).toEqual({ configured: false, queueCount: 5 });
    expect(apiRes.status).toBe(200);
    expect(
      apiRes.body.dependencies.every((d: { status: string }) => d.status === 'not_configured')
    ).toBe(true);
  });

  it('returns RFC 7807 application/problem+json for unmatched API routes', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.code).toBe('NOT_FOUND');
    expect(res.body.correlationId).toBe(res.headers['x-correlation-id']);
  });

  it('scrubs unexpected 500 errors and never leaks internal error text or stack traces', async () => {
    const { app } = buildTestApp();
    const res = await request(app).get('/api/v1/__test/boom');

    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.errId).toBe('ERR-000');
    expect(JSON.stringify(res.body)).not.toContain('SECRET_SQL_SELECT_FROM_USERS');
    expect(res.body.stack).toBeUndefined();
  });

  it('returns RFC 7807 400 on malformed JSON bodies', async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send('{broken-json');

    expect(res.status).toBe(400);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body.code).toBe('BAD_REQUEST');
  });

  it.skipIf(!process.env['DATABASE_URL'])(
    'verifies live PostgreSQL ping when DATABASE_URL is set',
    async () => {
      const { database } = buildTestApp(process.env);
      try {
        const ping = await database.ping();
        expect(ping.connected).toBe(true);
      } finally {
        await database.close();
      }
    }
  );

  it.skipIf(!process.env['REDIS_CACHE_URL'])(
    'verifies live Redis cache ping when REDIS_CACHE_URL is set',
    async () => {
      const { redis } = buildTestApp(process.env);
      try {
        const ping = await redis.ping('cache');
        expect(ping.connected).toBe(true);
      } finally {
        await redis.close();
      }
    }
  );
});
