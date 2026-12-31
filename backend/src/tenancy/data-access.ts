import type { Prisma } from '../database/generated/prisma/client.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { normalizePageLimit } from '../database/repository.ts';
import {
  assertConsistentTenantOwnership,
  withTenantContext,
} from '../database/tenant-context.ts';
import { isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
} from '../errors/app-error.ts';
import { toDbTenantContext, type TrustedTenantContext } from './context.ts';

export interface TenantPageParams {
  readonly limit?: number;
  readonly cursorId?: string;
}

export interface TenantPageInfo {
  readonly limit: number;
  readonly hasMore: boolean;
  readonly nextCursor: string | null;
}

export interface TenantPaginatedResult<T> {
  readonly items: readonly T[];
  readonly pageInfo: TenantPageInfo;
}

export interface CsvColumnDef<T> {
  readonly header: string;
  readonly accessor: (row: T) => string | number | boolean | Date | null | undefined;
}

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Sanitizes a user-supplied search term for safe SQL `ILIKE` filtering:
 * trims, clamps length, and escapes `%`, `_`, and `\` wildcards.
 */
export function sanitizeTenantSearchQuery(raw: string | undefined, maxLength = 120): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().slice(0, maxLength);
  if (!trimmed) return null;
  return trimmed.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Normalizes keyset pagination inputs and validates cursor UUID format.
 */
export function normalizeTenantPagination(
  params: TenantPageParams,
  fallbackLimit = 25,
  maxLimit = 100
): { readonly limit: number; readonly cursorId: string | null } {
  const limit = normalizePageLimit(params.limit, fallbackLimit, maxLimit);
  const rawCursor = params.cursorId?.trim();
  if (!rawCursor) {
    return { limit, cursorId: null };
  }
  if (!isValidEntityUuid(rawCursor)) {
    throw new BadRequestError('Pagination cursor must be a valid UUID.');
  }
  return { limit, cursorId: rawCursor };
}

/**
 * Slices a `limit + 1` query result into a consistent keyset-paginated envelope.
 */
export function buildTenantPageResult<T extends { readonly id: string; readonly tenantId: string }>(
  ctx: TrustedTenantContext,
  rowsPlusOne: readonly T[],
  limit: number
): TenantPaginatedResult<T> {
  for (const row of rowsPlusOne) {
    if (row.tenantId !== ctx.tenantId) {
      throw new NotFoundError('Requested resource scope mismatch.');
    }
  }
  const hasMore = rowsPlusOne.length > limit;
  const items = hasMore ? rowsPlusOne.slice(0, limit) : rowsPlusOne;
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1]!.id : null;
  return {
    items,
    pageInfo: {
      limit,
      hasMore,
      nextCursor,
    },
  };
}

/**
 * Validates that a fetched tenant-owned record exists and belongs to the active
 * tenant context; throws 404 Not Found otherwise (non-disclosing).
 */
export function requireOwnedTenantRecord<T extends { readonly tenantId: string }>(
  ctx: TrustedTenantContext,
  record: T | null | undefined,
  resourceLabel = 'Resource'
): T {
  if (!record || record.tenantId !== ctx.tenantId) {
    throw new NotFoundError(`${resourceLabel} not found.`);
  }
  return record;
}

/**
 * Validates parent-child nested ownership before creating or mutating related
 * records so cross-tenant relationships are blocked at both app and DB layers.
 */
export function assertNestedTenantOwnership(
  ctx: TrustedTenantContext,
  parent: { readonly tenantId: string; readonly label?: string } | null | undefined,
  child?: { readonly tenantId: string; readonly label?: string } | null
): void {
  if (!parent || parent.tenantId !== ctx.tenantId) {
    throw new ConflictError(
      `Parent ${parent?.label ?? 'resource'} does not belong to the active organization.`
    );
  }
  if (child) {
    assertConsistentTenantOwnership(ctx.tenantId, [parent, child]);
  }
}

/**
 * Validates deduplicated UUID list for tenant-scoped bulk operations.
 */
export function normalizeBulkResourceIds(rawIds: readonly string[], maxBatch = 100): string[] {
  if (!Array.isArray(rawIds) || rawIds.length === 0) {
    throw new BadRequestError('At least one resource ID is required for bulk operations.');
  }
  if (rawIds.length > maxBatch) {
    throw new BadRequestError(`Bulk operations are limited to at most ${maxBatch} items.`);
  }
  const unique = new Set<string>();
  for (const id of rawIds) {
    const clean = typeof id === 'string' ? id.trim() : '';
    if (!isValidEntityUuid(clean)) {
      throw new BadRequestError('All bulk operation IDs must be valid UUIDs.');
    }
    unique.add(clean);
  }
  return Array.from(unique);
}

function escapeCsvCell(raw: string | number | boolean | Date | null | undefined): string {
  if (raw === null || raw === undefined) return '';
  let text = raw instanceof Date ? raw.toISOString() : String(raw);
  // Neutralize CSV / Excel formula injection (OWASP recommendation)
  if (FORMULA_PREFIX_REGEX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Formats tenant-owned rows into a safe CSV string while asserting every row's
 * `tenantId` matches the verified `TrustedTenantContext`.
 */
export function formatTenantCsvExport<T extends { readonly tenantId: string }>(
  ctx: TrustedTenantContext,
  columns: readonly CsvColumnDef<T>[],
  rows: readonly T[]
): string {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');
  const dataLines = rows.map((row) => {
    if (row.tenantId !== ctx.tenantId) {
      throw new ConflictError('Export aborted: cross-tenant row detected.');
    }
    return columns.map((col) => escapeCsvCell(col.accessor(row))).join(',');
  });
  return [headerLine, ...dataLines].join('\r\n');
}

export interface TenantDataAccess {
  /**
   * Executes a repository callback inside a PostgreSQL transaction bound to the
   * verified TrustedTenantContext (`SET LOCAL app.current_tenant_id`).
   */
  inTenantTransaction<T>(
    ctx: TrustedTenantContext,
    fn: (tx: Prisma.TransactionClient) => Promise<T>
  ): Promise<T>;
}

/**
 * Reusable tenant-aware repository execution helper for all future SaaS modules
 * (Events, Forms, Submissions, Ticketing, Workflows, CRM, Analytics, etc.).
 */
export function createTenantDataAccess(prismaManager: PrismaDatabaseClient): TenantDataAccess {
  return {
    async inTenantTransaction<T>(
      ctx: TrustedTenantContext,
      fn: (tx: Prisma.TransactionClient) => Promise<T>
    ): Promise<T> {
      if (!prismaManager.configured) {
        throw new ServiceUnavailableError(
          'Database service is unavailable because PostgreSQL is not configured.',
          30
        );
      }
      const client = prismaManager.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), fn);
    },
  };
}
