import {
  AppError,
  BadRequestError,
  ConflictError,
  DatabaseError,
  mapDatabaseError,
  NotFoundError,
  ServiceUnavailableError,
} from '../errors/app-error.ts';
import { ERROR_CATALOG } from '../errors/error-catalog.ts';
import type { Prisma, PrismaClient } from './generated/prisma/client.ts';

interface PrismaLikeError {
  code?: unknown;
  name?: unknown;
  meta?: Record<string, unknown>;
}

/**
 * Maps Prisma Client error codes (P1xxx/P2xxx) and underlying PostgreSQL SQLSTATEs
 * into safe RFC 7807 AppErrors without exposing table names, column names, or SQL.
 */
export function mapPrismaError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const candidate = (typeof error === 'object' && error !== null ? error : {}) as PrismaLikeError;
  const code = typeof candidate.code === 'string' ? candidate.code : undefined;

  if (code) {
    switch (code) {
      case 'P2002':
        return new ConflictError('A record with the same unique value already exists.', {
          cause: error,
        });
      case 'P2003':
        return new ConflictError('The operation references a missing or dependent record.', {
          cause: error,
        });
      case 'P2025':
        return new NotFoundError('The requested record was not found.', { cause: error });
      case 'P2010': {
        // Raw query failure ($queryRaw / $executeRaw): inspect underlying PostgreSQL SQLSTATE
        // Prisma 7 + @prisma/adapter-pg may place SQLSTATE in meta.code, meta.driverAdapterError.cause.originalCode, or message
        const driverCause = (
          candidate.meta?.['driverAdapterError'] as
            | { cause?: { originalCode?: unknown } }
            | undefined
        )?.cause;
        const msgText =
          error instanceof Error ? error.message : typeof candidate.meta?.['message'] === 'string' ? candidate.meta['message'] : '';
        const msgCodeMatch = /Code:\s*`([0-9A-Z]{5})`/.exec(msgText);
        const pgCode =
          (typeof candidate.meta?.['code'] === 'string' ? candidate.meta['code'] : undefined) ??
          (typeof driverCause?.originalCode === 'string' ? driverCause.originalCode : undefined) ??
          msgCodeMatch?.[1];
        if (pgCode === '23505') {
          return new ConflictError('A record with the same unique value already exists.', {
            cause: error,
          });
        }
        if (pgCode === '23503') {
          return new ConflictError('The operation references a missing or dependent record.', {
            cause: error,
          });
        }
        if (pgCode === '23514' || pgCode === '22P02' || pgCode === '23502') {
          return new BadRequestError('The submitted data violates a required constraint.', {
            cause: error,
          });
        }
        if (pgCode === '40001' || pgCode === '40P01') {
          return new ConflictError('Transaction write conflict detected. Please retry.', {
            cause: error,
          });
        }
        break;
      }
      case 'P2000':
      case 'P2005':
      case 'P2006':
      case 'P2007':
      case 'P2011':
      case 'P2012':
      case 'P2019':
        return new BadRequestError('The submitted data violates a required constraint.', {
          cause: error,
        });
      case 'P2034':
        return new ConflictError('Transaction write conflict detected. Please retry.', {
          cause: error,
        });
      case 'P1008':
      case 'P2024':
        return new DatabaseError(
          ERROR_CATALOG.DATABASE_TIMEOUT,
          'The database operation timed out. Please retry.',
          { cause: error, pgCode: code, expose: true }
        );
      case 'P1001':
      case 'P1002':
      case 'P1017':
        return new ServiceUnavailableError(
          'Database service is temporarily unavailable.',
          15,
          error
        );
      default:
        break;
    }
  }

  return mapDatabaseError(error);
}

/**
 * Executes a non-tenant (e.g., global identity or system seed) atomic transaction
 * with standardized Prisma/PostgreSQL error mapping.
 *
 * Domain services handling tenant-owned records MUST use `withTenantContext()` instead.
 */
export async function runInTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
  options?: {
    maxWaitMs?: number;
    timeoutMs?: number;
    isolationLevel?: Prisma.TransactionIsolationLevel;
  }
): Promise<T> {
  try {
    return await prisma.$transaction(fn, {
      maxWait: options?.maxWaitMs ?? 5_000,
      timeout: options?.timeoutMs ?? 15_000,
      isolationLevel: options?.isolationLevel,
    });
  } catch (err) {
    throw mapPrismaError(err);
  }
}

/**
 * Standard keyset pagination parameters to avoid slow OFFSET scans on large tables.
 */
export interface CursorPageParams {
  readonly cursorId?: string;
  readonly limit: number;
}

export function normalizePageLimit(rawLimit: number | undefined, fallback = 25, max = 100): number {
  if (rawLimit === undefined || !Number.isFinite(rawLimit)) {
    return fallback;
  }
  const intLimit = Math.floor(rawLimit);
  if (intLimit < 1) return 1;
  return Math.min(intLimit, max);
}
