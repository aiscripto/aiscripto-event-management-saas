import type { TenantActorType, TenantExecutionContext } from '../database/tenant-context.ts';
import { isValidEntityUuid } from '../database/uuid.ts';
import { BadRequestError, ForbiddenError } from '../errors/app-error.ts';
import {
  getRequestContext,
  runWithRequestContext,
  setRequestTenantContext,
} from '../logging/logger.ts';
import { validateJobEnvelope, type BaseJobEnvelope } from '../queue/queue.ts';
import { RESERVED_TENANT_SLUGS, type TenantStatus } from './constants.ts';

/**
 * Server-verified tenant execution context attached to an authenticated request
 * after verifying both active user membership and operational tenant status.
 * Never constructed directly from untrusted client headers without membership verification.
 */
export interface TrustedTenantContext {
  readonly tenantId: string;
  readonly tenantSlug: string;
  readonly tenantName: string;
  readonly tenantStatus: TenantStatus;
  readonly organizationId: string;
  readonly organizationSlug: string;
  readonly organizationName: string;
  readonly workspaceId?: string;
  readonly membershipId: string;
  readonly userId: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly permissions: ReadonlySet<string>;
  readonly actorType: TenantActorType;
}

/**
 * Converts a TrustedTenantContext into the minimal database RLS execution context
 * consumed by `withTenantContext(prisma, dbCtx, tx => ...)`.
 */
export function toDbTenantContext(ctx: TrustedTenantContext): TenantExecutionContext {
  return {
    tenantId: ctx.tenantId,
    workspaceId: ctx.workspaceId,
    userId: ctx.userId,
    actorType: ctx.actorType,
  };
}

/**
 * Propagates verified tenant identifiers into the existing unified AsyncLocalStorage
 * request context (so all downstream services & Pino logs automatically share it).
 */
export function bindTenantContextToRequest(ctx: TrustedTenantContext): void {
  setRequestTenantContext({
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    workspaceId: ctx.workspaceId,
    userId: ctx.userId,
    trustedTenant: ctx,
  });
}

/**
 * Retrieves the server-verified TrustedTenantContext from the active AsyncLocalStorage
 * request frame, or undefined if the current execution is not tenant-scoped.
 */
export function getTrustedTenantContext(): TrustedTenantContext | undefined {
  const store = getRequestContext();
  return store?.trustedTenant as TrustedTenantContext | undefined;
}

/**
 * Strictly requires a server-verified TrustedTenantContext in the current AsyncLocalStorage
 * execution frame. Fails closed with 403 Forbidden if absent.
 */
export function requireTrustedTenantContext(): TrustedTenantContext {
  const ctx = getTrustedTenantContext();
  if (!ctx) {
    throw new ForbiddenError('A verified tenant execution context is required.');
  }
  return ctx;
}

/**
 * Executes an async callback inside a fresh, isolated AsyncLocalStorage frame bound
 * to a verified TrustedTenantContext (used by background jobs and async tasks).
 */
export function runWithTrustedTenantContext<T>(
  ctx: TrustedTenantContext,
  correlationId: string,
  fn: () => T
): T {
  return runWithRequestContext(
    {
      correlationId,
      method: 'ASYNC',
      path: `tenant:${ctx.tenantId}`,
      startTimeMs: Date.now(),
      tenantId: ctx.tenantId,
      organizationId: ctx.organizationId,
      workspaceId: ctx.workspaceId,
      userId: ctx.userId,
      trustedTenant: ctx,
    },
    fn
  );
}

/**
 * Normalizes and validates an organization/tenant slug.
 */
export function normalizeTenantSlug(raw: string): string {
  return raw
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export function isValidTenantSlug(slug: string): boolean {
  if (slug.length < 3 || slug.length > 63) return false;
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) return false;
  if (RESERVED_TENANT_SLUGS.has(slug)) return false;
  return true;
}

/**
 * Constructs a strictly tenant-namespaced Redis/memory cache key (`t:{tenantId}:{ns}:{key}`)
 * preventing cross-tenant cache key collisions (ADR-010 / DOC-015).
 */
export function buildTenantCacheKey(tenantId: string, namespace: string, key: string): string {
  if (!isValidEntityUuid(tenantId)) {
    throw new BadRequestError('A valid tenantId UUID is required to build a tenant cache key.');
  }
  const cleanNs = namespace.trim().replace(/[^a-zA-Z0-9._-]/g, '_');
  const cleanKey = key.trim().replace(/\s+/g, '_');
  if (!cleanNs || !cleanKey) {
    throw new BadRequestError('Cache namespace and key must be non-empty.');
  }
  return `t:${tenantId}:${cleanNs}:${cleanKey}`;
}

/**
 * Constructs a strictly tenant-scoped object storage path (`tenants/{tenantId}/{category}/{name}`)
 * preventing path traversal and cross-tenant object collisions.
 */
export function buildTenantStorageKey(
  tenantId: string,
  category: string,
  filename: string
): string {
  if (!isValidEntityUuid(tenantId)) {
    throw new BadRequestError('A valid tenantId UUID is required to build a storage key.');
  }
  const cleanCategory = category.trim().replace(/[^a-zA-Z0-9._-]/g, '');
  const cleanFile = filename
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!cleanCategory || !cleanFile || cleanFile === '.' || cleanFile === '..') {
    throw new BadRequestError('Invalid storage category or filename.');
  }
  return `tenants/${tenantId}/${cleanCategory}/${cleanFile}`;
}

/**
 * Constructs a strictly tenant-scoped Socket.IO / SSE room name (`t:{tenantId}:{scope}:{id}`).
 */
export function buildTenantRealtimeRoom(
  tenantId: string,
  scope: string,
  resourceId: string
): string {
  if (!isValidEntityUuid(tenantId)) {
    throw new BadRequestError('A valid tenantId UUID is required for realtime rooms.');
  }
  const cleanScope = scope.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  const cleanResource = resourceId.trim().replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanScope || !cleanResource) {
    throw new BadRequestError('Realtime room scope and resourceId must be non-empty.');
  }
  return `t:${tenantId}:${cleanScope}:${cleanResource}`;
}

/**
 * Creates a validated BullMQ background job envelope carrying mandatory trusted `tenantId`
 * and `correlationId` so async workers always re-establish tenant isolation before DB access.
 */
export function createTenantJobEnvelope<TPayload>(params: {
  readonly tenantId: string;
  readonly jobType: string;
  readonly payload: TPayload;
  readonly correlationId?: string;
}): BaseJobEnvelope<TPayload> {
  if (!isValidEntityUuid(params.tenantId)) {
    throw new BadRequestError('A valid tenantId UUID is required for background jobs.');
  }
  const correlationId = params.correlationId ?? getRequestContext()?.correlationId ?? 'system';
  const envelope: BaseJobEnvelope<TPayload> = {
    tenantId: params.tenantId,
    correlationId,
    jobType: params.jobType,
    enqueuedAt: new Date().toISOString(),
    payload: params.payload,
  };
  validateJobEnvelope(envelope);
  return envelope;
}
