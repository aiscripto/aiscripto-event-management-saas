import { Writable } from 'node:stream';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.ts';
import {
  createAuthAuditLogger,
  createAuthRateLimiter,
  createAuthService,
  createDefaultAuthService,
  createJwtManager,
  createMfaChallengeStore,
  createTokenRevocationStore,
  generateTotpCodeForTimestep,
  getCurrentTotpTimestep,
  type AccountVerificationTokenRecord,
  type AuthRepository,
  type AuthSessionRecord,
  type CreateAuthAuditLogInput,
  type PasswordResetTokenRecord,
  type TurnstileVerifier,
  type UserMfaFactorRecord,
  type UserWithAuthRelations,
} from '../../src/auth/index.ts';
import { buildAppConfig } from '../../src/config/config.ts';
import { loadEnvOrThrow } from '../../src/config/env.ts';
import { createDatabaseManager } from '../../src/database/connection.ts';
import { createPrismaClientManager } from '../../src/database/prisma.ts';
import { generateUuidV7 } from '../../src/database/uuid.ts';
import {
  createEmailService,
  type EmailMessage,
  type EmailProviderPort,
} from '../../src/email/index.ts';
import { ConflictError } from '../../src/errors/app-error.ts';
import { createLogger } from '../../src/logging/logger.ts';

/**
 * Contract-faithful in-memory AuthRepository test harness for HTTP/service tests
 * when no live PostgreSQL daemon is available in the container.
 * Production runtime strictly uses createPrismaAuthRepository against PostgreSQL.
 */
