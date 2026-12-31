import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { buildTenantRedisKey, createRedisManager } from '../../server/cache/redis.ts';
import { loadConfig } from '../../server/config/config.ts';
import { createDatabaseManager } from '../../server/database/connection.ts';
import { createLogger } from '../../server/logging/logger.ts';
import {
  buildDefaultJobOptions,
  createQueueManager,
  QUEUE_NAMES,
  validateJobEnvelope,
} from '../../server/queue/queue.ts';
import { resolveQueueForRole } from '../../server/queue/worker.ts';

function silentLogger() {
  return createLogger({
    level: 'silent',
    destination: new Writable({
      write(_chunk, _enc, cb) {
        cb();
      },
    }),
  });
}

describe('DB, Redis, and Queue infrastructure foundations', () => {
  it('handles unconfigured database manager gracefully without faking connectivity', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const db = createDatabaseManager(config, silentLogger());

    expect(db.configured).toBe(false);
    expect(db.hasReadReplica).toBe(false);
    const ping = await db.ping();
    expect(ping).toEqual({ connected: false, error: 'not_configured' });
    await expect(db.query('SELECT 1')).rejects.toThrow(/not configured/i);
    await db.close();
  });

  it('enforces tenant-isolated Redis key prefixes and handles unconfigured pools', async () => {
    expect(buildTenantRedisKey('tenant-abc', 'rate-limit', 'ip:127.0.0.1')).toBe(
      't:tenant-abc:rate-limit:ip:127.0.0.1'
    );
    expect(() => buildTenantRedisKey('../evil', 'cache', 'item')).toThrow();

    const config = loadConfig({ NODE_ENV: 'test' });
    const redis = createRedisManager(config, silentLogger());
    expect(redis.cacheConfigured).toBe(false);
    expect(redis.queueConfigured).toBe(false);
    expect(await redis.ping('cache')).toEqual({ connected: false, error: 'not_configured' });
    expect(await redis.ping('queue')).toEqual({ connected: false, error: 'not_configured' });
    await redis.close();
  });

  it('configures BullMQ retry policies, validates job envelopes, and maps worker roles', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      QUEUE_DEFAULT_ATTEMPTS: '4',
      QUEUE_BACKOFF_DELAY_MS: '500',
      WORKER_CONCURRENCY: '8',
    });

    const jobOptions = buildDefaultJobOptions(config);
    expect(jobOptions.attempts).toBe(4);
    expect(jobOptions.backoff).toEqual({ type: 'exponential', delay: 500 });

    const queueManager = createQueueManager(config, silentLogger());
    expect(queueManager.configured).toBe(false);
    expect(queueManager.getStatus().queues).toEqual(Object.values(QUEUE_NAMES));
    expect(queueManager.getQueue(QUEUE_NAMES.CRITICAL)).toBeNull();
    await queueManager.close();

    expect(resolveQueueForRole('worker-critical')).toBe(QUEUE_NAMES.CRITICAL);
    expect(resolveQueueForRole('worker-rendering')).toBe(QUEUE_NAMES.RENDERING);

    expect(() =>
      validateJobEnvelope({
        tenantId: '',
        correlationId: 'corr-1234',
        jobType: 'noop',
        enqueuedAt: new Date().toISOString(),
        payload: {},
      })
    ).toThrow(/tenantId/i);
  });
});
