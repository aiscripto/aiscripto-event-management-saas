import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApp } from './server/app.ts';
import { createDefaultAuthService } from './server/auth/index.ts';
import { createRedisManager } from './server/cache/redis.ts';
import { buildAppConfig, getSafeConfigSummary } from './server/config/config.ts';
import { loadEnvOrThrow } from './server/config/env.ts';
import { createDatabaseManager } from './server/database/connection.ts';
import { createPrismaClientManager } from './server/database/prisma.ts';
import { createLoggerFromConfig, setRootLogger } from './server/logging/logger.ts';
import { createErrorHandler } from './server/middleware/error-handler.ts';
import { createQueueManager } from './server/queue/queue.ts';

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
  const authService = createDefaultAuthService({ config, logger, prisma, redis });

  const app = createApp({
    env,
    config,
    logger,
    dependencies: { database, redis, queue },
    authService,
    finalizeApiErrors: false,
  });

  if (config.app.isStrict) {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(indexPath);
      });
    }
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  // Centralized RFC 7807 error handler mounted last so it catches all route & middleware errors.
  app.use(
    createErrorHandler({
      logger,
      isProduction: config.app.isStrict,
    })
  );

  const server = http.createServer(app);

  server.listen(config.app.port, config.app.host, () => {
    logger.info(
      {
        event: 'server.started',
        host: config.app.host,
        port: config.app.port,
        config: getSafeConfigSummary(config),
      },
      `[${config.app.name}] listening on http://${config.app.host}:${config.app.port}`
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
          logger.info({ event: 'server.shutdown.completed' }, 'Server stopped cleanly');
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
