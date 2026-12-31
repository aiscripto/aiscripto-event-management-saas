import type { NextFunction, Request, Response } from 'express';
import type { Logger } from 'pino';
import { buildProblemDetails, NotFoundError, normalizeError } from '../errors/app-error.ts';
import { getCorrelationId } from '../logging/logger.ts';
import { type RequestWithContext, sanitizePathForLog } from './request-context.ts';

export const PROBLEM_JSON_CONTENT_TYPE = 'application/problem+json; charset=utf-8';

export interface ErrorHandlerOptions {
  logger: Logger;
  isProduction: boolean;
  errorDocsBaseUrl?: string;
}

/**
 * Wraps async Express handlers so rejected promises always route to centralized error handling.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };
}

/**
 * RFC 7807 404 handler for unmatched API / health routes.
 */
export function notFoundHandler(req: RequestWithContext, _res: Response, next: NextFunction): void {
  const safePath = sanitizePathForLog(req.originalUrl || req.path || '/');
  next(new NotFoundError(`Endpoint ${req.method} ${safePath} was not found.`));
}

/**
 * Centralized Express error middleware returning safe RFC 9457 / RFC 7807 Problem Details.
 * Never exposes stack traces, SQL queries, or internal host/secret details to clients.
 */
export function createErrorHandler(options: ErrorHandlerOptions) {
  return (err: unknown, req: RequestWithContext, res: Response, next: NextFunction): void => {
    if (res.headersSent) {
      next(err);
      return;
    }

    const appError = normalizeError(err);
    const correlationId = req.correlationId ?? getCorrelationId() ?? 'unknown';
    const safeInstance = sanitizePathForLog(req.originalUrl || req.path || '/');

    const logMeta = {
      event: 'http.request.error',
      correlationId,
      errId: appError.errId,
      code: appError.code,
      status: appError.status,
      method: req.method,
      path: safeInstance,
      err: appError.status >= 500 && appError.status !== 503 ? (appError.cause ?? appError) : undefined,
      detail: appError.status === 503 ? appError.message : undefined,
    };

    if (appError.status === 503) {
      options.logger.warn(logMeta, 'Service temporarily unavailable');
    } else if (appError.status >= 500) {
      options.logger.error(logMeta, 'Unhandled or server error');
    } else if (appError.status === 429) {
      options.logger.warn(logMeta, 'Request rate limited');
    } else {
      options.logger.info(logMeta, 'Request rejected with client error');
    }

    const problem = buildProblemDetails(appError, {
      instance: safeInstance,
      correlationId,
      isProduction: options.isProduction,
      errorDocsBaseUrl: options.errorDocsBaseUrl,
    });

    if (appError.retryAfterSeconds !== undefined) {
      res.setHeader('Retry-After', String(appError.retryAfterSeconds));
    }

    res.status(appError.status).setHeader('Content-Type', PROBLEM_JSON_CONTENT_TYPE).json(problem);
  };
}
