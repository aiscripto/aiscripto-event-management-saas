import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import { ORG_AUDIT_ACTIONS } from './constants.ts';
import { normalizeTenantSlug, toDbTenantContext, type TrustedTenantContext } from './context.ts';
import {
  PERMISSION_CATALOG,
  VALID_PERMISSION_KEYS,
  type PermissionDefinition,
} from './rbac-catalog.ts';

export interface OrganizationRoleRecord {
  readonly id: string;
  readonly tenantId: string | null;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly scope: string;
  readonly isSystem: boolean;
  readonly archivedAt: Date | null;
  readonly permissions: readonly string[];
  readonly assignedMemberCount: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

interface RawRoleRow {
  id: string;
  tenant_id: string | null;
  code: string;
  name: string;
  description: string | null;
  scope: string;
  is_system: boolean;
  archived_at: Date | null;
  permissions: string[] | null;
  assigned_member_count: number;
  created_at: Date;
  updated_at: Date;
}

function mapRoleRow(row: RawRoleRow): OrganizationRoleRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    code: row.code,
    name: row.name,
    description: row.description,
    scope: row.scope,
    isSystem: Boolean(row.is_system),
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    assignedMemberCount: Number(row.assigned_member_count ?? 0),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export interface OrganizationRbacService {
  getPermissionCatalog(): readonly PermissionDefinition[];
  getCachedRolePermissions(tenantId: string, roleId: string): ReadonlySet<string> | undefined;
  invalidateRoleCache(tenantId: string, roleId?: string): void;
  listRoles(
    ctx: TrustedTenantContext,
    opts?: { readonly includeArchived?: boolean }
  ): Promise<readonly OrganizationRoleRecord[]>;
  getRoleById(ctx: TrustedTenantContext, roleId: string): Promise<OrganizationRoleRecord>;
  createCustomRole(
    ctx: TrustedTenantContext,
    input: {
      readonly name: string;
      readonly code?: string;
      readonly description?: string | null;
      readonly permissions: readonly string[];
    },
    meta: AuthRequestMeta
  ): Promise<OrganizationRoleRecord>;
  updateCustomRole(
    ctx: TrustedTenantContext,
    roleId: string,
    patch: {
      readonly name?: string;
      readonly description?: string | null;
      readonly permissions?: readonly string[];
    },
    meta: AuthRequestMeta
  ): Promise<OrganizationRoleRecord>;
  archiveCustomRole(
    ctx: TrustedTenantContext,
    roleId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly archived: true; readonly roleId: string }>;
  assignRoleToMembership(
    ctx: TrustedTenantContext,
    roleId: string,
    membershipId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly membershipId: string; readonly roleId: string; readonly roleCode: string }>;
}

export function createOrganizationRbacService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): OrganizationRbacService {
  const { prisma, logger } = params;
  // Tenant-scoped permission cache (`${tenantId}:${roleId}`) invalidated on every role/permission change
  const rolePermissionCache = new Map<string, ReadonlySet<string>>();

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'RBAC service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function cacheKey(tenantId: string, roleId: string): string {
    return `${tenantId}:${roleId}`;
  }

  function validateAndCheckDelegationScope(
    ctx: TrustedTenantContext,
    requestedPermissions: readonly string[]
  ): string[] {
    const unique = Array.from(new Set(requestedPermissions.map((p) => p.trim()).filter(Boolean)));
    const invalid = unique.filter((p) => !VALID_PERMISSION_KEYS.has(p));
    if (invalid.length > 0) {
      throw new ValidationError([
        {
          field: 'permissions',
          rule: 'UNKNOWN_PERMISSION',
          message: `Unknown organization permission(s): ${invalid.join(', ')}.`,
        },
      ]);
    }

    // Anti-escalation: actor cannot grant any permission outside their own authorized delegation scope
    for (const perm of unique) {
      if (!ctx.permissions.has(perm)) {
        logger.warn(
          {
            event: 'rbac.delegation.escalation_blocked',
            tenantId: ctx.tenantId,
            userId: ctx.userId,
            permission: perm,
          },
          'Blocked attempt to delegate permission beyond actor scope'
        );
        throw new ForbiddenError(
          `Privilege escalation blocked: you cannot grant permission '${perm}' because your role does not hold it.`
        );
      }
    }

    return unique;
  }

  return {
    getPermissionCatalog(): readonly PermissionDefinition[] {
      return PERMISSION_CATALOG;
    },

    getCachedRolePermissions(tenantId: string, roleId: string): ReadonlySet<string> | undefined {
      return rolePermissionCache.get(cacheKey(tenantId, roleId));
    },

    invalidateRoleCache(tenantId: string, roleId?: string): void {
      if (roleId) {
        rolePermissionCache.delete(cacheKey(tenantId, roleId));
        return;
      }
      const prefix = `${tenantId}:`;
      for (const k of rolePermissionCache.keys()) {
        if (k.startsWith(prefix)) rolePermissionCache.delete(k);
      }
    },

    async listRoles(ctx, opts): Promise<readonly OrganizationRoleRecord[]> {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'read' }, logger);
      ensureConfigured();
      const includeArchived = Boolean(opts?.includeArchived);
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawRoleRow[]>`
          SELECT
            r."id", r."tenant_id", r."code", r."name", r."description",
            r."scope", r."is_system", r."archived_at", r."created_at", r."updated_at",
            COALESCE(
              (SELECT array_agg(rp."permission_key" ORDER BY rp."permission_key")
               FROM "role_permissions" rp WHERE rp."role_id" = r."id"),
              ARRAY[]::text[]
            ) AS "permissions",
            (SELECT COUNT(*)::int FROM "org_memberships" m
             WHERE m."tenant_id" = ${ctx.tenantId}::uuid
               AND m."role_id" = r."id"
               AND m."status" IN ('ACTIVE', 'SUSPENDED')) AS "assigned_member_count"
          FROM "roles" r
          WHERE (r."tenant_id" IS NULL OR r."tenant_id" = ${ctx.tenantId}::uuid)
            AND (${includeArchived}::boolean = true OR r."archived_at" IS NULL)
          ORDER BY r."is_system" DESC, r."name" ASC
        `;
        const mapped = rows.map(mapRoleRow);
        for (const role of mapped) {
          rolePermissionCache.set(cacheKey(ctx.tenantId, role.id), new Set(role.permissions));
        }
        return mapped;
      });
    },

    async getRoleById(ctx, roleId): Promise<OrganizationRoleRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(roleId)) {
        throw new NotFoundError('Role not found.');
      }
      const client = prisma.getClient();
      const role = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawRoleRow[]>`
          SELECT
            r."id", r."tenant_id", r."code", r."name", r."description",
            r."scope", r."is_system", r."archived_at", r."created_at", r."updated_at",
            COALESCE(
              (SELECT array_agg(rp."permission_key" ORDER BY rp."permission_key")
               FROM "role_permissions" rp WHERE rp."role_id" = r."id"),
              ARRAY[]::text[]
            ) AS "permissions",
            (SELECT COUNT(*)::int FROM "org_memberships" m
             WHERE m."tenant_id" = ${ctx.tenantId}::uuid
               AND m."role_id" = r."id"
               AND m."status" IN ('ACTIVE', 'SUSPENDED')) AS "assigned_member_count"
          FROM "roles" r
          WHERE (r."tenant_id" IS NULL OR r."tenant_id" = ${ctx.tenantId}::uuid)
            AND r."id" = ${roleId}::uuid
          LIMIT 1
        `;
        return rows[0] ? mapRoleRow(rows[0]) : null;
      });

      if (!role) {
        throw new NotFoundError('Role not found.');
      }
      rolePermissionCache.set(cacheKey(ctx.tenantId, role.id), new Set(role.permissions));
      return role;
    },

    async createCustomRole(ctx, input, meta): Promise<OrganizationRoleRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'create' }, logger);
      ensureConfigured();
      const cleanName = input.name.trim();
      const rawCode = input.code?.trim() || `CUSTOM_${normalizeTenantSlug(cleanName).replace(/-/g, '_').toUpperCase()}`;
      const code = rawCode.toUpperCase().replace(/[^A-Z0-9_]/g, '_').slice(0, 64);
      if (code.length < 3 || code === 'ORG_OWNER' || code === 'PLATFORM_ADMIN') {
        throw new ValidationError([
          { field: 'code', rule: 'INVALID_ROLE_CODE', message: 'Role code is invalid or reserved.' },
        ]);
      }

      const validPermissions = validateAndCheckDelegationScope(ctx, input.permissions);
      const roleId = generateUuidV7();
      const now = new Date();
      const client = prisma.getClient();

      const created = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "roles" (
            "id", "tenant_id", "code", "name", "scope", "is_system", "mask_pii_default", "description", "created_at", "updated_at"
          ) VALUES (
            ${roleId}::uuid,
            ${ctx.tenantId}::uuid,
            ${code},
            ${cleanName},
            'ORG',
            false,
            ${!validPermissions.includes('submissions.unmask_pii')},
            ${input.description?.trim() ?? null},
            ${now},
            ${now}
          )
        `;

        for (const permKey of validPermissions) {
          const def = PERMISSION_CATALOG.find((p) => p.key === permKey);
          await tx.$executeRaw`
            INSERT INTO "permissions" ("key", "domain", "description", "is_sensitive", "is_pii_unmask")
            VALUES (${permKey}, ${def?.domain ?? 'org'}, ${def?.description ?? permKey}, ${def?.isSensitive ?? false}, ${def?.isPiiUnmask ?? false})
            ON CONFLICT ("key") DO NOTHING
          `;
          await tx.$executeRaw`
            INSERT INTO "role_permissions" ("role_id", "permission_key", "tenant_id")
            VALUES (${roleId}::uuid, ${permKey}, ${ctx.tenantId}::uuid)
            ON CONFLICT ("role_id", "permission_key") DO NOTHING
          `;
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.ROLE_CREATED}, 'ROLE', ${roleId}::uuid,
            ${JSON.stringify({ code, name: cleanName, permissions: validPermissions })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: roleId,
          tenantId: ctx.tenantId,
          code,
          name: cleanName,
          description: input.description?.trim() ?? null,
          scope: 'ORG',
          isSystem: false,
          archivedAt: null,
          permissions: validPermissions,
          assignedMemberCount: 0,
          createdAt: now,
          updatedAt: now,
        };
      });

      this.invalidateRoleCache(ctx.tenantId, roleId);
      return created;
    },

    async updateCustomRole(ctx, roleId, patch, meta): Promise<OrganizationRoleRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'update' }, logger);
      const existing = await this.getRoleById(ctx, roleId);
      if (existing.isSystem || existing.tenantId === null || existing.code === 'ORG_OWNER') {
        throw new ForbiddenError('Built-in system roles cannot be modified.');
      }
      if (existing.archivedAt) {
        throw new ConflictError('Archived roles cannot be modified.');
      }

      const nextPermissions =
        patch.permissions !== undefined
          ? validateAndCheckDelegationScope(ctx, patch.permissions)
          : [...existing.permissions];
      const nextName = patch.name?.trim() ?? existing.name;
      const nextDesc = patch.description !== undefined ? patch.description : existing.description;
      const now = new Date();
      const client = prisma.getClient();

      const updated = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "roles"
          SET "name" = ${nextName}, "description" = ${nextDesc}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${roleId}::uuid
        `;

        if (patch.permissions !== undefined) {
          await tx.$executeRaw`
            DELETE FROM "role_permissions"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "role_id" = ${roleId}::uuid
          `;
          for (const permKey of nextPermissions) {
            const def = PERMISSION_CATALOG.find((p) => p.key === permKey);
            await tx.$executeRaw`
              INSERT INTO "permissions" ("key", "domain", "description", "is_sensitive", "is_pii_unmask")
              VALUES (${permKey}, ${def?.domain ?? 'org'}, ${def?.description ?? permKey}, ${def?.isSensitive ?? false}, ${def?.isPiiUnmask ?? false})
              ON CONFLICT ("key") DO NOTHING
            `;
            await tx.$executeRaw`
              INSERT INTO "role_permissions" ("role_id", "permission_key", "tenant_id")
              VALUES (${roleId}::uuid, ${permKey}, ${ctx.tenantId}::uuid)
              ON CONFLICT ("role_id", "permission_key") DO NOTHING
            `;
          }
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "after_jsonb",
            "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.ROLE_UPDATED}, 'ROLE', ${roleId}::uuid,
            ${JSON.stringify({ name: existing.name, permissions: existing.permissions })}::jsonb,
            ${JSON.stringify({ name: nextName, permissions: nextPermissions })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          ...existing,
          name: nextName,
          description: nextDesc,
          permissions: nextPermissions,
          updatedAt: now,
        };
      });

      this.invalidateRoleCache(ctx.tenantId, roleId);
      return updated;
    },

    async archiveCustomRole(ctx, roleId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'archive' }, logger);
      const existing = await this.getRoleById(ctx, roleId);
      if (existing.isSystem || existing.tenantId === null) {
        throw new ForbiddenError('Built-in system roles cannot be archived or deleted.');
      }
      if (existing.assignedMemberCount > 0) {
        throw new ConflictError(
          `Cannot archive role '${existing.name}' while it is assigned to ${existing.assignedMemberCount} member(s). Reassign them first.`
        );
      }

      const now = new Date();
      const client = prisma.getClient();
      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "roles"
          SET "archived_at" = ${now}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${roleId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.ROLE_ARCHIVED}, 'ROLE', ${roleId}::uuid,
            ${JSON.stringify({ code: existing.code, name: existing.name })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });

      this.invalidateRoleCache(ctx.tenantId, roleId);
      return { archived: true as const, roleId };
    },

    async assignRoleToMembership(ctx, roleId, membershipId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'role', action: 'admin' }, logger);
      if (!isValidEntityUuid(membershipId)) {
        throw new NotFoundError('Organization membership not found.');
      }

      const targetRole = await this.getRoleById(ctx, roleId);
      if (targetRole.archivedAt) {
        throw new ConflictError('Cannot assign an archived role.');
      }
      if (targetRole.code === 'ORG_OWNER' && ctx.roleCode !== 'ORG_OWNER') {
        throw new ForbiddenError('Only an Organization Owner can assign the Owner role.');
      }
      // Delegation check: actor must possess every permission granted by targetRole
      validateAndCheckDelegationScope(ctx, targetRole.permissions);

      const now = new Date();
      const client = prisma.getClient();
      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const memRows = await tx.$queryRaw<
          Array<{ id: string; user_id: string; current_role_code: string; status: string }>
        >`
          SELECT m."id", m."user_id", r."code" AS "current_role_code", m."status"
          FROM "org_memberships" m
          JOIN "roles" r ON r."id" = m."role_id"
          WHERE m."tenant_id" = ${ctx.tenantId}::uuid
            AND m."organization_id" = ${ctx.organizationId}::uuid
            AND m."id" = ${membershipId}::uuid
          LIMIT 1
        `;
        const mem = memRows[0];
        if (!mem) {
          throw new NotFoundError('Organization membership not found.');
        }
        if (mem.current_role_code === 'ORG_OWNER' && ctx.roleCode !== 'ORG_OWNER') {
          throw new ForbiddenError('Only an Organization Owner can modify another Owner.');
        }
        if (mem.current_role_code === 'ORG_OWNER' && targetRole.code !== 'ORG_OWNER') {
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
            throw new ConflictError('Cannot demote the last active Organization Owner.');
          }
        }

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
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.ROLE_ASSIGNED}, 'ORG_MEMBERSHIP', ${membershipId}::uuid,
            ${JSON.stringify({ roleCode: mem.current_role_code })}::jsonb,
            ${JSON.stringify({ roleId, roleCode: targetRole.code })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });

      this.invalidateRoleCache(ctx.tenantId, roleId);
      return { membershipId, roleId, roleCode: targetRole.code };
    },
  };
}
