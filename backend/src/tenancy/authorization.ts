import type { Logger } from 'pino';
import { ForbiddenError, NotFoundError } from '../errors/app-error.ts';
import type { TrustedTenantContext } from './context.ts';

/**
 * Canonical resource-level authorization actions required by PROMPT 033.
 */
export type ResourceAction =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'publish'
  | 'archive'
  | 'export'
  | 'share'
  | 'admin';

/**
 * Canonical tenant-owned resource domains across the AIScripto platform.
 */
export type ResourceDomain =
  | 'organization'
  | 'workspace'
  | 'member'
  | 'role'
  | 'event'
  | 'form'
  | 'submission'
  | 'survey'
  | 'ticket'
  | 'order'
  | 'attendee'
  | 'workflow'
  | 'document'
  | 'crm'
  | 'integration'
  | 'ai'
  | 'analytics'
  | 'billing'
  | 'notification'
  | 'audit';

export interface ResourcePolicyRequest {
  readonly domain: ResourceDomain;
  readonly action: ResourceAction;
  /**
   * When authorizing an existing resource, supply its persisted tenantId.
   * Mismatches fail with 404 Not Found to avoid disclosing cross-tenant UUID existence.
   */
  readonly resourceTenantId?: string;
  readonly resourceId?: string;
  /**
   * Optional workspace scope check when the request is bound to a specific workspace.
   */
  readonly resourceWorkspaceId?: string;
}

export type AuthorizationDenialReason =
  | 'CROSS_TENANT_RESOURCE'
  | 'CROSS_WORKSPACE_RESOURCE'
  | 'MISSING_PERMISSION';

export interface AuthorizationDecision {
  readonly allowed: boolean;
  readonly requiredPermission: string;
  readonly reason?: AuthorizationDenialReason;
  readonly httpStatus?: 403 | 404;
}

/**
 * Authoritative mapping from (ResourceDomain, ResourceAction) to canonical RBAC
 * permission keys aligned with `02_tenancy_rbac.prisma` and `DEFAULT_OWNER_PERMISSIONS`.
 */
export const RESOURCE_POLICY_MATRIX: Readonly<
  Record<ResourceDomain, Readonly<Record<ResourceAction, string>>>
> = Object.freeze({
  organization: {
    read: 'org.read',
    create: 'org.manage',
    update: 'org.manage',
    delete: 'org.manage',
    publish: 'org.manage',
    archive: 'org.manage',
    export: 'org.manage',
    share: 'org.manage',
    admin: 'org.manage',
  },
  workspace: {
    read: 'org.read',
    create: 'org.manage',
    update: 'org.manage',
    delete: 'org.manage',
    publish: 'org.manage',
    archive: 'org.manage',
    export: 'org.read',
    share: 'org.manage',
    admin: 'org.manage',
  },
  member: {
    read: 'members.read',
    create: 'members.invite',
    update: 'members.invite',
    delete: 'members.invite',
    publish: 'members.invite',
    archive: 'members.invite',
    export: 'members.read',
    share: 'members.invite',
    admin: 'roles.manage',
  },
  role: {
    read: 'members.read',
    create: 'roles.manage',
    update: 'roles.manage',
    delete: 'roles.manage',
    publish: 'roles.manage',
    archive: 'roles.manage',
    export: 'roles.manage',
    share: 'roles.manage',
    admin: 'roles.manage',
  },
  event: {
    read: 'events.read',
    create: 'events.write',
    update: 'events.write',
    delete: 'events.write',
    publish: 'events.publish',
    archive: 'events.write',
    export: 'events.read',
    share: 'events.publish',
    admin: 'org.manage',
  },
  form: {
    read: 'forms.read',
    create: 'forms.write',
    update: 'forms.write',
    delete: 'forms.write',
    publish: 'forms.write',
    archive: 'forms.write',
    export: 'forms.read',
    share: 'forms.write',
    admin: 'org.manage',
  },
  submission: {
    read: 'submissions.read',
    create: 'forms.write',
    update: 'forms.write',
    delete: 'forms.write',
    publish: 'forms.write',
    archive: 'forms.write',
    export: 'submissions.export',
    share: 'submissions.read',
    admin: 'submissions.unmask_pii',
  },
  survey: {
    read: 'forms.read',
    create: 'forms.write',
    update: 'forms.write',
    delete: 'forms.write',
    publish: 'forms.write',
    archive: 'forms.write',
    export: 'submissions.export',
    share: 'forms.write',
    admin: 'org.manage',
  },
  ticket: {
    read: 'events.read',
    create: 'tickets.manage',
    update: 'tickets.manage',
    delete: 'tickets.manage',
    publish: 'tickets.manage',
    archive: 'tickets.manage',
    export: 'orders.read',
    share: 'tickets.manage',
    admin: 'tickets.manage',
  },
  order: {
    read: 'orders.read',
    create: 'tickets.manage',
    update: 'orders.refund',
    delete: 'orders.refund',
    publish: 'orders.read',
    archive: 'orders.refund',
    export: 'orders.read',
    share: 'orders.read',
    admin: 'orders.refund',
  },
  attendee: {
    read: 'events.read',
    create: 'attendees.checkin',
    update: 'attendees.checkin',
    delete: 'events.write',
    publish: 'events.write',
    archive: 'events.write',
    export: 'submissions.export',
    share: 'events.read',
    admin: 'events.write',
  },
  workflow: {
    read: 'workflows.manage',
    create: 'workflows.manage',
    update: 'workflows.manage',
    delete: 'workflows.manage',
    publish: 'workflows.manage',
    archive: 'workflows.manage',
    export: 'workflows.manage',
    share: 'workflows.manage',
    admin: 'workflows.manage',
  },
  document: {
    read: 'docs.manage',
    create: 'docs.manage',
    update: 'docs.manage',
    delete: 'docs.manage',
    publish: 'docs.manage',
    archive: 'docs.manage',
    export: 'docs.manage',
    share: 'docs.manage',
    admin: 'docs.manage',
  },
  crm: {
    read: 'crm.read',
    create: 'crm.write',
    update: 'crm.write',
    delete: 'crm.write',
    publish: 'crm.write',
    archive: 'crm.write',
    export: 'crm.read',
    share: 'crm.write',
    admin: 'crm.write',
  },
  integration: {
    read: 'integrations.manage',
    create: 'integrations.manage',
    update: 'integrations.manage',
    delete: 'integrations.manage',
    publish: 'integrations.manage',
    archive: 'integrations.manage',
    export: 'integrations.manage',
    share: 'integrations.manage',
    admin: 'integrations.manage',
  },
  ai: {
    read: 'ai.use',
    create: 'ai.use',
    update: 'ai.admin',
    delete: 'ai.admin',
    publish: 'ai.admin',
    archive: 'ai.admin',
    export: 'ai.admin',
    share: 'ai.admin',
    admin: 'ai.admin',
  },
  analytics: {
    read: 'analytics.read',
    create: 'analytics.read',
    update: 'analytics.read',
    delete: 'org.manage',
    publish: 'analytics.read',
    archive: 'org.manage',
    export: 'analytics.read',
    share: 'analytics.read',
    admin: 'org.manage',
  },
  billing: {
    read: 'billing.manage',
    create: 'billing.manage',
    update: 'billing.manage',
    delete: 'billing.manage',
    publish: 'billing.manage',
    archive: 'billing.manage',
    export: 'billing.manage',
    share: 'billing.manage',
    admin: 'billing.manage',
  },
  notification: {
    read: 'crm.read',
    create: 'crm.write',
    update: 'crm.write',
    delete: 'crm.write',
    publish: 'crm.write',
    archive: 'crm.write',
    export: 'crm.read',
    share: 'crm.write',
    admin: 'org.manage',
  },
  audit: {
    read: 'audit.read',
    create: 'audit.read',
    update: 'audit.read',
    delete: 'audit.read',
    publish: 'audit.read',
    archive: 'audit.read',
    export: 'audit.read',
    share: 'audit.read',
    admin: 'audit.read',
  },
});

