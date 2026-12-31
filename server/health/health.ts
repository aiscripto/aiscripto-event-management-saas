import net from 'net';
import type { RedisManager } from '../cache/redis.ts';
import type { AppEnv } from '../config/env.ts';
import type { DatabaseManager } from '../database/connection.ts';
import type { QueueManager } from '../queue/queue.ts';

export type DependencyStatus = 'reachable' | 'unreachable' | 'not_configured';

export interface DependencyCheck {
  name: string;
  configured: boolean;
  status: DependencyStatus;
  latencyMs?: number;
  error?: string;
}

export interface WorkerQueueStatus {
  configured: boolean;
  queueCount: number;
}

export interface LivenessPayload {
  status: 'ok';
  service: string;
  role: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessPayload {
  status: 'ok' | 'degraded' | 'unavailable';
  service: string;
  role: string;
  environment: string;
  timestamp: string;
  dependencies: DependencyCheck[];
  backgroundQueue?: WorkerQueueStatus;
}

export interface ReadinessDependencies {
  database?: DatabaseManager;
  redis?: RedisManager;
  queue?: QueueManager;
}

export interface TcpProbeTarget {
  host: string;
  port: number;
}

export function extractTcpTarget(rawUrl: string, defaultPort: number): TcpProbeTarget | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname) return null;
    const port = parsed.port ? Number(parsed.port) : defaultPort;
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
    return { host: parsed.hostname, port };
  } catch {
    return null;
  }
}

export function probeTcp(host: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));

    socket.connect(port, host);
  });
}

async function checkUrlDependency(
  name: string,
  url: string | undefined,
  defaultPort: number,
  timeoutMs: number,
  probe: (host: string, port: number, timeout: number) => Promise<boolean>
): Promise<DependencyCheck> {
  if (!url) {
    return { name, configured: false, status: 'not_configured' };
  }

  const target = extractTcpTarget(url, defaultPort);
  if (!target) {
    return { name, configured: true, status: 'unreachable', error: 'invalid_endpoint_url' };
  }

  const start = Date.now();
  const ok = await probe(target.host, target.port, timeoutMs);
  const latencyMs = Date.now() - start;

  return ok
    ? { name, configured: true, status: 'reachable', latencyMs }
    : { name, configured: true, status: 'unreachable', latencyMs, error: 'tcp_connect_failed' };
}

export function buildLivenessPayload(env: AppEnv): LivenessPayload {
  return {
    status: 'ok',
    service: env.APP_NAME,
    role: env.APP_ROLE,
    environment: env.NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

export async function buildReadinessPayload(
  env: AppEnv,
  probe: (host: string, port: number, timeout: number) => Promise<boolean> = probeTcp,
  deps?: ReadinessDependencies
): Promise<{ httpStatus: number; payload: ReadinessPayload }> {
  const timeoutMs = env.HEALTH_CHECK_TIMEOUT_MS;
  const s3DefaultPort = env.S3_ENDPOINT?.startsWith('https:') ? 443 : 80;

  const pgCheckPromise = deps?.database?.configured
    ? deps.database.ping().then((res): DependencyCheck => ({
        name: 'postgresql',
        configured: true,
        status: res.connected ? 'reachable' : 'unreachable',
        latencyMs: res.latencyMs,
        error: res.connected ? undefined : res.error,
      }))
    : checkUrlDependency('postgresql', env.DATABASE_URL, 5432, timeoutMs, probe);

  const redisCachePromise = deps?.redis?.cacheConfigured
    ? deps.redis.ping('cache').then((res): DependencyCheck => ({
        name: 'redis_cache',
        configured: true,
        status: res.connected ? 'reachable' : 'unreachable',
        latencyMs: res.latencyMs,
        error: res.connected ? undefined : res.error,
      }))
    : checkUrlDependency('redis_cache', env.REDIS_CACHE_URL, 6379, timeoutMs, probe);

  const redisQueuePromise = deps?.redis?.queueConfigured
    ? deps.redis.ping('queue').then((res): DependencyCheck => ({
        name: 'redis_queue',
        configured: true,
        status: res.connected ? 'reachable' : 'unreachable',
        latencyMs: res.latencyMs,
        error: res.connected ? undefined : res.error,
      }))
    : checkUrlDependency('redis_queue', env.REDIS_QUEUE_URL, 6379, timeoutMs, probe);

  const dependencies = await Promise.all([
    pgCheckPromise,
    redisCachePromise,
    redisQueuePromise,
    checkUrlDependency('object_storage', env.S3_ENDPOINT, s3DefaultPort, timeoutMs, probe),
  ]);

  const anyUnreachable = dependencies.some((dep) => dep.status === 'unreachable');
  const allConfiguredReachable = dependencies.every(
    (dep) => dep.configured && dep.status === 'reachable'
  );
  const isStrictEnv = env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';

  let status: ReadinessPayload['status'] = 'ok';
  let httpStatus = 200;

  if (anyUnreachable || !allConfiguredReachable) {
    status = isStrictEnv ? 'unavailable' : 'degraded';
    httpStatus = isStrictEnv ? 503 : 200;
  }

  const queueSnapshot = deps?.queue?.getStatus();

  return {
    httpStatus,
    payload: {
      status,
      service: env.APP_NAME,
      role: env.APP_ROLE,
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
      dependencies,
      ...(queueSnapshot
        ? {
            backgroundQueue: {
              configured: queueSnapshot.configured,
              queueCount: queueSnapshot.queues.length,
            },
          }
        : {}),
    },
  };
}