function createTestAuthRepository() {
  const users = new Map<string, UserWithAuthRelations>();
  const emailIndex = new Map<string, string>();
  const sessions = new Map<string, AuthSessionRecord>();
  const verificationTokens = new Map<string, AccountVerificationTokenRecord>();
  const passwordResetTokens = new Map<string, PasswordResetTokenRecord>();
  const mfaFactors = new Map<string, UserMfaFactorRecord>();
  const recoveryCodes = new Map<
    string,
    { id: string; userId: string; codeHash: string; consumedAt: Date | null }
  >();
  const knownDevices = new Map<string, string[]>();
  const auditLogs: CreateAuthAuditLogInput[] = [];

  const repo: AuthRepository = {
    configured: true,

    async findUserByEmail(emailNormalized) {
      const id = emailIndex.get(emailNormalized);
      return id ? (users.get(id) ?? null) : null;
    },

    async findUserById(userId) {
      return users.get(userId) ?? null;
    },

    async createUserWithCredential(input) {
      if (emailIndex.has(input.emailNormalized)) {
        throw new ConflictError('A record with the same unique value already exists.');
      }
      const now = new Date();
      const id = generateUuidV7();
      const relation: UserWithAuthRelations = {
        user: {
          id,
          emailNormalized: input.emailNormalized,
          emailVerifiedAt: null,
          status: 'ACTIVE',
          isPlatformAdmin: false,
          lastLoginAt: null,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        },
        credential: {
          id: generateUuidV7(),
          userId: id,
          passwordHash: input.passwordHash,
          pepperVersion: input.pepperVersion,
          passwordChangedAt: now,
          failedLoginCount: 0,
          lockedUntil: null,
        },
        profile: {
          fullName: input.fullName,
          displayName: null,
          jobTitle: null,
          locale: input.locale ?? 'en-US',
          timezone: input.timezone ?? 'UTC',
        },
        security: {
          isMfaEnabled: false,
          mfaEnforcedAt: null,
        },
        memberships: [],
      };
      users.set(id, relation);
      emailIndex.set(input.emailNormalized, id);

      if (input.verificationToken) {
        const vt: AccountVerificationTokenRecord = {
          id: generateUuidV7(),
          userId: id,
          tokenType: input.verificationToken.tokenType,
          tokenHash: input.verificationToken.tokenHash,
          targetEmail: input.verificationToken.targetEmail,
          expiresAt: input.verificationToken.expiresAt,
          consumedAt: null,
          createdAt: now,
        };
        verificationTokens.set(vt.id, vt);
      }

      return relation;
    },

    async recordFailedLogin(userId, failedLoginCount, lockedUntil) {
      const existing = users.get(userId);
      if (!existing || !existing.credential) return;
      users.set(userId, {
        ...existing,
        user: lockedUntil ? { ...existing.user, status: 'LOCKED' } : existing.user,
        credential: { ...existing.credential, failedLoginCount, lockedUntil },
      });
    },

    async recordSuccessfulLogin(userId, at) {
      const existing = users.get(userId);
      if (!existing || !existing.credential) return;
      users.set(userId, {
        ...existing,
        user: { ...existing.user, status: 'ACTIVE', lastLoginAt: at },
        credential: { ...existing.credential, failedLoginCount: 0, lockedUntil: null },
      });
    },

    async updatePasswordAndRevokeOtherSessions(params) {
      const existing = users.get(params.userId);
      if (existing && existing.credential) {
        users.set(params.userId, {
          ...existing,
          credential: {
            ...existing.credential,
            passwordHash: params.passwordHash,
            pepperVersion: params.pepperVersion,
            passwordChangedAt: params.changedAt,
            failedLoginCount: 0,
            lockedUntil: null,
          },
        });
      }
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt && sid !== params.currentSessionId) {
          sessions.set(sid, { ...session, revokedAt: params.changedAt, revokeReason: 'PASSWORD_CHANGED' });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async updateAccountStatus(params) {
      const existing = users.get(params.userId);
      if (existing) {
        users.set(params.userId, {
          ...existing,
          user: { ...existing.user, status: params.targetStatus, deletedAt: params.deletedAt },
        });
      }
      if (!params.revokeSessions) return [];
      const revokedIds: string[] = [];
      const now = new Date();
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: params.revokeReason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async createSession(input) {
      const now = new Date();
      const record: AuthSessionRecord = {
        id: generateUuidV7(),
        userId: input.userId,
        activeTenantId: input.activeTenantId,
        familyId: input.familyId,
        refreshTokenHash: input.refreshTokenHash,
        previousTokenHash: null,
        previousTokenGraceUntil: null,
        ipPrefix: input.ipPrefix,
        userAgent: input.userAgent,
        mfaVerifiedAt: null,
        expiresAt: input.expiresAt,
        lastSeenAt: now,
        revokedAt: null,
        revokeReason: null,
        createdAt: now,
      };
      sessions.set(record.id, record);
      return record;
    },

    async findSessionById(sessionId) {
      return sessions.get(sessionId) ?? null;
    },

    async findSessionByRefreshTokenHash(tokenHash) {
      for (const session of sessions.values()) {
        if (session.refreshTokenHash === tokenHash || session.previousTokenHash === tokenHash) {
          return session;
        }
      }
      return null;
    },

    async rotateSessionRefreshToken(params) {
      const existing = sessions.get(params.sessionId);
      if (!existing || existing.revokedAt || existing.refreshTokenHash !== params.previousTokenHash) {
        return null;
      }
      const next: AuthSessionRecord = {
        ...existing,
        previousTokenHash: params.previousTokenHash,
        previousTokenGraceUntil: params.graceUntil,
        refreshTokenHash: params.newRefreshTokenHash,
        expiresAt: params.expiresAt,
        lastSeenAt: params.now,
        ipPrefix: params.ipPrefix,
        userAgent: params.userAgent,
      };
      sessions.set(next.id, next);
      return next;
    },

    async revokeSession(sessionId, reason, now = new Date()) {
      const existing = sessions.get(sessionId);
      if (existing && !existing.revokedAt) {
        sessions.set(sessionId, { ...existing, revokedAt: now, revokeReason: reason });
      }
    },

    async revokeSessionFamily(familyId, reason, now = new Date()) {
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.familyId === familyId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: reason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async revokeAllUserSessions(userId, reason, now = new Date()) {
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === userId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: reason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async listActiveUserSessions(userId, now = new Date()) {
      return Array.from(sessions.values())
        .filter((s) => s.userId === userId && !s.revokedAt && s.expiresAt.getTime() > now.getTime())
        .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
    },

    async revokeOtherUserSessions(userId, currentSessionId, reason, now = new Date()) {
      const revokedIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === userId && !session.revokedAt && sid !== currentSessionId) {
          sessions.set(sid, { ...session, revokedAt: now, revokeReason: reason });
          revokedIds.push(sid);
        }
      }
      return revokedIds;
    },

    async cleanupExpiredAuthRecords(cutoff) {
      let deletedSessions = 0;
      for (const [sid, s] of sessions.entries()) {
        if (
          s.expiresAt.getTime() < cutoff.getTime() ||
          (s.revokedAt && s.revokedAt.getTime() < cutoff.getTime())
        ) {
          sessions.delete(sid);
          deletedSessions += 1;
        }
      }
      let deletedVerificationTokens = 0;
      for (const [id, vt] of verificationTokens.entries()) {
        if (
          vt.expiresAt.getTime() < cutoff.getTime() ||
          (vt.consumedAt && vt.consumedAt.getTime() < cutoff.getTime())
        ) {
          verificationTokens.delete(id);
          deletedVerificationTokens += 1;
        }
      }
      let deletedResetTokens = 0;
      for (const [id, rt] of passwordResetTokens.entries()) {
        if (
          rt.expiresAt.getTime() < cutoff.getTime() ||
          (rt.consumedAt && rt.consumedAt.getTime() < cutoff.getTime())
        ) {
          passwordResetTokens.delete(id);
          deletedResetTokens += 1;
        }
      }
      return { deletedSessions, deletedVerificationTokens, deletedResetTokens };
    },

    async createVerificationToken(input) {
      const now = new Date();
      for (const [id, existing] of verificationTokens.entries()) {
        if (
          existing.userId === input.userId &&
          existing.tokenType === input.tokenType &&
          existing.consumedAt === null
        ) {
          verificationTokens.set(id, { ...existing, consumedAt: now });
        }
      }
      const record: AccountVerificationTokenRecord = {
        id: generateUuidV7(),
        userId: input.userId,
        tokenType: input.tokenType,
        tokenHash: input.tokenHash,
        targetEmail: input.targetEmail,
        expiresAt: input.expiresAt,
        consumedAt: null,
        createdAt: now,
      };
      verificationTokens.set(record.id, record);
      return record;
    },

    async findVerificationTokenByHash(tokenHash) {
      for (const record of verificationTokens.values()) {
        if (record.tokenHash === tokenHash) {
          return record;
        }
      }
      return null;
    },

    async consumeVerificationTokenAndVerifyUser(params) {
      const record = verificationTokens.get(params.tokenId);
      if (
        !record ||
        record.userId !== params.userId ||
        record.consumedAt !== null ||
        record.expiresAt.getTime() <= params.verifiedAt.getTime()
      ) {
        return { consumed: false };
      }

      verificationTokens.set(record.id, { ...record, consumedAt: params.verifiedAt });

      const user = users.get(params.userId);
      if (user) {
        users.set(params.userId, {
          ...user,
          user: { ...user.user, emailVerifiedAt: params.verifiedAt },
        });
      }

      for (const [id, other] of verificationTokens.entries()) {
        if (
          other.userId === params.userId &&
          other.tokenType === 'EMAIL_VERIFICATION' &&
          other.consumedAt === null
        ) {
          verificationTokens.set(id, { ...other, consumedAt: params.verifiedAt });
        }
      }

      return { consumed: true };
    },

    async countRecentVerificationTokens(userId, since) {
      let count = 0;
      for (const record of verificationTokens.values()) {
        if (
          record.userId === userId &&
          record.tokenType === 'EMAIL_VERIFICATION' &&
          record.createdAt.getTime() >= since.getTime()
        ) {
          count += 1;
        }
      }
      return count;
    },

    async createPasswordResetToken(input) {
      const now = new Date();
      for (const [id, existing] of passwordResetTokens.entries()) {
        if (existing.userId === input.userId && existing.consumedAt === null) {
          passwordResetTokens.set(id, { ...existing, consumedAt: now });
        }
      }
      const record: PasswordResetTokenRecord = {
        id: generateUuidV7(),
        userId: input.userId,
        tokenHash: input.tokenHash,
        requestedIpHash: input.requestedIpHash,
        expiresAt: input.expiresAt,
        consumedAt: null,
        createdAt: now,
      };
      passwordResetTokens.set(record.id, record);
      return record;
    },

    async findPasswordResetTokenByHash(tokenHash) {
      for (const record of passwordResetTokens.values()) {
        if (record.tokenHash === tokenHash) {
          return record;
        }
      }
      return null;
    },

    async consumePasswordResetAndRevokeAllSessions(params) {
      const record = passwordResetTokens.get(params.tokenId);
      if (
        !record ||
        record.userId !== params.userId ||
        record.consumedAt !== null ||
        record.expiresAt.getTime() <= params.changedAt.getTime()
      ) {
        return { consumed: false, revokedSessionIds: [] };
      }

      passwordResetTokens.set(record.id, { ...record, consumedAt: params.changedAt });

      const existing = users.get(params.userId);
      if (existing && existing.credential) {
        users.set(params.userId, {
          ...existing,
          user:
            existing.user.status === 'LOCKED'
              ? { ...existing.user, status: 'ACTIVE' }
              : existing.user,
          credential: {
            ...existing.credential,
            passwordHash: params.passwordHash,
            pepperVersion: params.pepperVersion,
            passwordChangedAt: params.changedAt,
            failedLoginCount: 0,
            lockedUntil: null,
          },
        });
      }

      for (const [id, other] of passwordResetTokens.entries()) {
        if (other.userId === params.userId && other.consumedAt === null) {
          passwordResetTokens.set(id, { ...other, consumedAt: params.changedAt });
        }
      }

      const revokedSessionIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt) {
          sessions.set(sid, { ...session, revokedAt: params.changedAt, revokeReason: 'PASSWORD_RESET' });
          revokedSessionIds.push(sid);
        }
      }

      return { consumed: true, revokedSessionIds };
    },

    async countRecentPasswordResetTokens(userId, since) {
      let count = 0;
      for (const record of passwordResetTokens.values()) {
        if (record.userId === userId && record.createdAt.getTime() >= since.getTime()) {
          count += 1;
        }
      }
      return count;
    },

    async createPendingTotpFactor(input) {
      for (const [id, f] of mfaFactors.entries()) {
        if (f.userId === input.userId && f.factorType === 'TOTP' && f.verifiedAt === null) {
          mfaFactors.delete(id);
        }
      }
      const record: UserMfaFactorRecord = {
        id: input.id,
        userId: input.userId,
        factorType: 'TOTP',
        label: input.label,
        totpSecretCiphertext: Buffer.from(input.totpSecretCiphertext),
        kmsKeyId: input.kmsKeyId,
        encryptionVersion: input.encryptionVersion,
        lastUsedTimestep: null,
        verifiedAt: null,
        lastUsedAt: null,
        createdAt: new Date(),
      };
      mfaFactors.set(record.id, record);
      return record;
    },

    async findMfaFactorsByUserId(userId) {
      return Array.from(mfaFactors.values()).filter((f) => f.userId === userId);
    },

    async findMfaFactorById(userId, factorId) {
      const f = mfaFactors.get(factorId);
      return f && f.userId === userId ? f : null;
    },

    async activateTotpFactorAndStoreRecoveryCodes(params) {
      const factor = mfaFactors.get(params.factorId);
      if (factor) {
        mfaFactors.set(factor.id, {
          ...factor,
          verifiedAt: params.now,
          lastUsedAt: params.now,
          lastUsedTimestep: params.timestep,
        });
      }
      const existingUser = users.get(params.userId);
      if (existingUser) {
        users.set(params.userId, {
          ...existingUser,
          security: { isMfaEnabled: true, mfaEnforcedAt: params.now },
        });
      }
      for (const [id, rc] of recoveryCodes.entries()) {
        if (rc.userId === params.userId) recoveryCodes.delete(id);
      }
      for (const codeHash of params.recoveryCodeHashes) {
        const id = generateUuidV7();
        recoveryCodes.set(id, { id, userId: params.userId, codeHash, consumedAt: null });
      }
      const revokedSessionIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt && sid !== params.currentSessionId) {
          sessions.set(sid, { ...session, revokedAt: params.now, revokeReason: 'MFA_ENABLED' });
          revokedSessionIds.push(sid);
        }
      }
      return { revokedSessionIds };
    },

    async updateMfaFactorLastUsed(factorId, timestep, now) {
      const f = mfaFactors.get(factorId);
      if (f) {
        mfaFactors.set(factorId, { ...f, lastUsedTimestep: timestep, lastUsedAt: now });
      }
    },

    async consumeRecoveryCode(userId, codeHash, now) {
      for (const [id, rc] of recoveryCodes.entries()) {
        if (rc.userId === userId && rc.codeHash === codeHash && rc.consumedAt === null) {
          recoveryCodes.set(id, { ...rc, consumedAt: now });
          return true;
        }
      }
      return false;
    },

    async countRemainingRecoveryCodes(userId) {
      let count = 0;
      for (const rc of recoveryCodes.values()) {
        if (rc.userId === userId && rc.consumedAt === null) count += 1;
      }
      return count;
    },

    async replaceRecoveryCodesAndRevokeOtherSessions(params) {
      for (const [id, rc] of recoveryCodes.entries()) {
        if (rc.userId === params.userId) recoveryCodes.delete(id);
      }
      for (const codeHash of params.recoveryCodeHashes) {
        const id = generateUuidV7();
        recoveryCodes.set(id, { id, userId: params.userId, codeHash, consumedAt: null });
      }
      const revokedSessionIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt && sid !== params.currentSessionId) {
          sessions.set(sid, {
            ...session,
            revokedAt: params.now,
            revokeReason: 'MFA_RECOVERY_CODES_REGENERATED',
          });
          revokedSessionIds.push(sid);
        }
      }
      return { revokedSessionIds };
    },

    async disableMfaAndRevokeOtherSessions(params) {
      for (const [id, f] of mfaFactors.entries()) {
        if (f.userId === params.userId) mfaFactors.delete(id);
      }
      for (const [id, rc] of recoveryCodes.entries()) {
        if (rc.userId === params.userId) recoveryCodes.delete(id);
      }
      const existingUser = users.get(params.userId);
      if (existingUser) {
        users.set(params.userId, {
          ...existingUser,
          security: { isMfaEnabled: false, mfaEnforcedAt: null },
        });
      }
      const revokedSessionIds: string[] = [];
      for (const [sid, session] of sessions.entries()) {
        if (session.userId === params.userId && !session.revokedAt && sid !== params.currentSessionId) {
          sessions.set(sid, { ...session, revokedAt: params.now, revokeReason: 'MFA_DISABLED' });
          revokedSessionIds.push(sid);
        }
      }
      return { revokedSessionIds };
    },

    async recordKnownDeviceHash(userId, deviceHash, maxDevices = 20) {
      const list = knownDevices.get(userId) ?? [];
      const hadDevices = list.length > 0;
      if (list.includes(deviceHash)) {
        return { isNewDevice: false };
      }
      knownDevices.set(userId, [...list, deviceHash].slice(-maxDevices));
      return { isNewDevice: hadDevices };
    },

    async insertAuthAuditLog(input) {
      auditLogs.push(input);
    },
  };

  return {
    repo,
    users,
    sessions,
    verificationTokens,
    passwordResetTokens,
    mfaFactors,
    recoveryCodes,
    auditLogs,
    promoteToAdmin(userId: string) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, { ...existing, user: { ...existing.user, isPlatformAdmin: true } });
      }
    },
    enableMfa(userId: string) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, {
          ...existing,
          security: { isMfaEnabled: true, mfaEnforcedAt: new Date() },
        });
      }
    },
    verifyUserDirectly(userId: string) {
      const existing = users.get(userId);
      if (existing) {
        users.set(userId, {
          ...existing,
          user: { ...existing.user, emailVerifiedAt: new Date() },
        });
      }
    },
    expireAllVerificationTokens(userId: string) {
      for (const [id, record] of verificationTokens.entries()) {
        if (record.userId === userId) {
          verificationTokens.set(id, {
            ...record,
            expiresAt: new Date(Date.now() - 60_000),
          });
        }
      }
    },
    backdateVerificationTokens(userId: string, secondsAgo: number) {
      const ts = new Date(Date.now() - secondsAgo * 1000);
      for (const [id, record] of verificationTokens.entries()) {
        if (record.userId === userId) {
          verificationTokens.set(id, { ...record, createdAt: ts });
        }
      }
    },
    expirePreviousGrace(sessionId: string) {
      const existing = sessions.get(sessionId);
      if (existing) {
        sessions.set(sessionId, {
          ...existing,
          previousTokenGraceUntil: new Date(Date.now() - 10_000),
        });
      }
    },
    expireSession(sessionId: string) {
      const existing = sessions.get(sessionId);
      if (existing) {
        sessions.set(sessionId, {
          ...existing,
          expiresAt: new Date(Date.now() - 60_000),
        });
      }
    },
    makeSessionIdle(sessionId: string, daysAgo: number) {
      const existing = sessions.get(sessionId);
      if (existing) {
        sessions.set(sessionId, {
          ...existing,
          lastSeenAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
        });
      }
    },
    expireAllPasswordResetTokens(userId: string) {
      for (const [id, record] of passwordResetTokens.entries()) {
        if (record.userId === userId) {
          passwordResetTokens.set(id, {
            ...record,
            expiresAt: new Date(Date.now() - 60_000),
          });
        }
      }
    },
    backdatePasswordResetTokens(userId: string, secondsAgo: number) {
      const ts = new Date(Date.now() - secondsAgo * 1000);
      for (const [id, record] of passwordResetTokens.entries()) {
        if (record.userId === userId) {
          passwordResetTokens.set(id, { ...record, createdAt: ts });
        }
      }
    },
  };
}

