import { PrismaPg } from '@prisma/adapter-pg';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import { ServiceUnavailableError } from '../errors/app-error.ts';
import {
  createDatabaseManager,
  type DatabaseManager,
  type DatabasePingResult,
} from './connection.ts';
import { PrismaClient } from './generated/prisma/client.ts';

export interface PrismaDatabaseClient {
  readonly configured: boolean;
  readonly pg: DatabaseManager;
  getClient(): PrismaClient;
  ping(): Promise<DatabasePingResult>;
  close(): Promise<void>;
}

/**
 * Creates a Prisma 7.x client manager backed by the existing pg.Pool driver adapter
 * (`@prisma/adapter-pg`). Preserves lazy connection semantics (zero startup queries),
 * statement timeouts, TLS enforcement, and clean graceful shutdown.
 */
export function createPrismaClientManager(
  config: AppConfig,
  logger: Logger,
  existingDatabase?: DatabaseManager
): PrismaDatabaseClient {
  const dbManager = existingDatabase ?? createDatabaseManager(config, logger);
  const ownsPgManager = !existingDatabase;
  const primaryPool = dbManager.getPrimaryPool();

  let prismaInstance: PrismaClient | null = null;
  if (primaryPool) {
    const adapter = new PrismaPg(primaryPool);
    prismaInstance = new PrismaClient({
      adapter,
      log: config.app.isDevelopment ? ['warn', 'error'] : ['error'],
    });
  }

  return {
    configured: prismaInstance !== null,
    pg: dbManager,

    getClient(): PrismaClient {
      if (!prismaInstance) {
        throw new ServiceUnavailableError('Database is not configured.');
      }
      return prismaInstance;
    },

    async ping(): Promise<DatabasePingResult> {
      return dbManager.ping();
    },

    async close(): Promise<void> {
      if (prismaInstance) {
        await prismaInstance.$disconnect().catch((err: unknown) => {
          logger.error(
            { event: 'database.prisma.disconnect_error', err },
            'Error disconnecting Prisma client'
          );
        });
        prismaInstance = null;
        logger.info({ event: 'database.prisma.disconnected' }, 'Prisma client disconnected cleanly');
      }
      if (ownsPgManager) {
        await dbManager.close();
      }
    },
  };
}
