import type { Logger } from 'pino';
import type { AuthenticatedContext } from '../auth/service.ts';
import type { RedisManager } from '../cache/redis.ts';
import type { TenantExecutionContext } from '../database/tenant-context.ts';
import { isValidEntityUuid } from '../database/uuid.ts';
import {
  AccountSuspendedError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../errors/app-error.ts';
import { runWithRequestContext } from '../logging/logger.ts';
import { validateJobEnvelope, type BaseJobEnvelope } from '../queue/queue.ts';
import type {
  ObjectStoragePort,
  SignedDownloadResult,
  StorageVisibility,
  StoredObjectMetadata,
} from '../storage/storage.ts';
import { TENANT_OPERATIONAL_STATUSES } from './constants.ts';
import {
  buildTenantCacheKey,
  buildTenantRealtimeRoom,
  type TrustedTenantContext,
} from './context.ts';
import type { TenantRepository } from './repository.ts';
import type { TenantService } from './service.ts';

// ---------------------------------------------------------------------------
// 1. Tenant-Isolated Cache (Redis + Bounded Memory Fallback)
// ---------------------------------------------------------------------------

export interface TenantCache {
  get<T>(tenantId: string, namespace: string, key: string): Promise<T | null>;
  set<T>(
    tenantId: string,
    namespace: string,
    key: string,
    value: T,
    ttlSeconds?: number
  ): Promise<void>;
  del(tenantId: string, namespace: string, key: string): Promise<void>;
  invalidateTenant(tenantId: string, namespace?: string): Promise<number>;
}

const MAX_LOCAL_CACHE_ENTRIES = 20_000;

export function createTenantCache(redis?: RedisManager): TenantCache {
  const localCache = new Map<string, { raw: string; expiresAtMs: number }>();

  function pruneExpired(nowMs: number): void {
    if (localCache.size < MAX_LOCAL_CACHE_ENTRIES) return;
    for (const [k, entry] of localCache.entries()) {
      if (entry.expiresAtMs <= nowMs) localCache.delete(k);
    }
  }

  return {
    async get<T>(tenantId: string, namespace: string, key: string): Promise<T | null> {
      const fullKey = buildTenantCacheKey(tenantId, namespace, key);
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          const hit = await client.get(fullKey);
          return hit ? (JSON.parse(hit) as T) : null;
        } catch {
          // Fall through to local cache
        }
      }
      const entry = localCache.get(fullKey);
      if (!entry) return null;
      if (entry.expiresAtMs <= Date.now()) {
        localCache.delete(fullKey);
        return null;
      }
      return JSON.parse(entry.raw) as T;
    },

    async set<T>(
      tenantId: string,
      namespace: string,
      key: string,
      value: T,
      ttlSeconds = 300
    ): Promise<void> {
      const fullKey = buildTenantCacheKey(tenantId, namespace, key);
      const safeTtl = Math.max(1, Math.floor(ttlSeconds));
      const raw = JSON.stringify(value);
      const nowMs = Date.now();
      pruneExpired(nowMs);
      localCache.set(fullKey, { raw, expiresAtMs: nowMs + safeTtl * 1000 });

      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          await client.set(fullKey, raw, 'EX', safeTtl);
        } catch {
          // Local entry already stored
        }
      }
    },

    async del(tenantId: string, namespace: string, key: string): Promise<void> {
      const fullKey = buildTenantCacheKey(tenantId, namespace, key);
      localCache.delete(fullKey);
      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          await client.del(fullKey);
        } catch {
          // Local entry already removed
        }
      }
    },

    async invalidateTenant(tenantId: string, namespace?: string): Promise<number> {
      if (!isValidEntityUuid(tenantId)) {
        throw new BadRequestError('A valid tenantId UUID is required to invalidate cache.');
      }
      const prefix = namespace
        ? `t:${tenantId}:${namespace.trim().replace(/[^a-zA-Z0-9._-]/g, '_')}:`
        : `t:${tenantId}:`;

      let removed = 0;
      for (const k of localCache.keys()) {
        if (k.startsWith(prefix)) {
          localCache.delete(k);
          removed += 1;
        }
      }

      const client = redis?.getCacheClient();
      if (client && client.status === 'ready') {
        try {
          let cursor = '0';
          do {
            const [nextCursor, keys] = await client.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
            cursor = nextCursor;
            if (keys.length > 0) {
              await client.del(...keys);
              removed += keys.length;
            }
          } while (cursor !== '0');
        } catch {
          // Local cache already invalidated
        }
      }

      return removed;
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Tenant Realtime Channel Authorizer (Socket.IO / SSE)
// ---------------------------------------------------------------------------

export interface TenantRealtimeAuthorizer {
  authorizeChannelJoin(
    auth: AuthenticatedContext,
    params: { readonly tenantId: string; readonly scope: string; readonly resourceId: string }
  ): Promise<{ readonly authorized: true; readonly room: string; readonly tenantContext: TrustedTenantContext }>;
  assertBroadcastScope(ctx: TrustedTenantContext, room: string): void;
}

export function createTenantRealtimeAuthorizer(
  tenantService: TenantService,
  logger: Logger
): TenantRealtimeAuthorizer {
  return {
    async authorizeChannelJoin(auth, params) {
      const tenantContext = await tenantService.resolveAuthorizedTenantContext(
        auth,
        params.tenantId
      );
      const room = buildTenantRealtimeRoom(
        tenantContext.tenantId,
        params.scope,
        params.resourceId
      );
      return { authorized: true, room, tenantContext };
    },

    assertBroadcastScope(ctx: TrustedTenantContext, room: string): void {
      const expectedPrefix = `t:${ctx.tenantId}:`;
      if (!room.startsWith(expectedPrefix)) {
        logger.warn(
          {
            event: 'tenancy.cross_tenant.realtime_blocked',
            tenantId: ctx.tenantId,
            userId: ctx.userId,
          },
          'Blocked cross-tenant realtime broadcast attempt'
        );
        throw new ForbiddenError('Realtime broadcast target does not belong to the active tenant.');
      }
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Tenant File Access Authorization Service
// ---------------------------------------------------------------------------

export interface TenantFileAccessService {
  upload(
    ctx: TrustedTenantContext,
    input: {
      readonly module: string;
      readonly originalFilename: string;
      readonly contentType: string;
      readonly data: Buffer;
      readonly visibility?: StorageVisibility;
    }
  ): Promise<StoredObjectMetadata>;
  getMetadata(ctx: TrustedTenantContext, objectKey: string): Promise<StoredObjectMetadata>;
  download(
    ctx: TrustedTenantContext,
    objectKey: string
  ): Promise<{ readonly metadata: StoredObjectMetadata; readonly data: Buffer }>;
  delete(ctx: TrustedTenantContext, objectKey: string): Promise<void>;
  createSignedDownloadUrl(
    ctx: TrustedTenantContext,
    objectKey: string,
    ttlSeconds?: number
  ): Promise<SignedDownloadResult>;
}

export function createTenantFileAccessService(
  storage: ObjectStoragePort,
  logger: Logger
): TenantFileAccessService {
  function assertObjectPrefix(ctx: TrustedTenantContext, objectKey: string): void {
    const expectedPrefix = `tenants/${ctx.tenantId}/`;
    if (!objectKey.startsWith(expectedPrefix)) {
      logger.warn(
        {
          event: 'tenancy.cross_tenant.file_blocked',
          tenantId: ctx.tenantId,
          userId: ctx.userId,
        },
        'Blocked cross-tenant file access attempt'
      );
      throw new NotFoundError('Requested file was not found.');
    }
  }

  return {
    async upload(ctx, input) {
      return storage.upload({
        tenantId: ctx.tenantId,
        module: input.module,
        visibility: input.visibility ?? 'private',
        originalFilename: input.originalFilename,
        contentType: input.contentType,
        data: input.data,
      });
    },

    async getMetadata(ctx, objectKey) {
      assertObjectPrefix(ctx, objectKey);
      return storage.getMetadata(ctx.tenantId, objectKey);
    },

    async download(ctx, objectKey) {
      assertObjectPrefix(ctx, objectKey);
      return storage.download(ctx.tenantId, objectKey);
    },

    async delete(ctx, objectKey) {
      assertObjectPrefix(ctx, objectKey);
      await storage.delete(ctx.tenantId, objectKey);
    },

    async createSignedDownloadUrl(ctx, objectKey, ttlSeconds) {
      assertObjectPrefix(ctx, objectKey);
      return storage.createSignedDownloadUrl(ctx.tenantId, objectKey, ttlSeconds);
    },
  };
}

// ---------------------------------------------------------------------------
// 4. Tenant-Aware Background Job Executor (Revalidates Tenant Before Execution)
// ---------------------------------------------------------------------------

export interface TenantJobExecutor {
  runTenantJob<TPayload, TResult>(
    envelope: BaseJobEnvelope<TPayload>,
    handler: (ctx: TenantExecutionContext, payload: TPayload) => Promise<TResult>
  ): Promise<TResult>;
}

export function createTenantJobExecutor(params: {
  readonly tenantRepository: Pick<TenantRepository, 'getTenantStatus'>;
  readonly logger: Logger;
}): TenantJobExecutor {
  const { tenantRepository, logger } = params;

  return {
    async runTenantJob<TPayload, TResult>(
      envelope: BaseJobEnvelope<TPayload>,
      handler: (ctx: TenantExecutionContext, payload: TPayload) => Promise<TResult>
    ): Promise<TResult> {
      validateJobEnvelope(envelope);
      if (!isValidEntityUuid(envelope.tenantId)) {
        throw new BadRequestError('Background job tenantId must be a valid non-zero UUID.');
      }

      // Never trust serialized job payloads as authorization proof — revalidate tenant status in DB
      const status = await tenantRepository.getTenantStatus(envelope.tenantId);
      if (!status) {
        logger.warn(
          {
            event: 'worker.job.tenant_not_found',
            tenantId: envelope.tenantId,
            jobType: envelope.jobType,
            correlationId: envelope.correlationId,
          },
          'Rejected background job for nonexistent or purged tenant'
        );
        throw new ForbiddenError('Background job tenant does not exist.');
      }

      if (!TENANT_OPERATIONAL_STATUSES.has(status)) {
        logger.warn(
          {
            event: 'worker.job.tenant_not_operational',
            tenantId: envelope.tenantId,
            tenantStatus: status,
            jobType: envelope.jobType,
            correlationId: envelope.correlationId,
          },
          'Rejected background job for non-operational tenant'
        );
        throw new AccountSuspendedError('Background job blocked: tenant is not active.');
      }

      const dbCtx: TenantExecutionContext = Object.freeze({
        tenantId: envelope.tenantId,
        actorType: 'SYSTEM',
      });

      return runWithRequestContext(
        {
          correlationId: envelope.correlationId,
          method: 'JOB',
          path: envelope.jobType,
          startTimeMs: Date.now(),
          tenantId: envelope.tenantId,
        },
        () => handler(dbCtx, envelope.payload)
      );
    },
  };
}
