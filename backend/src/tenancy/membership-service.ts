import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import {
  CANONICAL_ROLE_RANKS,
  ORG_AUDIT_ACTIONS,
  VALID_MEMBERSHIP_STATUS_TRANSITIONS,
  type MembershipStatus,
} from './constants.ts';
import { toDbTenantContext, type TrustedTenantContext } from './context.ts';
import {
  buildTenantPageResult,
  normalizeTenantPagination,
  sanitizeTenantSearchQuery,
  type TenantPaginatedResult,
} from './data-access.ts';

export interface OrganizationMemberRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly userId: string;
  readonly email: string;
  readonly fullName: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly status: MembershipStatus;
  readonly invitedByUserId: string | null;
  readonly invitedAt: Date | null;
  readonly joinedAt: Date;
  readonly suspendedAt: Date | null;
  readonly removedAt: Date | null;
  readonly lastActiveAt: Date | null;
  readonly statusReason: string | null;
  readonly updatedAt: Date;
}

interface RawMemberRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  role_id: string;
  role_code: string;
  role_name: string;
  status: string;
  invited_by_user_id: string | null;
  invited_at: Date | null;
  joined_at: Date;
  suspended_at: Date | null;
  removed_at: Date | null;
  last_active_at: Date | null;
  status_reason: string | null;
  updated_at: Date;
}

const ROLE_DEFAULT_PERMISSIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  ORG_OWNER: [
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
    'submissions.export',
    'analytics.read',
    'audit.read',
  ],
  ORG_ADMIN: [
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
    'submissions.export',
    'analytics.read',
    'audit.read',
  ],
  EVENT_MANAGER: [
    'org.read',
    'members.read',
    'events.read',
    'events.write',
    'events.publish',
    'forms.read',
    'forms.write',
    'submissions.read',
    'analytics.read',
  ],
  STAFF: ['org.read', 'members.read', 'events.read', 'forms.read', 'attendees.checkin'],
  VIEWER: ['org.read', 'members.read', 'events.read', 'forms.read'],
});

const ROLE_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  ORG_OWNER: 'Organization Owner',
  ORG_ADMIN: 'Organization Admin',
  EVENT_MANAGER: 'Event Manager',
  FINANCE_MANAGER: 'Finance Manager',
  STAFF: 'Staff',
  VIEWER: 'Viewer',
});

export function getRoleRank(roleCode: string): number {
  return CANONICAL_ROLE_RANKS[roleCode] ?? 20;
}

function mapMemberRow(row: RawMemberRow): OrganizationMemberRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    userId: row.user_id,
    email: String(row.email),
    fullName: row.full_name ?? String(row.email),
    roleId: row.role_id,
    roleCode: row.role_code,
    roleName: row.role_name,
    status: row.status as MembershipStatus,
    invitedByUserId: row.invited_by_user_id,
    invitedAt: row.invited_at ? new Date(row.invited_at) : null,
    joinedAt: new Date(row.joined_at),
    suspendedAt: row.suspended_at ? new Date(row.suspended_at) : null,
    removedAt: row.removed_at ? new Date(row.removed_at) : null,
    lastActiveAt: row.last_active_at ? new Date(row.last_active_at) : null,
    statusReason: row.status_reason,
    updatedAt: new Date(row.updated_at),
  };
}

export interface OrganizationMembershipService {
  listMembers(
    ctx: TrustedTenantContext,
    params: {
      readonly q?: string;
      readonly status?: MembershipStatus;
      readonly cursorId?: string;
      readonly limit?: number;
    }
  ): Promise<TenantPaginatedResult<OrganizationMemberRecord>>;
  getMemberById(
    ctx: TrustedTenantContext,
    membershipId: string
  ): Promise<OrganizationMemberRecord>;
  addMember(
    ctx: TrustedTenantContext,
    input: { readonly email: string; readonly roleCode: string },
    meta: AuthRequestMeta
  ): Promise<OrganizationMemberRecord>;
  updateMemberRole(
    ctx: TrustedTenantContext,
    membershipId: string,
    newRoleCode: string,
    meta: AuthRequestMeta
  ): Promise<OrganizationMemberRecord>;
  suspendMember(
    ctx: TrustedTenantContext,
    membershipId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<OrganizationMemberRecord>;
  reactivateMember(
    ctx: TrustedTenantContext,
    membershipId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<OrganizationMemberRecord>;
  removeMember(
    ctx: TrustedTenantContext,
    membershipId: string,
    reason: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly removed: true; readonly membershipId: string }>;
}

export function createOrganizationMembershipService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): OrganizationMembershipService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Organization membership service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function assertActorCanAssignRole(actorRoleCode: string, targetRoleCode: string): void {
    if (!(targetRoleCode in CANONICAL_ROLE_RANKS)) {
      throw new BadRequestError(`Unsupported organization role: ${targetRoleCode}.`);
    }
    const actorRank = getRoleRank(actorRoleCode);
    const targetRank = getRoleRank(targetRoleCode);
    if (targetRoleCode === 'ORG_OWNER' && actorRoleCode !== 'ORG_OWNER') {
      throw new ForbiddenError('Only an Organization Owner can assign the Owner role.');
    }
    if (targetRank > actorRank) {
      throw new ForbiddenError('You cannot assign a role with higher privileges than your own.');
    }
  }

