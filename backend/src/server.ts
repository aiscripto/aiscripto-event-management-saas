import 'dotenv/config';
import http from 'node:http';
import { createApp } from './app.ts';
import { createDefaultAuthService } from './auth/index.ts';
import { createRedisManager } from './cache/redis.ts';
import { buildAppConfig, getSafeConfigSummary } from './config/config.ts';
import { loadEnvOrThrow } from './config/env.ts';
import { createDatabaseManager } from './database/connection.ts';
import { createPrismaClientManager } from './database/prisma.ts';
import { createDefaultEmailService } from './email/index.ts';
import { createEventService } from './events/index.ts';
import { createFormService } from './forms/index.ts';
import { createLoggerFromConfig, setRootLogger } from './logging/logger.ts';
import { createQueueManager } from './queue/queue.ts';
import { createObjectStorage } from './storage/storage.ts';
import { createDefaultTenantService } from './tenancy/index.ts';

const GRACEFUL_SHUTDOWN_TIMEOUT_MS = 25_000;

async function bootstrap(): Promise<void> {
  const env = loadEnvOrThrow(process.env);
  const config = buildAppConfig(env);
  const logger = createLoggerFromConfig(config);
  setRootLogger(logger);

  const database = createDatabaseManager(config, logger);
  const prisma = createPrismaClientManager(config, logger, database);
  const redis = createRedisManager(config, logger);
  const queue = createQueueManager(config, logger);
  const emailService = createDefaultEmailService(config, logger);
  const authService = createDefaultAuthService({ config, logger, prisma, redis, emailService });
  const storage = createObjectStorage(config);
  const tenantService = createDefaultTenantService({
    prisma,
    authService,
    logger,
    emailService,
    appUrl: env.APP_URL,
  });
  const eventService = createEventService({ prisma, storage, queue, logger });
  const formService = createFormService({ prisma, storage, logger });

  const app = createApp({
    env,
    config,
    logger,
    dependencies: { database, redis, queue },
    authService,
    tenantService,
    eventService,
    formService,
    finalizeApiErrors: true,
  });

  const server = http.createServer(app);

  server.listen(config.app.port, config.app.host, () => {
    logger.info(
      {
        event: 'server.started',
        host: config.app.host,
        port: config.app.port,
        config: getSafeConfigSummary(config),
      },
      `[${config.app.name}] backend API listening on http://${config.app.host}:${config.app.port}`
    );
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;

    logger.info({ event: 'server.shutdown.started', signal }, 'Draining connections...');
    const forceExit = setTimeout(() => {
      logger.error(
        { event: 'server.shutdown.timeout', timeoutMs: GRACEFUL_SHUTDOWN_TIMEOUT_MS },
        'Graceful shutdown timed out'
      );
      process.exit(1);
    }, GRACEFUL_SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(() => {
      void Promise.allSettled([queue.close(), redis.close(), prisma.close(), database.close()]).finally(
        () => {
          clearTimeout(forceExit);
          logger.info({ event: 'server.shutdown.completed' }, 'Backend server stopped cleanly');
          process.exit(0);
        }
      );
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(message);
  process.exit(1);
});