export function getRequiredPermissionForPolicy(
  domain: ResourceDomain,
  action: ResourceAction
): string {
  return RESOURCE_POLICY_MATRIX[domain][action];
}

/**
 * Pure policy evaluator separating resource authorization from authentication
 * and tenant resolution.
 */
export function evaluateResourcePolicy(
  ctx: TrustedTenantContext,
  request: ResourcePolicyRequest
): AuthorizationDecision {
  const requiredPermission = getRequiredPermissionForPolicy(request.domain, request.action);

  // 1. Strict tenant ownership check when targeting an existing resource
  if (
    request.resourceTenantId !== undefined &&
    request.resourceTenantId !== ctx.tenantId
  ) {
    return {
      allowed: false,
      requiredPermission,
      reason: 'CROSS_TENANT_RESOURCE',
      httpStatus: 404,
    };
  }

  // 2. Workspace scope check when request is pinned to a specific workspace
  if (
    ctx.workspaceId !== undefined &&
    request.resourceWorkspaceId !== undefined &&
    request.resourceWorkspaceId !== ctx.workspaceId
  ) {
    return {
      allowed: false,
      requiredPermission,
      reason: 'CROSS_WORKSPACE_RESOURCE',
      httpStatus: 404,
    };
  }

  // 3. Membership permission evaluation
  if (!ctx.permissions.has(requiredPermission)) {
    return {
      allowed: false,
      requiredPermission,
      reason: 'MISSING_PERMISSION',
      httpStatus: 403,
    };
  }

  return {
    allowed: true,
    requiredPermission,
  };
}

/**
 * Enforces a resource policy and throws a non-disclosing RFC 7807 AppError on denial.
 * - Cross-tenant / cross-workspace resource access -> 404 Not Found
 * - Missing membership permission -> 403 Forbidden
 */
export function authorizeResourceOrThrow(
  ctx: TrustedTenantContext,
  request: ResourcePolicyRequest,
  logger?: Logger
): void {
  const decision = evaluateResourcePolicy(ctx, request);
  if (decision.allowed) {
    return;
  }

  if (decision.reason === 'CROSS_TENANT_RESOURCE' || decision.reason === 'CROSS_WORKSPACE_RESOURCE') {
    logger?.warn(
      {
        event: 'tenancy.policy.cross_tenant_blocked',
        domain: request.domain,
        action: request.action,
        tenantId: ctx.tenantId,
        userId: ctx.userId,
        resourceId: request.resourceId,
        reason: decision.reason,
      },
      'Blocked cross-tenant or cross-workspace resource policy access'
    );
    throw new NotFoundError('The requested resource was not found.');
  }

  logger?.warn(
    {
      event: 'tenancy.policy.permission_denied',
      domain: request.domain,
      action: request.action,
      requiredPermission: decision.requiredPermission,
      tenantId: ctx.tenantId,
      userId: ctx.userId,
    },
    'Blocked tenant resource operation due to missing permission'
  );
  throw new ForbiddenError(
    `You do not have permission to ${request.action} ${request.domain} resources.`
  );
}
