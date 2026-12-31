import type { NextFunction, Response } from 'express';
import type { AuthenticatedRequest } from '../auth/middleware.ts';
import { ForbiddenError, UnauthorizedError } from '../errors/app-error.ts';
import {
  authorizeResourceOrThrow,
  type ResourceAction,
  type ResourceDomain,
} from './authorization.ts';
import { TENANT_HEADERS } from './constants.ts';
import { bindTenantContextToRequest, type TrustedTenantContext } from './context.ts';
import type { TenantService } from './service.ts';

export interface TenantAuthenticatedRequest extends AuthenticatedRequest {
  tenantContext?: TrustedTenantContext;
}

export interface TenantGuards {
  /**
   * Resolves and verifies the active tenant context from authenticated membership.
   * Never trusts client-supplied tenant IDs without server-side authorization.
   */
  requireTenantContext(
    req: TenantAuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void;
  /**
   * Enforces a fine-grained organization permission from the verified tenant membership.
   */
  requireTenantPermission(
    permissionKey: string
  ): (req: TenantAuthenticatedRequest, res: Response, next: NextFunction) => void;
  /**
   * Enforces a canonical resource policy (domain + action) separated from authentication
   * and tenant resolution.
   */
  requireResourcePolicy(
    domain: ResourceDomain,
    action: ResourceAction
  ): (req: TenantAuthenticatedRequest, res: Response, next: NextFunction) => void;
}

function readSingleHeader(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (Array.isArray(value) && value[0]) return value[0].trim() || undefined;
  return undefined;
}

export function createTenantGuards(tenantService: TenantService): TenantGuards {
  return {
    requireTenantContext(
      req: TenantAuthenticatedRequest,
      _res: Response,
      next: NextFunction
    ): void {
      if (!req.auth) {
        next(new UnauthorizedError('Authentication is required before resolving tenant context.'));
        return;
      }

      const headerTenantId = readSingleHeader(req.headers[TENANT_HEADERS.tenantId]);
      const paramTenantId =
        typeof req.params['tenantId'] === 'string' ? req.params['tenantId'].trim() : undefined;
      const requestedTenantId = paramTenantId ?? headerTenantId ?? req.auth.activeTenantId ?? undefined;
      const requestedWorkspaceId = readSingleHeader(req.headers[TENANT_HEADERS.workspaceId]);

      void tenantService
        .resolveAuthorizedTenantContext(req.auth, requestedTenantId, requestedWorkspaceId)
        .then((trustedCtx) => {
          req.tenantContext = trustedCtx;
          bindTenantContextToRequest(trustedCtx);
          next();
        })
        .catch(next);
    },

    requireTenantPermission(permissionKey: string) {
      return (req: TenantAuthenticatedRequest, _res: Response, next: NextFunction): void => {
        if (!req.tenantContext) {
          next(new ForbiddenError('Verified tenant context is required.'));
          return;
        }
        if (!req.tenantContext.permissions.has(permissionKey)) {
          next(
            new ForbiddenError(
              `Missing required organization permission: ${permissionKey}.`
            )
          );
          return;
        }
        next();
      };
    },

    requireResourcePolicy(domain: ResourceDomain, action: ResourceAction) {
      return (req: TenantAuthenticatedRequest, _res: Response, next: NextFunction): void => {
        if (!req.tenantContext) {
          next(new ForbiddenError('Verified tenant context is required.'));
          return;
        }
        try {
          authorizeResourceOrThrow(req.tenantContext, { domain, action });
          next();
        } catch (err) {
          next(err);
        }
      };
    },
  };
}
