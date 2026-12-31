import crypto from 'node:crypto';
import type { Logger } from 'pino';
import { hashIdentifier } from '../auth/password.ts';
import type { AuthenticatedContext, AuthRequestMeta } from '../auth/service.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { withTenantContext } from '../database/tenant-context.ts';
import { generateUuidV7, isValidEntityUuid } from '../database/uuid.ts';
import { renderOrganizationInvitationEmail, type EmailService } from '../email/index.ts';
import {
  AccountSuspendedError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
} from '../errors/app-error.ts';
import { authorizeResourceOrThrow } from './authorization.ts';
import {
  CANONICAL_ROLE_RANKS,
  ORG_AUDIT_ACTIONS,
  TENANT_OPERATIONAL_STATUSES,
  type TenantStatus,
} from './constants.ts';
import { toDbTenantContext, type TrustedTenantContext } from './context.ts';
import { getRoleRank } from './membership-service.ts';

export interface OrganizationInvitationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly email: string;
  readonly roleId: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly teamIds: readonly string[];
  readonly status: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'DECLINED' | 'EXPIRED';
  readonly invitedByUserId: string | null;
  readonly expiresAt: Date;
  readonly acceptedAt: Date | null;
  readonly revokedAt: Date | null;
  readonly declinedAt: Date | null;
  readonly resentAt: Date | null;
  readonly createdAt: Date;
}

export interface InvitationPreview {
  readonly invitationId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly roleCode: string;
  readonly roleName: string;
  readonly maskedEmail: string;
  readonly status: string;
  readonly expired: boolean;
  readonly organizationActive: boolean;
  readonly expiresAt: Date;
}

interface RawInvitationRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  email_normalized: string;
  role_id: string;
  role_code: string;
  role_name: string;
  team_ids: string[] | null;
  status: string;
  invited_by_user_id: string | null;
  expires_at: Date;
  accepted_at: Date | null;
  revoked_at: Date | null;
  declined_at: Date | null;
  resent_at: Date | null;
  created_at: Date;
}

interface RawLookupInvitationRow {
  invitation_id: string;
  tenant_id: string;
  tenant_status: string;
  organization_id: string;
  organization_slug: string;
  organization_name: string;
  email_normalized: string;
  role_id: string;
  role_code: string;
  role_name: string;
  team_ids: string[] | null;
  status: string;
  expires_at: Date;
  accepted_at: Date | null;
  revoked_at: Date | null;
  declined_at: Date | null;
  created_at: Date;
}

const INVITE_TTL_DAYS = 7;
const INVITE_TTL_MS = INVITE_TTL_DAYS * 24 * 60 * 60 * 1000;
const INVITE_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const INVITE_RATE_LIMIT_MAX = 20;

const ROLE_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  ORG_OWNER: 'Organization Owner',
  ORG_ADMIN: 'Organization Admin',
  EVENT_MANAGER: 'Event Manager',
  FINANCE_MANAGER: 'Finance Manager',
  STAFF: 'Staff',
  VIEWER: 'Viewer',
});

const ROLE_DEFAULT_PERMISSIONS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  ORG_OWNER: ['org.read', 'org.manage', 'members.read', 'members.invite', 'roles.manage'],
  ORG_ADMIN: ['org.read', 'org.manage', 'members.read', 'members.invite', 'roles.manage'],
  EVENT_MANAGER: ['org.read', 'members.read', 'events.read', 'events.write', 'events.publish'],
  FINANCE_MANAGER: ['org.read', 'members.read', 'orders.read', 'analytics.read'],
  STAFF: ['org.read', 'members.read', 'events.read', 'attendees.checkin'],
  VIEWER: ['org.read', 'members.read', 'events.read'],
});

export function hashInvitationToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateInvitationToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  return { rawToken, tokenHash: hashInvitationToken(rawToken) };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.length <= 2 ? local[0] ?? '*' : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function mapInvitationRow(row: RawInvitationRow): OrganizationInvitationRecord {
  const expiresAt = new Date(row.expires_at);
  const rawStatus = row.status as OrganizationInvitationRecord['status'];
  const effectiveStatus =
    rawStatus === 'PENDING' && expiresAt.getTime() <= Date.now() ? 'EXPIRED' : rawStatus;

  return {
    id: row.id,
    tenantId: row.tenant_id,
    organizationId: row.organization_id,
    email: String(row.email_normalized),
    roleId: row.role_id,
    roleCode: row.role_code,
    roleName: row.role_name,
    teamIds: Array.isArray(row.team_ids) ? row.team_ids : [],
    status: effectiveStatus,
    invitedByUserId: row.invited_by_user_id,
    expiresAt,
    acceptedAt: row.accepted_at ? new Date(row.accepted_at) : null,
    revokedAt: row.revoked_at ? new Date(row.revoked_at) : null,
    declinedAt: row.declined_at ? new Date(row.declined_at) : null,
    resentAt: row.resent_at ? new Date(row.resent_at) : null,
    createdAt: new Date(row.created_at),
  };
}