function buildAuthTestApp(overrides?: {
  requireVerifiedEmailOnLogin?: boolean;
  verificationResendCooldownSeconds?: number;
  turnstileVerifier?: TurnstileVerifier;
}) {
  const env = loadEnvOrThrow({
    NODE_ENV: 'test',
    APP_URL: 'https://app.eventflow.test',
    PASSWORD_PEPPER: 'unit-test-pepper',
    AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN:
      overrides?.requireVerifiedEmailOnLogin === false ? 'false' : 'true',
    AUTH_VERIFICATION_RESEND_COOLDOWN_SECONDS: String(
      overrides?.verificationResendCooldownSeconds ?? 60
    ),
  });
  const config = buildAppConfig(env);
  const logger = createLogger({
    level: 'silent',
    destination: new Writable({
      write(_chunk, _enc, cb) {
        cb();
      },
    }),
  });
  const harness = createTestAuthRepository();
  const sentEmails: EmailMessage[] = [];
  const captureEmailProvider: EmailProviderPort = {
    name: 'smtp',
    configured: true,
    async send(message: EmailMessage) {
      sentEmails.push(message);
      return {
        messageId: `test-msg-${sentEmails.length}`,
        provider: 'smtp',
        accepted: true,
      };
    },
  };
  const emailService = createEmailService({
    provider: captureEmailProvider,
    logger,
    maxAttempts: 2,
    baseRetryDelayMs: 1,
  });

  const jwt = createJwtManager({
    issuer: config.security.authIssuer,
    audience: config.security.authAudience,
    accessTokenTtlSeconds: config.security.accessTokenTtlSeconds,
  });
  const rateLimiter = createAuthRateLimiter();
  const revocationStore = createTokenRevocationStore();
  const mfaChallengeStore = createMfaChallengeStore();
  const auditLogger = createAuthAuditLogger(logger, harness.repo);

  const authService = createAuthService({
    config,
    logger,
    repository: harness.repo,
    jwt,
    rateLimiter,
    revocationStore,
    mfaChallengeStore,
    auditLogger,
    emailService,
    turnstileVerifier: overrides?.turnstileVerifier,
  });

  const app = createApp({ env, config, logger, authService });
  return { app, harness, rateLimiter, jwt, sentEmails, authService, mfaChallengeStore };
}

