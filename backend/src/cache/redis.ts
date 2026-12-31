import { Redis, type RedisOptions } from 'ioredis';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';

export type RedisPoolKind = 'cache' | 'queue';

export interface RedisPingResult {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}

export interface RedisManager {
  readonly cacheConfigured: boolean;
  readonly queueConfigured: boolean;
  getCacheClient(): Redis | null;
  getQueueClient(): Redis | null;
  ping(pool: RedisPoolKind): Promise<RedisPingResult>;
  close(): Promise<void>;
}

const SAFE_TENANT_SEGMENT = /^[A-Za-z0-9_-]{1,64}$/;
const SAFE_KEY_SEGMENT = /^[A-Za-z0-9:._-]{1,128}$/;

/**
 * Enforces mandatory tenant key isolation (`t:{tenantId}:{namespace}:{key}`) per ADR-010 & DOC-015.
 */
export function buildTenantRedisKey(tenantId: string, namespace: string, key: string): string {
  if (!SAFE_TENANT_SEGMENT.test(tenantId)) {
    throw new Error('Invalid tenant identifier for Redis key namespace.');
  }
  if (!SAFE_KEY_SEGMENT.test(namespace) || !SAFE_KEY_SEGMENT.test(key)) {
    throw new Error('Invalid Redis namespace or key segment.');
  }
  return `t:${tenantId}:${namespace}:${key}`;
}

function buildRedisOptions(
  pool: RedisPoolKind,
  config: AppConfig,
  connectionUrl: string
): RedisOptions {
  const isTls = connectionUrl.startsWith('rediss://');

  return {
    lazyConnect: true,
    enableOfflineQueue: false,
    connectTimeout: config.health.timeoutMs,
    maxRetriesPerRequest: pool === 'queue' ? null : 2,
    retryStrategy(times) {
      if (pool === 'cache' && times > 5) {
        return null;
      }
      return Math.min(times * 200, 3_000);
    },
    tls: isTls ? { rejectUnauthorized: true } : undefined,
    connectionName: `${config.app.name}:${config.app.role}:${pool}`,
  };
}

function attachRedisLifecycleLogs(client: Redis, pool: RedisPoolKind, logger: Logger): void {
  client.on('error', (err) => {
    logger.warn(
      { event: 'redis.connection.error', pool, err: { message: err.message } },
      'Redis connection error'
    );
  });
  client.on('ready', () => {
    logger.info({ event: 'redis.connection.ready', pool }, 'Redis connection ready');
  });
}

/**
 * Manages two physically isolated Redis pools (`cache` volatile-lru vs `queue` noeviction+AOF).
 */
export function createRedisManager(config: AppConfig, logger: Logger): RedisManager {
  const cacheClient = config.redis.cacheUrl
    ? new Redis(config.redis.cacheUrl, buildRedisOptions('cache', config, config.redis.cacheUrl))
    : null;

  const queueClient = config.redis.queueUrl
    ? new Redis(config.redis.queueUrl, buildRedisOptions('queue', config, config.redis.queueUrl))
    : null;

  if (cacheClient) attachRedisLifecycleLogs(cacheClient, 'cache', logger);
  if (queueClient) attachRedisLifecycleLogs(queueClient, 'queue', logger);

  const getClient = (pool: RedisPoolKind): Redis | null =>
    pool === 'cache' ? cacheClient : queueClient;

  return {
    cacheConfigured: cacheClient !== null,
    queueConfigured: queueClient !== null,

    getCacheClient(): Redis | null {
      return cacheClient;
    },

    getQueueClient(): Redis | null {
      return queueClient;
    },

    async ping(pool: RedisPoolKind): Promise<RedisPingResult> {
      const client = getClient(pool);
      if (!client) {
        return { connected: false, error: 'not_configured' };
      }

      const start = Date.now();
      try {
        if (client.status === 'wait') {
          await client.connect();
        }
        const response = await client.ping();
        return response === 'PONG'
          ? { connected: true, latencyMs: Date.now() - start }
          : { connected: false, latencyMs: Date.now() - start, error: 'unexpected_ping_response' };
      } catch {
        return { connected: false, latencyMs: Date.now() - start, error: 'redis_ping_failed' };
      }
    },

    async close(): Promise<void> {
      const entries: Array<{ pool: RedisPoolKind; client: Redis }> = [];
      if (cacheClient) entries.push({ pool: 'cache', client: cacheClient });
      if (queueClient) entries.push({ pool: 'queue', client: queueClient });

      await Promise.allSettled(
        entries.map(async ({ client }) => {
          if (client.status === 'end' || client.status === 'wait') {
            client.disconnect();
            return;
          }
          try {
            await client.quit();
          } catch {
            client.disconnect();
          }
        })
      );

      if (entries.length > 0) {
        logger.info({ event: 'redis.pools.closed' }, 'Redis pools closed cleanly');
      }
    },
  };
}
