import express, { type Express, type Request, type Response } from 'express';
import type { Logger } from 'pino';
import type { AuthService } from './auth/service.ts';
import { registerAuthRoutes } from './auth/routes.ts';
import type { AppConfig } from './config/config.ts';
import type { AppEnv } from './config/env.ts';
import {
  buildLivenessPayload,
  buildReadinessPayload,
  type ReadinessDependencies,
} from './health/health.ts';
import { asyncHandler, createErrorHandler, notFoundHandler } from './middleware/error-handler.ts';
import { createRequestContextMiddleware } from './middleware/request-context.ts';
import { registerEventRoutes } from './events/routes.ts';
import type { EventService } from './events/service.ts';
import { registerFormRoutes, registerPublicFormRoutes } from './forms/routes.ts';
import type { FormService } from './forms/service.ts';
import { registerTenantRoutes } from './tenancy/routes.ts';
import type { TenantService } from './tenancy/service.ts';

export interface CreateAppOptions {
  env: AppEnv;
  config: AppConfig;
  logger: Logger;
  dependencies?: ReadinessDependencies;
  /**
   * Optional authentication service mounted at /.well-known/jwks.json, /api/v1/auth/*, and /api/v1/users/me.
   */
  authService?: AuthService;
  /**
   * Optional multi-tenant service mounted at /api/v1/tenants/* and /api/v1/auth/switch-tenant.
   */
  tenantService?: TenantService;
  /**
   * Optional event management service mounted at /api/v1/tenants/current/events/*.
   */
  eventService?: EventService;
  /**
   * Optional form builder & management service mounted at /api/v1/tenants/current/forms/*.
   */
  formService?: FormService;
  /**
   * Optional hook to register additional test/extension routes before the 404/error handlers.
   */
  registerRoutes?: (app: Express) => void;
  /**
   * When false, leaves unmatched non-API routes unhandled so Vite dev middleware can serve the SPA.
   */
  finalizeApiErrors?: boolean;
}

/**
 * Constructs the Express application with standardized security headers,
 * correlation IDs, structured request logging, health probes, and RFC 7807 error handling.
 */
export function createApp(options: CreateAppOptions): Express {
  const {
    env,
    config,
    logger,
    dependencies,
    authService,
    tenantService,
    eventService,
    formService,
    registerRoutes,
    finalizeApiErrors = true,
  } = options;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Explicit allowlist CORS for separated frontend origins
  const allowedOrigins = new Set(config.app.corsAllowedOrigins);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (typeof origin === 'string' && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With, X-Correlation-Id, Idempotency-Key, X-Tenant-Id, X-Workspace-Id'
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Baseline security headers (aligned with DOC-015 §5.1)
  app.use((_req, res, next) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
    if (config.app.isStrict) {
      res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
    }
    next();
  });

  // Correlation ID propagation + structured completion logging
  app.use(createRequestContextMiddleware(logger));

  // Bounded JSON payload parser (prevents oversized payload DoS; media upload route uses its own 8mb limit)
  const defaultJsonParser = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/v1/tenants/current/events/media') {
      next();
      return;
    }
    defaultJsonParser(req, res, next);
  });

  app.get('/', (_req: Request, res: Response) => {
    res.status(200).json({
      name: config.app.name,
      role: config.app.role,
      status: 'ok',
      apiVersion: 'v1',
    });
  });

  // Infrastructure health probes (no secrets, hostnames, or stack traces exposed)
  app.get('/health/live', (_req: Request, res: Response) => {
    res.status(200).json(buildLivenessPayload(env));
  });

  app.get(
    '/health/ready',
    asyncHandler(async (_req: Request, res: Response) => {
      const { httpStatus, payload } = await buildReadinessPayload(env, undefined, dependencies);
      res.status(httpStatus).json(payload);
    })
  );

  app.get(
    '/api/v1/health',
    asyncHandler(async (_req: Request, res: Response) => {
      const { httpStatus, payload } = await buildReadinessPayload(env, undefined, dependencies);
      res.status(httpStatus).json(payload);
    })
  );

  if (authService) {
    registerAuthRoutes(app, authService, config);
  }

  if (authService && tenantService && eventService) {
    registerEventRoutes(app, eventService, tenantService, authService, config);
  }

  if (authService && tenantService && formService) {
    registerFormRoutes(app, formService, tenantService, authService, config);
  }
  if (formService) {
    registerPublicFormRoutes(app, formService, authService, config);
  }

  if (authService && tenantService) {
    registerTenantRoutes(app, tenantService, authService, config);
  }

  if (registerRoutes) {
    registerRoutes(app);
  }

  // RFC 7807 404 handler strictly scoped to API and health namespaces
  app.use('/api', notFoundHandler);
  app.use('/health', notFoundHandler);

  if (finalizeApiErrors) {
    app.use(
      createErrorHandler({
        logger,
        isProduction: config.app.isStrict,
      })
    );
  }

  return app;
}
