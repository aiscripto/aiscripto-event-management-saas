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
} as const;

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
