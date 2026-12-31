import type { RedisManager } from '../cache/redis.ts';
import { AUTH_MFA_POLICY, AUTH_SESSION_POLICY } from './constants.ts';
import { generateOpaqueToken, hashOpaqueToken } from './password.ts';

export interface MfaChallengeRecord {
  readonly tokenHash: string;
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly membershipId: string | null;
  readonly failedAttempts: number;
  readonly maxAttempts: number;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
  readonly consumed: boolean;
}

export interface MfaChallengeStore {
  create(params: {
    readonly userId: string;
    readonly activeTenantId: string | null;
    readonly membershipId: string | null;
    readonly ttlSeconds?: number;
  }): Promise<{ readonly rawToken: string; readonly expiresIn: number; readonly record: MfaChallengeRecord }>;
  get(rawToken: string): Promise<MfaChallengeRecord | null>;
  recordFailure(rawToken: string): Promise<MfaChallengeRecord | null>;
  consume(rawToken: string): Promise<boolean>;
  clear(): void;
}

const MAX_MEMORY_CHALLENGES = 25_000;

/**
 * Dual-mode short-lived MFA login challenge store (Redis + bounded in-memory fallback).
 * Challenges are single-use, expire after 5 minutes, and invalidate after 5 failed attempts.
 * Raw challenge tokens are never stored — only their SHA-256 hex digests.
 */
export function createMfaChallengeStore(redis?: RedisManager): MfaChallengeStore {
  const memoryStore = new Map<string, MfaChallengeRecord>();

  function pruneExpired(nowMs: number): void {
    if (memoryStore.size < MAX_MEMORY_CHALLENGES) return;
    for (const [k, rec] of memoryStore.entries()) {
      if (rec.expiresAtMs <= nowMs || rec.consumed) {
        memoryStore.delete(k);
      }
    }
  }

  async function writeRecord(record: MfaChallengeRecord): Promise<void> {
    const ttlSeconds = Math.max(1, Math.ceil((record.expiresAtMs - Date.now()) / 1000));
    memoryStore.set(record.tokenHash, record);
    const client = redis?.getCacheClient();
    if (client && client.status === 'ready') {
      try {
        await client.set(
          `auth:mfa_challenge:${record.tokenHash}`,
          JSON.stringify(record),
          'EX',
          ttlSeconds
        );
      } catch {
        // Local fallback already written
      }
    }
  }

  async function readRecordByHash(tokenHash: string): Promise<MfaChallengeRecord | null> {
    const client = redis?.getCacheClient();
    if (client && client.status === 'ready') {
      try {
        const raw = await client.get(`auth:mfa_challenge:${tokenHash}`);
        if (raw) {
          return JSON.parse(raw) as MfaChallengeRecord;
        }
      } catch {
        // Fall through to memory store
      }
    }
    return memoryStore.get(tokenHash) ?? null;
  }

  return {
    async create(params) {
      const nowMs = Date.now();
      pruneExpired(nowMs);
      const ttlSeconds = params.ttlSeconds ?? AUTH_SESSION_POLICY.mfaChallengeTtlSeconds;
      const rawToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
      const tokenHash = hashOpaqueToken(rawToken);
      const record: MfaChallengeRecord = {
        tokenHash,
        userId: params.userId,
        activeTenantId: params.activeTenantId,
        membershipId: params.membershipId,
        failedAttempts: 0,
        maxAttempts: AUTH_MFA_POLICY.maxChallengeAttempts,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + ttlSeconds * 1000,
        consumed: false,
      };
      await writeRecord(record);
      return { rawToken, expiresIn: ttlSeconds, record };
    },

    async get(rawToken: string): Promise<MfaChallengeRecord | null> {
      if (!rawToken || rawToken.length < 16) return null;
      return readRecordByHash(hashOpaqueToken(rawToken));
    },

    async recordFailure(rawToken: string): Promise<MfaChallengeRecord | null> {
      const tokenHash = hashOpaqueToken(rawToken);
      const existing = await readRecordByHash(tokenHash);
      if (!existing) return null;

      const nextAttempts = existing.failedAttempts + 1;
      const updated: MfaChallengeRecord = {
        ...existing,
        failedAttempts: nextAttempts,
        consumed: existing.consumed || nextAttempts >= existing.maxAttempts,
      };
      await writeRecord(updated);
      return updated;
    },

    async consume(rawToken: string): Promise<boolean> {
      const tokenHash = hashOpaqueToken(rawToken);
      const existing = await readRecordByHash(tokenHash);
      if (!existing || existing.consumed || existing.expiresAtMs <= Date.now()) {
        return false;
      }
      await writeRecord({ ...existing, consumed: true });
      return true;
    },

    clear(): void {
      memoryStore.clear();
    },
  };
}
