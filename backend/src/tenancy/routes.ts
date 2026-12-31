import { Router, type Express, type Response } from 'express';
import { z } from 'zod';
import { createAuthGuards, type AuthenticatedRequest } from '../auth/middleware.ts';
import type { AuthRequestMeta, AuthService } from '../auth/service.ts';
import type { AppConfig } from '../config/config.ts';
import {
  BadRequestError,
  RateLimitError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { asyncHandler } from '../middleware/error-handler.ts';
import {
  MEMBERSHIP_STATUSES,
  ORGANIZATION_SIZES,
  ORGANIZATION_TYPES,
  type MembershipStatus,
} from './constants.ts';
import { createTenantGuards, type TenantAuthenticatedRequest } from './middleware.ts';
import type { TenantService } from './service.ts';
import { isSettingsCategory } from './settings-service.ts';

const createTenantBodySchema = z
  .object({
    name: z.string().trim().min(2).max(160),
    slug: z.string().trim().min(3).max(63).optional(),
    organizationType: z.enum(ORGANIZATION_TYPES).optional(),
    industry: z.string().trim().min(2).max(80).optional(),
    organizationSize: z.enum(ORGANIZATION_SIZES).optional(),
    description: z.string().trim().max(1000).optional(),
    websiteUrl: z.string().trim().url().max(512).optional(),
    contactEmail: z.string().trim().email().max(255).optional(),
    contactPhone: z.string().trim().min(5).max(40).optional(),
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
    slug: z.string().trim().min(3).max(63).optional(),
    legalName: z.string().trim().max(200).nullable().optional(),
    organizationType: z.enum(ORGANIZATION_TYPES).nullable().optional(),
    industry: z.string().trim().min(2).max(80).nullable().optional(),
    organizationSize: z.enum(ORGANIZATION_SIZES).nullable().optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    websiteUrl: z.string().trim().url().max(512).nullable().optional(),
    contactEmail: z.string().trim().email().max(255).nullable().optional(),
    contactPhone: z.string().trim().min(5).max(40).nullable().optional(),
    logoUrl: z.string().trim().url().max(512).nullable().optional(),
  })
  .strict();

const updateTenantStatusBodySchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED', 'ARCHIVED', 'PENDING_DELETION']),
    reason: z.string().trim().min(3).max(512),
  })
  .strict();

const lifecycleReasonBodySchema = z
  .object({
    reason: z.string().trim().min(3).max(512).optional(),
  })
  .strict();

const addMemberBodySchema = z
  .object({
    email: z.string().trim().email().max(255),
    roleCode: z.string().trim().min(2).max(64),
  })
  .strict();

const updateMemberRoleBodySchema = z
  .object({
    roleCode: z.string().trim().min(2).max(64),
  })
  .strict();

const createTeamBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    slug: z.string().trim().min(2).max(63).optional(),
    description: z.string().trim().max(512).nullable().optional(),
    teamType: z.string().trim().min(2).max(32).optional(),
  })
  .strict();

const updateTeamBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(512).nullable().optional(),
    teamType: z.string().trim().min(2).max(32).optional(),
  })
  .strict();

const addTeamMemberBodySchema = z
  .object({
    userId: z.string().uuid(),
    teamRole: z.enum(['LEAD', 'MEMBER']).optional(),
  })
  .strict();

const updateTeamMemberRoleBodySchema = z
  .object({
    teamRole: z.enum(['LEAD', 'MEMBER']),
  })
  .strict();

const createInvitationBodySchema = z
  .object({
    email: z.string().trim().email().max(255),
    roleCode: z.string().trim().min(2).max(64),
    teamIds: z.array(z.string().uuid()).max(20).optional(),
  })
  .strict();

const invitationTokenBodySchema = z
  .object({
    token: z.string().trim().min(16).max(256),
  })
  .strict();

const createCustomRoleBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    code: z.string().trim().min(3).max(64).optional(),
    description: z.string().trim().max(512).nullable().optional(),
    permissions: z.array(z.string().trim().min(2).max(128)).min(1).max(64),
  })
  .strict();

const updateCustomRoleBodySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(512).nullable().optional(),
    permissions: z.array(z.string().trim().min(2).max(128)).min(1).max(64).optional(),
  })
  .strict();

const assignRoleBodySchema = z
  .object({
    membershipId: z.string().uuid(),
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

const bulkArchiveWorkspacesBodySchema = z
  .object({
    workspaceIds: z.array(z.string().uuid()).min(1).max(50),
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

const resetSettingsCategoryBodySchema = z
  .object({
    expectedLockVersion: z.number().int().min(1).optional(),
  })
  .strict();

const INVITATION_PREVIEW_WINDOW_MS = 15 * 60 * 1000;
const INVITATION_PREVIEW_MAX_REQUESTS = 30;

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
  const previewRateBuckets = new Map<string, number[]>();

  function enforceInvitationPreviewRateLimit(req: AuthenticatedRequest): void {
    const key = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    const now = Date.now();
    const cutoff = now - INVITATION_PREVIEW_WINDOW_MS;
    const recent = (previewRateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= INVITATION_PREVIEW_MAX_REQUESTS) {
      throw new RateLimitError(
        60,
        'Too many invitation preview requests. Please wait before trying again.'
      );
    }
    recent.push(now);
    previewRateBuckets.set(key, recent);
  }

  // Public/Recipient Invitation Routes (PROMPT 037)
  app.get(
    '/api/v1/invitations/preview',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      enforceInvitationPreviewRateLimit(req);
      const token = typeof req.query['token'] === 'string' ? req.query['token'] : '';
      const preview = await tenantService.invitations.previewInvitation(token);
      res.status(200).json({
        data: { invitation: preview },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.post(
    '/api/v1/invitations/accept',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    authGuards.requireAuth,
    authGuards.requireVerifiedEmail,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const input = parseBodyOrThrow(invitationTokenBodySchema, req.body);
      const result = await tenantService.invitations.acceptInvitation(
        req.auth!,
        input.token,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  app.post(
    '/api/v1/invitations/decline',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const input = parseBodyOrThrow(invitationTokenBodySchema, req.body);
      const result = await tenantService.invitations.declineInvitation(
        req.auth!,
        input.token,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // GET /api/v1/users/me/memberships — Retrieve current user's organizations and memberships
  app.get(
    '/api/v1/users/me/memberships',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const memberships = await tenantService.listUserTenants(req.auth!);
      res.status(200).json({
        data: { memberships },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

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

  // GET /api/v1/tenants/slug-availability?slug=... — Validate & check organization slug uniqueness
  router.get(
    '/slug-availability',
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const rawSlug = typeof req.query['slug'] === 'string' ? req.query['slug'] : '';
      const result = await tenantService.checkSlugAvailability(rawSlug);
      res.status(200).json({
        data: result,
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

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

  // GET /api/v1/tenants/current/workspace-summary — Real tenant-scoped dashboard metrics, features & activity
  router.get(
    '/current/workspace-summary',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const summary = await tenantService.getWorkspaceSummary(req.tenantContext!);
      res.status(200).json({
        data: summary,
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
    tenantGuards.requireResourcePolicy('organization', 'admin'),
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

  // POST /api/v1/tenants/current/archive — Archive active organization
  router.post(
    '/current/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(lifecycleReasonBodySchema, req.body ?? {});
      const result = await tenantService.archiveCurrentOrganization(
        req.tenantContext!,
        input.reason ?? 'Archived by organization administrator',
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

  // POST /api/v1/tenants/:tenantId/restore — Restore an archived/suspended/pending-deletion organization
  router.post(
    '/:tenantId/restore',
    authGuards.requireAuth,
    asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
      const tid = uuidParamSchema.safeParse(req.params['tenantId']);
      if (!tid.success) {
        throw new ValidationError([
          { field: 'tenantId', rule: 'INVALID_UUID', message: 'tenantId must be a valid UUID.' },
        ]);
      }
      const input = parseBodyOrThrow(lifecycleReasonBodySchema, req.body ?? {});
      const result = await tenantService.restoreOrganization(
        req.auth!,
        tid.data,
        input.reason ?? 'Restored by organization administrator',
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

  // ---------------------------------------------------------------------------
  // Roles & Permissions Management Routes (PROMPT 038)
  // ---------------------------------------------------------------------------

  router.get(
    '/current/permissions',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      res.status(200).json({
        data: { permissions: tenantService.rbac.getPermissionCatalog() },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/roles',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const includeArchived = req.query['includeArchived'] === 'true';
      const roles = await tenantService.rbac.listRoles(req.tenantContext!, { includeArchived });
      res.status(200).json({
        data: { roles },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/roles',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const input = parseBodyOrThrow(createCustomRoleBodySchema, req.body);
      const role = await tenantService.rbac.createCustomRole(
        req.tenantContext!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { role },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/roles/:roleId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const rid = uuidParamSchema.safeParse(req.params['roleId']);
      if (!rid.success) {
        throw new ValidationError([{ field: 'roleId', rule: 'INVALID_UUID', message: 'Invalid roleId.' }]);
      }
      const role = await tenantService.rbac.getRoleById(req.tenantContext!, rid.data);
      res.status(200).json({
        data: { role },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/roles/:roleId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const rid = uuidParamSchema.safeParse(req.params['roleId']);
      if (!rid.success) {
        throw new ValidationError([{ field: 'roleId', rule: 'INVALID_UUID', message: 'Invalid roleId.' }]);
      }
      const patch = parseBodyOrThrow(updateCustomRoleBodySchema, req.body);
      const role = await tenantService.rbac.updateCustomRole(
        req.tenantContext!,
        rid.data,
        patch,
        extractMeta(req)
      );
      res.status(200).json({
        data: { role },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/current/roles/:roleId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const rid = uuidParamSchema.safeParse(req.params['roleId']);
      if (!rid.success) {
        throw new ValidationError([{ field: 'roleId', rule: 'INVALID_UUID', message: 'Invalid roleId.' }]);
      }
      const result = await tenantService.rbac.archiveCustomRole(
        req.tenantContext!,
        rid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/roles/:roleId/assign',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('role', 'admin'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.rbac) throw new ServiceUnavailableError('RBAC service is not configured.', 30);
      const rid = uuidParamSchema.safeParse(req.params['roleId']);
      if (!rid.success) {
        throw new ValidationError([{ field: 'roleId', rule: 'INVALID_UUID', message: 'Invalid roleId.' }]);
      }
      const input = parseBodyOrThrow(assignRoleBodySchema, req.body);
      const result = await tenantService.rbac.assignRoleToMembership(
        req.tenantContext!,
        rid.data,
        input.membershipId,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Organization Teams & Invitations Routes (PROMPT 037)
  // ---------------------------------------------------------------------------

  router.get(
    '/current/teams',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const includeArchived = req.query['includeArchived'] === 'true';
      const teams = await tenantService.teams.listTeams(req.tenantContext!, { includeArchived });
      res.status(200).json({
        data: { teams },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/teams',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const input = parseBodyOrThrow(createTeamBodySchema, req.body);
      const team = await tenantService.teams.createTeam(req.tenantContext!, input, extractMeta(req));
      res.status(201).json({
        data: { team },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/teams/:teamId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const team = await tenantService.teams.getTeamById(req.tenantContext!, tid.data);
      const members = await tenantService.teams.listTeamMembers(req.tenantContext!, tid.data);
      res.status(200).json({
        data: { team, members },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/teams/:teamId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const patch = parseBodyOrThrow(updateTeamBodySchema, req.body);
      const team = await tenantService.teams.updateTeam(req.tenantContext!, tid.data, patch, extractMeta(req));
      res.status(200).json({
        data: { team },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/teams/:teamId/archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const team = await tenantService.teams.archiveTeam(req.tenantContext!, tid.data, extractMeta(req));
      res.status(200).json({
        data: { team },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/teams/:teamId/restore',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const team = await tenantService.teams.restoreTeam(req.tenantContext!, tid.data, extractMeta(req));
      res.status(200).json({
        data: { team },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/current/teams/:teamId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const result = await tenantService.teams.deleteTeam(req.tenantContext!, tid.data, extractMeta(req));
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/teams/:teamId/members',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const members = await tenantService.teams.listTeamMembers(req.tenantContext!, tid.data);
      res.status(200).json({
        data: { members },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/teams/:teamId/members',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      if (!tid.success) {
        throw new ValidationError([{ field: 'teamId', rule: 'INVALID_UUID', message: 'Invalid teamId.' }]);
      }
      const input = parseBodyOrThrow(addTeamMemberBodySchema, req.body);
      const member = await tenantService.teams.addTeamMember(
        req.tenantContext!,
        tid.data,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/teams/:teamId/members/:userId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      const uid = uuidParamSchema.safeParse(req.params['userId']);
      if (!tid.success || !uid.success) {
        throw new ValidationError([{ field: 'id', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      }
      const input = parseBodyOrThrow(updateTeamMemberRoleBodySchema, req.body);
      const member = await tenantService.teams.updateTeamMemberRole(
        req.tenantContext!,
        tid.data,
        uid.data,
        input.teamRole,
        extractMeta(req)
      );
      res.status(200).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/current/teams/:teamId/members/:userId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.teams) throw new ServiceUnavailableError('Team service is not configured.', 30);
      const tid = uuidParamSchema.safeParse(req.params['teamId']);
      const uid = uuidParamSchema.safeParse(req.params['userId']);
      if (!tid.success || !uid.success) {
        throw new ValidationError([{ field: 'id', rule: 'INVALID_UUID', message: 'Invalid UUID.' }]);
      }
      const result = await tenantService.teams.removeTeamMember(
        req.tenantContext!,
        tid.data,
        uid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/invitations',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const status = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
      const invitations = await tenantService.invitations.listInvitations(req.tenantContext!, { status });
      res.status(200).json({
        data: { invitations },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/invitations',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const input = parseBodyOrThrow(createInvitationBodySchema, req.body);
      const result = await tenantService.invitations.createInvitation(
        req.tenantContext!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/invitations/:invitationId/resend',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const iid = uuidParamSchema.safeParse(req.params['invitationId']);
      if (!iid.success) {
        throw new ValidationError([{ field: 'invitationId', rule: 'INVALID_UUID', message: 'Invalid invitationId.' }]);
      }
      const result = await tenantService.invitations.resendInvitation(
        req.tenantContext!,
        iid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/current/invitations/:invitationId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.invitations) {
        throw new ServiceUnavailableError('Invitation service is not configured.', 30);
      }
      const iid = uuidParamSchema.safeParse(req.params['invitationId']);
      if (!iid.success) {
        throw new ValidationError([{ field: 'invitationId', rule: 'INVALID_UUID', message: 'Invalid invitationId.' }]);
      }
      const result = await tenantService.invitations.revokeInvitation(
        req.tenantContext!,
        iid.data,
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Organization Membership Management Routes (PROMPT 036)
  // ---------------------------------------------------------------------------

  router.get(
    '/current/members/me',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const ctx = req.tenantContext!;
      res.status(200).json({
        data: {
          membership: {
            id: ctx.membershipId,
            tenantId: ctx.tenantId,
            organizationId: ctx.organizationId,
            userId: ctx.userId,
            roleId: ctx.roleId,
            roleCode: ctx.roleCode,
            roleName: ctx.roleName,
            status: 'ACTIVE',
            permissions: Array.from(ctx.permissions),
          },
        },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/members',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const cursorId = typeof req.query['cursor'] === 'string' ? req.query['cursor'] : undefined;
      const rawLimit = typeof req.query['limit'] === 'string' ? Number(req.query['limit']) : undefined;
      const rawStatus = typeof req.query['status'] === 'string' ? req.query['status'].toUpperCase() : undefined;
      const status =
        rawStatus && (MEMBERSHIP_STATUSES as readonly string[]).includes(rawStatus)
          ? (rawStatus as MembershipStatus)
          : undefined;

      const page = await tenantService.memberships.listMembers(req.tenantContext!, {
        q,
        status,
        cursorId,
        limit: rawLimit,
      });
      res.status(200).json({
        data: { members: page.items, pageInfo: page.pageInfo },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/members',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'create'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const input = parseBodyOrThrow(addMemberBodySchema, req.body);
      const member = await tenantService.memberships.addMember(
        req.tenantContext!,
        input,
        extractMeta(req)
      );
      res.status(201).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/members/:membershipId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const mid = uuidParamSchema.safeParse(req.params['membershipId']);
      if (!mid.success) {
        throw new ValidationError([
          { field: 'membershipId', rule: 'INVALID_UUID', message: 'membershipId must be a valid UUID.' },
        ]);
      }
      const member = await tenantService.memberships.getMemberById(req.tenantContext!, mid.data);
      res.status(200).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/members/:membershipId/role',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'admin'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const mid = uuidParamSchema.safeParse(req.params['membershipId']);
      if (!mid.success) {
        throw new ValidationError([
          { field: 'membershipId', rule: 'INVALID_UUID', message: 'membershipId must be a valid UUID.' },
        ]);
      }
      const input = parseBodyOrThrow(updateMemberRoleBodySchema, req.body);
      const member = await tenantService.memberships.updateMemberRole(
        req.tenantContext!,
        mid.data,
        input.roleCode,
        extractMeta(req)
      );
      res.status(200).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/members/:membershipId/suspend',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const mid = uuidParamSchema.safeParse(req.params['membershipId']);
      if (!mid.success) {
        throw new ValidationError([
          { field: 'membershipId', rule: 'INVALID_UUID', message: 'membershipId must be a valid UUID.' },
        ]);
      }
      const input = parseBodyOrThrow(lifecycleReasonBodySchema, req.body ?? {});
      const member = await tenantService.memberships.suspendMember(
        req.tenantContext!,
        mid.data,
        input.reason ?? 'Suspended by organization administrator',
        extractMeta(req)
      );
      res.status(200).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/members/:membershipId/reactivate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const mid = uuidParamSchema.safeParse(req.params['membershipId']);
      if (!mid.success) {
        throw new ValidationError([
          { field: 'membershipId', rule: 'INVALID_UUID', message: 'membershipId must be a valid UUID.' },
        ]);
      }
      const input = parseBodyOrThrow(lifecycleReasonBodySchema, req.body ?? {});
      const member = await tenantService.memberships.reactivateMember(
        req.tenantContext!,
        mid.data,
        input.reason ?? 'Reactivated by organization administrator',
        extractMeta(req)
      );
      res.status(200).json({
        data: { member },
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.delete(
    '/current/members/:membershipId',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('member', 'delete'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.memberships) {
        throw new ServiceUnavailableError('Membership service is not configured.', 30);
      }
      const mid = uuidParamSchema.safeParse(req.params['membershipId']);
      if (!mid.success) {
        throw new ValidationError([
          { field: 'membershipId', rule: 'INVALID_UUID', message: 'membershipId must be a valid UUID.' },
        ]);
      }
      const input = parseBodyOrThrow(lifecycleReasonBodySchema, req.body ?? {});
      const result = await tenantService.memberships.removeMember(
        req.tenantContext!,
        mid.data,
        input.reason ?? 'Removed by organization administrator',
        extractMeta(req)
      );
      res.status(200).json({
        data: result,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // ---------------------------------------------------------------------------
  // Organization Settings & Configuration Routes (PROMPT 035)
  // ---------------------------------------------------------------------------

  router.get(
    '/current/settings',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const record = await tenantService.settings.getSettings(req.tenantContext!);
      res.status(200).json({
        data: record,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.get(
    '/current/settings/effective',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const effective = await tenantService.settings.getEffectiveConfig(req.tenantContext!);
      res.status(200).json({
        data: effective,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/settings/validate',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const validation = await tenantService.settings.validateSettingsPatch(
        req.tenantContext!,
        req.body
      );
      res.status(200).json({
        data: validation,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/settings',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const updated = await tenantService.settings.updateSettings(
        req.tenantContext!,
        req.body,
        extractMeta(req)
      );
      res.status(200).json({
        data: updated,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.patch(
    '/current/settings/:category',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const category = String(req.params['category'] ?? '').trim();
      if (!isSettingsCategory(category)) {
        throw new BadRequestError(`Invalid settings category '${category}'.`);
      }
      if (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body)) {
        throw new ValidationError(
          [{ field: 'body', rule: 'invalid_type', message: 'Expected a JSON object.' }],
          'Invalid settings payload.'
        );
      }
      const body = req.body as Record<string, unknown>;
      const { expectedLockVersion, ...values } = body;
      let lockVer: number | undefined;
      if (expectedLockVersion !== undefined) {
        if (
          typeof expectedLockVersion !== 'number' ||
          !Number.isInteger(expectedLockVersion) ||
          expectedLockVersion < 1
        ) {
          throw new ValidationError(
            [
              {
                field: 'expectedLockVersion',
                rule: 'invalid_type',
                message: 'Must be a positive integer.',
              },
            ],
            'Invalid request payload.'
          );
        }
        lockVer = expectedLockVersion;
      }
      const updated = await tenantService.settings.updateCategory(
        req.tenantContext!,
        category,
        values,
        lockVer,
        extractMeta(req)
      );
      res.status(200).json({
        data: updated,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  router.post(
    '/current/settings/:category/reset',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('organization', 'update'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      if (!tenantService.settings) {
        throw new ServiceUnavailableError('Organization settings service is not configured.', 30);
      }
      const category = String(req.params['category'] ?? '').trim();
      if (!isSettingsCategory(category)) {
        throw new BadRequestError(`Invalid settings category '${category}'.`);
      }
      const parsed = parseBodyOrThrow(resetSettingsCategoryBodySchema, req.body ?? {});
      const updated = await tenantService.settings.resetCategory(
        req.tenantContext!,
        category,
        parsed.expectedLockVersion,
        extractMeta(req)
      );
      res.status(200).json({
        data: updated,
        meta: { correlationId: req.correlationId ?? 'unknown', apiVersion: 'v1' },
      });
    })
  );

  // GET /api/v1/tenants/current/workspaces — Search & keyset-paginate tenant-owned workspaces
  router.get(
    '/current/workspaces',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('workspace', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const q = typeof req.query['q'] === 'string' ? req.query['q'] : undefined;
      const cursorId = typeof req.query['cursor'] === 'string' ? req.query['cursor'] : undefined;
      const rawLimit = typeof req.query['limit'] === 'string' ? Number(req.query['limit']) : undefined;
      const includeArchived = req.query['includeArchived'] === 'true';

      const page = await tenantService.searchWorkspaces(req.tenantContext!, {
        q,
        cursorId,
        limit: rawLimit,
        includeArchived,
      });
      res.status(200).json({
        data: {
          workspaces: page.items,
          pageInfo: page.pageInfo,
        },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/tenants/current/workspaces/report — Tenant-scoped workspace aggregate report
  router.get(
    '/current/workspaces/report',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('analytics', 'read'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const report = await tenantService.getWorkspaceSummaryReport(req.tenantContext!);
      res.status(200).json({
        data: { report },
        meta: {
          correlationId: req.correlationId ?? 'unknown',
          apiVersion: 'v1',
        },
      });
    })
  );

  // GET /api/v1/tenants/current/workspaces/export — Tenant-scoped CSV export with formula neutralization
  router.get(
    '/current/workspaces/export',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('workspace', 'export'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const includeArchived = req.query['includeArchived'] === 'true';
      const exported = await tenantService.exportWorkspacesCsv(req.tenantContext!, {
        includeArchived,
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
      res.setHeader('X-Export-Row-Count', String(exported.rowCount));
      res.status(200).send(exported.csv);
    })
  );

  // POST /api/v1/tenants/current/workspaces/bulk-archive — Tenant-scoped bulk archive
  router.post(
    '/current/workspaces/bulk-archive',
    authGuards.requireAuth,
    tenantGuards.requireTenantContext,
    tenantGuards.requireResourcePolicy('workspace', 'archive'),
    asyncHandler(async (req: TenantAuthenticatedRequest, res: Response) => {
      const input = parseBodyOrThrow(bulkArchiveWorkspacesBodySchema, req.body);
      const result = await tenantService.bulkArchiveWorkspaces(
        req.tenantContext!,
        input.workspaceIds,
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