function extractPasswordResetTokenFromEmail(email: EmailMessage): string {
  const match = /\/reset-password\?token=([A-Za-z0-9_-]+)/.exec(email.text);
  if (!match?.[1]) {
    throw new Error('Could not find password reset token in email text');
  }
  return decodeURIComponent(match[1]);
}

function extractRefreshCookie(setCookieHeader: string | string[] | undefined): string {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const line = list.find((c) => c.startsWith('ef_refresh='));
  if (!line) throw new Error('Missing ef_refresh Set-Cookie header');
  return line.split(';')[0] ?? '';
}

function extractVerificationTokenFromEmail(email: EmailMessage): string {
  const match = /\/verify-email\?token=([A-Za-z0-9_-]+)/.exec(email.text);
  if (!match?.[1]) {
    throw new Error('Could not find verification token in email text');
  }
  return decodeURIComponent(match[1]);
}

async function registerAndVerifyUser(
  app: ReturnType<typeof createApp>,
  sentEmails: EmailMessage[],
  params: { email: string; password: string; fullName: string }
) {
  const beforeCount = sentEmails.length;
  const regRes = await request(app).post('/api/v1/auth/register').send({
    email: params.email,
    password: params.password,
    passwordConfirmation: params.password,
    fullName: params.fullName,
    acceptedTerms: true,
  });
  expect(regRes.status).toBe(201);
  expect(regRes.body.data.requiresEmailVerification).toBe(true);
  expect(sentEmails.length).toBe(beforeCount + 1);

  const token = extractVerificationTokenFromEmail(sentEmails[sentEmails.length - 1]!);
  const verifyRes = await request(app).post('/api/v1/auth/verify-email').send({ token });
  expect(verifyRes.status).toBe(200);

  const loginRes = await request(app).post('/api/v1/auth/login').send({
    email: params.email,
    password: params.password,
  });
  expect(loginRes.status).toBe(200);

  return {
    regRes,
    verifyRes,
    loginRes,
    userId: regRes.body.data.user.id as string,
    accessToken: loginRes.body.data.accessToken as string,
    refreshCookie: extractRefreshCookie(loginRes.headers['set-cookie']),
  };
}

