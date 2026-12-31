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
    passwordConfirmation: z.string().min(1).max(256),
    fullName: z.string().trim().min(2).max(160),
    acceptedTerms: z.boolean(),
    locale: z.string().trim().min(2).max(16).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    turnstileToken: z.string().trim().min(1).max(4096).optional(),
  })
  .strict();

const verifyEmailBodySchema = z
  .object({
    token: z.string().trim().min(1).max(512),
  })
  .strict();

const resendVerificationBodySchema = z
  .object({
    email: z.string().min(3).max(254),
    turnstileToken: z.string().trim().min(1).max(4096).optional(),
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
    newPasswordConfirmation: z.string().min(1).max(256).optional(),
  })
  .strict();

const forgotPasswordBodySchema = z
  .object({
    email: z.string().min(3).max(254),
    turnstileToken: z.string().trim().min(1).max(4096).optional(),
  })
  .strict();

const resetPasswordBodySchema = z
  .object({
    token: z.string().trim().min(1).max(512),
    newPassword: z.string().min(1).max(256),
    newPasswordConfirmation: z.string().min(1).max(256),
  })
  .strict();

const mfaEnrollBodySchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    label: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

const mfaActivateBodySchema = z
  .object({
    factorId: z.string().uuid(),
    code: z.string().trim().min(6).max(16),
  })
  .strict();

const mfaVerifyBodySchema = z
  .object({
    mfaChallengeToken: z.string().trim().min(16).max(512),
    code: z.string().trim().min(6).max(32),
    method: z.enum(['totp', 'recovery_code']).optional(),
  })
  .strict();

const mfaSensitiveActionBodySchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    code: z.string().trim().min(6).max(32),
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
  const cookieOptions = {
    domain: config.security.cookieDomain,
    sameSite: config.security.cookieSameSite,
  };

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
      const result = await authService.register(input, meta);

      if (result.requiresEmailVerification) {
        res.status(201).json({
          data: {
            requiresEmailVerification: true,
            verificationEmailSent: result.verificationEmailSent,
            user: result.user,
          },
          meta: {
            correlationId: req.correlationId ?? 'unknown',
            apiVersion: 'v1',
          },
        });
        return;
      }

      setRefreshTokenCookie(res, result.refreshToken, result.refreshMaxAgeSeconds, cookieOptions);

      res.status(201).json({
        data: {
          requiresEmailVerification: false,
          verificationEmailSent: result.verificationEmailSent,
          accessToken: result.accessToken,
          tokenType: result.tokenType,
          expiresIn: result.expiresIn,
          activeTenantId: result.activeTenantId,
          requiresMfa: result.requiresMfa,
          user: result.user,
        },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/verify-email — Confirm email address via single-use hashed token
  router.post(
    '/verify-email',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('verify_email', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(verifyEmailBodySchema, req.body);
      const result = await authService.verifyEmail(input.token, meta);

      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/verify-email/resend — Anti-enumeration verification resend
  router.post(
    '/verify-email/resend',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('resend_verification', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(resendVerificationBodySchema, req.body);
      const result = await authService.resendVerificationEmail(input, meta);

      res.status(202).json({
        data: result,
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
      setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds, cookieOptions);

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
        setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds, cookieOptions);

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
        clearRefreshTokenCookie(res, cookieOptions);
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
              clearRefreshTokenCookie(res, cookieOptions);
              res.status(204).end();
            })
            .catch(next);
        });
        return;
      }

      const meta = extractRequestMeta(req);
      const rawRefreshToken = getRefreshTokenFromRequest(req);
      await authService.logout({ auth: req.auth, rawRefreshToken, meta });
      clearRefreshTokenCookie(res, cookieOptions);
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
      clearRefreshTokenCookie(res, cookieOptions);

      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/auth/sessions — List active sessions/devices for the current user
  router.get(
    '/sessions',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const sessions = await authService.listSessions(req.auth!);
      res.status(200).json({
        data: { sessions },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/sessions/revoke-others — Revoke all sessions except current
  router.post(
    '/sessions/revoke-others',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const result = await authService.revokeOtherSessions(req.auth!, meta);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // DELETE /api/v1/auth/sessions/:sessionId — Revoke a specific session belonging to current user
  router.delete(
    '/sessions/:sessionId',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const sessionIdResult = uuidParamSchema.safeParse(req.params['sessionId']);
      if (!sessionIdResult.success) {
        throw new ValidationError([
          { field: 'sessionId', rule: 'INVALID_UUID', message: 'sessionId must be a valid UUID.' },
        ]);
      }

      const result = await authService.revokeSessionById(
        req.auth!,
        sessionIdResult.data,
        extractRequestMeta(req)
      );
      if (result.isCurrentSession) {
        clearRefreshTokenCookie(res, cookieOptions);
      }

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

  // POST /api/v1/auth/password/change — Authenticated password change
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

  // POST /api/v1/auth/password/forgot — Anti-enumeration password reset request (202 Accepted)
  router.post(
    '/password/forgot',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('password_forgot', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(forgotPasswordBodySchema, req.body);
      const result = await authService.requestPasswordReset(input, meta);

      res.status(202).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/password/reset — Single-use reset token consumption + revoke all sessions
  router.post(
    '/password/reset',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('password_reset', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(resetPasswordBodySchema, req.body);
      const result = await authService.resetPassword(input, meta);
      clearRefreshTokenCookie(res, cookieOptions);

      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/auth/mfa/status — Safe MFA status & enrolled factor metadata (zero secrets)
  router.get(
    '/mfa/status',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const result = await authService.getMfaStatus(req.auth!);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/mfa/totp/enroll — Initiate TOTP setup (re-auth + rate limit required)
  router.post(
    '/mfa/totp/enroll',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('mfa_manage', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(mfaEnrollBodySchema, req.body);
      const result = await authService.enrollTotpMfa(req.auth!, input, meta);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/mfa/totp/activate — Confirm TOTP code, activate MFA, and issue recovery codes once
  router.post(
    '/mfa/totp/activate',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('mfa_manage', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(mfaActivateBodySchema, req.body);
      const result = await authService.activateTotpMfa(req.auth!, input, meta);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/mfa/verify — Complete login MFA challenge (TOTP or single-use recovery code)
  router.post(
    '/mfa/verify',
    asyncHandler(async (req: RequestWithContext, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('mfa_verify', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(mfaVerifyBodySchema, req.body);
      const session = await authService.verifyMfaLogin(input, meta);
      setRefreshTokenCookie(res, session.refreshToken, session.refreshMaxAgeSeconds, cookieOptions);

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

  // POST /api/v1/auth/mfa/recovery-codes/regenerate — Re-auth + TOTP + rate limit required; returns new codes once
  router.post(
    '/mfa/recovery-codes/regenerate',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('mfa_manage', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(mfaSensitiveActionBodySchema, req.body);
      const result = await authService.regenerateRecoveryCodes(req.auth!, input, meta);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/auth/mfa/disable — Re-auth + TOTP/recovery code + rate limit required; revokes other sessions
  router.post(
    '/mfa/disable',
    guards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const meta = extractRequestMeta(req);
      const rateInfo = await authService.checkIpRateLimit('mfa_manage', meta.ip, meta);
      setRateLimitHeaders(res, rateInfo);

      const input = parseBodyOrThrow(mfaSensitiveActionBodySchema, req.body);
      const result = await authService.disableMfa(req.auth!, input, meta);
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