export interface OrganizationInvitationService {
  listInvitations(
    ctx: TrustedTenantContext,
    params?: { readonly status?: string }
  ): Promise<readonly OrganizationInvitationRecord[]>;
  createInvitation(
    ctx: TrustedTenantContext,
    input: { readonly email: string; readonly roleCode: string; readonly teamIds?: readonly string[] },
    meta: AuthRequestMeta
  ): Promise<{
    readonly invitation: OrganizationInvitationRecord;
    readonly emailDelivered: boolean;
    readonly emailProvider: string;
  }>;
  resendInvitation(
    ctx: TrustedTenantContext,
    invitationId: string,
    meta: AuthRequestMeta
  ): Promise<{
    readonly invitation: OrganizationInvitationRecord;
    readonly emailDelivered: boolean;
    readonly emailProvider: string;
  }>;
  revokeInvitation(
    ctx: TrustedTenantContext,
    invitationId: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly revoked: true; readonly invitationId: string }>;
  previewInvitation(rawToken: string): Promise<InvitationPreview>;
  acceptInvitation(
    auth: AuthenticatedContext,
    rawToken: string,
    meta: AuthRequestMeta
  ): Promise<{
    readonly accepted: true;
    readonly tenantId: string;
    readonly organizationId: string;
    readonly membershipId: string;
    readonly roleCode: string;
  }>;
  declineInvitation(
    auth: AuthenticatedContext,
    rawToken: string,
    meta: AuthRequestMeta
  ): Promise<{ readonly declined: true; readonly invitationId: string }>;
}

