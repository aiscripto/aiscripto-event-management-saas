import { describe, expect, it } from 'vitest';
import { loadEnvOrThrow } from '../../server/config/env.ts';
import {
  buildLivenessPayload,
  buildReadinessPayload,
  extractTcpTarget,
} from '../../server/health/health.ts';

describe('Health probes (server/health/health.ts)', () => {
  it('builds a clean liveness payload without exposing secrets', () => {
    const env = loadEnvOrThrow({
      NODE_ENV: 'development',
      GEMINI_API_KEY: 'do-not-expose',
    });
    const payload = buildLivenessPayload(env);
    expect(payload.status).toBe('ok');
    expect(payload.service).toBe('enterprise-ai-event-saas');
    expect(payload.role).toBe('api');
    expect(JSON.stringify(payload)).not.toContain('do-not-expose');
  });

  it('reports unconfigured dependencies honestly in development without faking ok', async () => {
    const env = loadEnvOrThrow({ NODE_ENV: 'development' });
    const { httpStatus, payload } = await buildReadinessPayload(env, async () => true);

    expect(httpStatus).toBe(200);
    expect(payload.status).toBe('degraded');
    expect(payload.dependencies.every((d) => d.status === 'not_configured')).toBe(true);
  });

  it('returns 503 unavailable in production if any dependency is unreachable', async () => {
    const env = loadEnvOrThrow({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      DATABASE_URL: 'postgresql://u:p@db.internal:6432/app?sslmode=require',
      REDIS_CACHE_URL: 'rediss://cache.internal:6379',
      REDIS_QUEUE_URL: 'rediss://queue.internal:6380',
      S3_ENDPOINT: 'https://s3.us-east-1.amazonaws.com',
      ENCRYPTION_MASTER_KEY: 'kms-ref',
    });

    const { httpStatus, payload } = await buildReadinessPayload(
      env,
      async (host) => host !== 'cache.internal'
    );

    expect(httpStatus).toBe(503);
    expect(payload.status).toBe('unavailable');
    const cache = payload.dependencies.find((d) => d.name === 'redis_cache');
    expect(cache?.status).toBe('unreachable');
  });

  it('returns 200 ok in production when all configured dependencies are reachable', async () => {
    const env = loadEnvOrThrow({
      NODE_ENV: 'production',
      APP_URL: 'https://app.example.com',
      DATABASE_URL: 'postgresql://u:p@db.internal:6432/app?sslmode=require',
      REDIS_CACHE_URL: 'rediss://cache.internal:6379',
      REDIS_QUEUE_URL: 'rediss://queue.internal:6380',
      S3_ENDPOINT: 'https://s3.us-east-1.amazonaws.com',
      ENCRYPTION_MASTER_KEY: 'kms-ref',
    });

    const { httpStatus, payload } = await buildReadinessPayload(env, async () => true);

    expect(httpStatus).toBe(200);
    expect(payload.status).toBe('ok');
    expect(payload.dependencies.every((d) => d.status === 'reachable')).toBe(true);
  });

  it('extracts TCP host and default port cleanly', () => {
    expect(extractTcpTarget('postgresql://u:p@localhost/db', 5432)).toEqual({
      host: 'localhost',
      port: 5432,
    });
    expect(extractTcpTarget('redis://127.0.0.1:6380', 6379)).toEqual({
      host: '127.0.0.1',
      port: 6380,
    });
    expect(extractTcpTarget('not-a-url', 5432)).toBeNull();
  });
});
