/**
 * Canonical multi-tenant constants aligned with DOC-014, DOC-015, DOC-024,
 * and PostgreSQL CHECK constraints in 02_tenancy_rbac.prisma / migration 0003.
 */

export const TENANT_STATUSES = [
  'PROVISIONING',
  'TRIAL',
  'ACTIVE',
  'SUSPENDED',
  'ARCHIVED',
  'PENDING_DELETION',
  'PURGED',
] as const;

export type TenantStatus = (typeof TENANT_STATUSES)[number];

/** Tenant statuses permitted to execute normal operational API requests. */
export const TENANT_OPERATIONAL_STATUSES: ReadonlySet<TenantStatus> = new Set([
  'ACTIVE',
  'TRIAL',
]);

/** Valid organization/tenant lifecycle state transitions enforced server-side. */
export const VALID_TENANT_STATUS_TRANSITIONS: Readonly<
  Record<TenantStatus, readonly TenantStatus[]>
> = Object.freeze({
  PROVISIONING: ['ACTIVE', 'TRIAL', 'SUSPENDED'],
  TRIAL: ['ACTIVE', 'SUSPENDED', 'ARCHIVED', 'PENDING_DELETION'],
  ACTIVE: ['SUSPENDED', 'ARCHIVED', 'PENDING_DELETION'],
  SUSPENDED: ['ACTIVE', 'ARCHIVED', 'PENDING_DELETION'],
  ARCHIVED: ['ACTIVE', 'PENDING_DELETION'],
  PENDING_DELETION: ['ACTIVE', 'PURGED'],
  PURGED: [],
});

export const ORGANIZATION_TYPES = [
  'ENTERPRISE',
  'SMB',
  'AGENCY',
  'NONPROFIT',
  'EDUCATION',
  'GOVERNMENT',
  'COMMUNITY',
  'OTHER',
] as const;

export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

export const ORGANIZATION_SIZES = [
  '1-10',
  '11-50',
  '51-200',
  '201-1000',
  '1000+',
] as const;

export type OrganizationSize = (typeof ORGANIZATION_SIZES)[number];

export const WORKSPACE_STATUSES = ['ACTIVE', 'ARCHIVED'] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];

export const TENANT_HEADERS = {
  tenantId: 'x-tenant-id',
  workspaceId: 'x-workspace-id',
} as const;

export const ORG_AUDIT_ACTIONS = {
  TENANT_CREATED: 'tenant.created',
  TENANT_STATUS_CHANGED: 'tenant.status_changed',
  ORGANIZATION_UPDATED: 'organization.updated',
  WORKSPACE_CREATED: 'workspace.created',
  WORKSPACE_UPDATED: 'workspace.updated',
  WORKSPACE_ARCHIVED: 'workspace.archived',
  TENANT_SWITCHED: 'tenant.switched',
  SETTINGS_UPDATED: 'organization.settings_updated',
  SETTINGS_RESET: 'organization.settings_reset',
  MEMBER_ADDED: 'member.added',
  MEMBER_ROLE_UPDATED: 'member.role_updated',
  MEMBER_SUSPENDED: 'member.suspended',
  MEMBER_REACTIVATED: 'member.reactivated',
  MEMBER_REMOVED: 'member.removed',
  TEAM_CREATED: 'team.created',
  TEAM_UPDATED: 'team.updated',
  TEAM_ARCHIVED: 'team.archived',
  TEAM_RESTORED: 'team.restored',
  TEAM_DELETED: 'team.deleted',
  TEAM_MEMBER_ADDED: 'team.member_added',
  TEAM_MEMBER_UPDATED: 'team.member_updated',
  TEAM_MEMBER_REMOVED: 'team.member_removed',
  INVITATION_CREATED: 'invitation.created',
  INVITATION_RESENT: 'invitation.resent',
  INVITATION_REVOKED: 'invitation.revoked',
  INVITATION_ACCEPTED: 'invitation.accepted',
  INVITATION_DECLINED: 'invitation.declined',
  ROLE_CREATED: 'role.created',
  ROLE_UPDATED: 'role.updated',
  ROLE_ARCHIVED: 'role.archived',
  ROLE_ASSIGNED: 'role.assigned',
} as const;

export const MEMBERSHIP_STATUSES = [
  'PENDING',
  'ACTIVE',
  'SUSPENDED',
  'REMOVED',
  'DECLINED',
  'EXPIRED',
] as const;

export type MembershipStatus = (typeof MEMBERSHIP_STATUSES)[number];

export const VALID_MEMBERSHIP_STATUS_TRANSITIONS: Readonly<
  Record<MembershipStatus, readonly MembershipStatus[]>
> = Object.freeze({
  PENDING: ['ACTIVE', 'DECLINED', 'EXPIRED', 'REMOVED'],
  ACTIVE: ['SUSPENDED', 'REMOVED'],
  SUSPENDED: ['ACTIVE', 'REMOVED'],
  REMOVED: ['ACTIVE'],
  DECLINED: ['PENDING'],
  EXPIRED: ['PENDING'],
});

export const CANONICAL_ROLE_RANKS: Readonly<Record<string, number>> = Object.freeze({
  ORG_OWNER: 100,
  ORG_ADMIN: 80,
  EVENT_MANAGER: 60,
  FINANCE_MANAGER: 50,
  STAFF: 30,
  VIEWER: 10,
});

export type OrgAuditAction = (typeof ORG_AUDIT_ACTIONS)[keyof typeof ORG_AUDIT_ACTIONS];

/**
 * Reserved slugs that cannot be claimed by customer organizations.
 */
export const RESERVED_TENANT_SLUGS: ReadonlySet<string> = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'billing',
  'cdn',
  'docs',
  'events',
  'files',
  'health',
  'internal',
  'login',
  'platform',
  'portal',
  'public',
  'register',
  'root',
  'security',
  'status',
  'support',
  'system',
  'www',
]);
