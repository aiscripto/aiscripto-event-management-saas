import type { RedisManager } from '../cache/redis.ts';

/**
 * Immediate revocation deny-list for JWT `jti` and session `sid` values.
 * Enforces instant logout / session kill (<= 1s) using Redis when ready,
 * with a bounded in-memory TTL store fallback for single-node/dev/test runtimes.
 */
export interface TokenRevocationStore {
  revokeJti(jti: string, ttlSeconds: number): Promise<void>;
  isJtiRevoked(jti: string): Promise<boolean>;
  revokeSession(sid: string, ttlSeconds: number): Promise<void>;
  isSessionRevoked(sid: string): Promise<boolean>;
  clear(): void;
}

const MAX_MEMORY_ENTRIES = 50_000;

export function createTokenRevocationStore(redis?: RedisManager): TokenRevocationStore {
  const revokedJtis = new Map<string, number>();
  const revokedSids = new Map<string, number>();

  function setWithExpiry(map: Map<string, number>, key: string, ttlSeconds: number): void {
    const safeTtl = Math.max(1, Math.floor(ttlSeconds));
    const expiresAt = Date.now() + safeTtl * 1000;
    if (map.size >= MAX_MEMORY_ENTRIES) {
      const now = Date.now();
      for (const [k, exp] of map.entries()) {
        if (exp <= now) map.delete(k);
      }
      if (map.size >= MAX_MEMORY_ENTRIES) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
      }
    }
    map.set(key, expiresAt);
  }

  function isActiveInMap(map: Map<string, number>, key: string): boolean {
    const exp = map.get(key);
    if (exp === undefined) return false;
    if (exp <= Date.now()) {
      map.delete(key);
      return false;
    }
    return true;
  }

  return {
    async revokeJti(jti: string, ttlSeconds: number): Promise<void> {
      setWithExpiry(revokedJtis, jti, ttlSeconds);
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          await client.set(`auth:jti_deny:${jti}`, '1', 'EX', Math.max(1, Math.floor(ttlSeconds)));
        } catch {
          // Local deny-list entry already recorded
        }
      }
    },

    async isJtiRevoked(jti: string): Promise<boolean> {
      if (isActiveInMap(revokedJtis, jti)) return true;
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          const hit = await client.get(`auth:jti_deny:${jti}`);
          return hit !== null;
        } catch {
          return false;
        }
      }
      return false;
    },

    async revokeSession(sid: string, ttlSeconds: number): Promise<void> {
      setWithExpiry(revokedSids, sid, ttlSeconds);
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          await client.set(`auth:sid_deny:${sid}`, '1', 'EX', Math.max(1, Math.floor(ttlSeconds)));
        } catch {
          // Local deny-list entry already recorded
        }
      }
    },

    async isSessionRevoked(sid: string): Promise<boolean> {
      if (isActiveInMap(revokedSids, sid)) return true;
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          const hit = await client.get(`auth:sid_deny:${sid}`);
          return hit !== null;
        } catch {
          return false;
        }
      }
      return false;
    },

    clear(): void {
      revokedJtis.clear();
      revokedSids.clear();
    },
  };
}
