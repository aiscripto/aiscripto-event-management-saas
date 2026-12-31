import { BadRequestError, ForbiddenError } from '../errors/app-error.ts';
import type { Prisma, PrismaClient } from './generated/prisma/client.ts';
import { mapPrismaError } from './repository.ts';
import { isValidEntityUuid } from './uuid.ts';

export type TenantActorType =
  | 'USER'
  | 'ATTENDEE'
  | 'SYSTEM'
  | 'API_KEY'
  | 'WEBHOOK'
  | 'ADMIN_IMPERSONATION';

/**
 * Canonical PostgreSQL session GUC names shared across runtime transactions
 * and every FORCE ROW LEVEL SECURITY policy in database/rls/tenant_rls_policies.sql.
 */
export const TENANT_GUC_KEYS = {
  tenantId: 'app.current_tenant_id',
  workspaceId: 'app.current_workspace_id',
  userId: 'app.current_user_id',
  actorType: 'app.current_actor_type',
} as const;

export interface TenantExecutionContext {
  readonly tenantId: string;
  readonly workspaceId?: string;
  readonly userId?: string;
  readonly actorType: TenantActorType;
}

export interface TransactionOptions {
  readonly maxWaitMs?: number;
  readonly timeoutMs?: number;
  readonly isolationLevel?: Prisma.TransactionIsolationLevel;
}

const VALID_ACTOR_TYPES: ReadonlySet<TenantActorType> = new Set([
  'USER',
  'ATTENDEE',
  'SYSTEM',
  'API_KEY',
  'WEBHOOK',
  'ADMIN_IMPERSONATION',
]);

/**
 * Strictly validates tenant context before executing any database transaction.
 * Blocks missing, malformed, or sentinel zero UUIDs from reaching PostgreSQL GUCs.
 */
export function validateTenantContext(ctx: TenantExecutionContext): TenantExecutionContext {
  if (!isValidEntityUuid(ctx.tenantId)) {
    throw new BadRequestError('A valid tenantId UUID is required for tenant-scoped queries.');
  }
  if (ctx.workspaceId !== undefined && !isValidEntityUuid(ctx.workspaceId)) {
    throw new BadRequestError('workspaceId must be a valid non-zero UUID when provided.');
  }
  if (ctx.userId !== undefined && !isValidEntityUuid(ctx.userId)) {
    throw new BadRequestError('userId must be a valid non-zero UUID when provided.');
  }
  if (!VALID_ACTOR_TYPES.has(ctx.actorType)) {
    throw new BadRequestError('Invalid actorType for tenant execution context.');
  }
  return Object.freeze({
    tenantId: ctx.tenantId,
    workspaceId: ctx.workspaceId,
    userId: ctx.userId,
    actorType: ctx.actorType,
  });
}

/**
 * Executes a callback inside a Prisma transaction bound to transaction-local
 * PostgreSQL RLS GUCs (`set_config(..., true)`). Context automatically resets
 * at COMMIT/ROLLBACK so pooled PgBouncer connections never leak across tenants.
 */
export async function withTenantContext<T>(
  prisma: PrismaClient,
  ctx: TenantExecutionContext,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options: TransactionOptions = {}
): Promise<T> {
  const safeCtx = validateTenantContext(ctx);

  try {
    return await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`
          SELECT
            set_config(${TENANT_GUC_KEYS.tenantId}, ${safeCtx.tenantId}, true),
            set_config(${TENANT_GUC_KEYS.workspaceId}, ${safeCtx.workspaceId ?? ''}, true),
            set_config(${TENANT_GUC_KEYS.userId}, ${safeCtx.userId ?? ''}, true),
            set_config(${TENANT_GUC_KEYS.actorType}, ${safeCtx.actorType}, true)
        `;
        return fn(tx);
      },
      {
        maxWait: options.maxWaitMs ?? 5_000,
        timeout: options.timeoutMs ?? 15_000,
        isolationLevel: options.isolationLevel,
      }
    );
  } catch (err) {
    throw mapPrismaError(err);
  }
}

/**
 * Defense-in-depth application check verifying a fetched entity belongs to the
 * active tenant context. Complements PostgreSQL FORCE RLS and composite FKs.
 */
export function assertTenantOwnership<T extends { tenantId: string }>(
  record: T | null | undefined,
  expectedTenantId: string
): T {
  if (!record || record.tenantId !== expectedTenantId) {
    throw new ForbiddenError('Resource does not belong to the active tenant context.');
  }
  return record;
}

/**
 * Verifies a batch of related records share identical tenant ownership before
 * establishing cross-entity associations inside a domain service.
 */
export function assertConsistentTenantOwnership(
  expectedTenantId: string,
  records: ReadonlyArray<{ tenantId: string; label?: string }>
): void {
  if (!isValidEntityUuid(expectedTenantId)) {
    throw new BadRequestError('A valid expectedTenantId UUID is required.');
  }
  for (const record of records) {
    if (record.tenantId !== expectedTenantId) {
      throw new ForbiddenError(
        `Cross-tenant reference blocked${record.label ? ` (${record.label})` : ''}.`
      );
    }
  }
}
