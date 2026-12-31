import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthenticatedContext, AuthRequestMeta, AuthService } from '../auth/service.ts';
import { isValidEntityUuid } from '../database/uuid.ts';
import {
  AccountSuspendedError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../errors/app-error.ts';
import {
  TENANT_OPERATIONAL_STATUSES,
  VALID_TENANT_STATUS_TRANSITIONS,
  type TenantStatus,
} from './constants.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import {
  isValidTenantSlug,
  normalizeTenantSlug,
  toDbTenantContext,
  type TrustedTenantContext,
} from './context.ts';
import {
  buildTenantPageResult,
  formatTenantCsvExport,
  normalizeBulkResourceIds,
  normalizeTenantPagination,
  sanitizeTenantSearchQuery,
  type TenantPaginatedResult,
} from './data-access.ts';
import type { OrganizationInvitationService } from './invitation-service.ts';
import type { OrganizationMembershipService } from './membership-service.ts';
import type { OrganizationRbacService } from './rbac-service.ts';
import type { OrganizationSettingsService } from './settings-service.ts';
import type { OrganizationTeamService } from './team-service.ts';
import type {
  OrganizationDashboardMetrics,
  OrganizationRecord,
  ProvisionTenantResult,
  TenantRepository,
  UpdateOrganizationPatch,
  UpdateWorkspacePatch,
  UserTenantSummary,
  WorkspaceRecord,
  WorkspaceSummaryReport,
} from './repository.ts';

export interface CreateTenantInput {
  readonly name: string;
  readonly slug?: string;
  readonly organizationType?: string;
  readonly industry?: string;
  readonly organizationSize?: string;
  readonly description?: string;
  readonly websiteUrl?: string;
  readonly contactEmail?: string;
  readonly contactPhone?: string;
  readonly dataRegion?: string;
  readonly defaultCurrency?: string;
  readonly defaultTimezone?: string;
}

export interface SlugAvailabilityResult {
  readonly normalizedSlug: string;
  readonly valid: boolean;
  readonly available: boolean;
  readonly reason?: 'INVALID_FORMAT_OR_RESERVED' | 'ALREADY_TAKEN';
}

export interface SwitchTenantResult {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
  readonly activeTenantId: string;
  readonly organizationId: string;
  readonly membershipId: string;
  readonly roleCode: string;
  readonly tenant: {
    readonly id: string;
    readonly slug: string;
    readonly name: string;
    readonly status: TenantStatus;
  };
}

export interface TenantServiceOptions {
  readonly repository: TenantRepository;
  readonly authService: AuthService;
  readonly logger: Logger;
  readonly settingsService?: OrganizationSettingsService;
  readonly membershipService?: OrganizationMembershipService;
  readonly teamService?: OrganizationTeamService;
  readonly invitationService?: OrganizationInvitationService;
  readonly rbacService?: OrganizationRbacService;
}

