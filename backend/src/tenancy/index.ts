import type { Logger } from 'pino';
import type { AuthService } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import type { EmailService } from '../email/index.ts';
import { createOrganizationInvitationService } from './invitation-service.ts';
import { createOrganizationMembershipService } from './membership-service.ts';
import { createOrganizationRbacService } from './rbac-service.ts';
import { createPrismaTenantRepository } from './repository.ts';
import { createTenantService, type TenantService } from './service.ts';
import { createOrganizationSettingsService } from './settings-service.ts';
import { createOrganizationTeamService } from './team-service.ts';

export {
  authorizeResourceOrThrow,
  evaluateResourcePolicy,
  getRequiredPermissionForPolicy,
  RESOURCE_POLICY_MATRIX,
  type AuthorizationDecision,
  type AuthorizationDenialReason,
  type ResourceAction,
  type ResourceDomain,
  type ResourcePolicyRequest,
} from './authorization.ts';
export {
  CANONICAL_ROLE_RANKS,
  MEMBERSHIP_STATUSES,
  ORG_AUDIT_ACTIONS,
  ORGANIZATION_SIZES,
  ORGANIZATION_TYPES,
  RESERVED_TENANT_SLUGS,
  TENANT_HEADERS,
  TENANT_OPERATIONAL_STATUSES,
  TENANT_STATUSES,
  VALID_MEMBERSHIP_STATUS_TRANSITIONS,
  VALID_TENANT_STATUS_TRANSITIONS,
  WORKSPACE_STATUSES,
  type MembershipStatus,
  type OrgAuditAction,
  type OrganizationSize,
  type OrganizationType,
  type TenantStatus,
  type WorkspaceStatus,
} from './constants.ts';
export {
  bindTenantContextToRequest,
  buildTenantCacheKey,
  buildTenantRealtimeRoom,
  buildTenantStorageKey,
  createTenantJobEnvelope,
  getTrustedTenantContext,
  isValidTenantSlug,
  normalizeTenantSlug,
  requireTrustedTenantContext,
  runWithTrustedTenantContext,
  toDbTenantContext,
  type TrustedTenantContext,
} from './context.ts';
export {
  assertNestedTenantOwnership,
  buildTenantPageResult,
  createTenantDataAccess,
  formatTenantCsvExport,
  normalizeBulkResourceIds,
  normalizeTenantPagination,
  requireOwnedTenantRecord,
  sanitizeTenantSearchQuery,
  type CsvColumnDef,
  type TenantDataAccess,
  type TenantPageInfo,
  type TenantPageParams,
  type TenantPaginatedResult,
} from './data-access.ts';
export {
  MODULE_OWNERSHIP_CLASSIFICATIONS,
  type EntityOwnershipTier,
  type ModuleOwnershipClassification,
} from './entity-classification.ts';
export {
  createTenantCache,
  createTenantFileAccessService,
  createTenantJobExecutor,
  createTenantRealtimeAuthorizer,
  type TenantCache,
  type TenantFileAccessService,
  type TenantJobExecutor,
  type TenantRealtimeAuthorizer,
} from './isolation.ts';
export {
  createTenantGuards,
  type TenantAuthenticatedRequest,
  type TenantGuards,
} from './middleware.ts';
export {
  createPrismaTenantRepository,
  type CreateWorkspaceInput,
  type OrganizationRecord,
  type ProvisionTenantInput,
  type ProvisionTenantResult,
  type TenantAuditMeta,
  type TenantRepository,
  type UpdateOrganizationPatch,
  type UpdateWorkspacePatch,
  type UserTenantSummary,
  type VerifiedTenantMembership,
  type WorkspaceRecord,
} from './repository.ts';
export { registerTenantRoutes } from './routes.ts';
export {
  createTenantService,
  type CreateTenantInput,
  type SwitchTenantResult,
  type TenantService,
  type TenantServiceOptions,
} from './service.ts';

export {
  CATEGORY_SCHEMAS,
  DEFAULT_ORGANIZATION_SETTINGS,
  FEATURE_ENTITLEMENT_KEY_MAP,
  mergeWithDefaultSettings,
  SETTINGS_CATEGORIES,
  updateAllSettingsBodySchema,
  type OrganizationSettingsPayload,
  type SettingsCategory,
} from './settings-schema.ts';
export {
  createOrganizationSettingsService,
  isSettingsCategory,
  type EffectiveOrganizationConfig,
  type OrganizationSettingsRecord,
  type OrganizationSettingsService,
} from './settings-service.ts';

export {
  createOrganizationInvitationService,
  hashInvitationToken,
  type InvitationPreview,
  type OrganizationInvitationRecord,
  type OrganizationInvitationService,
} from './invitation-service.ts';
export {
  createOrganizationMembershipService,
  getRoleRank,
  type OrganizationMemberRecord,
  type OrganizationMembershipService,
} from './membership-service.ts';
export {
  BUILTIN_ROLE_CATALOG,
  PERMISSION_CATALOG,
  VALID_PERMISSION_KEYS,
  type BuiltinRoleDefinition,
  type PermissionDefinition,
} from './rbac-catalog.ts';
export {
  createOrganizationRbacService,
  type OrganizationRbacService,
  type OrganizationRoleRecord,
} from './rbac-service.ts';
export {
  createOrganizationTeamService,
  type OrganizationTeamRecord,
  type OrganizationTeamService,
  type TeamMemberRecord,
} from './team-service.ts';

export function createDefaultTenantService(params: {
  prisma: PrismaDatabaseClient;
  authService: AuthService;
  logger: Logger;
  emailService?: EmailService;
  appUrl?: string;
}): TenantService {
  const repository = createPrismaTenantRepository(params.prisma);
  const settingsService = createOrganizationSettingsService({
    prisma: params.prisma,
    logger: params.logger,
  });
  const membershipService = createOrganizationMembershipService({
    prisma: params.prisma,
    logger: params.logger,
  });
  const teamService = createOrganizationTeamService({
    prisma: params.prisma,
    logger: params.logger,
  });
  const invitationService = createOrganizationInvitationService({
    prisma: params.prisma,
    emailService: params.emailService,
    appUrl: params.appUrl ?? 'http://localhost:3000',
    logger: params.logger,
  });
  const rbacService = createOrganizationRbacService({
    prisma: params.prisma,
    logger: params.logger,
  });
  return createTenantService({
    repository,
    authService: params.authService,
    logger: params.logger,
    settingsService,
    membershipService,
    teamService,
    invitationService,
    rbacService,
  });
}
