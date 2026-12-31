import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import { runWithRequestContext } from '../logging/logger.ts';

export const CORRELATION_ID_HEADER = 'x-correlation-id';

/**
 * Only accept clean, bounded correlation IDs to prevent header/log injection.
 */
const SAFE_CORRELATION_ID = /^[A-Za-z0-9._-]{8,128}$/;

export function resolveCorrelationId(incoming: string | string[] | undefined): string {
  const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
  if (candidate && SAFE_CORRELATION_ID.test(candidate.trim())) {
    return candidate.trim();
  }
  return crypto.randomUUID();
}

export function sanitizePathForLog(rawPath: string): string {
  const withoutQuery = rawPath.split('?')[0] ?? '/';
  return withoutQuery.slice(0, 256);
}

export interface RequestWithContext extends Request {
  correlationId?: string;
}

export function createRequestContextMiddleware(logger: Logger) {
  return (req: RequestWithContext, res: Response, next: NextFunction): void => {
    const correlationId = resolveCorrelationId(req.headers[CORRELATION_ID_HEADER]);
    const startTimeMs = Date.now();
    const safePath = sanitizePathForLog(req.originalUrl || req.path || '/');

    req.correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);

    runWithRequestContext(
      {
        correlationId,
        method: req.method,
        path: safePath,
        startTimeMs,
      },
      () => {
        res.on('finish', () => {
          const durationMs = Date.now() - startTimeMs;
          const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
          // Skip noisy successful dev asset/HMR chatter
          if (
            res.statusCode < 400 &&
            (safePath.startsWith('/@') ||
              safePath.startsWith('/node_modules/') ||
              safePath.startsWith('/src/'))
          ) {
            return;
          }
          logger[level](
            {
              event: 'http.request.completed',
              correlationId,
              method: req.method,
              path: safePath,
              statusCode: res.statusCode,
              durationMs,
            },
            'HTTP request completed'
          );
        });

        next();
      }
    );
  };
}
