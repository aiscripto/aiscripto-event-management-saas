/**
 * Canonical multi-tenant constants aligned with DOC-014, DOC-015, DOC-024,
 * and PostgreSQL CHECK constraints in 02_tenancy_rbac.prisma / migration 0003.
 */

export const TENANT_STATUSES = [
  'PROVISIONING',
  'TRIAL',
  'ACTIVE',
  'SUSPENDED',
  'PENDING_DELETION',
  'PURGED',
] as const;

export type TenantStatus = (typeof TENANT_STATUSES)[number];

/** Tenant statuses permitted to execute normal operational API requests. */
export const TENANT_OPERATIONAL_STATUSES: ReadonlySet<TenantStatus> = new Set([
  'ACTIVE',
  'TRIAL',
]);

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
