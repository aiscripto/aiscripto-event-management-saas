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

export interface CreateVerificationTokenInput {
  readonly userId: string;
  readonly tokenType: string;
  readonly tokenHash: string;
  readonly targetEmail: string;
  readonly expiresAt: Date;
}

export interface AccountVerificationTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenType: string;
  readonly tokenHash: string;
  readonly targetEmail: string;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly createdAt: Date;
}

export interface CreatePasswordResetTokenInput {
  readonly userId: string;
  readonly tokenHash: string;
  readonly requestedIpHash: string | null;
  readonly expiresAt: Date;
}

export interface PasswordResetTokenRecord {
  readonly id: string;
  readonly userId: string;
  readonly tokenHash: string;
  readonly requestedIpHash: string | null;
  readonly expiresAt: Date;
  readonly consumedAt: Date | null;
  readonly createdAt: Date;
}

export interface AuthCleanupSummary {
  readonly deletedSessions: number;
  readonly deletedVerificationTokens: number;
  readonly deletedResetTokens: number;
}

export interface CreateUserIdentityInput {
  readonly emailNormalized: string;
  readonly fullName: string;
  readonly passwordHash: string;
  readonly pepperVersion: number;
  readonly locale?: string;
  readonly timezone?: string;
  readonly verificationToken?: Omit<CreateVerificationTokenInput, 'userId'>;
}

export interface CreateSessionInput {
  readonly userId: string;
  readonly activeTenantId: string | null;
  readonly familyId: string;
  readonly refreshTokenHash: string;
  readonly ipPrefix: string | null;
  readonly userAgent: string | null;
  readonly mfaVerifiedAt?: Date | null;
  readonly expiresAt: Date;
}

export interface UserMfaFactorRecord {
  readonly id: string;
  readonly userId: string;
  readonly factorType: string;
  readonly label: string;
  readonly totpSecretCiphertext: Buffer | null;
  readonly kmsKeyId: string | null;
  readonly encryptionVersion: number | null;
  readonly lastUsedTimestep: number | null;
  readonly verifiedAt: Date | null;
  readonly lastUsedAt: Date | null;
  readonly createdAt: Date;
}

export interface CreatePendingTotpFactorInput {
  readonly id: string;
  readonly userId: string;
  readonly label: string;
  readonly totpSecretCiphertext: Buffer;
  readonly kmsKeyId: string;
  readonly encryptionVersion: number;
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
  listActiveUserSessions(userId: string, now?: Date): Promise<readonly AuthSessionRecord[]>;
  revokeOtherUserSessions(
    userId: string,
    currentSessionId: string,
    reason: string,
    now?: Date
  ): Promise<readonly string[]>;
  cleanupExpiredAuthRecords(cutoff: Date): Promise<AuthCleanupSummary>;
  createVerificationToken(
    input: CreateVerificationTokenInput
  ): Promise<AccountVerificationTokenRecord>;
  findVerificationTokenByHash(tokenHash: string): Promise<AccountVerificationTokenRecord | null>;
  consumeVerificationTokenAndVerifyUser(params: {
    tokenId: string;
    userId: string;
    verifiedAt: Date;
  }): Promise<{ consumed: boolean }>;
  countRecentVerificationTokens(userId: string, since: Date): Promise<number>;
  createPasswordResetToken(
    input: CreatePasswordResetTokenInput
  ): Promise<PasswordResetTokenRecord>;
  findPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetTokenRecord | null>;
  consumePasswordResetAndRevokeAllSessions(params: {
    tokenId: string;
    userId: string;
    passwordHash: string;
    pepperVersion: number;
    changedAt: Date;
  }): Promise<{ consumed: boolean; revokedSessionIds: readonly string[] }>;
  countRecentPasswordResetTokens(userId: string, since: Date): Promise<number>;
  createPendingTotpFactor(input: CreatePendingTotpFactorInput): Promise<UserMfaFactorRecord>;
  findMfaFactorsByUserId(userId: string): Promise<readonly UserMfaFactorRecord[]>;
  findMfaFactorById(userId: string, factorId: string): Promise<UserMfaFactorRecord | null>;
  activateTotpFactorAndStoreRecoveryCodes(params: {
    userId: string;
    factorId: string;
    timestep: number;
    recoveryCodeHashes: readonly string[];
    currentSessionId: string;
    now: Date;
  }): Promise<{ revokedSessionIds: readonly string[] }>;
  updateMfaFactorLastUsed(factorId: string, timestep: number, now: Date): Promise<void>;
  consumeRecoveryCode(userId: string, codeHash: string, now: Date): Promise<boolean>;
  countRemainingRecoveryCodes(userId: string): Promise<number>;
  replaceRecoveryCodesAndRevokeOtherSessions(params: {
    userId: string;
    recoveryCodeHashes: readonly string[];
    currentSessionId: string;
    now: Date;
  }): Promise<{ revokedSessionIds: readonly string[] }>;
  disableMfaAndRevokeOtherSessions(params: {
    userId: string;
    currentSessionId: string;
    now: Date;
  }): Promise<{ revokedSessionIds: readonly string[] }>;
  recordKnownDeviceHash(
    userId: string,
    deviceHash: string,
    maxDevices?: number
  ): Promise<{ isNewDevice: boolean }>;
  insertAuthAuditLog(input: CreateAuthAuditLogInput): Promise<void>;
}

