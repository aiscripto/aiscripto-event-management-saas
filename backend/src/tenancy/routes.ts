import { Router, type Express, type Response } from 'express';
import { z } from 'zod';
import { createAuthGuards, type AuthenticatedRequest } from '../auth/middleware.ts';
import type { AuthRequestMeta, AuthService } from '../auth/service.ts';
import type { AppConfig } from '../config/config.ts';
import { ValidationError } from '../errors/app-error.ts';
import { asyncHandler } from '../middleware/error-handler.ts';
import { createTenantGuards, type TenantAuthenticatedRequest } from './middleware.ts';
import type { TenantService } from './service.ts';

const createTenantBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(3).max(63).optional(),
    dataRegion: z.string().trim().min(2).max(24).optional(),
    defaultCurrency: z.string().trim().length(3).optional(),
    defaultTimezone: z.string().trim().min(1).max(64).optional(),
  })
  .strict();

const switchTenantBodySchema = z
  .object({
    tenantId: z.string().uuid(),
  })
  .strict();

const updateOrganizationBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160).optional(),
    legalName: z.string().trim().max(200).nullable().optional(),
    websiteUrl: z.string().trim().url().max(512).nullable().optional(),
  })
  .strict();

const updateTenantStatusBodySchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_DELETION']),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

const createWorkspaceBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().min(2).max(63).optional(),
    currencyCode: z.string().trim().length(3).optional(),
  })
  .strict();

const updateWorkspaceBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    currencyCode: z.string().trim().length(3).optional(),
  })
  .strict();

const uuidParamSchema = z.string().uuid();

function parseBodyOrThrow<T>(schema: z.ZodType<T>, raw: unknown): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw ValidationError.fromZodError(parsed.error, 'Request payload failed validation.');
  }
  return parsed.data;
}

function extractMeta(req: AuthenticatedRequest): AuthRequestMeta {
  return {
    ip: req.ip ?? req.socket.remoteAddress ?? undefined,
    userAgent:
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
    correlationId: req.correlationId,
  };
}

/**
 * Registers foundational multi-tenant routes (`/api/v1/tenants/*` and `/api/v1/auth/switch-tenant`)
 * enforcing server-side membership authorization, PostgreSQL FORCE RLS, and Zod `.strict()`.
 */
export function registerTenantRoutes(
  app: Express,
  tenantService: TenantService,
  authService: AuthService,
  config: AppConfig
): void {
  const authGuards = createAuthGuards(authService, {
    allowedOrigins: config.app.corsAllowedOrigins,
  });
  const tenantGuards = createTenantGuards(tenantService);

  // POST /api/v1/auth/switch-tenant — Re-scope active tenant JWT after membership verification
  app.post(
    '/api/v1/auth/switch-tenant',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(switchTenantBodySchema, req.body);
      const result = await tenantService.switchActiveTenant(
        req.auth!,
        input.tenantId,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  const router = Router();
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // GET /api/v1/tenants — List all authorized organizations/tenants for the current user
  router.get(
    '/',
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const tenants = await tenantService.listUserTenants(req.auth!);
      res.status(200).json({
        data: { tenants },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/tenants — Provision a new organization/tenant + default workspace
  router.post(
    '/',
    authGuards.requireAuth,
    authGuards.requireVerifiedEmail,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createTenantBodySchema, req.body);
      const provisioned = await tenantService.provisionTenant(
        req.auth!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: provisioned,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/tenants/current — Retrieve active tenant, organization profile, and permissions
  router.get(
    '/current',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const result = await tenantService.getCurrentOrganization(req.tenantContext!);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // PATCH /api/v1/tenants/current/organization — Update active organization settings
  router.patch(
    '/current/organization',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.manage'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const patch = parseBodyOrThrow(updateOrganizationBodySchema, req.body);
      const organization = await tenantService.updateCurrentOrganization(
        req.tenantContext!,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { organization },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // PATCH /api/v1/tenants/current/status — Transition tenant status (suspend / archive / schedule deletion)
  router.patch(
    '/current/status',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.manage'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(updateTenantStatusBodySchema, req.body);
      const result = await tenantService.updateTenantStatus(
        req.tenantContext!,
        input.status,
        input.reason,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/tenants/current/workspaces — List tenant-owned workspaces
  router.get(
    '/current/workspaces',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const workspaces = await tenantService.listWorkspaces(req.tenantContext!);
      res.status(200).json({
        data: { workspaces },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/tenants/current/workspaces/:workspaceId — Fetch single tenant-owned workspace
  router.get(
    '/current/workspaces/:workspaceId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const wsId = uuidParamSchema.safeParse(req.params['workspaceId']);
      if (!wsId.success) {
        throw new ValidationError([
          { field: 'workspaceId', rule: 'INVALID_UUID', message: 'workspaceId must be a valid UUID.' },
        ]);
      }
      const workspace = await tenantService.getWorkspaceById(req.tenantContext!, wsId.data);
      res.status(200).json({
        data: { workspace },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // POST /api/v1/tenants/current/workspaces — Create workspace with server-assigned tenant ownership
  router.post(
    '/current/workspaces',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.manage'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(createWorkspaceBodySchema, req.body);
      const workspace = await tenantService.createWorkspace(
        req.tenantContext!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { workspace },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // PATCH /api/v1/tenants/current/workspaces/:workspaceId — Update tenant-owned workspace
  router.patch(
    '/current/workspaces/:workspaceId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.manage'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const wsId = uuidParamSchema.safeParse(req.params['workspaceId']);
      if (!wsId.success) {
        throw new ValidationError([
          { field: 'workspaceId', rule: 'INVALID_UUID', message: 'workspaceId must be a valid UUID.' },
        ]);
      }
      const patch = parseBodyOrThrow(updateWorkspaceBodySchema, req.body);
      const workspace = await tenantService.updateWorkspace(
        req.tenantContext!,
        wsId.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { workspace },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // DELETE /api/v1/tenants/current/workspaces/:workspaceId — Archive tenant-owned workspace
  router.delete(
    '/current/workspaces/:workspaceId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireTenantPermission('org.manage'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const wsId = uuidParamSchema.safeParse(req.params['workspaceId']);
      if (!wsId.success) {
        throw new ValidationError([
          { field: 'workspaceId', rule: 'INVALID_UUID', message: 'workspaceId must be a valid UUID.' },
        ]);
      }
      const result = await tenantService.archiveWorkspace(
        req.tenantContext!,
        wsId.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  app.use('/api/v1/tenants', router);
}