export interface TenantService {
  readonly isDatabaseConfigured: boolean;
  readonly settings?: OrganizationSettingsService;
  readonly memberships?: OrganizationMembershipService;
  readonly teams?: OrganizationTeamService;
  readonly invitations?: OrganizationInvitationService;
  readonly rbac?: OrganizationRbacService;
  checkSlugAvailability(rawSlug: string): Promise<SlugAvailabilityResult>;
  listUserTenants(auth: AuthenticatedContext): Promise<readonly UserTenantSummary[]>;
  provisionTenant(
    auth: AuthenticatedContext,
    input: CreateTenantInput,
    meta: AuthRequestMeta
  ): Promise<ProvisionTenantResult>;
  resolveAuthorizedTenantContext(
    auth: AuthenticatedContext,
    requestedTenantId: string | undefined,
    requestedWorkspaceId?: string
  ): Promise<TrustedTenantContext>;
  switchActiveTenant(
    auth: AuthenticatedContext,
    tenantId: string,
    meta: AuthRequestMeta
  ): Promise<SwitchTenantResult>;
  getCurrentOrganization(ctx: TrustedTenantContext): Promise<{
    readonly tenant: {
      readonly id: string;
      readonly slug: string;
      readonly name: string;
      readonly status: TenantStatus;
    };
    readonly organization: OrganizationRecord;
    readonly membership: {
      readonly id: string;
      readonly roleCode: string;
      readonly roleName: string;
      readonly permissions: readonly string[];
    };
  }>;
  getWorkspaceSummary(ctx: TrustedTenantContext): Promise<{
    readonly tenant: {
      readonly id: string;
      readonly slug: string;
      readonly name: string;
      readonly status: TenantStatus;
    };
    readonly organization: OrganizationRecord;
    readonly membership: {
      readonly id: string;
      readonly roleCode: string;
      readonly roleName: string;
      readonly permissions: readonly string[];
    };
    readonly metrics: OrganizationDashboardMetrics;
    readonly effectiveFeatures: Record<string, boolean>;
  }>;
  updateCurrentOrganization(
    ctx: TrustedTenantContext,
    patch: UpdateOrganizationPatch,
    meta: AuthRequestMeta
  ): Promise<OrganizationRecord>;
  updateTenantStatus(
    ctx: TrustedTenantContext,
    targetStatus: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED' | 'PENDING_DELETION',
    reason: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly tenantId: string; readonly status: TenantStatus }>;
  archiveCurrentOrganization(
    ctx: TrustedTenantContext,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly tenantId: string; readonly status: 'ARCHIVED' }>;
  restoreOrganization(
    auth: AuthenticatedContext,
    tenantId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly tenantId: string; readonly status: 'ACTIVE' }>;
  listWorkspaces(ctx: TrustedTenantContext): Promise<readonly WorkspaceRecord[]>;
  searchWorkspaces(
    ctx: TrustedTenantContext,
    params: {
      readonly q?: string;
      readonly cursorId?: string;
      readonly limit?: number;
      readonly includeArchived?: boolean;
    }
  ): Promise<TenantPaginatedResult<WorkspaceRecord>>;
  getWorkspaceById(ctx: TrustedTenantContext, workspaceId: string): Promise<WorkspaceRecord>;
  createWorkspace(
    ctx: TrustedTenantContext,
    input: { readonly name: string; readonly slug?: string; readonly currencyCode?: string },
    meta: AuthRequestMeta
  ): Promise<WorkspaceRecord>;
  updateWorkspace(
    ctx: TrustedTenantContext,
    workspaceId: string,
    patch: UpdateWorkspacePatch,
    meta: AuthRequestMeta
  ): Promise<WorkspaceRecord>;
  archiveWorkspace(
    ctx: TrustedTenantContext,
    workspaceId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly archived: true; readonly workspaceId: string }>;
  bulkArchiveWorkspaces(
    ctx: TrustedTenantContext,
    workspaceIds: readonly string[],
    meta: AuthRequestMeta
  ): Promise<{
    readonly archivedIds: readonly string[];
    readonly archivedCount: number;
    readonly requestedCount: number;
  }>;
  getWorkspaceSummaryReport(ctx: TrustedTenantContext): Promise<WorkspaceSummaryReport>;
  exportWorkspacesCsv(
    ctx: TrustedTenantContext,
    params?: { readonly includeArchived?: boolean }
  ): Promise<{ readonly filename: string; readonly csv: string; readonly rowCount: number }>;
}

const DEFAULT_OWNER_PERMISSIONS = [
  'org.read',
  'org.manage',
  'members.read',
  'members.invite',
  'roles.manage',
  'events.read',
  'events.write',
  'events.publish',
  'forms.read',
  'forms.write',
  'submissions.read',
  'submissions.unmask_pii',
  'submissions.export',
  'tickets.manage',
  'orders.read',
  'orders.refund',
  'attendees.checkin',
  'workflows.manage',
  'ai.use',
  'ai.admin',
  'crm.read',
  'crm.write',
  'docs.manage',
  'integrations.manage',
  'analytics.read',
  'billing.manage',
  'audit.read',
] as const;

