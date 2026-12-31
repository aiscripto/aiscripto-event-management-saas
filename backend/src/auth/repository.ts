import type { UserStatus } from './constants.ts';
import type {
  ActiveTenantMembership,
  UserCredentialRecord,
  UserProfileRecord,
  UserRecord,
  UserSecuritySummary,
} from './identity.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { mapPrismaError } from '../database/repository.ts';
import { generateUuidV7, isUuid } from '../database/uuid.ts';
import { ConflictError, ServiceUnavailableError } from '../errors/app-error.ts';

export interface UserWithAuthRelations {
  readonly user: UserRecord;
  readonly credential: UserCredentialRecord | null;
  readonly profile: UserProfileRecord | null;
  readonly security: UserSecuritySummary | null;
  readonly memberships: readonly ActiveTenantMembership[];
}

export interface AuthSessionRecord {
  readonly id: string;
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly familyId: string;
  readonly refreshTokenHash: string;
  readonly previousTokenHash: string | null;
  readonly previousTokenGraceUntil: Date | null;
  readonly ipPrefix: string | null;
  readonly userAgent: string | null;
  readonly mfaVerifiedAt: Date | null;
  readonly expiresAt: Date;
  readonly lastSeenAt: Date;
  readonly revokedAt: Date | null;
  readonly revokeReason: string | null;
  readonly createdAt: Date;
}

export interface CreateUserIdentityInput {
  readonly emailNormalized: string;
  readonly fullName: string;
  readonly passwordHash: string;
  readonly pepperVersion: number;
  readonly locale?: string;
  readonly timezone?: string;
}

export interface CreateSessionInput {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly familyId: string;
  readonly refreshTokenHash: string;
  readonly ipPrefix: string | null;
  readonly userAgent: string | null;
  readonly expiresAt: Date;
}

export interface CreateAuthAuditLogInput {
  readonly tenantId: string | null;
  readonly userId: string | null;
  readonly eventType: string;
  readonly outcome: 'SUCCESS' | 'FAILURE' | 'BLOCKED';
  readonly failureReason: string | null;
  readonly ipHash: string | null;
  readonly userAgent: string | null;
  readonly correlationId: string | null;
  readonly metadataRedactedJson: Record<string, unknown>;
}

/**
 * Persistence contract for authentication and identity operations.
 * Production runtime uses `createPrismaAuthRepository` backed by PostgreSQL.
 */
export interface AuthRepository {
  readonly configured: boolean;
  findUserByEmail(emailNormalized: string): Promise<UserWithAuthRelations | null>;
  findUserById(userId: string): Promise<UserWithAuthRelations | null>;
  createUserWithCredential(input: CreateUserIdentityInput): Promise<UserWithAuthRelations>;
  recordFailedLogin(
    userId: string,
    failedLoginCount: number,
    lockedUntil: Date | null
  ): Promise<void>;
  recordSuccessfulLogin(userId: string, at: Date): Promise<void>;
  updatePasswordAndRevokeOtherSessions(params: {
    userId: string;
    passwordHash: string;
    pepperVersion: number;
    currentSessionId: string;
    changedAt: Date;
  }): Promise<readonly string[]>;
  updateAccountStatus(params: {
    userId: string;
    targetStatus: UserStatus;
    deletedAt: Date | null;
    revokeSessions: boolean;
    revokeReason: string;
  }): Promise<readonly string[]>;
  createSession(input: CreateSessionInput): Promise<AuthSessionRecord>;
  findSessionById(sessionId: string): Promise<AuthSessionRecord | null>;
  findSessionByRefreshTokenHash(tokenHash: string): Promise<AuthSessionRecord | null>;
  rotateSessionRefreshToken(params: {
    sessionId: string;
    previousTokenHash: string;
    newRefreshTokenHash: string;
    graceUntil: Date;
    expiresAt: Date;
    ipPrefix: string | null;
    userAgent: string | null;
    now: Date;
  }): Promise<AuthSessionRecord | null>;
  revokeSession(sessionId: string, reason: string, now?: Date): Promise<void>;
  revokeSessionFamily(familyId: string, reason: string, now?: Date): Promise<readonly string[]>;
  revokeAllUserSessions(userId: string, reason: string, now?: Date): Promise<readonly string[]>;
  insertAuthAuditLog(input: CreateAuthAuditLogInput): Promise<void>;
}