  function assertActorCanManageTarget(
    ctx: TrustedTenantContext,
    target: OrganizationMemberRecord
  ): void {
    if (target.roleCode === 'ORG_OWNER' && ctx.roleCode !== 'ORG_OWNER') {
      throw new ForbiddenError('Only an Organization Owner can modify or remove another Owner.');
    }
  }

  return {
    async listMembers(ctx, params): Promise<TenantPaginatedResult<OrganizationMemberRecord>> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      const { limit, cursorId } = normalizeTenantPagination({
        limit: params.limit,
        cursorId: params.cursorId,
      });
      const escapedSearch = sanitizeTenantSearchQuery(params.q);
      const likePattern = escapedSearch ? `%${escapedSearch}%` : null;
      const statusFilter = params.status ?? null;
      const fetchLimit = limit + 1;
      const client = prisma.getClient();

      const rows = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const result = await tx.$queryRaw<RawMemberRow[]>`
          SELECT
            m."id", m."tenant_id", m."organization_id", m."user_id",
            u."email_normalized"::text AS "email",
            up."full_name" AS "full_name",
            m."role_id", r."code" AS "role_code", r."name" AS "role_name",
            m."status", m."invited_by_user_id", m."invited_at", m."joined_at",
            m."suspended_at", m."removed_at", m."last_active_at", m."status_reason",
            m."updated_at"
          FROM "org_memberships" m
          JOIN "users" u ON u."id" = m."user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          JOIN "roles" r ON r."id" = m."role_id"
          WHERE m."tenant_id" = ${ctx.tenantId}::uuid
            AND m."organization_id" = ${ctx.organizationId}::uuid
            AND (${statusFilter}::text IS NULL OR m."status" = ${statusFilter})
            AND (${cursorId}::uuid IS NULL OR m."id" > ${cursorId}::uuid)
            AND (
              ${likePattern}::text IS NULL
              OR u."email_normalized"::text ILIKE ${likePattern} ESCAPE '\'
              OR COALESCE(up."full_name", '') ILIKE ${likePattern} ESCAPE '\'
            )
          ORDER BY m."id" ASC
          LIMIT ${fetchLimit}
        `;
        return result.map(mapMemberRow);
      });

      return buildTenantPageResult(ctx, rows, limit);
    },

    async getMemberById(
      ctx: TrustedTenantContext,
      membershipId: string
    ): Promise<OrganizationMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(membershipId)) {
        throw new NotFoundError('Organization member not found.');
      }
      const client = prisma.getClient();
      const member = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawMemberRow[]>`
          SELECT
            m."id", m."tenant_id", m."organization_id", m."user_id",
            u."email_normalized"::text AS "email",
            up."full_name" AS "full_name",
            m."role_id", r."code" AS "role_code", r."name" AS "role_name",
            m."status", m."invited_by_user_id", m."invited_at", m."joined_at",
            m."suspended_at", m."removed_at", m."last_active_at", m."status_reason",
            m."updated_at"
          FROM "org_memberships" m
          JOIN "users" u ON u."id" = m."user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          JOIN "roles" r ON r."id" = m."role_id"
          WHERE m."tenant_id" = ${ctx.tenantId}::uuid
            AND m."organization_id" = ${ctx.organizationId}::uuid
            AND m."id" = ${membershipId}::uuid
          LIMIT 1
        `;
        return rows[0] ? mapMemberRow(rows[0]) : null;
      });

      if (!member) {
        throw new NotFoundError('Organization member not found.');
      }
      return member;
    },

    async addMember(ctx, input, meta): Promise<OrganizationMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'create' }, logger);
      ensureConfigured();
      const normalizedEmail = input.email.trim().toLowerCase();
      assertActorCanAssignRole(ctx.roleCode, input.roleCode);

      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        // Resolve existing platform user by email (single global identity system)
        const users = await tx.$queryRaw<Array<{ id: string; email: string; full_name: string | null }>>`
          SELECT u."id", u."email_normalized"::text AS "email", up."full_name"
          FROM "users" u
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE u."email_normalized" = ${normalizedEmail}::citext
          LIMIT 1
        `;
        const targetUser = users[0];
        if (!targetUser) {
          throw new NotFoundError('No registered user account found for the specified email.');
        }

        // Prevent duplicate membership for the same user & organization
        const existing = await tx.$queryRaw<Array<{ id: string; status: string }>>`
          SELECT "id", "status"
          FROM "org_memberships"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "organization_id" = ${ctx.organizationId}::uuid
            AND "user_id" = ${targetUser.id}::uuid
          LIMIT 1
        `;
        if (existing.length > 0) {
          throw new ConflictError(
            existing[0]!.status === 'ACTIVE'
              ? 'This user is already an active member of this organization.'
              : `A membership record already exists for this user (${existing[0]!.status}). Reactivate it instead.`
          );
        }

        // Resolve or create tenant-scoped role + canonical permissions
        const roleRows = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
          SELECT "id", "code", "name"
          FROM "roles"
          WHERE ("tenant_id" IS NULL OR "tenant_id" = ${ctx.tenantId}::uuid)
            AND "code" = ${input.roleCode}
          ORDER BY "tenant_id" NULLS FIRST
          LIMIT 1
        `;
        let roleId = roleRows[0]?.id;
        const roleName = roleRows[0]?.name ?? ROLE_DISPLAY_NAMES[input.roleCode] ?? input.roleCode;

        if (!roleId) {
          roleId = generateUuidV7();
          await tx.$executeRaw`
            INSERT INTO "roles" ("id", "tenant_id", "code", "name", "scope", "is_system", "mask_pii_default")
            VALUES (${roleId}::uuid, ${ctx.tenantId}::uuid, ${input.roleCode}, ${roleName}, 'TENANT', true, false)
          `;
          const perms = ROLE_DEFAULT_PERMISSIONS[input.roleCode] ?? ['org.read'];
          for (const permKey of perms) {
            await tx.$executeRaw`
              INSERT INTO "permissions" ("key", "domain", "description")
              VALUES (${permKey}, ${permKey.split('.')[0] ?? 'org'}, ${permKey})
              ON CONFLICT ("key") DO NOTHING
            `;
            await tx.$executeRaw`
              INSERT INTO "role_permissions" ("role_id", "permission_key", "tenant_id")
              VALUES (${roleId}::uuid, ${permKey}, ${ctx.tenantId}::uuid)
              ON CONFLICT ("role_id", "permission_key") DO NOTHING
            `;
          }
        }

        const membershipId = generateUuidV7();
        const now = new Date();

        await tx.$executeRaw`
          INSERT INTO "org_memberships" (
            "id", "tenant_id", "organization_id", "user_id", "role_id",
            "status", "invited_by_user_id", "invited_at", "joined_at", "updated_at"
          ) VALUES (
            ${membershipId}::uuid,
            ${ctx.tenantId}::uuid,
            ${ctx.organizationId}::uuid,
            ${targetUser.id}::uuid,
            ${roleId}::uuid,
            'ACTIVE',
            ${ctx.userId}::uuid,
            ${now},
            ${now},
            ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.MEMBER_ADDED},
            'ORG_MEMBERSHIP',
            ${membershipId}::uuid,
            ${JSON.stringify({ userId: targetUser.id, roleCode: input.roleCode, status: 'ACTIVE' })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          id: membershipId,
          tenantId: ctx.tenantId,
          organizationId: ctx.organizationId,
          userId: targetUser.id,
          email: targetUser.email,
          fullName: targetUser.full_name ?? targetUser.email,
          roleId,
          roleCode: input.roleCode,
          roleName,
          status: 'ACTIVE',
          invitedByUserId: ctx.userId,
          invitedAt: now,
          joinedAt: now,
          suspendedAt: null,
          removedAt: null,
          lastActiveAt: null,
          statusReason: null,
          updatedAt: now,
        };
      });
    },

    async updateMemberRole(ctx, membershipId, newRoleCode, meta): Promise<OrganizationMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'admin' }, logger);
      ensureConfigured();
      assertActorCanAssignRole(ctx.roleCode, newRoleCode);

      const existing = await this.getMemberById(ctx, membershipId);
      assertActorCanManageTarget(ctx, existing);

      // Users cannot grant themselves higher privileges
      if (existing.userId === ctx.userId && getRoleRank(newRoleCode) > getRoleRank(ctx.roleCode)) {
        throw new ForbiddenError('You cannot elevate your own organization role.');
      }

      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        // Last active owner protection
        if (existing.roleCode === 'ORG_OWNER' && newRoleCode !== 'ORG_OWNER') {
          const ownerCountRows = await tx.$queryRaw<Array<{ cnt: number }>>`
            SELECT COUNT(*)::int AS "cnt"
            FROM "org_memberships" m
            JOIN "roles" r ON r."id" = m."role_id"
            WHERE m."tenant_id" = ${ctx.tenantId}::uuid
              AND m."organization_id" = ${ctx.organizationId}::uuid
              AND m."status" = 'ACTIVE'
              AND r."code" = 'ORG_OWNER'
          `;
          if (Number(ownerCountRows[0]?.cnt ?? 0) <= 1) {
            throw new ConflictError(
              'Cannot demote the last active Organization Owner. Assign another Owner first.'
            );
          }
        }

        const roleRows = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
          SELECT "id", "code", "name"
          FROM "roles"
          WHERE ("tenant_id" IS NULL OR "tenant_id" = ${ctx.tenantId}::uuid)
            AND "code" = ${newRoleCode}
          ORDER BY "tenant_id" NULLS FIRST
          LIMIT 1
        `;
        let roleId = roleRows[0]?.id;
        const roleName = roleRows[0]?.name ?? ROLE_DISPLAY_NAMES[newRoleCode] ?? newRoleCode;
        if (!roleId) {
          roleId = generateUuidV7();
          await tx.$executeRaw`
            INSERT INTO "roles" ("id", "tenant_id", "code", "name", "scope", "is_system", "mask_pii_default")
            VALUES (${roleId}::uuid, ${ctx.tenantId}::uuid, ${newRoleCode}, ${roleName}, 'TENANT', true, false)
          `;
          const perms = ROLE_DEFAULT_PERMISSIONS[newRoleCode] ?? ['org.read'];
          for (const permKey of perms) {
            await tx.$executeRaw`
              INSERT INTO "permissions" ("key", "domain", "description")
              VALUES (${permKey}, ${permKey.split('.')[0] ?? 'org'}, ${permKey})
              ON CONFLICT ("key") DO NOTHING
            `;
            await tx.$executeRaw`
              INSERT INTO "role_permissions" ("role_id", "permission_key", "tenant_id")
              VALUES (${roleId}::uuid, ${permKey}, ${ctx.tenantId}::uuid)
              ON CONFLICT ("role_id", "permission_key") DO NOTHING
            `;
          }
        }

        const now = new Date();
        await tx.$executeRaw`
          UPDATE "org_memberships"
          SET "role_id" = ${roleId}::uuid, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${membershipId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb",
            "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.MEMBER_ROLE_UPDATED},
            'ORG_MEMBERSHIP',
            ${membershipId}::uuid,
            ${JSON.stringify({ roleCode: existing.roleCode })}::jsonb,
            ${JSON.stringify({ roleCode: newRoleCode })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          ...existing,
          roleId,
          roleCode: newRoleCode,
          roleName,
          updatedAt: now,
        };
      });
    },

    async suspendMember(ctx, membershipId, reason, meta): Promise<OrganizationMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'update' }, logger);
      ensureConfigured();
      const existing = await this.getMemberById(ctx, membershipId);
      assertActorCanManageTarget(ctx, existing);

      const allowed = VALID_MEMBERSHIP_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes('SUSPENDED')) {
        throw new ConflictError(`Cannot suspend membership currently in ${existing.status} status.`);
      }

      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        if (existing.roleCode === 'ORG_OWNER') {
          const ownerCountRows = await tx.$queryRaw<Array<{ cnt: number }>>`
            SELECT COUNT(*)::int AS "cnt"
            FROM "org_memberships" m
            JOIN "roles" r ON r."id" = m."role_id"
            WHERE m."tenant_id" = ${ctx.tenantId}::uuid
              AND m."organization_id" = ${ctx.organizationId}::uuid
              AND m."status" = 'ACTIVE'
              AND r."code" = 'ORG_OWNER'
          `;
          if (Number(ownerCountRows[0]?.cnt ?? 0) <= 1) {
            throw new ConflictError('Cannot suspend the last active Organization Owner.');
          }
        }

        const now = new Date();
        await tx.$executeRaw`
          UPDATE "org_memberships"
          SET "status" = 'SUSPENDED', "suspended_at" = ${now}, "status_reason" = ${reason}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${membershipId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb",
            "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.MEMBER_SUSPENDED},
            'ORG_MEMBERSHIP',
            ${membershipId}::uuid,
            ${JSON.stringify({ status: existing.status })}::jsonb,
            ${JSON.stringify({ status: 'SUSPENDED', reason })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          ...existing,
          status: 'SUSPENDED',
          suspendedAt: now,
          statusReason: reason,
          updatedAt: now,
        };
      });
    },

    async reactivateMember(ctx, membershipId, reason, meta): Promise<OrganizationMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'update' }, logger);
      ensureConfigured();
      const existing = await this.getMemberById(ctx, membershipId);
      assertActorCanManageTarget(ctx, existing);

      const allowed = VALID_MEMBERSHIP_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowed.includes('ACTIVE')) {
        throw new ConflictError(
          `Cannot reactivate membership currently in ${existing.status} status.`
        );
      }

      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const now = new Date();
        await tx.$executeRaw`
          UPDATE "org_memberships"
          SET "status" = 'ACTIVE', "suspended_at" = NULL, "removed_at" = NULL, "status_reason" = ${reason}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${membershipId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb",
            "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.MEMBER_REACTIVATED},
            'ORG_MEMBERSHIP',
            ${membershipId}::uuid,
            ${JSON.stringify({ status: existing.status })}::jsonb,
            ${JSON.stringify({ status: 'ACTIVE', reason })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          ...existing,
          status: 'ACTIVE',
          suspendedAt: null,
          removedAt: null,
          statusReason: reason,
          updatedAt: now,
        };
      });
    },

    async removeMember(ctx, membershipId, reason, meta): Promise<{ readonly removed: true; readonly membershipId: string }> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'delete' }, logger);
      ensureConfigured();
      const existing = await this.getMemberById(ctx, membershipId);
      assertActorCanManageTarget(ctx, existing);

      if (existing.status === 'REMOVED') {
        throw new ConflictError('Member has already been removed from this organization.');
      }

      const client = prisma.getClient();
      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        if (existing.roleCode === 'ORG_OWNER' && existing.status === 'ACTIVE') {
          const ownerCountRows = await tx.$queryRaw<Array<{ cnt: number }>>`
            SELECT COUNT(*)::int AS "cnt"
            FROM "org_memberships" m
            JOIN "roles" r ON r."id" = m."role_id"
            WHERE m."tenant_id" = ${ctx.tenantId}::uuid
              AND m."organization_id" = ${ctx.organizationId}::uuid
              AND m."status" = 'ACTIVE'
              AND r."code" = 'ORG_OWNER'
          `;
          if (Number(ownerCountRows[0]?.cnt ?? 0) <= 1) {
            throw new ConflictError(
              'Cannot remove the last active Organization Owner. Transfer ownership first.'
            );
          }
        }

        const now = new Date();
        // Preserve historical membership record for auditability (never silently DELETE)
        await tx.$executeRaw`
          UPDATE "org_memberships"
          SET "status" = 'REMOVED', "removed_at" = ${now}, "status_reason" = ${reason}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${membershipId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb",
            "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid,
            ${now},
            ${ctx.tenantId}::uuid,
            ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.MEMBER_REMOVED},
            'ORG_MEMBERSHIP',
            ${membershipId}::uuid,
            ${JSON.stringify({ status: existing.status, roleCode: existing.roleCode })}::jsonb,
            ${JSON.stringify({ status: 'REMOVED', reason })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;
      });

      return { removed: true, membershipId };
    },
  };
}
