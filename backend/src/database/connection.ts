import pg, { type Pool, type PoolConfig, type QueryResult, type QueryResultRow } from 'pg';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import { mapDatabaseError, ServiceUnavailableError } from '../errors/app-error.ts';

export interface DatabasePingResult {
  connected: boolean;
  latencyMs?: number;
  error?: string;
}

export interface DatabaseManager {
  readonly configured: boolean;
  readonly hasReadReplica: boolean;
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values?: readonly unknown[],
    options?: { useReplica?: boolean }
  ): Promise<QueryResult<T>>;
  getPrimaryPool(): Pool | null;
  getReadReplicaPool(): Pool | null;
  ping(): Promise<DatabasePingResult>;
  close(): Promise<void>;
}

function buildPoolConfig(
  connectionString: string,
  config: AppConfig,
  poolName: string
): PoolConfig {
  const requiresSsl =
    config.database.sslRequired ||
    /[?&]sslmode=(require|verify-ca|verify-full)/i.test(connectionString);

  return {
    connectionString,
    application_name: `${config.app.name}:${config.app.role}:${poolName}`,
    max: config.database.poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: config.health.timeoutMs,
    statement_timeout: config.database.statementTimeoutMs,
    ssl: requiresSsl ? { rejectUnauthorized: true } : undefined,
  };
}

/**
 * Creates a reusable PostgreSQL connection pool manager without defining business schemas.
 * Enforces parameterized queries, statement timeouts, TLS in staging/prod, and graceful shutdown.
 */
export function createDatabaseManager(config: AppConfig, logger: Logger): DatabaseManager {
  const primaryPool = config.database.url
    ? new pg.Pool(buildPoolConfig(config.database.url, config, 'primary'))
    : null;

  const replicaPool = config.database.readReplicaUrl
    ? new pg.Pool(buildPoolConfig(config.database.readReplicaUrl, config, 'replica'))
    : null;

  if (primaryPool) {
    primaryPool.on('error', (err) => {
      logger.error(
        { event: 'database.pool.error', pool: 'primary', err },
        'PostgreSQL primary pool error'
      );
    });
  }

  if (replicaPool) {
    replicaPool.on('error', (err) => {
      logger.error(
        { event: 'database.pool.error', pool: 'replica', err },
        'PostgreSQL replica pool error'
      );
    });
  }

  return {
    configured: primaryPool !== null,
    hasReadReplica: replicaPool !== null,

    async query<T extends QueryResultRow = QueryResultRow>(
      text: string,
      values?: readonly unknown[],
      options?: { useReplica?: boolean }
    ): Promise<QueryResult<T>> {
      const targetPool = options?.useReplica && replicaPool ? replicaPool : primaryPool;
      if (!targetPool) {
        throw new ServiceUnavailableError('Database is not configured.');
      }
      try {
        return await targetPool.query<T>(text, values ? [...values] : undefined);
      } catch (err) {
        throw mapDatabaseError(err);
      }
    },

    getPrimaryPool(): Pool | null {
      return primaryPool;
    },

    getReadReplicaPool(): Pool | null {
      return replicaPool;
    },

    async ping(): Promise<DatabasePingResult> {
      if (!primaryPool) {
        return { connected: false, error: 'not_configured' };
      }
      const start = Date.now();
      try {
        await primaryPool.query('SELECT 1 AS ok');
        return { connected: true, latencyMs: Date.now() - start };
      } catch {
        return {
          connected: false,
          latencyMs: Date.now() - start,
          error: 'query_ping_failed',
        };
      }
    },

    async close(): Promise<void> {
      const closers: Array<Promise<void>> = [];
      if (primaryPool) {
        closers.push(primaryPool.end());
      }
      if (replicaPool) {
        closers.push(replicaPool.end());
      }
      await Promise.allSettled(closers);
      if (closers.length > 0) {
        logger.info({ event: 'database.pools.closed' }, 'PostgreSQL pools closed cleanly');
      }
    },
  };
}