interface RawUserRow {
  id: string;
  email_normalized: string;
  email_verified_at: Date | null;
  status: string;
  is_platform_admin: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

function mapRawUserRow(row: RawUserRow): UserRecord {
  return {
    id: row.id,
    emailNormalized: String(row.email_normalized),
    emailVerifiedAt: row.email_verified_at ? new Date(row.email_verified_at) : null,
    status: row.status as UserStatus,
    isPlatformAdmin: Boolean(row.is_platform_admin),
    lastLoginAt: row.last_login_at ? new Date(row.last_login_at) : null,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    deletedAt: row.deleted_at ? new Date(row.deleted_at) : null,
  };
}

/**
 * Production PostgreSQL / Prisma 7 repository implementing parameterized queries
 * including citext-safe raw bindings for `users.email_normalized`.
 * Fails closed with 503 ServiceUnavailableError when DATABASE_URL is not configured.
 */
export function createPrismaAuthRepository(prismaManager: PrismaDatabaseClient): AuthRepository {
  async function loadUserRelations(user: UserRecord): Promise<UserWithAuthRelations> {
    const client = prismaManager.getClient();

    const [credential, profile, security, membershipRows] = await Promise.all([
      client.userCredential.findUnique({
        where: { userId: user.id },
        select: {
          id: true,
          userId: true,
          passwordHash: true,
          pepperVersion: true,
          passwordChangedAt: true,
          failedLoginCount: true,
          lockedUntil: true,
        },
      }),
      client.userProfile.findUnique({
        where: { userId: user.id },
        select: {
          fullName: true,
          displayName: true,
          jobTitle: true,
          locale: true,
          timezone: true,
        },
      }),
      client.userSecuritySetting.findUnique({
        where: { userId: user.id },
        select: {
          isMfaEnabled: true,
          mfaEnforcedAt: true,
        },
      }),
      // Safe parameterized lookup; note org_memberships RLS policies apply when using app_runtime.
      client.$queryRaw<
        Array<{
          id: string;
          tenant_id: string;
          organization_id: string;
          role_code: string;
          status: string;
        }>
      >`
        SELECT m.id, m.tenant_id, m.organization_id, r.code AS role_code, m.status
        FROM "org_memberships" m
        JOIN "roles" r ON r.id = m.role_id
        WHERE m.user_id = ${user.id}::uuid
          AND m.status = 'ACTIVE'
        ORDER BY m.joined_at ASC
      `.catch(() => []),
    ]);

    return {
      user,
      credential,
      profile,
      security,
      memberships: membershipRows.map((row) => ({
        membershipId: row.id,
        tenantId: row.tenant_id,
        organizationId: row.organization_id,
        roleCode: row.role_code,
        status: row.status,
      })),
    };
  }

  function ensureConfigured(): void {
    if (!prismaManager.configured) {
      throw new ServiceUnavailableError(
        'Authentication service is unavailable because the PostgreSQL database is not configured.',
        30
      );
    }
  }

  return {
    get configured(): boolean {
      return prismaManager.configured;
    },

    async findUserByEmail(emailNormalized: string): Promise<UserWithAuthRelations | null> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<RawUserRow[]>`
          SELECT
            "id",
            "email_normalized"::text AS "email_normalized",
            "email_verified_at",
            "status",
            "is_platform_admin",
            "last_login_at",
            "created_at",
            "updated_at",
            "deleted_at"
          FROM "users"
          WHERE "email_normalized" = ${emailNormalized}::citext
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) return null;
        return await loadUserRelations(mapRawUserRow(row));
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findUserById(userId: string): Promise<UserWithAuthRelations | null> {
      ensureConfigured();
      if (!isUuid(userId)) return null;
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<RawUserRow[]>`
          SELECT
            "id",
            "email_normalized"::text AS "email_normalized",
            "email_verified_at",
            "status",
            "is_platform_admin",
            "last_login_at",
            "created_at",
            "updated_at",
            "deleted_at"
          FROM "users"
          WHERE "id" = ${userId}::uuid
          LIMIT 1
        `;
        const row = rows[0];
        if (!row) return null;
        return await loadUserRelations(mapRawUserRow(row));
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async createUserWithCredential(input: CreateUserIdentityInput): Promise<UserWithAuthRelations> {
      ensureConfigured();
      const userId = generateUuidV7();
      const credentialId = generateUuidV7();
      const profileId = generateUuidV7();
      const securityId = generateUuidV7();
      const locale = input.locale ?? 'en-US';
      const timezone = input.timezone ?? 'UTC';

      try {
        const client = prismaManager.getClient();
        await client.$transaction(async (tx) => {
          await tx.$executeRaw`
            INSERT INTO "users" ("id", "email_normalized", "status", "is_platform_admin")
            VALUES (${userId}::uuid, ${input.emailNormalized}::citext, 'ACTIVE', false)
          `;

          await tx.userCredential.create({
            data: {
              id: credentialId,
              userId,
              passwordHash: input.passwordHash,
              pepperVersion: input.pepperVersion,
              failedLoginCount: 0,
            },
          });

          await tx.userProfile.create({
            data: {
              id: profileId,
              userId,
              fullName: input.fullName,
              locale,
              timezone,
            },
          });

          await tx.userSecuritySetting.create({
            data: {
              id: securityId,
              userId,
              isMfaEnabled: false,
            },
          });
        });

        const created = await this.findUserById(userId);
        if (!created) {
          throw new ConflictError('Unable to load newly created user identity.');
        }
        return created;
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async recordFailedLogin(
      userId: string,
      failedLoginCount: number,
      lockedUntil: Date | null
    ): Promise<void> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        await client.$transaction(async (tx) => {
          await tx.userCredential.update({
            where: { userId },
            data: { failedLoginCount, lockedUntil },
          });
          if (lockedUntil) {
            await tx.user.update({
              where: { id: userId },
              data: { status: 'LOCKED' },
            });
          }
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async recordSuccessfulLogin(userId: string, at: Date): Promise<void> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        await client.$transaction(async (tx) => {
          await tx.userCredential.update({
            where: { userId },
            data: { failedLoginCount: 0, lockedUntil: null },
          });
          await tx.user.update({
            where: { id: userId },
            data: { lastLoginAt: at, status: 'ACTIVE' },
          });
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updatePasswordAndRevokeOtherSessions(params): Promise<readonly string[]> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.userCredential.update({
            where: { userId: params.userId },
            data: {
              passwordHash: params.passwordHash,
              pepperVersion: params.pepperVersion,
              passwordChangedAt: params.changedAt,
              failedLoginCount: 0,
              lockedUntil: null,
            },
          });

          const sessionsToRevoke = await tx.authSession.findMany({
            where: {
              userId: params.userId,
              revokedAt: null,
              id: { not: params.currentSessionId },
            },
            select: { id: true },
          });

          if (sessionsToRevoke.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: sessionsToRevoke.map((s) => s.id) } },
              data: { revokedAt: params.changedAt, revokeReason: 'PASSWORD_CHANGED' },
            });
          }

          return sessionsToRevoke.map((s) => s.id);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateAccountStatus(params): Promise<readonly string[]> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.user.update({
            where: { id: params.userId },
            data: {
              status: params.targetStatus,
              deletedAt: params.deletedAt,
            },
          });

          if (params.targetStatus === 'ACTIVE') {
            await tx.userCredential.updateMany({
              where: { userId: params.userId },
              data: { failedLoginCount: 0, lockedUntil: null },
            });
          }

          if (!params.revokeSessions) {
            return [];
          }

          const now = new Date();
          const activeSessions = await tx.authSession.findMany({
            where: { userId: params.userId, revokedAt: null },
            select: { id: true },
          });

          if (activeSessions.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: activeSessions.map((s) => s.id) } },
              data: { revokedAt: now, revokeReason: params.revokeReason },
            });
          }

          return activeSessions.map((s) => s.id);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async createSession(input: CreateSessionInput): Promise<AuthSessionRecord> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.authSession.create({
          data: {
            id: generateUuidV7(),
            userId: input.userId,
            activeTenantId: input.activeTenantId,
            familyId: input.familyId,
            refreshTokenHash: input.refreshTokenHash,
            ipPrefix: input.ipPrefix,
            userAgent: input.userAgent,
            expiresAt: input.expiresAt,
          },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findSessionById(sessionId: string): Promise<AuthSessionRecord | null> {
      ensureConfigured();
      if (!isUuid(sessionId)) return null;
      try {
        const client = prismaManager.getClient();
        return await client.authSession.findUnique({ where: { id: sessionId } });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findSessionByRefreshTokenHash(tokenHash: string): Promise<AuthSessionRecord | null> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.authSession.findFirst({
          where: {
            OR: [{ refreshTokenHash: tokenHash }, { previousTokenHash: tokenHash }],
          },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async rotateSessionRefreshToken(params): Promise<AuthSessionRecord | null> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const updated = await client.authSession.updateMany({
          where: {
            id: params.sessionId,
            refreshTokenHash: params.previousTokenHash,
            revokedAt: null,
          },
          data: {
            previousTokenHash: params.previousTokenHash,
            previousTokenGraceUntil: params.graceUntil,
            refreshTokenHash: params.newRefreshTokenHash,
            expiresAt: params.expiresAt,
            lastSeenAt: params.now,
            ipPrefix: params.ipPrefix,
            userAgent: params.userAgent,
          },
        });
        if (updated.count === 0) return null;
        return await client.authSession.findUnique({ where: { id: params.sessionId } });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async revokeSession(sessionId: string, reason: string, now: Date = new Date()): Promise<void> {
      ensureConfigured();
      if (!isUuid(sessionId)) return;
      try {
        const client = prismaManager.getClient();
        await client.authSession.updateMany({
          where: { id: sessionId, revokedAt: null },
          data: { revokedAt: now, revokeReason: reason },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async revokeSessionFamily(
      familyId: string,
      reason: string,
      now: Date = new Date()
    ): Promise<readonly string[]> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const rows = await tx.authSession.findMany({
            where: { familyId, revokedAt: null },
            select: { id: true },
          });
          if (rows.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: rows.map((r) => r.id) } },
              data: { revokedAt: now, revokeReason: reason },
            });
          }
          return rows.map((r) => r.id);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async revokeAllUserSessions(
      userId: string,
      reason: string,
      now: Date = new Date()
    ): Promise<readonly string[]> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const rows = await tx.authSession.findMany({
            where: { userId, revokedAt: null },
            select: { id: true },
          });
          if (rows.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: rows.map((r) => r.id) } },
              data: { revokedAt: now, revokeReason: reason },
            });
          }
          return rows.map((r) => r.id);
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async insertAuthAuditLog(input: CreateAuthAuditLogInput): Promise<void> {
      if (!prismaManager.configured) return;
      const client = prismaManager.getClient();
      const id = generateUuidV7();
      const occurredAt = new Date();
      const jsonPayload = JSON.stringify(input.metadataRedactedJson);

      if (input.tenantId) {
        await client.$transaction(async (tx) => {
          await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${input.tenantId}, true)`;
          await tx.$executeRaw`
            INSERT INTO "auth_audit_logs" (
              "id", "occurred_at", "tenant_id", "user_id", "event_type",
              "outcome", "failure_reason", "ip_hash", "user_agent",
              "correlation_id", "metadata_redacted_jsonb"
            ) VALUES (
              ${id}::uuid, ${occurredAt}, ${input.tenantId}::uuid, ${input.userId}::uuid, ${input.eventType},
              ${input.outcome}, ${input.failureReason}, ${input.ipHash}, ${input.userAgent},
              ${input.correlationId}, ${jsonPayload}::jsonb
            )
          `;
        });
      } else {
        await client.$executeRaw`
          INSERT INTO "auth_audit_logs" (
            "id", "occurred_at", "tenant_id", "user_id", "event_type",
            "outcome", "failure_reason", "ip_hash", "user_agent",
            "correlation_id", "metadata_redacted_jsonb"
          ) VALUES (
            ${id}::uuid, ${occurredAt}, NULL, ${input.userId}::uuid, ${input.eventType},
            ${input.outcome}, ${input.failureReason}, ${input.ipHash}, ${input.userAgent},
            ${input.correlationId}, ${jsonPayload}::jsonb
          )
        `;
      }
    },
  };
}
