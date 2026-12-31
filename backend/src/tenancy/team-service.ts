import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import { ORG_AUDIT_ACTIONS } from './constants.ts';
import { normalizeTenantSlug, toDbTenantContext, type TrustedTenantContext } from './context.ts';

export interface OrganizationTeamRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly workspaceId: string | null;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly teamType: string;
  readonly status: 'ACTIVE' | 'ARCHIVED';
  readonly archivedAt: Date | null;
  readonly createdByUserId: string | null;
  readonly memberCount: number;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface TeamMemberRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly teamId: string;
  readonly userId: string;
  readonly email: string;
  readonly fullName: string;
  readonly teamRole: 'LEAD' | 'MEMBER';
  readonly createdAt: Date;
}

interface RawTeamRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  workspace_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  team_type: string;
  status: string;
  archived_at: Date | null;
  created_by_user_id: string | null;
  member_count?: number;
  created_at: Date;
  updated_at: Date;
}

interface RawTeamMemberRow {
  id: string;
  tenant_id: string;
  team_id: string;
  user_id: string;
  email: string;
  full_name: string | null;
  team_role: string;
  created_at: Date;
}

function mapTeamRow(row: RawTeamRow): OrganizationTeamRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    workspaceId: row.workspace_id,
    slug: String(row.slug),
    name: row.name,
    description: row.description,
    teamType: row.team_type,
    status: row.status === 'ARCHIVED' ? 'ARCHIVED' : 'ACTIVE',
    archivedAt: row.archived_at ? new Date(row.archived_at) : null,
    createdByUserId: row.created_by_user_id,
    memberCount: Number(row.member_count ?? 0),
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export interface OrganizationTeamService {
  listTeams(
    ctx: TrustedTenantContext,
    params?: { readonly includeArchived?: boolean }
  ): Promise<readonly OrganizationTeamRecord[]>;
  getTeamById(ctx: TrustedTenantContext, teamId: string): Promise<OrganizationTeamRecord>;
  createTeam(
    ctx: TrustedTenantContext,
    input: {
      readonly name: string;
      readonly slug?: string;
      readonly description?: string | null;
      readonly teamType?: string;
    },
    meta: AuthRequestMeta
  ): Promise<OrganizationTeamRecord>;
  updateTeam(
    ctx: TrustedTenantContext,
    teamId: string,
    patch: {
      readonly name?: string;
      readonly description?: string | null;
      readonly teamType?: string;
    },
    meta: AuthRequestMeta
  ): Promise<OrganizationTeamRecord>;
  archiveTeam(
    ctx: TrustedTenantContext,
    teamId: string,
    meta: AuthRequestMeta
  ): Promise<OrganizationTeamRecord>;
  restoreTeam(
    ctx: TrustedTenantContext,
    teamId: string,
    meta: AuthRequestMeta
  ): Promise<OrganizationTeamRecord>;
  deleteTeam(
    ctx: TrustedTenantContext,
    teamId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly deleted: true; readonly teamId: string }>;
  listTeamMembers(ctx: TrustedTenantContext, teamId: string): Promise<readonly TeamMemberRecord[]>;
  listTeamsForMember(
    ctx: TrustedTenantContext,
    userId: string
  ): Promise<readonly OrganizationTeamRecord[]>;
  addTeamMember(
    ctx: TrustedTenantContext,
    teamId: string,
    input: { readonly userId: string; readonly teamRole?: 'LEAD' | 'MEMBER' },
    meta: AuthRequestMeta
  ): Promise<TeamMemberRecord>;
  updateTeamMemberRole(
    ctx: TrustedTenantContext,
    teamId: string,
    userId: string,
    teamRole: 'LEAD' | 'MEMBER',
    meta: AuthRequestMeta
  ): Promise<TeamMemberRecord>;
  removeTeamMember(
    ctx: TrustedTenantContext,
    teamId: string,
    userId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly removed: true; readonly teamId: string; readonly userId: string }>;
}