export function createTenantService(options: TenantServiceOptions): TenantService {
  const { repository, authService, logger } = options;

  function toAuditMeta(userId: string, meta: AuthRequestMeta) {
    return {
      actorUserId: userId,
      correlationId: meta.correlationId ?? null,
      ipHash: hashIdentifier(meta.ip),
      userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
    };
  }

  return {
    get isDatabaseConfigured(): boolean {
      return repository.configured;
    },
    settings: options.settingsService,
    memberships: options.membershipService,
    teams: options.teamService,
    invitations: options.invitationService,
    rbac: options.rbacService,

    async checkSlugAvailability(rawSlug: string): Promise<SlugAvailabilityResult> {
      const normalizedSlug = normalizeTenantSlug(rawSlug);
      if (!isValidTenantSlug(normalizedSlug)) {
        return {
          normalizedSlug,
          valid: false,
          available: false,
          reason: 'INVALID_FORMAT_OR_RESERVED',
        };
      }
      const taken = await repository.isSlugTaken(normalizedSlug);
      if (taken) {
        return {
          normalizedSlug,
          valid: true,
          available: false,
          reason: 'ALREADY_TAKEN',
        };
      }
      return {
        normalizedSlug,
        valid: true,
        available: true,
      };
    },

    async listUserTenants(auth: AuthenticatedContext): Promise<readonly UserTenantSummary[]> {
      return repository.listUserTenants(auth.userId);
    },

    async provisionTenant(
      auth: AuthenticatedContext,
      input: CreateTenantInput,
      meta: AuthRequestMeta
    ): Promise<ProvisionTenantResult> {
      const cleanName = input.name.trim();
      if (cleanName.length < 2 || cleanName.length > 160) {
        throw new ValidationError([
          {
            field: 'name',
            rule: 'INVALID_LENGTH',
            message: 'Organization name must be between 2 and 160 characters.',
          },
        ]);
      }

      const rawSlug = input.slug?.trim() || cleanName;
      const slug = normalizeTenantSlug(rawSlug);
      if (!isValidTenantSlug(slug)) {
        throw new ValidationError([
          {
            field: 'slug',
            rule: 'INVALID_SLUG',
            message:
              'Organization slug must be 3–63 lowercase alphanumeric characters or hyphens and cannot use a reserved name.',
          },
        ]);
      }

      if (await repository.isSlugTaken(slug)) {
        throw new ConflictError('An organization with this slug already exists.');
      }

      const provisioned = await repository.provisionTenant({
        creatorUserId: auth.userId,
        name: cleanName,
        slug,
        organizationType: input.organizationType?.trim() || null,
        industry: input.industry?.trim() || null,
        organizationSize: input.organizationSize?.trim() || null,
        description: input.description?.trim() || null,
        websiteUrl: input.websiteUrl?.trim() || null,
        contactEmail: input.contactEmail?.trim().toLowerCase() || null,
        contactPhone: input.contactPhone?.trim() || null,
        dataRegion: input.dataRegion?.trim() || 'us-east-1',
        defaultCurrency: (input.defaultCurrency?.trim() || 'USD').toUpperCase().slice(0, 3),
        defaultTimezone: input.defaultTimezone?.trim() || 'UTC',
        correlationId: meta.correlationId ?? null,
        ipHash: hashIdentifier(meta.ip),
        userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
      });

      // Set newly provisioned tenant as the active tenant on the user's current session
      await repository.updateSessionActiveTenant(auth.sessionId, provisioned.tenantId);

      logger.info(
        {
          event: 'tenancy.tenant.provisioned',
          tenantId: provisioned.tenantId,
          organizationId: provisioned.organization.id,
          userId: auth.userId,
          correlationId: meta.correlationId,
        },
        'Provisioned new tenant, organization, and default workspace'
      );

      return provisioned;
    },

    async resolveAuthorizedTenantContext(
      auth: AuthenticatedContext,
      requestedTenantId: string | undefined,
      requestedWorkspaceId?: string
    ): Promise<TrustedTenantContext> {
      const candidateTenantId = requestedTenantId?.trim() || auth.activeTenantId || '';
      if (!candidateTenantId) {
        logger.warn(
          {
            event: 'tenancy.context.missing',
            userId: auth.userId,
          },
          'Rejected tenant-scoped request with missing organization context'
        );
        throw new BadRequestError(
          'An active organization/tenant context is required. Supply X-Tenant-Id or switch active tenant.'
        );
      }

      if (!isValidEntityUuid(candidateTenantId)) {
        logger.warn(
          {
            event: 'tenancy.context.invalid',
            userId: auth.userId,
          },
          'Rejected tenant-scoped request with malformed tenant identifier'
        );
        throw new BadRequestError('Invalid tenant identifier format.');
      }

      if (requestedWorkspaceId !== undefined && !isValidEntityUuid(requestedWorkspaceId)) {
        throw new BadRequestError('Invalid workspace identifier format.');
      }

      const membership = await repository.verifyUserTenantMembership(auth.userId, candidateTenantId);
      if (!membership) {
        logger.warn(
          {
            event: 'tenancy.access.denied_non_member',
            userId: auth.userId,
            requestedTenantId: candidateTenantId,
          },
          'Blocked unauthorized cross-tenant access attempt'
        );
        throw new ForbiddenError('You do not have active membership in this organization.');
      }

      if (membership.membershipStatus !== 'ACTIVE') {
        logger.warn(
          {
            event: 'tenancy.access.denied_inactive_membership',
            userId: auth.userId,
            tenantId: membership.tenantId,
            membershipStatus: membership.membershipStatus,
          },
          'Blocked request from inactive or suspended organization member'
        );
        throw new ForbiddenError('Your membership in this organization is not active.');
      }

      if (!TENANT_OPERATIONAL_STATUSES.has(membership.tenantStatus)) {
        logger.warn(
          {
            event: 'tenancy.access.blocked_status',
            userId: auth.userId,
            tenantId: membership.tenantId,
            tenantStatus: membership.tenantStatus,
          },
          'Blocked request to non-operational tenant'
        );
        throw new AccountSuspendedError(
          membership.tenantStatus === 'SUSPENDED'
            ? 'This organization is currently suspended. Contact platform support.'
            : membership.tenantStatus === 'ARCHIVED'
              ? 'This organization is archived. Restore it from the Organizations directory to resume access.'
              : 'This organization is not currently active.'
        );
      }

      // If ORG_OWNER was created in a fresh DB without system role_permissions seeded, grant canonical owner set
      const effectivePermissions =
        membership.permissions.length > 0
          ? membership.permissions
          : membership.roleCode === 'ORG_OWNER'
            ? [...DEFAULT_OWNER_PERMISSIONS]
            : [];

      const trusted: TrustedTenantContext = Object.freeze({
        tenantId: membership.tenantId,
        tenantSlug: membership.tenantSlug,
        tenantName: membership.tenantName,
        tenantStatus: membership.tenantStatus,
        organizationId: membership.organizationId,
        organizationSlug: membership.organizationSlug,
        organizationName: membership.organizationName,
        workspaceId: requestedWorkspaceId,
        membershipId: membership.membershipId,
        userId: auth.userId,
        roleId: membership.roleId,
        roleCode: membership.roleCode,
        roleName: membership.roleName,
        permissions: new Set(effectivePermissions),
        actorType: 'USER',
      });

      // Verify nested workspace belongs to this exact tenant when X-Workspace-Id is supplied
      if (requestedWorkspaceId) {
        const ws = await repository.findWorkspaceById(
          toDbTenantContext(trusted),
          requestedWorkspaceId
        );
        if (!ws || ws.status === 'ARCHIVED') {
          throw new NotFoundError('Workspace not found in the active organization.');
        }
      }

      return trusted;
    },

    async switchActiveTenant(
      auth: AuthenticatedContext,
      tenantId: string,
      meta: AuthRequestMeta
    ): Promise<SwitchTenantResult> {
      const trusted = await this.resolveAuthorizedTenantContext(auth, tenantId);
      await repository.updateSessionActiveTenant(auth.sessionId, trusted.tenantId);

      const issued = authService.jwt.signAccessToken({
        userId: auth.userId,
        sessionId: auth.sessionId,
        tenantId: trusted.tenantId,
        membershipId: trusted.membershipId,
        isPlatformAdmin: auth.isPlatformAdmin,
        amr: auth.amr,
      });

      logger.info(
        {
          event: 'tenancy.tenant.switched',
          tenantId: trusted.tenantId,
          userId: auth.userId,
          correlationId: meta.correlationId,
        },
        'Switched active tenant context for session'
      );

      return {
        accessToken: issued.token,
        tokenType: 'Bearer',
        expiresIn: issued.expiresIn,
        activeTenantId: trusted.tenantId,
        organizationId: trusted.organizationId,
        membershipId: trusted.membershipId,
        roleCode: trusted.roleCode,
        tenant: {
          id: trusted.tenantId,
          slug: trusted.tenantSlug,
          name: trusted.tenantName,
          status: trusted.tenantStatus,
        },
      };
    },

    async getCurrentOrganization(ctx: TrustedTenantContext) {
      const organization = await repository.getOrganization(toDbTenantContext(ctx));
      if (!organization) {
        throw new NotFoundError('Organization record not found.');
      }
      return {
        tenant: {
          id: ctx.tenantId,
          slug: ctx.tenantSlug,
          name: ctx.tenantName,
          status: ctx.tenantStatus,
        },
        organization,
        membership: {
          id: ctx.membershipId,
          roleCode: ctx.roleCode,
          roleName: ctx.roleName,
          permissions: Array.from(ctx.permissions),
        },
      };
    },

    async getWorkspaceSummary(ctx: TrustedTenantContext) {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'read' }, logger);
      const current = await this.getCurrentOrganization(ctx);
      const metrics = await repository.getOrganizationDashboardMetrics(
        toDbTenantContext(ctx),
        ctx.organizationId
      );
      const effectiveFeatures: Record<string, boolean> = options.settingsService
        ? { ...(await options.settingsService.getEffectiveConfig(ctx)).effectiveFeatures }
        : {};
      return {
        ...current,
        metrics,
        effectiveFeatures,
      };
    },

    async updateCurrentOrganization(
      ctx: TrustedTenantContext,
      patch: UpdateOrganizationPatch,
      meta: AuthRequestMeta
    ): Promise<OrganizationRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);

      let normalizedSlug: string | undefined;
      if (patch.slug !== undefined) {
        normalizedSlug = normalizeTenantSlug(patch.slug);
        if (!isValidTenantSlug(normalizedSlug)) {
          throw new ValidationError([
            {
              field: 'slug',
              rule: 'INVALID_SLUG',
              message:
                'Organization slug must be 3–63 lowercase alphanumeric characters or hyphens and cannot use a reserved name.',
            },
          ]);
        }
        if (normalizedSlug !== ctx.tenantSlug && (await repository.isSlugTaken(normalizedSlug))) {
          throw new ConflictError('An organization with this slug already exists.');
        }
      }

      const updated = await repository.updateOrganization(
        toDbTenantContext(ctx),
        ctx.organizationId,
        {
          ...patch,
          ...(normalizedSlug !== undefined ? { slug: normalizedSlug } : {}),
        },
        toAuditMeta(ctx.userId, meta)
      );
      if (!updated) {
        throw new NotFoundError('Organization not found.');
      }
      return updated;
    },

    async updateTenantStatus(
      ctx: TrustedTenantContext,
      targetStatus: 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED' | 'PENDING_DELETION',
      reason: string,
      meta: AuthRequestMeta
    ): Promise<{ readonly tenantId: string; readonly status: TenantStatus }> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'admin' }, logger);
      if (ctx.roleCode !== 'ORG_OWNER') {
        throw new ForbiddenError(
          'Only an Organization Owner can suspend, archive, delete, or change organization lifecycle status.'
        );
      }
      if (ctx.tenantStatus === targetStatus) {
        throw new ConflictError(`Organization is already in ${targetStatus} status.`);
      }
      const allowedTargets = VALID_TENANT_STATUS_TRANSITIONS[ctx.tenantStatus] ?? [];
      if (!allowedTargets.includes(targetStatus)) {
        throw new ConflictError(
          `Cannot transition organization from ${ctx.tenantStatus} to ${targetStatus}.`
        );
      }
      await repository.updateTenantStatus({
        ctx: toDbTenantContext(ctx),
        fromStatus: ctx.tenantStatus,
        toStatus: targetStatus,
        reason: reason.trim(),
        auditMeta: toAuditMeta(ctx.userId, meta),
      });
      return { tenantId: ctx.tenantId, status: targetStatus };
    },

    async archiveCurrentOrganization(
      ctx: TrustedTenantContext,
      reason: string,
      meta: AuthRequestMeta
    ): Promise<{ readonly tenantId: string; readonly status: 'ARCHIVED' }> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'archive' }, logger);
      await this.updateTenantStatus(ctx, 'ARCHIVED', reason, meta);
      return { tenantId: ctx.tenantId, status: 'ARCHIVED' };
    },

    async restoreOrganization(
      auth: AuthenticatedContext,
      tenantId: string,
      reason: string,
      meta: AuthRequestMeta
    ): Promise<{ readonly tenantId: string; readonly status: 'ACTIVE' }> {
      if (!isValidEntityUuid(tenantId)) {
        throw new BadRequestError('Invalid organization/tenant identifier format.');
      }
      const membership = await repository.verifyUserTenantMembership(auth.userId, tenantId);
      if (!membership || membership.membershipStatus !== 'ACTIVE') {
        throw new ForbiddenError('You do not have active membership in this organization.');
      }

      const effectivePermissions =
        membership.permissions.length > 0
          ? new Set(membership.permissions)
          : membership.roleCode === 'ORG_OWNER'
            ? new Set<string>(DEFAULT_OWNER_PERMISSIONS)
            : new Set<string>();

      if (membership.roleCode !== 'ORG_OWNER' || !effectivePermissions.has('org.manage')) {
        throw new ForbiddenError('Only an Organization Owner can restore an organization.');
      }

      const allowedTargets = VALID_TENANT_STATUS_TRANSITIONS[membership.tenantStatus] ?? [];
      if (
        (membership.tenantStatus !== 'ARCHIVED' &&
          membership.tenantStatus !== 'PENDING_DELETION' &&
          membership.tenantStatus !== 'SUSPENDED') ||
        !allowedTargets.includes('ACTIVE')
      ) {
        throw new ConflictError(
          `Organization in ${membership.tenantStatus} status cannot be restored.`
        );
      }

      await repository.updateTenantStatus({
        ctx: { tenantId: membership.tenantId, userId: auth.userId, actorType: 'USER' },
        fromStatus: membership.tenantStatus,
        toStatus: 'ACTIVE',
        reason: reason.trim(),
        auditMeta: toAuditMeta(auth.userId, meta),
      });

      logger.info(
        {
          event: 'tenancy.tenant.restored',
          tenantId: membership.tenantId,
          fromStatus: membership.tenantStatus,
          userId: auth.userId,
          correlationId: meta.correlationId,
        },
        'Restored organization to ACTIVE status'
      );

      return { tenantId: membership.tenantId, status: 'ACTIVE' };
    },

    async listWorkspaces(ctx: TrustedTenantContext): Promise<readonly WorkspaceRecord[]> {
      authorizeResourceOrThrow(ctx, { domain: 'workspace', action: 'read' }, logger);
      return repository.listWorkspaces(toDbTenantContext(ctx));
    },

    async searchWorkspaces(
      ctx: TrustedTenantContext,
      params: {
        readonly q?: string;
        readonly cursorId?: string;
        readonly limit?: number;
        readonly includeArchived?: boolean;
      }
    ): Promise<TenantPaginatedResult<WorkspaceRecord>> {
      authorizeResourceOrThrow(ctx, { domain: 'workspace', action: 'read' }, logger);
      const { limit, cursorId } = normalizeTenantPagination({
        limit: params.limit,
        cursorId: params.cursorId,
      });
      const escapedSearch = sanitizeTenantSearchQuery(params.q);
      const rows = await repository.searchWorkspaces(toDbTenantContext(ctx), {
        escapedSearch,
        cursorId,
        limit,
        includeArchived: Boolean(params.includeArchived),
      });
      return buildTenantPageResult(ctx, rows, limit);
    },

    async getWorkspaceById(
      ctx: TrustedTenantContext,
      workspaceId: string
    ): Promise<WorkspaceRecord> {
      const ws = await repository.findWorkspaceById(toDbTenantContext(ctx), workspaceId);
      if (!ws || ws.status === 'ARCHIVED') {
        throw new NotFoundError('Workspace not found.');
      }
      return ws;
    },

    async createWorkspace(
      ctx: TrustedTenantContext,
      input: { readonly name: string; readonly slug?: string; readonly currencyCode?: string },
      meta: AuthRequestMeta
    ): Promise<WorkspaceRecord> {
      const cleanName = input.name.trim();
      const slug = normalizeTenantSlug(input.slug?.trim() || cleanName);
      if (slug.length < 2 || slug.length > 63 || !/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) {
        throw new ValidationError([
          {
            field: 'slug',
            rule: 'INVALID_SLUG',
            message: 'Workspace slug must be 2–63 lowercase alphanumeric characters or hyphens.',
          },
        ]);
      }

      // Server assigns tenantId and organizationId strictly from TrustedTenantContext
      return repository.createWorkspace(
        toDbTenantContext(ctx),
        {
          organizationId: ctx.organizationId,
          name: cleanName,
          slug,
          currencyCode: input.currencyCode,
        },
        toAuditMeta(ctx.userId, meta)
      );
    },

    async updateWorkspace(
      ctx: TrustedTenantContext,
      workspaceId: string,
      patch: UpdateWorkspacePatch,
      meta: AuthRequestMeta
    ): Promise<WorkspaceRecord> {
      const updated = await repository.updateWorkspace(
        toDbTenantContext(ctx),
        workspaceId,
        patch,
        toAuditMeta(ctx.userId, meta)
      );
      if (!updated) {
        throw new NotFoundError('Workspace not found.');
      }
      return updated;
    },

    async archiveWorkspace(
      ctx: TrustedTenantContext,
      workspaceId: string,
      meta: AuthRequestMeta
    ): Promise<{ readonly archived: true; readonly workspaceId: string }> {
      const archived = await repository.archiveWorkspace(
        toDbTenantContext(ctx),
        workspaceId,
        toAuditMeta(ctx.userId, meta)
      );
      if (!archived) {
        throw new NotFoundError('Workspace not found.');
      }
      return { archived: true, workspaceId };
    },

    async bulkArchiveWorkspaces(
      ctx: TrustedTenantContext,
      workspaceIds: readonly string[],
      meta: AuthRequestMeta
    ): Promise<{
      readonly archivedIds: readonly string[];
      readonly archivedCount: number;
      readonly requestedCount: number;
    }> {
      authorizeResourceOrThrow(ctx, { domain: 'workspace', action: 'archive' }, logger);
      const normalizedIds = normalizeBulkResourceIds(workspaceIds, 50);
      const archivedIds = await repository.bulkArchiveWorkspaces(
        toDbTenantContext(ctx),
        normalizedIds,
        toAuditMeta(ctx.userId, meta)
      );
      return {
        archivedIds,
        archivedCount: archivedIds.length,
        requestedCount: normalizedIds.length,
      };
    },

    async getWorkspaceSummaryReport(ctx: TrustedTenantContext): Promise<WorkspaceSummaryReport> {
      authorizeResourceOrThrow(ctx, { domain: 'analytics', action: 'read' }, logger);
      return repository.getWorkspaceSummaryReport(toDbTenantContext(ctx));
    },

    async exportWorkspacesCsv(
      ctx: TrustedTenantContext,
      params?: { readonly includeArchived?: boolean }
    ): Promise<{ readonly filename: string; readonly csv: string; readonly rowCount: number }> {
      authorizeResourceOrThrow(ctx, { domain: 'workspace', action: 'export' }, logger);
      const rows = await repository.searchWorkspaces(toDbTenantContext(ctx), {
        escapedSearch: null,
        cursorId: null,
        limit: 1000,
        includeArchived: Boolean(params?.includeArchived),
      });
      const csv = formatTenantCsvExport(
        ctx,
        [
          { header: 'id', accessor: (w) => w.id },
          { header: 'slug', accessor: (w) => w.slug },
          { header: 'name', accessor: (w) => w.name },
          { header: 'status', accessor: (w) => w.status },
          { header: 'currencyCode', accessor: (w) => w.currencyCode },
          { header: 'createdAt', accessor: (w) => w.createdAt },
        ],
        rows
      );
      return {
        filename: `${ctx.tenantSlug}-workspaces.csv`,
        csv,
        rowCount: rows.length,
      };
    },
  };
}