export function createOrganizationInvitationService(params: {
  prisma: PrismaDatabaseClient;
  emailService?: EmailService;
  appUrl: string;
  logger: Logger;
}): OrganizationInvitationService {
  const { prisma, emailService, appUrl, logger } = params;
  const rateBuckets = new Map<string, number[]>();

  function ensureConfigured(): void {
    if (!prisma.configured) {
      throw new ServiceUnavailableError(
        'Invitation service is unavailable because PostgreSQL is not configured.',
        30
      );
    }
  }

  function enforceRateLimit(tenantId: string, actorUserId: string): void {
    const key = `${tenantId}:${actorUserId}`;
    const now = Date.now();
    const cutoff = now - INVITE_RATE_LIMIT_WINDOW_MS;
    const recent = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (recent.length >= INVITE_RATE_LIMIT_MAX) {
      throw new RateLimitError(
        60,
        'Too many invitation requests. Please wait before sending more invitations.'
      );
    }
    recent.push(now);
    rateBuckets.set(key, recent);
  }

  function assertActorCanAssignRole(actorRoleCode: string, targetRoleCode: string): void {
    if (!(targetRoleCode in CANONICAL_ROLE_RANKS)) {
      throw new BadRequestError(`Unsupported invitation role: ${targetRoleCode}.`);
    }
    if (targetRoleCode === 'ORG_OWNER' && actorRoleCode !== 'ORG_OWNER') {
      throw new ForbiddenError('Only an Organization Owner can invite another Owner.');
    }
    if (getRoleRank(targetRoleCode) > getRoleRank(actorRoleCode)) {
      throw new ForbiddenError(
        'You cannot invite a member with higher privileges than your own role.'
      );
    }
  }

  async function sendInviteEmail(params: {
    to: string;
    organizationName: string;
    roleName: string;
    rawToken: string;
    correlationId?: string;
  }): Promise<{ delivered: boolean; provider: string }> {
    if (!emailService) {
      return { delivered: false, provider: 'unconfigured' };
    }
    const baseUrl = appUrl.replace(/\/+$/, '');
    const inviteUrl = `${baseUrl}/invitations/accept?token=${encodeURIComponent(params.rawToken)}`;
    const rendered = renderOrganizationInvitationEmail({
      organizationName: params.organizationName,
      roleName: params.roleName,
      inviteUrl,
      expiresInDays: INVITE_TTL_DAYS,
    });
    const result = await emailService.sendWithRetry({
      to: params.to,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: rendered.templateName,
      correlationId: params.correlationId,
    });
    return { delivered: result.delivered, provider: result.provider };
  }

  async function lookupByRawToken(rawToken: string): Promise<RawLookupInvitationRow | null> {
    ensureConfigured();
    const clean = rawToken.trim();
    if (clean.length < 16 || clean.length > 256) return null;
    const tokenHash = hashInvitationToken(clean);
    const client = prisma.getClient();
    const rows = await client.$queryRaw<RawLookupInvitationRow[]>`
      SELECT * FROM public.fn_lookup_invitation_by_token_hash(${tokenHash})
    `;
    return rows[0] ?? null;
  }

  return {
    async listInvitations(ctx, opts): Promise<readonly OrganizationInvitationRecord[]> {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'read' }, logger);
      ensureConfigured();
      const statusFilter = opts?.status?.toUpperCase() || null;
      const client = prisma.getClient();
      return withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawInvitationRow[]>`
          SELECT
            i."id", i."tenant_id", i."organization_id",
            i."email_normalized"::text AS "email_normalized",
            i."role_id", r."code" AS "role_code", r."name" AS "role_name",
            i."team_ids", i."status", i."invited_by_user_id",
            i."expires_at", i."accepted_at", i."revoked_at", i."declined_at", i."resent_at",
            i."created_at"
          FROM "invitations" i
          JOIN "roles" r ON r."id" = i."role_id"
          WHERE i."tenant_id" = ${ctx.tenantId}::uuid
            AND i."organization_id" = ${ctx.organizationId}::uuid
            AND (${statusFilter}::text IS NULL OR i."status" = ${statusFilter})
          ORDER BY i."created_at" DESC
          LIMIT 100
        `;
        return rows.map(mapInvitationRow);
      });
    },

    async createInvitation(ctx, input, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'create' }, logger);
      ensureConfigured();
      enforceRateLimit(ctx.tenantId, ctx.userId);
      assertActorCanAssignRole(ctx.roleCode, input.roleCode);

      const normalizedEmail = input.email.trim().toLowerCase();
      const rawTeamIds = input.teamIds ?? [];
      if (rawTeamIds.some((id) => !isValidEntityUuid(id))) {
        throw new BadRequestError('All team IDs must be valid UUIDs.');
      }
      const teamIds = Array.from(new Set(rawTeamIds));
      const { rawToken, tokenHash } = generateInvitationToken();
      const invitationId = generateUuidV7();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
      const client = prisma.getClient();

      const invitation = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        if (teamIds.length > 0) {
          const matchedTeams = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id"
            FROM "teams"
            WHERE "tenant_id" = ${ctx.tenantId}::uuid
              AND "organization_id" = ${ctx.organizationId}::uuid
              AND "id" = ANY(${teamIds}::uuid[])
              AND "status" = 'ACTIVE'
          `;
          if (matchedTeams.length !== teamIds.length) {
            throw new NotFoundError(
              'One or more specified teams do not exist or are not active in this organization.'
            );
          }
        }

        // Check if email already belongs to an active member of this org
        const existingMember = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT m."id"
          FROM "org_memberships" m
          JOIN "users" u ON u."id" = m."user_id"
          WHERE m."tenant_id" = ${ctx.tenantId}::uuid
            AND m."organization_id" = ${ctx.organizationId}::uuid
            AND u."email_normalized" = ${normalizedEmail}::citext
            AND m."status" = 'ACTIVE'
          LIMIT 1
        `;
        if (existingMember.length > 0) {
          throw new ConflictError('This user is already an active member of the organization.');
        }

        // Check for existing active PENDING invitation
        const existingInvite = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT "id"
          FROM "invitations"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "organization_id" = ${ctx.organizationId}::uuid
            AND "email_normalized" = ${normalizedEmail}::citext
            AND "status" = 'PENDING'
            AND "expires_at" > CURRENT_TIMESTAMP
          LIMIT 1
        `;
        if (existingInvite.length > 0) {
          throw new ConflictError(
            'A pending invitation already exists for this email address. Resend or revoke it instead.'
          );
        }

        // Resolve or provision tenant-scoped target role (never bind to unseeded global rows)
        const roleRows = await tx.$queryRaw<Array<{ id: string; code: string; name: string }>>`
          SELECT "id", "code", "name"
          FROM "roles"
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "code" = ${input.roleCode}
            AND "archived_at" IS NULL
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

        await tx.$executeRaw`
          INSERT INTO "invitations" (
            "id", "tenant_id", "organization_id", "email_normalized", "role_id",
            "team_ids", "token_hash", "status", "invited_by_user_id", "expires_at", "created_at"
          ) VALUES (
            ${invitationId}::uuid,
            ${ctx.tenantId}::uuid,
            ${ctx.organizationId}::uuid,
            ${normalizedEmail}::citext,
            ${roleId}::uuid,
            ${teamIds}::uuid[],
            ${tokenHash},
            'PENDING',
            ${ctx.userId}::uuid,
            ${expiresAt},
            ${now}
          )
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.INVITATION_CREATED}, 'INVITATION', ${invitationId}::uuid,
            ${JSON.stringify({ emailHash: hashIdentifier(normalizedEmail), roleCode: input.roleCode })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return {
          id: invitationId,
          tenantId: ctx.tenantId,
          organizationId: ctx.organizationId,
          email: normalizedEmail,
          roleId,
          roleCode: input.roleCode,
          roleName,
          teamIds,
          status: 'PENDING' as const,
          invitedByUserId: ctx.userId,
          expiresAt,
          acceptedAt: null,
          revokedAt: null,
          declinedAt: null,
          resentAt: null,
          createdAt: now,
        };
      });

      const emailResult = await sendInviteEmail({
        to: normalizedEmail,
        organizationName: ctx.organizationName,
        roleName: invitation.roleName,
        rawToken,
        correlationId: meta.correlationId,
      });

      return {
        invitation,
        emailDelivered: emailResult.delivered,
        emailProvider: emailResult.provider,
      };
    },

    async resendInvitation(ctx, invitationId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'create' }, logger);
      ensureConfigured();
      enforceRateLimit(ctx.tenantId, ctx.userId);
      if (!isValidEntityUuid(invitationId)) {
        throw new NotFoundError('Invitation not found.');
      }

      const { rawToken, tokenHash } = generateInvitationToken();
      const now = new Date();
      const newExpiresAt = new Date(now.getTime() + INVITE_TTL_MS);
      const client = prisma.getClient();

      const updated = await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const rows = await tx.$queryRaw<RawInvitationRow[]>`
          SELECT
            i."id", i."tenant_id", i."organization_id",
            i."email_normalized"::text AS "email_normalized",
            i."role_id", r."code" AS "role_code", r."name" AS "role_name",
            i."team_ids", i."status", i."invited_by_user_id",
            i."expires_at", i."accepted_at", i."revoked_at", i."declined_at", i."resent_at",
            i."created_at"
          FROM "invitations" i
          JOIN "roles" r ON r."id" = i."role_id"
          WHERE i."tenant_id" = ${ctx.tenantId}::uuid
            AND i."organization_id" = ${ctx.organizationId}::uuid
            AND i."id" = ${invitationId}::uuid
          LIMIT 1
        `;
        const existing = rows[0];
        if (!existing) throw new NotFoundError('Invitation not found.');
        if (existing.status !== 'PENDING') {
          throw new ConflictError(`Cannot resend invitation with status ${existing.status}.`);
        }

        await tx.$executeRaw`
          UPDATE "invitations"
          SET "token_hash" = ${tokenHash}, "expires_at" = ${newExpiresAt}, "resent_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid AND "id" = ${invitationId}::uuid
        `;

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.INVITATION_RESENT}, 'INVITATION', ${invitationId}::uuid,
            ${JSON.stringify({ expiresAt: newExpiresAt.toISOString() })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;

        return mapInvitationRow({ ...existing, expires_at: newExpiresAt, resent_at: now });
      });

      const emailResult = await sendInviteEmail({
        to: updated.email,
        organizationName: ctx.organizationName,
        roleName: updated.roleName,
        rawToken,
        correlationId: meta.correlationId,
      });

      return {
        invitation: updated,
        emailDelivered: emailResult.delivered,
        emailProvider: emailResult.provider,
      };
    },

    async revokeInvitation(ctx, invitationId, meta) {
      authorizeResourceOrThrow(ctx, { domain: 'member', action: 'delete' }, logger);
      ensureConfigured();
      if (!isValidEntityUuid(invitationId)) {
        throw new NotFoundError('Invitation not found.');
      }
      const now = new Date();
      const client = prisma.getClient();

      await withTenantContext(client, toDbTenantContext(ctx), async (tx) => {
        const updated = await tx.$executeRaw`
          UPDATE "invitations"
          SET "status" = 'REVOKED', "revoked_at" = ${now}
          WHERE "tenant_id" = ${ctx.tenantId}::uuid
            AND "organization_id" = ${ctx.organizationId}::uuid
            AND "id" = ${invitationId}::uuid
            AND "status" = 'PENDING'
        `;
        if (updated === 0) {
          throw new NotFoundError('Pending invitation not found.');
        }

        await tx.$executeRaw`
          INSERT INTO "org_audit_logs" (
            "id", "occurred_at", "tenant_id", "actor_user_id", "action",
            "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
          ) VALUES (
            ${generateUuidV7()}::uuid, ${now}, ${ctx.tenantId}::uuid, ${ctx.userId}::uuid,
            ${ORG_AUDIT_ACTIONS.INVITATION_REVOKED}, 'INVITATION', ${invitationId}::uuid,
            ${JSON.stringify({ status: 'REVOKED' })}::jsonb,
            ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
          )
        `;
      });

      return { revoked: true as const, invitationId };
    },

    async previewInvitation(rawToken): Promise<InvitationPreview> {
      const found = await lookupByRawToken(rawToken);
      if (!found) {
        throw new NotFoundError('Invitation link is invalid or no longer exists.');
      }
      const expiresAt = new Date(found.expires_at);
      const expired = expiresAt.getTime() <= Date.now();
      return {
        invitationId: found.invitation_id,
        organizationName: found.organization_name,
        organizationSlug: found.organization_slug,
        roleCode: found.role_code,
        roleName: found.role_name,
        maskedEmail: maskEmail(found.email_normalized),
        status: found.status === 'PENDING' && expired ? 'EXPIRED' : found.status,
        expired,
        organizationActive: TENANT_OPERATIONAL_STATUSES.has(found.tenant_status as TenantStatus),
        expiresAt,
      };
    },

    async acceptInvitation(auth, rawToken, meta) {
      if (!auth.emailVerified) {
        throw new ForbiddenError(
          'You must verify your email address before accepting an organization invitation.'
        );
      }

      const found = await lookupByRawToken(rawToken);
      if (!found) {
        throw new NotFoundError('Invitation token is invalid.');
      }
      if (!TENANT_OPERATIONAL_STATUSES.has(found.tenant_status as TenantStatus)) {
        throw new AccountSuspendedError('The target organization is not currently active.');
      }
      if (found.status !== 'PENDING') {
        throw new ConflictError(`Invitation cannot be accepted (current status: ${found.status}).`);
      }
      if (new Date(found.expires_at).getTime() <= Date.now()) {
        throw new ConflictError('This invitation has expired. Ask an administrator to resend it.');
      }

      const client = prisma.getClient();
      const userRows = await client.$queryRaw<Array<{ email: string }>>`
        SELECT "email_normalized"::text AS "email" FROM "users" WHERE "id" = ${auth.userId}::uuid LIMIT 1
      `;
      const userEmail = userRows[0]?.email ?? '';
      if (userEmail.trim().toLowerCase() !== found.email_normalized.trim().toLowerCase()) {
        throw new ForbiddenError(
          'This invitation was issued to a different email address than your signed-in account.'
        );
      }

      const now = new Date();

      return withTenantContext(
        client,
        { tenantId: found.tenant_id, userId: auth.userId, actorType: 'USER' },
        async (tx) => {
          // Atomic single-use claim prevents concurrent replay/race acceptance
          const claimed = await tx.$queryRaw<Array<{ id: string }>>`
            UPDATE "invitations"
            SET "status" = 'ACCEPTED', "accepted_at" = ${now}
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "id" = ${found.invitation_id}::uuid
              AND "status" = 'PENDING'
              AND "expires_at" > CURRENT_TIMESTAMP
            RETURNING "id"
          `;
          if (claimed.length === 0) {
            throw new ConflictError('This invitation has already been accepted or expired.');
          }

          // Create or reactivate organization membership
          const existingMem = await tx.$queryRaw<Array<{ id: string }>>`
            SELECT "id"
            FROM "org_memberships"
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "organization_id" = ${found.organization_id}::uuid
              AND "user_id" = ${auth.userId}::uuid
            LIMIT 1
          `;

          let membershipId = existingMem[0]?.id;
          if (membershipId) {
            await tx.$executeRaw`
              UPDATE "org_memberships"
              SET "status" = 'ACTIVE', "role_id" = ${found.role_id}::uuid,
                  "suspended_at" = NULL, "removed_at" = NULL, "updated_at" = ${now}
              WHERE "tenant_id" = ${found.tenant_id}::uuid AND "id" = ${membershipId}::uuid
            `;
          } else {
            membershipId = generateUuidV7();
            await tx.$executeRaw`
              INSERT INTO "org_memberships" (
                "id", "tenant_id", "organization_id", "user_id", "role_id",
                "status", "invited_at", "joined_at", "updated_at"
              ) VALUES (
                ${membershipId}::uuid,
                ${found.tenant_id}::uuid,
                ${found.organization_id}::uuid,
                ${auth.userId}::uuid,
                ${found.role_id}::uuid,
                'ACTIVE',
                ${new Date(found.created_at)},
                ${now},
                ${now}
              )
            `;
          }

          // Assign optional pre-selected teams belonging to the same tenant
          for (const teamId of found.team_ids ?? []) {
            await tx.$executeRaw`
              INSERT INTO "team_memberships" ("id", "tenant_id", "team_id", "user_id", "team_role", "created_at")
              SELECT ${generateUuidV7()}::uuid, ${found.tenant_id}::uuid, t."id", ${auth.userId}::uuid, 'MEMBER', ${now}
              FROM "teams" t
              WHERE t."tenant_id" = ${found.tenant_id}::uuid AND t."id" = ${teamId}::uuid AND t."status" = 'ACTIVE'
              ON CONFLICT ("tenant_id", "team_id", "user_id") DO NOTHING
            `;
          }

          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${found.tenant_id}::uuid, ${auth.userId}::uuid,
              ${ORG_AUDIT_ACTIONS.INVITATION_ACCEPTED}, 'INVITATION', ${found.invitation_id}::uuid,
              ${JSON.stringify({ membershipId, roleCode: found.role_code })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;

          return {
            accepted: true as const,
            tenantId: found.tenant_id,
            organizationId: found.organization_id,
            membershipId,
            roleCode: found.role_code,
          };
        }
      );
    },

    async declineInvitation(auth, rawToken, meta) {
      const found = await lookupByRawToken(rawToken);
      if (!found) {
        throw new NotFoundError('Invitation token is invalid.');
      }
      const client = prisma.getClient();
      const userRows = await client.$queryRaw<Array<{ email: string }>>`
        SELECT "email_normalized"::text AS "email" FROM "users" WHERE "id" = ${auth.userId}::uuid LIMIT 1
      `;
      const userEmail = userRows[0]?.email ?? '';
      if (userEmail.trim().toLowerCase() !== found.email_normalized.trim().toLowerCase()) {
        throw new ForbiddenError('This invitation belongs to a different email address.');
      }
      if (found.status !== 'PENDING') {
        throw new ConflictError(`Invitation cannot be declined (current status: ${found.status}).`);
      }

      const now = new Date();
      await withTenantContext(
        client,
        { tenantId: found.tenant_id, userId: auth.userId, actorType: 'USER' },
        async (tx) => {
          const updated = await tx.$executeRaw`
            UPDATE "invitations"
            SET "status" = 'DECLINED', "declined_at" = ${now}
            WHERE "tenant_id" = ${found.tenant_id}::uuid
              AND "id" = ${found.invitation_id}::uuid
              AND "status" = 'PENDING'
          `;
          if (updated === 0) {
            throw new ConflictError('Invitation is no longer pending.');
          }
          await tx.$executeRaw`
            INSERT INTO "org_audit_logs" (
              "id", "occurred_at", "tenant_id", "actor_user_id", "action",
              "target_type", "target_id", "after_jsonb", "ip_hash", "user_agent", "correlation_id"
            ) VALUES (
              ${generateUuidV7()}::uuid, ${now}, ${found.tenant_id}::uuid, ${auth.userId}::uuid,
              ${ORG_AUDIT_ACTIONS.INVITATION_DECLINED}, 'INVITATION', ${found.invitation_id}::uuid,
              ${JSON.stringify({ status: 'DECLINED' })}::jsonb,
              ${hashIdentifier(meta.ip)}, ${meta.userAgent ? meta.userAgent.slice(0, 512) : null}, ${meta.correlationId ?? null}
            )
          `;
        }
      );

      return { declined: true as const, invitationId: found.invitation_id };
    },
  };
}