describe('Authentication API integration tests (supertest)', () => {
  it('exposes public Ed25519 JWKS on /.well-known/jwks.json', async () => {
    const { app } = buildAuthTestApp();
    const res = await request(app).get('/.well-known/jwks.json');

    expect(res.status).toBe(200);
    expect(res.body.keys).toHaveLength(1);
    expect(res.body.keys[0].alg).toBe('EdDSA');
    expect(res.body.keys[0].d).toBeUndefined();
  });

  it('validates registration fields (email, weak password, confirmation mismatch, terms, mass-assignment) and detects duplicate email', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp();

    // Mass-assignment attempt rejected
    const massAssignRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
      acceptedTerms: true,
      isPlatformAdmin: true,
    });
    expect(massAssignRes.status).toBe(422);

    // Invalid email rejected
    const invalidEmailRes = await request(app).post('/api/v1/auth/register').send({
      email: 'not-an-email',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
      acceptedTerms: true,
    });
    expect(invalidEmailRes.status).toBe(422);

    // Weak password rejected
    const weakRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'password12345',
      passwordConfirmation: 'password12345',
      fullName: 'Maya Chen',
      acceptedTerms: true,
    });
    expect(weakRes.status).toBe(422);

    // Password confirmation mismatch rejected
    const mismatchRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Different!Password#9284',
      fullName: 'Maya Chen',
      acceptedTerms: true,
    });
    expect(mismatchRes.status).toBe(422);
    expect(mismatchRes.body.fieldErrors?.[0]?.field).toBe('passwordConfirmation');

    // Terms not accepted rejected
    const termsRes = await request(app).post('/api/v1/auth/register').send({
      email: 'Maya@Example.com',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
      acceptedTerms: false,
    });
    expect(termsRes.status).toBe(422);
    expect(termsRes.body.fieldErrors?.[0]?.field).toBe('acceptedTerms');

    // Successful registration creates hashed credential & hashed verification token and sends email
    const res = await request(app).post('/api/v1/auth/register').send({
      email: '  Maya@Example.com  ',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Harbor!Lantern#9284',
      fullName: 'Maya Chen',
      acceptedTerms: true,
    });

    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.requiresEmailVerification).toBe(true);
    expect(res.body.data.verificationEmailSent).toBe(true);
    expect(res.body.data.accessToken).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.body.data.user.email).toBe('maya@example.com');
    expect(res.body.data.user.emailVerified).toBe(false);
    expect(res.body.data.user.isPlatformAdmin).toBe(false);
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Raw verification token was emailed, but only its SHA-256 hash is persisted
    expect(sentEmails).toHaveLength(1);
    const rawToken = extractVerificationTokenFromEmail(sentEmails[0]!);
    const storedTokens = Array.from(harness.verificationTokens.values());
    expect(storedTokens).toHaveLength(1);
    expect(storedTokens[0]!.tokenHash).not.toBe(rawToken);
    expect(storedTokens[0]!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const stored = await harness.repo.findUserByEmail('maya@example.com');
    expect(stored?.credential?.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored?.credential?.passwordHash).not.toContain('Harbor!Lantern#9284');

    // Duplicate email (case-insensitive) rejected with 409
    const dupRes = await request(app).post('/api/v1/auth/register').send({
      email: 'MAYA@example.com',
      password: 'Cedar!Bridge#4419',
      passwordConfirmation: 'Cedar!Bridge#4419',
      fullName: 'Maya Clone',
      acceptedTerms: true,
    });
    expect(dupRes.status).toBe(409);

    // Unverified user with WRONG password still gets generic 401 (anti-enumeration)
    const unverifiedWrongPwd = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'WrongPassword!1234',
    });
    expect(unverifiedWrongPwd.status).toBe(401);
    expect(unverifiedWrongPwd.body.errId).toBe('ERR-001');

    // Unverified user with CORRECT password gets 403 ERR-009 AUTH_EMAIL_NOT_VERIFIED
    const unverifiedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'Harbor!Lantern#9284',
    });
    expect(unverifiedLogin.status).toBe(403);
    expect(unverifiedLogin.body.errId).toBe('ERR-009');
    expect(unverifiedLogin.body.code).toBe('AUTH_EMAIL_NOT_VERIFIED');

    // Verify email with single-use token -> 200 OK
    const verifyRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: rawToken });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);
    expect(verifyRes.body.data.email).toBe('maya@example.com');

    // Reusing the same verification token fails with 409 ERR-014
    const reuseRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: rawToken });
    expect(reuseRes.status).toBe(409);
    expect(reuseRes.body.errId).toBe('ERR-014');
    expect(reuseRes.body.meta?.alreadyVerified).toBe(true);

    // Login now succeeds and issues accessToken + HttpOnly refresh cookie
    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'maya@example.com',
      password: 'Harbor!Lantern#9284',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.emailVerified).toBe(true);
    expect(extractRefreshCookie(loginRes.headers['set-cookie'])).toMatch(/^ef_refresh=/);

    // Protected /me & /users/me succeed with Bearer token
    const token = loginRes.body.data.accessToken as string;
    const meRes = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('maya@example.com');
    expect(meRes.body.data.emailVerified).toBe(true);

    const aliasRes = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`);
    expect(aliasRes.status).toBe(200);
    expect(aliasRes.body.data.id).toBe(meRes.body.data.id);

    // Protected routes reject unauthenticated / malformed / expired requests
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer bad.token.val')).status
    ).toBe(401);

    // Raw verification token never leaked into audit logs
    expect(JSON.stringify(harness.auditLogs)).not.toContain(rawToken);
  });

  it('handles invalid tokens, expired tokens, resend invalidation, anti-enumeration resend, and Turnstile bot checks', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp({
      verificationResendCooldownSeconds: 5,
    });

    // Invalid token -> 400 ERR-012
    const invalidRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: 'nonexistent-token-1234567890' });
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body.errId).toBe('ERR-012');

    // Register user and expire initial token
    const reg = await request(app).post('/api/v1/auth/register').send({
      email: 'nina@example.com',
      password: 'Lantern!Harbor#3381',
      passwordConfirmation: 'Lantern!Harbor#3381',
      fullName: 'Nina Brooks',
      acceptedTerms: true,
    });
    expect(reg.status).toBe(201);
    const userId = reg.body.data.user.id as string;
    const firstToken = extractVerificationTokenFromEmail(sentEmails[0]!);

    harness.expireAllVerificationTokens(userId);
    const expiredRes = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: firstToken });
    expect(expiredRes.status).toBe(410);
    expect(expiredRes.body.errId).toBe('ERR-013');

    // Anti-enumeration: resend for unknown email returns identical 202 response
    const unknownResend = await request(app)
      .post('/api/v1/auth/verify-email/resend')
      .send({ email: 'does-not-exist@example.com' });
    expect(unknownResend.status).toBe(202);
    expect(unknownResend.body.data.accepted).toBe(true);

    // Backdate token past cooldown so resend issues a new token and invalidates the old one
    harness.backdateVerificationTokens(userId, 120);
    const resendRes = await request(app)
      .post('/api/v1/auth/verify-email/resend')
      .send({ email: 'nina@example.com' });
    expect(resendRes.status).toBe(202);
    expect(resendRes.body.data.message).toBe(unknownResend.body.data.message);
    expect(sentEmails).toHaveLength(2);

    const secondToken = extractVerificationTokenFromEmail(sentEmails[1]!);
    expect(secondToken).not.toBe(firstToken);

    // Old token is now consumed/invalidated (409)
    const oldTokenAttempt = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: firstToken });
    expect(oldTokenAttempt.status).toBe(409);

    // New token succeeds
    const verifyNew = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: secondToken });
    expect(verifyNew.status).toBe(200);
    expect(verifyNew.body.data.verified).toBe(true);

    // Turnstile bot protection blocks automated registration when enabled and token fails
    const botApp = buildAuthTestApp({
      turnstileVerifier: {
        enabled: true,
        async verify(token) {
          return {
            verified: token === 'valid-human-turnstile-token',
            errorCodes: token === 'valid-human-turnstile-token' ? [] : ['invalid-input-response'],
          };
        },
      },
    });

    const botReject = await request(botApp.app).post('/api/v1/auth/register').send({
      email: 'bot@example.com',
      password: 'Harbor!Lantern#9284',
      passwordConfirmation: 'Harbor!Lantern#9284',
      fullName: 'Bot User',
      acceptedTerms: true,
      turnstileToken: 'bad-token',
    });
    expect(botReject.status).toBe(403);
    expect(botReject.body.errId).toBe('ERR-015');
  });

  it('handles generic invalid credentials, 5-attempt account lockout (423), and MFA challenge (403 ERR-003)', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp();

    const { userId } = await registerAndVerifyUser(app, sentEmails, {
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
      fullName: 'Alex Rivera',
    });

    // Unknown email vs wrong password emit identical generic 401 ERR-001 detail
    const unknownRes = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'WrongPassword!123',
    });
    const wrongRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword!123',
    });

    expect(unknownRes.status).toBe(401);
    expect(wrongRes.status).toBe(401);
    expect(unknownRes.body.errId).toBe('ERR-001');
    expect(wrongRes.body.errId).toBe('ERR-001');
    expect(unknownRes.body.detail).toBe(wrongRes.body.detail);

    // 4 more failures trigger 423 lockout on attempt #5
    for (let i = 0; i < 3; i++) {
      const fail = await request(app).post('/api/v1/auth/login').send({
        email: 'alex@example.com',
        password: 'WrongPassword!123',
      });
      expect(fail.status).toBe(401);
    }

    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'WrongPassword!123',
    });
    expect(lockedRes.status).toBe(423);
    expect(lockedRes.body.errId).toBe('ERR-002');

    // Even valid password blocked while locked
    const whileLocked = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
    });
    expect(whileLocked.status).toBe(423);

    // Unlock via repository and enable MFA -> login returns 403 ERR-003
    await harness.repo.recordSuccessfulLogin(userId, new Date());
    harness.enableMfa(userId);
    const mfaRes = await request(app).post('/api/v1/auth/login').send({
      email: 'alex@example.com',
      password: 'Cedar!Bridge#4419',
    });
    expect(mfaRes.status).toBe(403);
    expect(mfaRes.body.errId).toBe('ERR-003');
  });

  it('rotates refresh cookies, requires CSRF header/Origin, detects replay reuse, and revokes on logout', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp();

    const { refreshCookie: cookie1 } = await registerAndVerifyUser(app, sentEmails, {
      email: 'sam@example.com',
      password: 'Orchid!Compass#7731',
      fullName: 'Sam Patel',
    });

    // Session probe accurately reflects missing vs present refresh cookie without 401 noise
    const probeEmpty = await request(app).get('/api/v1/auth/session');
    expect(probeEmpty.status).toBe(200);
    expect(probeEmpty.body.data).toEqual({
      hasSessionCookie: false,
      databaseConfigured: true,
    });

    const probePresent = await request(app).get('/api/v1/auth/session').set('Cookie', cookie1);
    expect(probePresent.status).toBe(200);
    expect(probePresent.body.data).toEqual({
      hasSessionCookie: true,
      databaseConfigured: true,
    });

    // CSRF rejection without Origin or X-Requested-With
    const csrfFail = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1);
    expect(csrfFail.status).toBe(403);

    // Valid refresh rotates cookie
    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(refresh1.status).toBe(200);
    const cookie2 = extractRefreshCookie(refresh1.headers['set-cookie']);
    expect(cookie2).not.toBe(cookie1);

    // Expire grace window and replay old cookie1 -> triggers family revocation (401 ERR-004)
    const [sessionId] = harness.sessions.keys();
    harness.expirePreviousGrace(sessionId!);

    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie1)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(replay.status).toBe(401);
    expect(replay.body.errId).toBe('ERR-004');

    // Newly rotated cookie2 is now also revoked because entire family was killed
    const afterReuse = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie2)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(afterReuse.status).toBe(401);

    // Fresh login + logout immediately revokes access token
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'sam@example.com',
      password: 'Orchid!Compass#7731',
    });
    const accessToken = login.body.data.accessToken as string;
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(logoutRes.status).toBe(204);

    const postLogoutMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(postLogoutMe.status).toBe(401);
  });

  it('supports password change (revoking other sessions) and admin account suspension/reactivation', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp();

    const { userId, accessToken: sessionAToken } = await registerAndVerifyUser(app, sentEmails, {
      email: 'jordan@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Jordan Lee',
    });

    const sessionBLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const sessionBToken = sessionBLogin.body.data.accessToken as string;

    // Password change revokes session B while keeping current session A valid
    const changeRes = await request(app)
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${sessionAToken}`)
      .send({
        currentPassword: 'Harbor!Lantern#9284',
        newPassword: 'Summit!Beacon#5521',
      });
    expect(changeRes.status).toBe(200);
    expect(changeRes.body.data.revokedOtherSessions).toBe(1);

    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionBToken}`))
        .status
    ).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionAToken}`))
        .status
    ).toBe(200);

    // Non-admin rejected from status lifecycle endpoint
    const nonAdminSuspend = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${sessionAToken}`)
      .send({ action: 'suspend', reason: 'Unauthorized attempt' });
    expect(nonAdminSuspend.status).toBe(403);

    // Admin suspends user -> active token immediately blocked
    const admin = await registerAndVerifyUser(app, sentEmails, {
      email: 'admin@example.com',
      password: 'Vault!Anchor#8812',
      fullName: 'Platform Admin',
    });
    harness.promoteToAdmin(admin.userId);
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@example.com',
      password: 'Vault!Anchor#8812',
    });
    const adminToken = adminLogin.body.data.accessToken as string;

    const suspendRes = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'suspend', reason: 'Policy investigation' });
    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.status).toBe('SUSPENDED');

    // Active session was immediately revoked upon suspension -> 401
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${sessionAToken}`))
        .status
    ).toBe(401);

    const suspendedLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jordan@example.com',
      password: 'Summit!Beacon#5521',
    });
    expect(suspendedLogin.status).toBe(403);
    expect(suspendedLogin.body.errId).toBe('ERR-008');

    // Admin reactivates user -> login succeeds again
    const reactivateRes = await request(app)
      .patch(`/api/v1/auth/users/${userId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'activate', reason: 'Investigation cleared' });
    expect(reactivateRes.status).toBe(200);
    expect(reactivateRes.body.data.status).toBe('ACTIVE');

    // Audit log recorded events without leaking raw passwords or tokens
    const serializedAudits = JSON.stringify(harness.auditLogs);
    expect(harness.auditLogs.length).toBeGreaterThanOrEqual(6);
    expect(serializedAudits).not.toContain('Harbor!Lantern#9284');
    expect(serializedAudits).not.toContain('Summit!Beacon#5521');
    expect(serializedAudits).not.toContain(sessionAToken);
  });

  it('throttles repeated login and resend verification requests with 429 Too Many Requests', async () => {
    const { app } = buildAuthTestApp();
    let hitLoginRateLimit = false;
    for (let i = 0; i < 12; i++) {
      const res = await request(app).post('/api/v1/auth/login').send({
        email: 'throttle@example.com',
        password: 'WrongPassword!123',
      });
      if (res.status === 429) {
        hitLoginRateLimit = true;
        expect(res.body.errId).toBe('ERR-094');
        expect(res.headers['retry-after']).toBeDefined();
        break;
      }
    }
    expect(hitLoginRateLimit).toBe(true);

    let hitResendRateLimit = false;
    for (let i = 0; i < 5; i++) {
      const res = await request(app).post('/api/v1/auth/verify-email/resend').send({
        email: 'throttle-resend@example.com',
      });
      if (res.status === 429) {
        hitResendRateLimit = true;
        expect(res.body.errId).toBe('ERR-094');
        break;
      }
    }
    expect(hitResendRateLimit).toBe(true);
  });

  it('fails closed with honest 503 Service Unavailable when PostgreSQL is not configured (zero fake auth)', async () => {
    const env = loadEnvOrThrow({ NODE_ENV: 'test' });
    const config = buildAppConfig(env);
    const logger = createLogger({
      level: 'silent',
      destination: new Writable({
        write(_chunk, _enc, cb) {
          cb();
        },
      }),
    });
    const db = createDatabaseManager(config, logger);
    const prisma = createPrismaClientManager(config, logger, db);
    const authService = createDefaultAuthService({ config, logger, prisma });
    const app = createApp({ env, config, logger, authService });

    const sessionProbe = await request(app).get('/api/v1/auth/session');
    expect(sessionProbe.status).toBe(200);
    expect(sessionProbe.body.data).toEqual({
      hasSessionCookie: false,
      databaseConfigured: false,
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'real@example.com',
      password: 'AnyPassword!1234',
    });

    expect(loginRes.status).toBe(503);
    expect(loginRes.headers['content-type']).toContain('application/problem+json');
    expect(loginRes.body.code).toBe('SERVICE_OVERLOADED_RETRY_AFTER');
  });

  it('lists active sessions without token hashes, enforces session expiration/idle timeout, revokes single/other/all sessions, and prunes expired records', async () => {
    const { app, harness, sentEmails, authService } = buildAuthTestApp();

    const alice = await registerAndVerifyUser(app, sentEmails, {
      email: 'alice@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Alice Mercer',
    });
    const bob = await registerAndVerifyUser(app, sentEmails, {
      email: 'bob@example.com',
      password: 'Summit!Beacon#5521',
      fullName: 'Bob Carter',
    });

    // Create two more sessions for Alice
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0')
      .send({ email: 'alice@example.com', password: 'Harbor!Lantern#9284' });
    const login3 = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1')
      .send({ email: 'alice@example.com', password: 'Harbor!Lantern#9284' });

    const token2 = login2.body.data.accessToken as string;
    const token3 = login3.body.data.accessToken as string;
    const cookie3 = extractRefreshCookie(login3.headers['set-cookie']);

    // List active sessions -> 3 sessions, no sensitive hashes exposed
    const listRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.sessions).toHaveLength(3);
    const serialized = JSON.stringify(listRes.body.data.sessions);
    expect(serialized).not.toContain('refreshTokenHash');
    expect(serialized).not.toContain('previousTokenHash');
    expect(serialized).not.toContain('familyId');

    const currentSession = listRes.body.data.sessions.find((s: { isCurrent: boolean }) => s.isCurrent);
    const otherSessions = listRes.body.data.sessions.filter((s: { isCurrent: boolean }) => !s.isCurrent);
    expect(currentSession).toBeDefined();
    expect(otherSessions).toHaveLength(2);

    // Bob cannot revoke Alice's session (IDOR -> 404)
    const idorRes = await request(app)
      .delete(`/api/v1/auth/sessions/${otherSessions[0].id}`)
      .set('Authorization', `Bearer ${bob.accessToken}`);
    expect(idorRes.status).toBe(404);

    // Idle timeout expires session 3 on refresh
    const session3Record = Array.from(harness.sessions.values()).find(
      (s) => s.userId === alice.userId && s.userAgent?.includes('iPhone')
    );
    expect(session3Record).toBeDefined();
    harness.makeSessionIdle(session3Record!.id, 10);
    const idleRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie3)
      .set('X-Requested-With', 'EventFlow-Web');
    expect(idleRefresh.status).toBe(401);

    // Revoke session 2 specifically -> token2 immediately invalidated
    const session2Record = Array.from(harness.sessions.values()).find(
      (s) => s.userId === alice.userId && s.userAgent?.includes('Chrome')
    );
    const revokeOne = await request(app)
      .delete(`/api/v1/auth/sessions/${session2Record!.id}`)
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(revokeOne.status).toBe(200);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token2}`)).status
    ).toBe(401);

    // Create another session then call revoke-others
    const login4 = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const token4 = login4.body.data.accessToken as string;
    const revokeOthers = await request(app)
      .post('/api/v1/auth/sessions/revoke-others')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(revokeOthers.status).toBe(200);
    expect(revokeOthers.body.data.revokedCount).toBe(1);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token4}`)).status
    ).toBe(401);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${alice.accessToken}`))
        .status
    ).toBe(200);

    // Logout-all revokes remaining current session
    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Authorization', `Bearer ${alice.accessToken}`);
    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body.data.revokedCount).toBeGreaterThanOrEqual(1);
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${alice.accessToken}`))
        .status
    ).toBe(401);

    // Cleanup removes expired/revoked sessions & tokens
    const cleanup = await authService.cleanupExpiredAuthRecords(0);
    expect(cleanup.deletedSessions).toBeGreaterThanOrEqual(1);
    void token3;
  });

  it('supports end-to-end forgot/reset password with anti-enumeration, single-use/expired token handling, password reuse block, and full session revocation', async () => {
    const { app, harness, sentEmails } = buildAuthTestApp();

    const user = await registerAndVerifyUser(app, sentEmails, {
      email: 'elena@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Elena Vance',
    });

    // Anti-enumeration: unknown email returns identical 202 response
    const unknownForgot = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'ghost@example.com' });
    expect(unknownForgot.status).toBe(202);

    const forgotRes = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'ELENA@example.com' });
    expect(forgotRes.status).toBe(202);
    expect(forgotRes.body.data.message).toBe(unknownForgot.body.data.message);

    const resetEmail1 = sentEmails[sentEmails.length - 1]!;
    expect(resetEmail1.templateName).toBe('password_reset');
    const rawToken1 = extractPasswordResetTokenFromEmail(resetEmail1);

    // Raw reset token is NOT stored in repository
    const storedReset = Array.from(harness.passwordResetTokens.values());
    expect(storedReset).toHaveLength(1);
    expect(storedReset[0]!.tokenHash).not.toBe(rawToken1);
    expect(storedReset[0]!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    // Invalid token -> 400 ERR-016
    const invalidReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: 'totally-invalid-reset-token-123456',
      newPassword: 'Summit!Beacon#5521',
      newPasswordConfirmation: 'Summit!Beacon#5521',
    });
    expect(invalidReset.status).toBe(400);
    expect(invalidReset.body.errId).toBe('ERR-016');

    // Expire token 1 -> 410 ERR-017
    harness.expireAllPasswordResetTokens(user.userId);
    const expiredReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawToken1,
      newPassword: 'Summit!Beacon#5521',
      newPasswordConfirmation: 'Summit!Beacon#5521',
    });
    expect(expiredReset.status).toBe(410);
    expect(expiredReset.body.errId).toBe('ERR-017');

    // Backdate past cooldown and request a fresh reset token
    harness.backdatePasswordResetTokens(user.userId, 120);
    const forgotRes2 = await request(app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'elena@example.com' });
    expect(forgotRes2.status).toBe(202);
    const rawToken2 = extractPasswordResetTokenFromEmail(sentEmails[sentEmails.length - 1]!);
    expect(rawToken2).not.toBe(rawToken1);

    // Password confirmation mismatch -> 422
    const mismatchReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawToken2,
      newPassword: 'Summit!Beacon#5521',
      newPasswordConfirmation: 'Mismatch!Beacon#5521',
    });
    expect(mismatchReset.status).toBe(422);

    // Reusing current password -> 422 PASSWORD_REUSED
    const reusePwdReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawToken2,
      newPassword: 'Harbor!Lantern#9284',
      newPasswordConfirmation: 'Harbor!Lantern#9284',
    });
    expect(reusePwdReset.status).toBe(422);
    expect(reusePwdReset.body.fieldErrors?.[0]?.rule).toBe('PASSWORD_REUSED');

    // Successful reset -> 200, revokes all active sessions, sends password changed notice
    const successReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawToken2,
      newPassword: 'Summit!Beacon#5521',
      newPasswordConfirmation: 'Summit!Beacon#5521',
    });
    expect(successReset.status).toBe(200);
    expect(successReset.body.data.reset).toBe(true);
    expect(successReset.body.data.revokedSessions).toBeGreaterThanOrEqual(1);
    expect(sentEmails[sentEmails.length - 1]?.templateName).toBe('password_changed_notice');

    // Reusing the reset token -> 409 ERR-018
    const reusedTokenReset = await request(app).post('/api/v1/auth/password/reset').send({
      token: rawToken2,
      newPassword: 'Canyon!Timber#7744',
      newPasswordConfirmation: 'Canyon!Timber#7744',
    });
    expect(reusedTokenReset.status).toBe(409);
    expect(reusedTokenReset.body.errId).toBe('ERR-018');

    // Old active session was revoked immediately
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${user.accessToken}`))
        .status
    ).toBe(401);

    // Old password fails; new password succeeds
    expect(
      (
        await request(app)
          .post('/api/v1/auth/login')
          .send({ email: 'elena@example.com', password: 'Harbor!Lantern#9284' })
      ).status
    ).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'elena@example.com', password: 'Summit!Beacon#5521' });
    expect(newLogin.status).toBe(200);

    // Raw reset tokens and passwords never leaked into audit logs
    const serializedAudits = JSON.stringify(harness.auditLogs);
    expect(serializedAudits).not.toContain(rawToken1);
    expect(serializedAudits).not.toContain(rawToken2);
    expect(serializedAudits).not.toContain('Summit!Beacon#5521');
  });

  it('supports end-to-end TOTP MFA enrollment, encrypted storage, challenge login, single-use recovery codes, regeneration, and disablement', async () => {
    const { app, harness, sentEmails, mfaChallengeStore } = buildAuthTestApp();

    const user = await registerAndVerifyUser(app, sentEmails, {
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Priya Nair',
    });

    // Second session created before MFA activation so we verify session revocation on sensitive changes
    const otherLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const otherToken = otherLogin.body.data.accessToken as string;

    // Enrollment requires correct currentPassword
    const badPwdEnroll = await request(app)
      .post('/api/v1/auth/mfa/totp/enroll')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ currentPassword: 'WrongPassword!1234' });
    expect(badPwdEnroll.status).toBe(401);

    // Valid enrollment returns QR code SVG + manual key, stores encrypted ciphertext only
    const enrollRes = await request(app)
      .post('/api/v1/auth/mfa/totp/enroll')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ currentPassword: 'Harbor!Lantern#9284', label: 'Work Phone' });
    expect(enrollRes.status).toBe(200);
    const { factorId, manualEntryKey, qrCodeSvgDataUri } = enrollRes.body.data as {
      factorId: string;
      manualEntryKey: string;
      qrCodeSvgDataUri: string;
    };
    expect(qrCodeSvgDataUri).toMatch(/^data:image\/svg\+xml;base64,/);

    const storedFactor = harness.mfaFactors.get(factorId);
    expect(storedFactor?.totpSecretCiphertext).toBeDefined();
    expect(storedFactor?.totpSecretCiphertext?.toString('utf8')).not.toContain(manualEntryKey);

    // Invalid TOTP rejected on activation
    const badActivate = await request(app)
      .post('/api/v1/auth/mfa/totp/activate')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ factorId, code: '000000' });
    expect(badActivate.status).toBe(401);
    expect(badActivate.body.errId).toBe('ERR-020');

    // Valid TOTP activates MFA, returns 10 recovery codes, revokes other session
    const step0 = getCurrentTotpTimestep() - 1;
    const activateRes = await request(app)
      .post('/api/v1/auth/mfa/totp/activate')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ factorId, code: generateTotpCodeForTimestep(manualEntryKey, step0) });
    expect(activateRes.status).toBe(200);
    expect(activateRes.body.data.mfaEnabled).toBe(true);
    expect(activateRes.body.data.recoveryCodes).toHaveLength(10);
    expect(activateRes.body.data.revokedOtherSessions).toBe(1);

    // Other session was revoked immediately
    expect(
      (await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${otherToken}`))
        .status
    ).toBe(401);

    // GET /mfa/status never exposes secrets or ciphertext
    const statusRes = await request(app)
      .get('/api/v1/auth/mfa/status')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.mfaEnabled).toBe(true);
    expect(statusRes.body.data.remainingRecoveryCodes).toBe(10);
    expect(JSON.stringify(statusRes.body)).not.toContain(manualEntryKey);

    // Primary login now returns 403 ERR-003 with challenge token and NO session/cookie
    const mfaLoginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
    });
    expect(mfaLoginRes.status).toBe(403);
    expect(mfaLoginRes.body.errId).toBe('ERR-003');
    expect(mfaLoginRes.headers['set-cookie']).toBeUndefined();
    const challengeToken1 = mfaLoginRes.body.meta.mfaChallengeToken as string;
    expect(challengeToken1).toBeDefined();

    // Invalid TOTP on challenge -> 401 ERR-020
    const badMfaVerify = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: challengeToken1,
      code: '999999',
      method: 'totp',
    });
    expect(badMfaVerify.status).toBe(401);
    expect(badMfaVerify.body.errId).toBe('ERR-020');

    // Valid TOTP completes login and issues session + refresh cookie
    const step1 = getCurrentTotpTimestep();
    const okMfaVerify = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: challengeToken1,
      code: generateTotpCodeForTimestep(manualEntryKey, step1),
      method: 'totp',
    });
    expect(okMfaVerify.status).toBe(200);
    expect(okMfaVerify.body.data.accessToken).toBeDefined();
    expect(extractRefreshCookie(okMfaVerify.headers['set-cookie'])).toMatch(/^ef_refresh=/);

    // Reusing the same challenge token fails with 401 ERR-019
    const reuseChallenge = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: challengeToken1,
      code: generateTotpCodeForTimestep(manualEntryKey, step1 + 1),
      method: 'totp',
    });
    expect(reuseChallenge.status).toBe(401);
    expect(reuseChallenge.body.errId).toBe('ERR-019');

    // Expired challenge rejected
    const expiredChallenge = await mfaChallengeStore.create({
      userId: user.userId,
      activeTenantId: null,
      membershipId: null,
      ttlSeconds: -1,
    });
    const expiredVerify = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: expiredChallenge.rawToken,
      code: generateTotpCodeForTimestep(manualEntryKey, step1 + 1),
      method: 'totp',
    });
    expect(expiredVerify.status).toBe(401);
    expect(expiredVerify.body.errId).toBe('ERR-019');

    // Recovery code login works once and cannot be reused
    const recoveryCodes1 = activateRes.body.data.recoveryCodes as string[];
    const loginForRecovery = await request(app).post('/api/v1/auth/login').send({
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const challengeToken2 = loginForRecovery.body.meta.mfaChallengeToken as string;

    const recoveryVerify = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: challengeToken2,
      code: recoveryCodes1[0]!,
      method: 'recovery_code',
    });
    expect(recoveryVerify.status).toBe(200);

    // Reusing same recovery code fails on a fresh challenge
    const loginForRecoveryReuse = await request(app).post('/api/v1/auth/login').send({
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const challengeToken3 = loginForRecoveryReuse.body.meta.mfaChallengeToken as string;
    const reuseRecovery = await request(app).post('/api/v1/auth/mfa/verify').send({
      mfaChallengeToken: challengeToken3,
      code: recoveryCodes1[0]!,
      method: 'recovery_code',
    });
    expect(reuseRecovery.status).toBe(401);
    expect(reuseRecovery.body.errId).toBe('ERR-020');

    // Regenerate recovery codes (requires password + TOTP)
    const regenRes = await request(app)
      .post('/api/v1/auth/mfa/recovery-codes/regenerate')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        currentPassword: 'Harbor!Lantern#9284',
        code: generateTotpCodeForTimestep(manualEntryKey, step1 + 1),
      });
    expect(regenRes.status).toBe(200);
    const recoveryCodes2 = regenRes.body.data.recoveryCodes as string[];
    expect(recoveryCodes2).toHaveLength(10);

    // Disable MFA using password + one of the regenerated recovery codes
    const disableRes = await request(app)
      .post('/api/v1/auth/mfa/disable')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        currentPassword: 'Harbor!Lantern#9284',
        code: recoveryCodes2[0]!,
      });
    expect(disableRes.status).toBe(200);
    expect(disableRes.body.data.mfaEnabled).toBe(false);

    // Login now succeeds directly without MFA challenge
    const postDisableLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'mfa-user@example.com',
      password: 'Harbor!Lantern#9284',
    });
    expect(postDisableLogin.status).toBe(200);

    // Secrets & recovery codes never leaked into audit logs
    const serializedAudits = JSON.stringify(harness.auditLogs);
    expect(serializedAudits).not.toContain(manualEntryKey);
    expect(serializedAudits).not.toContain(recoveryCodes1[0]!);
    expect(serializedAudits).not.toContain(recoveryCodes2[0]!);
  });

  it('enforces Prompt 030 security regressions: DB-backed session revocation, MFA management rate limit, 413 payload limit, CORS allowlist, and security headers', async () => {
    const env = loadEnvOrThrow({
      NODE_ENV: 'test',
      APP_URL: 'https://app.eventflow.test',
      CORS_ALLOWED_ORIGINS: 'https://app.eventflow.test',
      PASSWORD_PEPPER: 'unit-test-pepper',
      AUTH_REQUIRE_VERIFIED_EMAIL_ON_LOGIN: 'true',
    });
    const config = buildAppConfig(env);
    const logger = createLogger({
      level: 'silent',
      destination: new Writable({
        write(_chunk, _enc, cb) {
          cb();
        },
      }),
    });
    const harness = createTestAuthRepository();
    const sentEmails: EmailMessage[] = [];
    const emailService = createEmailService({
      provider: {
        name: 'smtp',
        configured: true,
        async send(m) {
          sentEmails.push(m);
          return { messageId: `m-${sentEmails.length}`, provider: 'smtp', accepted: true };
        },
      },
      logger,
      maxAttempts: 1,
      baseRetryDelayMs: 0,
    });
    const jwt = createJwtManager({
      issuer: config.security.authIssuer,
      audience: config.security.authAudience,
      accessTokenTtlSeconds: config.security.accessTokenTtlSeconds,
    });
    const authService = createAuthService({
      config,
      logger,
      repository: harness.repo,
      jwt,
      rateLimiter: createAuthRateLimiter(),
      revocationStore: createTokenRevocationStore(),
      mfaChallengeStore: createMfaChallengeStore(),
      auditLogger: createAuthAuditLogger(logger, harness.repo),
      emailService,
    });
    const app = createApp({ env, config, logger, authService });

    const user = await registerAndVerifyUser(app, sentEmails, {
      email: 'sec-audit@example.com',
      password: 'Harbor!Lantern#9284',
      fullName: 'Security Audit User',
    });

    // VULN-01 regression: session revoked directly in DB (bypassing in-memory deny-list) -> 401
    const [sessionId] = harness.sessions.keys();
    await harness.repo.revokeSession(sessionId!, 'DB_ADMIN_REVOKE');
    const postDbRevoke = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${user.accessToken}`);
    expect(postDbRevoke.status).toBe(401);

    // Fresh login for remaining checks
    const freshLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'sec-audit@example.com',
      password: 'Harbor!Lantern#9284',
    });
    const freshToken = freshLogin.body.data.accessToken as string;

    // Security headers & strict CORS allowlist
    const corsOk = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${freshToken}`)
      .set('Origin', 'https://app.eventflow.test');
    expect(corsOk.status).toBe(200);
    expect(corsOk.headers['access-control-allow-origin']).toBe('https://app.eventflow.test');
    expect(corsOk.headers['access-control-allow-credentials']).toBe('true');
    expect(corsOk.headers['cache-control']).toBe('no-store');
    expect(corsOk.headers['x-frame-options']).toBe('DENY');
    expect(corsOk.headers['x-content-type-options']).toBe('nosniff');

    const corsBlocked = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${freshToken}`)
      .set('Origin', 'https://evil.attacker.invalid');
    expect(corsBlocked.headers['access-control-allow-origin']).toBeUndefined();

    // VULN-04 regression: oversized JSON payload (> 1mb) returns RFC 7807 413, not 500
    const hugeBody = { email: 'sec-audit@example.com', password: 'A'.repeat(1_200_000) };
    const oversizedRes = await request(app).post('/api/v1/auth/login').send(hugeBody);
    expect(oversizedRes.status).toBe(413);
    expect(oversizedRes.headers['content-type']).toContain('application/problem+json');
    expect(oversizedRes.body.code).toBe('PAYLOAD_TOO_LARGE');

    // VULN-03 regression: MFA management endpoints enforce rate limiting (429 ERR-094)
    let hitMfaRateLimit = false;
    for (let i = 0; i < 18; i++) {
      const res = await request(app)
        .post('/api/v1/auth/mfa/totp/enroll')
        .set('Authorization', `Bearer ${freshToken}`)
        .send({ currentPassword: 'WrongPassword!1234' });
      if (res.status === 429) {
        hitMfaRateLimit = true;
        expect(res.body.errId).toBe('ERR-094');
        break;
      }
    }
    expect(hitMfaRateLimit).toBe(true);
  });
});