interface RawVerificationTokenRow {
  id: string;
  user_id: string;
  token_type: string;
  token_hash: string;
  target_email: string;
  expires_at: Date;
  consumed_at: Date | null;
  created_at: Date;
}

function mapRawVerificationTokenRow(
  row: RawVerificationTokenRow
): AccountVerificationTokenRecord {
  return {
    id: row.id,
    userId: row.user_id,
    tokenType: row.token_type,
    tokenHash: row.token_hash,
    targetEmail: String(row.target_email),
    expiresAt: new Date(row.expires_at),
    consumedAt: row.consumed_at ? new Date(row.consumed_at) : null,
    createdAt: new Date(row.created_at),
  };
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
      // Uses SECURITY DEFINER fn_list_user_tenant_memberships so app_runtime (NOBYPASSRLS)
      // can resolve the user's own memberships prior to binding app.current_tenant_id.
      client.$queryRaw<
        Array<{
          membership_id: string;
          tenant_id: string;
          organization_id: string;
          role_code: string;
          membership_status: string;
        }>
      >`
        SELECT membership_id, tenant_id, organization_id, role_code, membership_status
        FROM public.fn_list_user_tenant_memberships(${user.id}::uuid)
      `.catch(() => []),
    ]);

    return {
      user,
      credential,
      profile,
      security,
      memberships: membershipRows.map((row) => ({
        membershipId: row.membership_id,
        tenantId: row.tenant_id,
        organizationId: row.organization_id,
        roleCode: row.role_code,
        status: row.membership_status,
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

          if (input.verificationToken) {
            const verificationTokenId = generateUuidV7();
            await tx.$executeRaw`
              INSERT INTO "account_verification_tokens" (
                "id", "user_id", "token_type", "token_hash", "target_email", "expires_at"
              ) VALUES (
                ${verificationTokenId}::uuid,
                ${userId}::uuid,
                ${input.verificationToken.tokenType},
                ${input.verificationToken.tokenHash},
                ${input.verificationToken.targetEmail}::citext,
                ${input.verificationToken.expiresAt}
              )
            `;
          }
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
            mfaVerifiedAt: input.mfaVerifiedAt ?? null,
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

    async listActiveUserSessions(
      userId: string,
      now: Date = new Date()
    ): Promise<readonly AuthSessionRecord[]> {
      ensureConfigured();
      if (!isUuid(userId)) return [];
      try {
        const client = prismaManager.getClient();
        return await client.authSession.findMany({
          where: {
            userId,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          orderBy: { lastSeenAt: 'desc' },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async revokeOtherUserSessions(
      userId: string,
      currentSessionId: string,
      reason: string,
      now: Date = new Date()
    ): Promise<readonly string[]> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const rows = await tx.authSession.findMany({
            where: {
              userId,
              revokedAt: null,
              id: { not: currentSessionId },
            },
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

    async cleanupExpiredAuthRecords(cutoff: Date): Promise<AuthCleanupSummary> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const deletedSessions = await tx.authSession.deleteMany({
            where: {
              OR: [
                { expiresAt: { lt: cutoff } },
                { revokedAt: { lt: cutoff } },
              ],
            },
          });
          const deletedVerificationTokens = await tx.accountVerificationToken.deleteMany({
            where: {
              OR: [
                { expiresAt: { lt: cutoff } },
                { consumedAt: { lt: cutoff } },
              ],
            },
          });
          const deletedResetTokens = await tx.passwordResetToken.deleteMany({
            where: {
              OR: [
                { expiresAt: { lt: cutoff } },
                { consumedAt: { lt: cutoff } },
              ],
            },
          });
          return {
            deletedSessions: deletedSessions.count,
            deletedVerificationTokens: deletedVerificationTokens.count,
            deletedResetTokens: deletedResetTokens.count,
          };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async createVerificationToken(
      input: CreateVerificationTokenInput
    ): Promise<AccountVerificationTokenRecord> {
      ensureConfigured();
      const tokenId = generateUuidV7();
      const now = new Date();
      try {
        const client = prismaManager.getClient();
        await client.$transaction(async (tx) => {
          // Invalidate prior unconsumed tokens of the same type for this user
          await tx.$executeRaw`
            UPDATE "account_verification_tokens"
            SET "consumed_at" = ${now}
            WHERE "user_id" = ${input.userId}::uuid
              AND "token_type" = ${input.tokenType}
              AND "consumed_at" IS NULL
          `;

          await tx.$executeRaw`
            INSERT INTO "account_verification_tokens" (
              "id", "user_id", "token_type", "token_hash", "target_email", "expires_at", "created_at"
            ) VALUES (
              ${tokenId}::uuid,
              ${input.userId}::uuid,
              ${input.tokenType},
              ${input.tokenHash},
              ${input.targetEmail}::citext,
              ${input.expiresAt},
              ${now}
            )
          `;
        });

        return {
          id: tokenId,
          userId: input.userId,
          tokenType: input.tokenType,
          tokenHash: input.tokenHash,
          targetEmail: input.targetEmail,
          expiresAt: input.expiresAt,
          consumedAt: null,
          createdAt: now,
        };
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findVerificationTokenByHash(
      tokenHash: string
    ): Promise<AccountVerificationTokenRecord | null> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const rows = await client.$queryRaw<RawVerificationTokenRow[]>`
          SELECT
            "id",
            "user_id",
            "token_type",
            "token_hash",
            "target_email"::text AS "target_email",
            "expires_at",
            "consumed_at",
            "created_at"
          FROM "account_verification_tokens"
          WHERE "token_hash" = ${tokenHash}
          LIMIT 1
        `;
        const row = rows[0];
        return row ? mapRawVerificationTokenRow(row) : null;
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async consumeVerificationTokenAndVerifyUser(params): Promise<{ consumed: boolean }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const updatedCount = await tx.$executeRaw`
            UPDATE "account_verification_tokens"
            SET "consumed_at" = ${params.verifiedAt}
            WHERE "id" = ${params.tokenId}::uuid
              AND "user_id" = ${params.userId}::uuid
              AND "consumed_at" IS NULL
              AND "expires_at" > ${params.verifiedAt}
          `;

          if (updatedCount === 0) {
            return { consumed: false };
          }

          await tx.user.update({
            where: { id: params.userId },
            data: { emailVerifiedAt: params.verifiedAt },
          });

          // Mark any other pending email verification tokens for this user as consumed
          await tx.$executeRaw`
            UPDATE "account_verification_tokens"
            SET "consumed_at" = ${params.verifiedAt}
            WHERE "user_id" = ${params.userId}::uuid
              AND "token_type" = 'EMAIL_VERIFICATION'
              AND "consumed_at" IS NULL
          `;

          return { consumed: true };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async countRecentVerificationTokens(userId: string, since: Date): Promise<number> {
      ensureConfigured();
      if (!isUuid(userId)) return 0;
      try {
        const client = prismaManager.getClient();
        return await client.accountVerificationToken.count({
          where: {
            userId,
            tokenType: 'EMAIL_VERIFICATION',
            createdAt: { gte: since },
          },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async createPasswordResetToken(
      input: CreatePasswordResetTokenInput
    ): Promise<PasswordResetTokenRecord> {
      ensureConfigured();
      const tokenId = generateUuidV7();
      const now = new Date();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.passwordResetToken.updateMany({
            where: { userId: input.userId, consumedAt: null },
            data: { consumedAt: now },
          });

          return await tx.passwordResetToken.create({
            data: {
              id: tokenId,
              userId: input.userId,
              tokenHash: input.tokenHash,
              requestedIpHash: input.requestedIpHash,
              expiresAt: input.expiresAt,
              createdAt: now,
            },
          });
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findPasswordResetTokenByHash(
      tokenHash: string
    ): Promise<PasswordResetTokenRecord | null> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.passwordResetToken.findUnique({
          where: { tokenHash },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async consumePasswordResetAndRevokeAllSessions(params): Promise<{
      consumed: boolean;
      revokedSessionIds: readonly string[];
    }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          const updated = await tx.passwordResetToken.updateMany({
            where: {
              id: params.tokenId,
              userId: params.userId,
              consumedAt: null,
              expiresAt: { gt: params.changedAt },
            },
            data: { consumedAt: params.changedAt },
          });

          if (updated.count === 0) {
            return { consumed: false, revokedSessionIds: [] };
          }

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

          await tx.user.updateMany({
            where: { id: params.userId, status: 'LOCKED' },
            data: { status: 'ACTIVE' },
          });

          await tx.passwordResetToken.updateMany({
            where: { userId: params.userId, consumedAt: null },
            data: { consumedAt: params.changedAt },
          });

          const activeSessions = await tx.authSession.findMany({
            where: { userId: params.userId, revokedAt: null },
            select: { id: true },
          });

          if (activeSessions.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: activeSessions.map((s) => s.id) } },
              data: { revokedAt: params.changedAt, revokeReason: 'PASSWORD_RESET' },
            });
          }

          return {
            consumed: true,
            revokedSessionIds: activeSessions.map((s) => s.id),
          };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async countRecentPasswordResetTokens(userId: string, since: Date): Promise<number> {
      ensureConfigured();
      if (!isUuid(userId)) return 0;
      try {
        const client = prismaManager.getClient();
        return await client.passwordResetToken.count({
          where: {
            userId,
            createdAt: { gte: since },
          },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async createPendingTotpFactor(
      input: CreatePendingTotpFactorInput
    ): Promise<UserMfaFactorRecord> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const created = await client.$transaction(async (tx) => {
          // Clean up any stale unverified TOTP setup attempts for this user
          await tx.userMfaFactor.deleteMany({
            where: { userId: input.userId, factorType: 'TOTP', verifiedAt: null },
          });

          return await tx.userMfaFactor.create({
            data: {
              id: input.id,
              userId: input.userId,
              factorType: 'TOTP',
              label: input.label,
              totpSecretCiphertext: new Uint8Array(input.totpSecretCiphertext),
              kmsKeyId: input.kmsKeyId,
              encryptionVersion: input.encryptionVersion,
            },
          });
        });

        return {
          id: created.id,
          userId: created.userId,
          factorType: created.factorType,
          label: created.label,
          totpSecretCiphertext: created.totpSecretCiphertext
            ? Buffer.from(created.totpSecretCiphertext)
            : null,
          kmsKeyId: created.kmsKeyId,
          encryptionVersion: created.encryptionVersion,
          lastUsedTimestep:
            created.lastUsedTimestep !== null ? Number(created.lastUsedTimestep) : null,
          verifiedAt: created.verifiedAt,
          lastUsedAt: created.lastUsedAt,
          createdAt: created.createdAt,
        };
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findMfaFactorsByUserId(userId: string): Promise<readonly UserMfaFactorRecord[]> {
      ensureConfigured();
      if (!isUuid(userId)) return [];
      try {
        const client = prismaManager.getClient();
        const rows = await client.userMfaFactor.findMany({
          where: { userId },
          orderBy: { createdAt: 'asc' },
        });
        return rows.map((row) => ({
          id: row.id,
          userId: row.userId,
          factorType: row.factorType,
          label: row.label,
          totpSecretCiphertext: row.totpSecretCiphertext
            ? Buffer.from(row.totpSecretCiphertext)
            : null,
          kmsKeyId: row.kmsKeyId,
          encryptionVersion: row.encryptionVersion,
          lastUsedTimestep: row.lastUsedTimestep !== null ? Number(row.lastUsedTimestep) : null,
          verifiedAt: row.verifiedAt,
          lastUsedAt: row.lastUsedAt,
          createdAt: row.createdAt,
        }));
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async findMfaFactorById(
      userId: string,
      factorId: string
    ): Promise<UserMfaFactorRecord | null> {
      ensureConfigured();
      if (!isUuid(userId) || !isUuid(factorId)) return null;
      try {
        const client = prismaManager.getClient();
        const row = await client.userMfaFactor.findFirst({
          where: { id: factorId, userId },
        });
        if (!row) return null;
        return {
          id: row.id,
          userId: row.userId,
          factorType: row.factorType,
          label: row.label,
          totpSecretCiphertext: row.totpSecretCiphertext
            ? Buffer.from(row.totpSecretCiphertext)
            : null,
          kmsKeyId: row.kmsKeyId,
          encryptionVersion: row.encryptionVersion,
          lastUsedTimestep: row.lastUsedTimestep !== null ? Number(row.lastUsedTimestep) : null,
          verifiedAt: row.verifiedAt,
          lastUsedAt: row.lastUsedAt,
          createdAt: row.createdAt,
        };
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async activateTotpFactorAndStoreRecoveryCodes(params): Promise<{
      revokedSessionIds: readonly string[];
    }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.userMfaFactor.update({
            where: { id: params.factorId },
            data: {
              verifiedAt: params.now,
              lastUsedAt: params.now,
              lastUsedTimestep: BigInt(params.timestep),
            },
          });

          await tx.userSecuritySetting.upsert({
            where: { userId: params.userId },
            create: {
              id: generateUuidV7(),
              userId: params.userId,
              isMfaEnabled: true,
              mfaEnforcedAt: params.now,
            },
            update: {
              isMfaEnabled: true,
              mfaEnforcedAt: params.now,
            },
          });

          await tx.userRecoveryCode.deleteMany({ where: { userId: params.userId } });
          if (params.recoveryCodeHashes.length > 0) {
            await tx.userRecoveryCode.createMany({
              data: params.recoveryCodeHashes.map((codeHash) => ({
                id: generateUuidV7(),
                userId: params.userId,
                codeHash,
              })),
            });
          }

          const otherSessions = await tx.authSession.findMany({
            where: {
              userId: params.userId,
              revokedAt: null,
              id: { not: params.currentSessionId },
            },
            select: { id: true },
          });

          if (otherSessions.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: otherSessions.map((s) => s.id) } },
              data: { revokedAt: params.now, revokeReason: 'MFA_ENABLED' },
            });
          }

          return { revokedSessionIds: otherSessions.map((s) => s.id) };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async updateMfaFactorLastUsed(factorId: string, timestep: number, now: Date): Promise<void> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        await client.userMfaFactor.update({
          where: { id: factorId },
          data: {
            lastUsedTimestep: BigInt(timestep),
            lastUsedAt: now,
          },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async consumeRecoveryCode(userId: string, codeHash: string, now: Date): Promise<boolean> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const updated = await client.userRecoveryCode.updateMany({
          where: {
            userId,
            codeHash,
            consumedAt: null,
          },
          data: { consumedAt: now },
        });
        return updated.count > 0;
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async countRemainingRecoveryCodes(userId: string): Promise<number> {
      ensureConfigured();
      if (!isUuid(userId)) return 0;
      try {
        const client = prismaManager.getClient();
        return await client.userRecoveryCode.count({
          where: { userId, consumedAt: null },
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async replaceRecoveryCodesAndRevokeOtherSessions(params): Promise<{
      revokedSessionIds: readonly string[];
    }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.userRecoveryCode.deleteMany({ where: { userId: params.userId } });
          if (params.recoveryCodeHashes.length > 0) {
            await tx.userRecoveryCode.createMany({
              data: params.recoveryCodeHashes.map((codeHash) => ({
                id: generateUuidV7(),
                userId: params.userId,
                codeHash,
              })),
            });
          }

          const otherSessions = await tx.authSession.findMany({
            where: {
              userId: params.userId,
              revokedAt: null,
              id: { not: params.currentSessionId },
            },
            select: { id: true },
          });
          if (otherSessions.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: otherSessions.map((s) => s.id) } },
              data: { revokedAt: params.now, revokeReason: 'MFA_RECOVERY_CODES_REGENERATED' },
            });
          }
          return { revokedSessionIds: otherSessions.map((s) => s.id) };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async disableMfaAndRevokeOtherSessions(params): Promise<{
      revokedSessionIds: readonly string[];
    }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        return await client.$transaction(async (tx) => {
          await tx.userMfaFactor.deleteMany({ where: { userId: params.userId } });
          await tx.userRecoveryCode.deleteMany({ where: { userId: params.userId } });
          await tx.userSecuritySetting.updateMany({
            where: { userId: params.userId },
            data: { isMfaEnabled: false, mfaEnforcedAt: null },
          });

          const otherSessions = await tx.authSession.findMany({
            where: {
              userId: params.userId,
              revokedAt: null,
              id: { not: params.currentSessionId },
            },
            select: { id: true },
          });
          if (otherSessions.length > 0) {
            await tx.authSession.updateMany({
              where: { id: { in: otherSessions.map((s) => s.id) } },
              data: { revokedAt: params.now, revokeReason: 'MFA_DISABLED' },
            });
          }
          return { revokedSessionIds: otherSessions.map((s) => s.id) };
        });
      } catch (err) {
        throw mapPrismaError(err);
      }
    },

    async recordKnownDeviceHash(
      userId: string,
      deviceHash: string,
      maxDevices = 20
    ): Promise<{ isNewDevice: boolean }> {
      ensureConfigured();
      try {
        const client = prismaManager.getClient();
        const existing = await client.userSecuritySetting.findUnique({
          where: { userId },
          select: { knownDeviceHashesJson: true },
        });
        const list = Array.isArray(existing?.knownDeviceHashesJson)
          ? existing.knownDeviceHashesJson.filter((v): v is string => typeof v === 'string')
          : [];
        const hadDevices = list.length > 0;
        const alreadyKnown = list.includes(deviceHash);
        if (alreadyKnown) {
          return { isNewDevice: false };
        }
        const nextList = [...list, deviceHash].slice(-maxDevices);
        await client.userSecuritySetting.upsert({
          where: { userId },
          create: {
            id: generateUuidV7(),
            userId,
            isMfaEnabled: false,
            knownDeviceHashesJson: nextList,
          },
          update: {
            knownDeviceHashesJson: nextList,
          },
        });
        return { isNewDevice: hadDevices };
      } catch {
        return { isNewDevice: false };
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
