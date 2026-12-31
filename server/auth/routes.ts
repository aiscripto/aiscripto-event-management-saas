import { Router, type Express, type Request, type Response } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/config.ts';
import { ValidationError } from '../errors/app-error.ts';
import { asyncHandler } from '../middleware/error-handler.ts';
import type { RequestWithContext } from '../middleware/request-context.ts';
import {
  clearRefreshTokenCookie,
  getRefreshTokenFromRequest,
  setRefreshTokenCookie,
} from './cookies.ts';
import { createAuthGuards, type AuthenticatedRequest } from './middleware.ts';
import type { AuthRequestMeta, AuthService } from './service.ts';

const registerBodySchema = z
  .object({
    email: z.string().min(3).max(254),
    password: z.string().min(1).max(256),
    fullName: z.string().trim().min(2).max(160),
    locale: z.string().trim().min(2).max(16).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

const loginBodySchema = z
  .object({
    email: z.string().min(1).max(254),
    password: z.string().min(1).max(256),
  })
  .strict();

const changePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(1).max(256),
  })
  .strict();

const accountStatusBodySchema = z
  .object({
    action: z.enum(['activate', 'suspend', 'deactivate']),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

const uuidParamSchema = z.string().uuid();

function extractRequestMeta(req: RequestWithContext): AuthRequestMeta {
  return {
    ip: req.ip ?? req.socket.remoteAddress ?? undefined,
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    correlationId: req.correlationId,
  };
}

function setRateLimitHeaders(
  res: Response,
  info: { limit: number; remaining: number; resetAtMs: number }
): void {
  res.setHeader('RateLimit-Limit', String(info.limit));
  res.setHeader('RateLimit-Remaining', String(info.remaining));
  res.setHeader('RateLimit-Reset', String(Math.ceil(info.resetAtMs / 1000)));
}

function parseBodyOrThrow<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw ValidationError.fromZodError(parsed.error, 'Request payload failed validation.');
  }
  return parsed.data;
}

/**
 * Registers public JWKS, `/api/v1/auth/*`, and `/api/v1/users/me` endpoints
 * following DOC-014 response envelopes, RFC 7807 errors, and no-store cache headers.
 */
export function registerAuthRoutes(
  app: Express,
  authService: AuthService,
  config: AppConfig
): void {
  const guards = createAuthGuards(authService, {
    allowedOrigins: config.app.corsAllowedOrigins,
  });

  // Public JWKS endpoint for EdDSA / RS256 public verification keys
  app.get('/.well-known/jwks.json', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).json(authService.jwt.getJwks());
  });

  const router = Router();

  // Never allow proxies or browsers to cache auth responses
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  // GET /api/v1/auth/session — Lightweight boot probe (avoids spurious 401 refresh errors)
  router.get('/session', (req: RequestWithContext, res: Response) => {
    res.status(200).json({
      data: {
        hasSessionCookie: Boolean(getRefreshTokenFromRequest(req)),
        databaseConfigured: authService.isDatabaseConfigured,
      },
      meta: {
        correlationId: req.correlationId ?? 'unknown',
        apiVersion: 'v1',
      },
    });
  });

  // POST /api/v1/auth/register — Registration entry point
  router.post(
    '/register',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('register', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(registerBodySchema, req.body);
      const session = await authService.register(input, meta);
      setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds);

      res.status(201).json({
        data: {
          accessToken: session.accessToken,
          tokenType: session.tokenType,
          expiresIn: session.expiresIn,
          activeTenantId: session.activeTenantId,
          requiresMfa: session.requiresMfa,
          user: session.user,
        },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/login — Credential sign-in
  router.post(
    '/login',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('login', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(loginBodySchema, req.body);
      const session = await authService.login(input, meta);
      setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds);

      res.status(200).json({
        data: {
          accessToken: session.accessToken,
          tokenType: session.tokenType,
          expiresIn: session.expiresIn,
          activeTenantId: session.activeTenantId,
          requiresMfa: session.requiresMfa,
          user: session.user,
        },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/refresh — Rotate refresh cookie & mint fresh access JWT
  router.post(
    '/refresh',
    guards.requireCsrfProtection,
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('refresh', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const refreshToken = getRefreshTokenFromRequest(req) ?? '';
      try {
        const session = await authService.refresh(refreshToken, meta);
        setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds);

        res.status(200).json({
          data: {
            accessToken: session.accessToken,
            tokenType: session.tokenType,
            expiresIn: session.expiresIn,
            activeTenantId: session.activeTenantId,
            requiresMfa: session.requiresMfa,
            user: session.user,
          },
          meta: {
            correlationId: req.correlationId ?? 'unknown',
            apiVersion: 'v1',
          },
        });
      } catch (err) {
        clearRefreshTokenCookie(res);
        throw err;
      }
    })
  );

  // POST /api/v1/auth/logout — Revoke current session & clear refresh cookie
  router.post(
    '/logout',
    guards.optionalAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response, next) => {
      // Enforce CSRF check when logout relies on cookie without an explicit Bearer token
      if (!req.auth) {
        guards.requireCsrfProtection(req, res, (csrfErr?: unknown) => {
          if (csrfErr) {
            next(csrfErr);
            return;
          }
          const meta = extractRequestMeta(req);
          const rawRefreshToken = getRefreshTokenFromRequest(req);
          void authService
            .logout({ auth: req.auth, rawRefreshToken, meta })
            .then(() => {
              clearRefreshTokenCookie(res);
              res.status(204).end();
            })
            .catch(next);
        });
        return;
      }

      const meta = extractRequestMeta(req);
      const rawRefreshToken = getRefreshTokenFromRequest(req);
      await authService.logout({ auth: req.auth, rawRefreshToken, meta });
      clearRefreshTokenCookie(res);
      res.status(204).end();
    })
  );

  // POST /api/v1/auth/logout-all — Revoke all sessions across all devices
  router.post(
    '/logout-all',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const result = await authService.logoutAll(req.auth!, meta);
      clearRefreshTokenCookie(res);

      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/auth/me — Current authenticated identity
  router.get(
    '/me',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const user = await authService.getCurrentUser(req.auth!);
      res.status(200).json({
        data: user,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/password/change — Authenticated password change foundation
  router.post(
    '/password/change',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('password_change', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(changePasswordBodySchema, req.body);
      const result = await authService.changePassword(req.auth!, input, meta);

      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // PATCH /api/v1/auth/users/:userId/status — Platform admin account lifecycle management
  router.patch(
    '/users/:userId/status',
    guards.requireAuth,
    guards.requirePlatformAdmin,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const targetUserIdResult = uuidParamSchema.safeParse(req.params['userId']);
      if (!targetUserIdResult.success) {
        throw new ValidationError([
          { field: 'userId', rule: 'INVALID_UUID', message: 'userId must be a valid UUID.' },
        ]);
      }

      const input = parseBodyOrThrow(accountStatusBodySchema, req.body);
      const updatedUser = await authService.updateAccountStatus({
        targetUserId: targetUserIdResult.data,
        action: input.action,
        reason: input.reason,
        actor: req.auth!,
        meta: extractRequestMeta(req),
      });

      res.status(200).json({
        data: updatedUser,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  app.use('/api/v1/auth', router);

  // Canonical self-identity alias per DOC-014 §2
  app.get(
    '/api/v1/users/me',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const user = await authService.getCurrentUser(req.auth!);
      res.status(200).json({
        data: user,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );
}