export function createOrganizationTeamService(params: {
  prisma: PrismaDatabaseClient;
  logger: Logger;
}): OrganizationTeamService {
  const { prisma, logger } = params;

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Team service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  return {
    async listTeams(ctx, opts): Promise<readonly OrganizationTeamRecord[]> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      const includeArchived = Boolean(opts?.includeArchived);
      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawTeamRow[]>`
          SELECT
            t."id", t."tenant_id", t."organization_id", t."workspace_id",
            t."slug"::text AS "slug", t."name", t."description", t."team_type",
            t."status", t."archived_at", t."created_by_user_id",
            t."created_at", t."updated_at",
            (SELECT COUNT(*)::int FROM "team_memberships" tm WHERE tm."team_id" = t."id") AS "member_count"
          FROM "teams" t
          WHERE t."tenant_id" = ${ctx.tenantId}::uuid
            AND t."organization_id" = ${ctx.organizationId}::uuid
            AND (${includeArchived}::boolean = true OR t."status" != 'ARCHIVED')
          ORDER BY t."created_at" ASC
        `;
        return rows.map(mapTeamRow);
      });
    },

    async getTeamById(ctx, teamId): Promise<OrganizationTeamRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(teamId)) {
        throw new NotFoundError('Team not found.');
      }
      const client = prisma.getClient();
      const team = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawTeamRow[]>`
          SELECT
            t."id", t."tenant_id", t."organization_id", t."workspace_id",
            t."slug"::text AS "slug", t."name", t."description", t."team_type",
            t."status", t."archived_at", t."created_by_user_id",
            t."created_at", t."updated_at",
            (SELECT COUNT(*)::int FROM "team_memberships" tm WHERE tm."team_id" = t."id") AS "member_count"
          FROM "teams" t
          WHERE t."tenant_id" = ${ctx.tenantId}::uuid
            AND t."organization_id" = ${ctx.organizationId}::uuid
            AND t."id" = ${teamId}::uuid
          LIMIT 1
        `;
        return rows[0] ? mapTeamRow(rows[0]) : null;
      });
      if (!team) {
        throw new NotFoundError('Team not found.');
      }
      return team;
    },

    async createTeam(ctx, input, meta): Promise<OrganizationTeamRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      ensureConfigured();
      const cleanName = input.name.trim();
      const slug = normalizeTenantSlug(input.slug?.trim() || cleanName);
      if (slug.length < 2 || slug.length > 63 || !/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) {
        throw new ValidationError([
          {
            field: 'slug',
            rule: 'INVALID_SLUG',
            message: 'Team slug must be 2–63 lowercase alphanumeric characters or hyphens.',
          },
        ]);
      }

      const teamId = generateUuidV7();
      const now = new Date();
      const teamType = (input.teamType?.trim() || 'OPERATIONS').toUpperCase().slice(0, 32);
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          INSERT INTO "teams" (
            "id", "tenant_id", "organization_id", "slug", "name", "description",
            "team_type", "status", "created_by_user_id", "created_at", "updated_at"
          ) VALUES (
            ${teamId}::uuid,
            ${ctx.tenantId}::uuid,
            ${ctx.organizationId}::uuid,
            ${slug}::citext,
            ${cleanName},
            ${input.description?.trim() ?? null},
            ${teamType},
            'ACTIVE',
            ${ctx.userId}::uuid,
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
            ${ORG_AUDIT_ACTIONS.TEAM_CREATED},
            'TEAM',
            ${teamId}::uuid,
            ${JSON.stringify({ id: teamId, slug, name: cleanName, teamType })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          id: teamId,
          tenantId: ctx.tenantId,
          organizationId: ctx.organizationId,
          workspaceId: null,
          slug,
          name: cleanName,
          description: input.description?.trim() ?? null,
          teamType,
          status: 'ACTIVE',
          archivedAt: null,
          createdByUserId: ctx.userId,
          memberCount: 0,
          createdAt: now,
          updatedAt: now,
        };
      });
    },

    async updateTeam(ctx, teamId, patch, meta): Promise<OrganizationTeamRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      const existing = await this.getTeamById(ctx, teamId);
      const nextName = patch.name?.trim() ?? existing.name;
      const nextDesc = patch.description !== undefined ? patch.description : existing.description;
      const nextType = patch.teamType?.trim().toUpperCase().slice(0, 32) ?? existing.teamType;
      const now = new Date();
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "teams"
          SET "name" = ${nextName}, "description" = ${nextDesc}, "team_type" = ${nextType}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${teamId}::uuid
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
            ${ORG_AUDIT_ACTIONS.TEAM_UPDATED},
            'TEAM',
            ${teamId}::uuid,
            ${JSON.stringify({ name: existing.name, description: existing.description })}::jsonb,
            ${JSON.stringify({ name: nextName, description: nextDesc })}::jsonb,
            ${hashIdentifier(meta.ip)},
            ${meta.userAgent ? meta.userAgent.slice(0, 512) : null},
            ${meta.correlationId ?? null}
          )
        `;

        return {
          ...existing,
          name: nextName,
          description: nextDesc,
          teamType: nextType,
          updatedAt: now,
        };
      });
    },

    async archiveTeam(ctx, teamId, meta): Promise<OrganizationTeamRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'archive' }, logger);
      const existing = await this.getTeamById(ctx, teamId);
      if (existing.status === 'ARCHIVED') {
        throw new ConflictError('Team is already archived.');
      }
      const now = new Date();
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "teams"
          SET "status" = 'ARCHIVED', "archived_at" = ${now}, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${teamId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_ARCHIVED}, 'TEAM', ${teamId}::uuid,
            ${JSON.stringify({ status: 'ARCHIVED' })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { ...existing, status: 'ARCHIVED', archivedAt: now, updatedAt: now };
      });
    },

    async restoreTeam(ctx, teamId, meta): Promise<OrganizationTeamRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'update' }, logger);
      const existing = await this.getTeamById(ctx, teamId);
      if (existing.status !== 'ARCHIVED') {
        throw new ConflictError('Only archived teams can be restored.');
      }
      const now = new Date();
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          UPDATE "teams"
          SET "status" = 'ACTIVE', "archived_at" = NULL, "updated_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${teamId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_RESTORED}, 'TEAM', ${teamId}::uuid,
            ${JSON.stringify({ status: 'ACTIVE' })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
        return { ...existing, status: 'ACTIVE', archivedAt: null, updatedAt: now };
      });
    },

    async deleteTeam(ctx, teamId, meta): Promise<{ readonly deleted: true; readonly teamId: string }> {
      authorizeResourceOrThrow(ctx, { domain: 'organization', action: 'delete' }, logger);
      const existing = await this.getTeamById(ctx, teamId);
      if (existing.status !== 'ARCHIVED') {
        throw new ConflictError('Archive a team before permanently deleting it.');
      }
      const now = new Date();
      const client = prisma.getClient();

      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        await tx.$executeRaw`
          DELETE FROM "teams"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${teamId}::uuid
        `;
        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "before_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_DELETED}, 'TEAM', ${teamId}::uuid,
            ${JSON.stringify({ name: existing.name, slug: existing.slug })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });
      return { deleted: true, teamId };
    },

    async listTeamMembers(ctx, teamId): Promise<readonly TeamMemberRecord[]> {
      await this.getTeamById(ctx, teamId);
      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawTeamMemberRow[]>`
          SELECT
            tm."id", tm."tenant_id", tm."team_id", tm."user_id",
            u."email_normalized"::text AS "email",
            up."full_name",
            tm."team_role", tm."created_at"
          FROM "team_memberships" tm
          JOIN "users" u ON u."id" = tm."user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE tm."tenant_id" = ${ctx.tenantId}::uuid
            AND tm."team_id" = ${teamId}::uuid
          ORDER BY tm."created_at" ASC
        `;
        return rows.map((r) => ({
          id: r.id,
          tenantId: r.tenant_id,
          teamId: r.team_id,
          userId: r.user_id,
          email: r.email,
          fullName: r.full_name ?? r.email,
          teamRole: r.team_role === 'LEAD' ? 'LEAD' : 'MEMBER',
          createdAt: new Date(r.created_at),
        }));
      });
    },

    async listTeamsForMember(ctx, userId): Promise<readonly OrganizationTeamRecord[]> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(userId)) return [];
      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawTeamRow[]>`
          SELECT
            t."id", t."tenant_id", t."organization_id", t."workspace_id",
            t."slug"::text AS "slug", t."name", t."description", t."team_type",
            t."status", t."archived_at", t."created_by_user_id",
            t."created_at", t."updated_at",
            (SELECT COUNT(*)::int FROM "team_memberships" tm2 WHERE tm2."team_id" = t."id") AS "member_count"
          FROM "teams" t
          JOIN "team_memberships" tm ON tm."tenant_id" = t."tenant_id" AND tm."team_id" = t."id"
          WHERE t."tenant_id" = ${ctx.tenantId}::uuid
            AND tm."user_id" = ${userId}::uuid
            AND t."status" != 'ARCHIVED'
          ORDER BY t."name" ASC
        `;
        return rows.map(mapTeamRow);
      });
    },

    async addTeamMember(ctx, teamId, input, meta): Promise<TeamMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'update' }, logger);
      const team = await this.getTeamById(ctx, teamId);
      if (team.status === 'ARCHIVED') {
        throw new ConflictError('Cannot add members to an archived team.');
      }
      if (!isValidEntityUuid(input.userId)) {
        throw new NotFoundError('Target organization member not found.');
      }
      const teamRole = input.teamRole === 'LEAD' ? 'LEAD' : 'MEMBER';
      const now = new Date();
      const id = generateUuidV7();
      const client = prisma.getClient();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        // CRITICAL: User MUST already be an ACTIVE member of this exact organization
        const orgMemberRows = await tx.$queryRaw<
          Array<{ user_id: string; email: string; full_name: string | null }>
        >`
          SELECT m."user_id", u."email_normalized"::text AS "email", up."full_name"
          FROM "org_memberships" m
          JOIN "users" u ON u."id" = m."user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE m."tenant_id" = ${ctx.tenantId}::uuid
            AND m."organization_id" = ${ctx.organizationId}::uuid
            AND m."user_id" = ${input.userId}::uuid
            AND m."status" = 'ACTIVE'
          LIMIT 1
        `;
        const orgMember = orgMemberRows[0];
        if (!orgMember) {
          throw new ConflictError(
            'User must be an active member of this organization before being assigned to a team.'
          );
        }

        await tx.$executeRaw`
          INSERT INTO "team_memberships" ("id", "tenant_id", "team_id", "user_id", "team_role", "created_at")
          VALUES (${id}::uuid, ${ctx.tenantId}::uuid, ${teamId}::uuid, ${input.userId}::uuid, ${teamRole}, ${now})
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_MEMBER_ADDED}, 'TEAM_MEMBERSHIP', ${id}::uuid,
            ${JSON.stringify({ teamId, userId: input.userId, teamRole })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id,
          tenantId: ctx.tenantId,
          teamId,
          userId: input.userId,
          email: orgMember.email,
          fullName: orgMember.full_name ?? orgMember.email,
          teamRole,
          createdAt: now,
        };
      });
    },

    async updateTeamMemberRole(ctx, teamId, userId, teamRole, meta): Promise<TeamMemberRecord> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'update' }, logger);
      await this.getTeamById(ctx, teamId);
      const client = prisma.getClient();
      const now = new Date();

      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const updated = await tx.$executeRaw`
          UPDATE "team_memberships"
          SET "team_role" = ${teamRole}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "team_id" = ${teamId}::uuid
            AND "user_id" = ${userId}::uuid
        `;
        if (updated === 0) {
          throw new NotFoundError('Team member not found.');
        }

        const rows = await tx.$queryRaw<RawTeamMemberRow[]>`
          SELECT
            tm."id", tm."tenant_id", tm."team_id", tm."user_id",
            u."email_normalized"::text AS "email", up."full_name",
            tm."team_role", tm."created_at"
          FROM "team_memberships" tm
          JOIN "users" u ON u."id" = tm."user_id"
          LEFT JOIN "user_profiles" up ON up."user_id" = u."id"
          WHERE tm."tenant_id" = ${ctx.tenantId}::uuid
            AND tm."team_id" = ${teamId}::uuid
            AND tm."user_id" = ${userId}::uuid
          LIMIT 1
        `;
        const row = rows[0]!;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_MEMBER_UPDATED}, 'TEAM_MEMBERSHIP', ${row.id}::uuid,
            ${JSON.stringify({ teamId, userId, teamRole })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: row.id,
          tenantId: row.tenant_id,
          teamId: row.team_id,
          userId: row.user_id,
          email: row.email,
          fullName: row.full_name ?? row.email,
          teamRole,
          createdAt: new Date(row.created_at),
        };
      });
    },

    async removeTeamMember(ctx, teamId, userId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'update' }, logger);
      await this.getTeamById(ctx, teamId);
      const now = new Date();
      const client = prisma.getClient();

      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const deleted = await tx.$executeRaw`
          DELETE FROM "team_memberships"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "team_id" = ${teamId}::uuid
            AND "user_id" = ${userId}::uuid
        `;
        if (deleted === 0) {
          throw new NotFoundError('Team member not found.');
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.TEAM_MEMBER_REMOVED}, 'TEAM', ${teamId}::uuid,
            ${JSON.stringify({ teamId, userId })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });

      return { removed: true as const, teamId, userId };
    },
  };
}
