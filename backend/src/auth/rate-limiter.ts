import type { RedisManager } from '../cache/redis.ts';

export interface RateLimitResult {
  readonly allowed: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly resetAtMs: number;
  readonly retryAfterSeconds: number;
}

export interface AuthRateLimiter {
  consume(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult>;
  reset(): void;
}

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

const MAX_MEMORY_BUCKETS = 25_000;

/**
 * Dual-mode authentication rate limiter:
 * - Uses Redis cache (`rl:auth:{key}`) when Redis is configured and reachable.
 * - Transparently falls back to a bounded in-memory fixed-window limiter so login
 *   throttling stays active even if Redis is unconfigured or degraded (ERR-115 pattern).
 */
export function createAuthRateLimiter(redis?: RedisManager): AuthRateLimiter {
  const memoryBuckets = new Map<string, MemoryBucket>();

  function pruneExpired(nowMs: number): void {
    if (memoryBuckets.size < MAX_MEMORY_BUCKETS) return;
    for (const [k, bucket] of memoryBuckets.entries()) {
      if (bucket.resetAtMs <= nowMs) {
        memoryBuckets.delete(k);
      }
    }
    if (memoryBuckets.size >= MAX_MEMORY_BUCKETS) {
      const oldestKey = memoryBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        memoryBuckets.delete(oldestKey);
      }
    }
  }

  function consumeMemory(key: string, maxRequests: number, windowMs: number): RateLimitResult {
    const nowMs = Date.now();
    pruneExpired(nowMs);

    const existing = memoryBuckets.get(key);
    if (!existing || existing.resetAtMs <= nowMs) {
      const resetAtMs = nowMs + windowMs;
      memoryBuckets.set(key, { count: 1, resetAtMs });
      return {
        allowed: true,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - 1),
        resetAtMs,
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    existing.count += 1;
    const allowed = existing.count <= maxRequests;
    const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000));
    return {
      allowed,
      limit: maxRequests,
      remaining: Math.max(0, maxRequests - existing.count),
      resetAtMs: existing.resetAtMs,
      retryAfterSeconds,
    };
  }

  return {
    async consume(key: string, maxRequests: number, windowMs: number): Promise<RateLimitResult> {
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        const redisKey = `rl:auth:${key}`;
        const windowSeconds = Math.max(1, Math.ceil(windowMs / 1000));
        try {
          const count = await client.incr(redisKey);
          if (count === 1) {
            await client.expire(redisKey, windowSeconds);
          }
          const ttlSeconds = await client.ttl(redisKey);
          const safeTtl = ttlSeconds > 0 ? ttlSeconds : windowSeconds;
          const resetAtMs = Date.now() + safeTtl * 1000;
          return {
            allowed: count <= maxRequests,
            limit: maxRequests,
            remaining: Math.max(0, maxRequests - count),
            resetAtMs,
            retryAfterSeconds: safeTtl,
          };
        } catch {
          // ERR-115 transparent fallback to bounded local memory limiter
        }
      }

      return consumeMemory(key, maxRequests, windowMs);
    },

    reset(): void {
      memoryBuckets.clear();
    },
  };
}
