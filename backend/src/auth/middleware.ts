import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.ts';
import type { RequestWithContext } from '../middleware/request-context.ts';
import { isCsrfRequestValid } from './cookies.ts';
import type { AuthenticatedContext, AuthService } from './service.ts';

export interface AuthenticatedRequest extends RequestWithContext {
  auth?: AuthenticatedContext;
}

function extractBearerToken(req: Request): { present: boolean; token: string | null } {
  const header = req.headers.authorization;
  if (!header) {
    return { present: false, token: null };
  }
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!match || !match[1]) {
    return { present: true, token: null };
  }
  return { present: true, token: match[1] };
}

export interface AuthGuards {
  /** Attaches req.auth when a valid Bearer token is provided; leaves unauthenticated requests open. */
  optionalAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void;
  /** Strictly requires a valid, unrevoked Bearer access token and ACTIVE user identity. */
  requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void;
  /** Requires authenticated user with verified platform administrator flag. */
  requirePlatformAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction): void;
  /** Requires authenticated user whose email address has been verified. */
  requireVerifiedEmail(req: AuthenticatedRequest, res: Response, next: NextFunction): void;
  /** Verifies Origin/Referer host match or custom header on cookie-authenticated mutations. */
  requireCsrfProtection(req: Request, res: Response, next: NextFunction): void;
}

export function createAuthGuards(
  authService: AuthService,
  options: { readonly allowedOrigins?: readonly string[] } = {}
): AuthGuards {
  const allowedOrigins = options.allowedOrigins ?? [];

  return {
    optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
      const { present, token } = extractBearerToken(req);
      if (!present) {
        next();
        return;
      }
      if (!token) {
        next(new UnauthorizedError('Malformed Authorization header. Expected Bearer <token>.'));
        return;
      }
      void authService
        .verifyAccessToken(token)
        .then((ctx) => {
          req.auth = ctx;
          next();
        })
        .catch(next);
    },

    requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
      const { token } = extractBearerToken(req);
      if (!token) {
        next(new UnauthorizedError('Authentication is required.'));
        return;
      }
      void authService
        .verifyAccessToken(token)
        .then((ctx) => {
          req.auth = ctx;
          next();
        })
        .catch(next);
    },

    requirePlatformAdmin(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
      if (!req.auth) {
        next(new UnauthorizedError('Authentication is required.'));
        return;
      }
      if (!req.auth.isPlatformAdmin) {
        next(new ForbiddenError('Platform administrator privileges are required.'));
        return;
      }
      next();
    },

    requireVerifiedEmail(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
      if (!req.auth) {
        next(new UnauthorizedError('Authentication is required.'));
        return;
      }
      if (!req.auth.emailVerified) {
        next(new ForbiddenError('Email verification is required to perform this action.'));
        return;
      }
      next();
    },

    requireCsrfProtection(req: Request, _res: Response, next: NextFunction): void {
      if (!isCsrfRequestValid(req, allowedOrigins)) {
        next(new ForbiddenError('Cross-site request verification failed.'));
        return;
      }
      next();
    },
  };
}
