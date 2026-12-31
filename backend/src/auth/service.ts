import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import {
  AccountLockedError,
  AccountSuspendedError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  MfaRequiredError,
  NotFoundError,
  RateLimitError,
  TokenReuseDetectedError,
  UnauthorizedError,
  ValidationError,
} from '../errors/app-error.ts';
import { generateUuidV7 } from '../database/uuid.ts';
import { createAuthAuditLogger, type AuthAuditLogger } from './audit.ts';
import {
  AUTH_AUDIT_EVENT_TYPES,
  AUTH_RATE_LIMITS,
  AUTH_SESSION_POLICY,
} from './constants.ts';
import {
  type AccountLifecycleAction,
  checkUserAuthEligibility,
  isValidNormalizedEmail,
  normalizeEmail,
  type PublicUserDto,
  resolveAccountLifecycleTransition,
  toPublicUserDto,
} from './identity.ts';
import type { AccessTokenClaims, JwtManager } from './jwt.ts';
import {
  computeLockoutUntil,
  generateOpaqueToken,
  hashIdentifier,
  hashOpaqueToken,
  hashPassword,
  timingSafeEqualStrings,
  truncateIpPrefix,
  validatePasswordPolicy,
  verifyDummyPassword,
  verifyPassword,
} from './password.ts';
import type { AuthRateLimiter } from './rate-limiter.ts';
import type { AuthRepository, UserWithAuthRelations } from './repository.ts';
import type { TokenRevocationStore } from './token-store.ts';

export interface AuthRequestMeta {
  readonly ip?: string;
  readonly userAgent?: string;
  readonly correlationId?: string;
}

export interface AuthenticatedContext {
  readonly userId: string;
  readonly sessionId: string;
  readonly tokenJti: string;
  readonly tokenExp: number;
  readonly activeTenantId: string | null;
  readonly membershipId: string | null;
  readonly workspaceId: string | null;
  readonly isPlatformAdmin: boolean;
  readonly emailVerified: boolean;
  readonly amr: readonly string[];
  readonly claims: AccessTokenClaims;
}

export interface AuthSessionResult {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly refreshMaxAgeSeconds: number;
  readonly expiresIn: number;
  readonly tokenType: 'Bearer';
  readonly activeTenantId: string | null;
  readonly requiresMfa: false;
  readonly user: PublicUserDto;
}

export interface RegisterInput {
  readonly email: string;
  readonly password: string;
  readonly fullName: string;
  readonly locale?: string;
  readonly timezone?: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface ChangePasswordInput {
  readonly currentPassword: string;
  readonly newPassword: string;
}

export interface AuthServiceOptions {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly repository: AuthRepository;
  readonly jwt: JwtManager;
  readonly rateLimiter: AuthRateLimiter;
  readonly revocationStore: TokenRevocationStore;
  readonly auditLogger?: AuthAuditLogger;
}

export interface AuthService {
  readonly jwt: JwtManager;
  readonly isDatabaseConfigured: boolean;
  register(input: RegisterInput, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  login(input: LoginInput, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  refresh(rawRefreshToken: string, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  logout(params: {
    auth?: AuthenticatedContext;
    rawRefreshToken?: string | null;
    meta: AuthRequestMeta;
  }): Promise<void>;
  logoutAll(auth: AuthenticatedContext, meta: AuthRequestMeta): Promise<{ revokedCount: number }>;
  getCurrentUser(auth: AuthenticatedContext): Promise<PublicUserDto>;
  changePassword(
    auth: AuthenticatedContext,
    input: ChangePasswordInput,
    meta: AuthRequestMeta
  ): Promise<{ revokedOtherSessions: number }>;
  updateAccountStatus(params: {
    targetUserId: string;
    action: AccountLifecycleAction;
    reason: string;
    actor: AuthenticatedContext;
    meta: AuthRequestMeta;
  }): Promise<PublicUserDto>;
  verifyAccessToken(rawToken: string): Promise<AuthenticatedContext>;
  checkIpRateLimit(
    scope: string,
    ip: string | undefined,
    meta: AuthRequestMeta
  ): Promise<{ limit: number; remaining: number; resetAtMs: number }>;
}

const GENERIC_INVALID_CREDENTIALS_MSG = 'Invalid email or password.';

function toAuthSessionResult(params: {
  jwt: JwtManager;
  refreshToken: string;
  refreshMaxAgeSeconds: number;
  sessionId: string;
  relation: UserWithAuthRelations;
  activeTenantId: string | null;
  membershipId: string | null;
  amr?: readonly string[];
}): AuthSessionResult {
  const issued = params.jwt.signAccessToken({
    userId: params.relation.user.id,
    sessionId: params.sessionId,
    tenantId: params.activeTenantId,
    membershipId: params.membershipId,
    isPlatformAdmin: params.relation.user.isPlatformAdmin,
    amr: params.amr ?? ['pwd'],
  });

  return {
    accessToken: issued.token,
    refreshToken: params.refreshToken,
    refreshMaxAgeSeconds: params.refreshMaxAgeSeconds,
    expiresIn: issued.expiresIn,
    tokenType: 'Bearer',
    activeTenantId: params.activeTenantId,
    requiresMfa: false,
    user: toPublicUserDto({
      user: params.relation.user,
      profile: params.relation.profile,
      security: params.relation.security,
      activeTenantId: params.activeTenantId,
      memberships: params.relation.memberships,
    }),
  };
}

export function createAuthService(options: AuthServiceOptions): AuthService {
  const { config, logger, repository, jwt, rateLimiter, revocationStore } = options;
  const audit = options.auditLogger ?? createAuthAuditLogger(logger, repository);

  const pepperConfig = {
    pepper: config.security.passwordPepper,
    pepperVersion: config.security.pepperVersion,
  };
  const refreshTtlSeconds = config.security.refreshTokenTtlDays * 24 * 60 * 60;

  async function enforceRateLimit(
    key: string,
    maxRequests: number,
    windowMs: number,
    meta: AuthRequestMeta,
    scope: string
  ): Promise<{ limit: number; remaining: number; resetAtMs: number }> {
    const result = await rateLimiter.consume(key, maxRequests, windowMs);
    if (!result.allowed) {
      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.RATE_LIMITED,
        outcome: 'BLOCKED',
        failureReason: scope,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { scope, retryAfterSeconds: result.retryAfterSeconds },
      });
      throw new RateLimitError(
        result.retryAfterSeconds,
        'Too many authentication attempts. Please wait and try again.'
      );
    }
    return {
      limit: result.limit,
      remaining: result.remaining,
      resetAtMs: result.resetAtMs,
    };
  }

  async function denyRevokedSessions(sessionIds: readonly string[]): Promise<void> {
    const ttl = config.security.accessTokenTtlSeconds;
    await Promise.all(sessionIds.map((sid) => revocationStore.revokeSession(sid, ttl)));
  }

  return {
    jwt,

    get isDatabaseConfigured(): boolean {
      return repository.configured;
    },

    async checkIpRateLimit(scope: string, ip: string | undefined, meta: AuthRequestMeta) {
      const ipHash = hashIdentifier(ip) ?? 'unknown';
      return enforceRateLimit(
        `ip:${scope}:${ipHash}`,
        AUTH_RATE_LIMITS.ipMaxRequests,
        AUTH_RATE_LIMITS.ipWindowMs,
        meta,
        `ip:${scope}`
      );
    },

    async register(input: RegisterInput, meta: AuthRequestMeta): Promise<AuthSessionResult> {
      const emailNormalized = normalizeEmail(input.email);
      if (!isValidNormalizedEmail(emailNormalized)) {
        throw new ValidationError([
          { field: 'email', rule: 'INVALID_EMAIL', message: 'Enter a valid email address.' },
        ]);
      }

      const policy = validatePasswordPolicy(input.password, {
        email: emailNormalized,
        fullName: input.fullName,
      });
      if (!policy.valid) {
        throw new ValidationError(
          policy.violations.map((v) => ({
            field: 'password',
            rule: v.rule,
            message: v.message,
          })),
          'Password does not meet security policy requirements.'
        );
      }

      const existing = await repository.findUserByEmail(emailNormalized);
      if (existing) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.REGISTER_CONFLICT,
          outcome: 'FAILURE',
          failureReason: 'EMAIL_ALREADY_EXISTS',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new ConflictError('An account with this email address already exists.');
      }

      const { hash, pepperVersion } = await hashPassword(input.password, pepperConfig);
      const relation = await repository.createUserWithCredential({
        emailNormalized,
        fullName: input.fullName.trim(),
        passwordHash: hash,
        pepperVersion,
        locale: input.locale,
        timezone: input.timezone,
      });

      const refreshToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
      const familyId = generateUuidV7();
      const expiresAt = new Date(Date.now() + refreshTtlSeconds * 1000);

      const session = await repository.createSession({
        userId: relation.user.id,
        activeTenantId: null,
        familyId,
        refreshTokenHash: hashOpaqueToken(refreshToken),
        ipPrefix: truncateIpPrefix(meta.ip),
        userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
        expiresAt,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.REGISTER_SUCCEEDED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      });

      return toAuthSessionResult({
        jwt,
        refreshToken,
        refreshMaxAgeSeconds: refreshTtlSeconds,
        sessionId: session.id,
        relation,
        activeTenantId: null,
        membershipId: null,
      });
    },

    async login(input: LoginInput, meta: AuthRequestMeta): Promise<AuthSessionResult> {
      const emailNormalized = normalizeEmail(input.email);
      const emailHash = hashIdentifier(emailNormalized) ?? 'invalid';
      const ipHash = hashIdentifier(meta.ip) ?? 'unknown';

      await enforceRateLimit(
        `acct:${ipHash}:${emailHash}`,
        AUTH_RATE_LIMITS.accountMaxRequests,
        AUTH_RATE_LIMITS.accountWindowMs,
        meta,
        'account_login'
      );

      if (!isValidNormalizedEmail(emailNormalized) || !input.password) {
        await verifyDummyPassword(input.password || 'invalid-placeholder', pepperConfig);
        throw new UnauthorizedError(GENERIC_INVALID_CREDENTIALS_MSG);
      }

      const relation = await repository.findUserByEmail(emailNormalized);
      if (!relation || !relation.credential) {
        await verifyDummyPassword(input.password, pepperConfig);
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_FAILED,
          outcome: 'FAILURE',
          failureReason: 'INVALID_CREDENTIALS',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new UnauthorizedError(GENERIC_INVALID_CREDENTIALS_MSG);
      }

      const now = new Date();
      const eligibility = checkUserAuthEligibility(relation.user, relation.credential, now);
      if (!eligibility.allowed && 'reason' in eligibility) {
        if (eligibility.reason === 'locked') {
          const lockedUntil = eligibility.lockedUntil;
          await audit.log({
            eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_LOCKED,
            outcome: 'BLOCKED',
            userId: relation.user.id,
            failureReason: 'ACCOUNT_LOCKED',
            ip: meta.ip,
            userAgent: meta.userAgent,
            correlationId: meta.correlationId,
            metadata: {
              lockedUntil: lockedUntil?.toISOString() ?? null,
            },
          });
          throw new AccountLockedError(
            'Account is temporarily locked due to repeated failed sign-in attempts. Try again later.',
            lockedUntil
              ? {
                  retryAfterSeconds: Math.max(
                    60,
                    Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000)
                  ),
                }
              : undefined
          );
        }

        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_BLOCKED_STATUS,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason: eligibility.reason === 'suspended' ? 'ACCOUNT_SUSPENDED' : 'ACCOUNT_DELETED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new AccountSuspendedError(
          eligibility.reason === 'suspended'
            ? 'This account is suspended. Contact your organization administrator.'
            : 'This account has been deactivated.'
        );
      }

      const passwordValid = await verifyPassword(
        input.password,
        relation.credential.passwordHash,
        pepperConfig
      );

      if (!passwordValid) {
        const nextFailedCount = relation.credential.failedLoginCount + 1;
        const lockedUntil = computeLockoutUntil(nextFailedCount, now);
        await repository.recordFailedLogin(relation.user.id, nextFailedCount, lockedUntil);

        await audit.log({
          eventType: lockedUntil
            ? AUTH_AUDIT_EVENT_TYPES.LOGIN_LOCKED
            : AUTH_AUDIT_EVENT_TYPES.LOGIN_FAILED,
          outcome: lockedUntil ? 'BLOCKED' : 'FAILURE',
          userId: relation.user.id,
          failureReason: lockedUntil ? 'ACCOUNT_LOCKED' : 'INVALID_CREDENTIALS',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
          metadata: { failedLoginCount: nextFailedCount },
        });

        if (lockedUntil) {
          throw new AccountLockedError(
            'Account is temporarily locked due to repeated failed sign-in attempts. Try again later.',
            {
              retryAfterSeconds: Math.max(
                60,
                Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000)
              ),
            }
          );
        }

        throw new UnauthorizedError(GENERIC_INVALID_CREDENTIALS_MSG);
      }

      // If MFA is enabled, halt before issuing a session token (challenge flow completed in Prompt 029).
      if (relation.security?.isMfaEnabled) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_MFA_REQUIRED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason: 'MFA_REQUIRED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new MfaRequiredError(
          'Multi-factor authentication verification is required to complete sign-in.',
          { meta: { mfaRequired: true } }
        );
      }

      await repository.recordSuccessfulLogin(relation.user.id, now);
      const primaryMembership = relation.memberships[0] ?? null;

      const refreshToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
      const familyId = generateUuidV7();
      const expiresAt = new Date(now.getTime() + refreshTtlSeconds * 1000);

      const session = await repository.createSession({
        userId: relation.user.id,
        activeTenantId: primaryMembership?.tenantId ?? null,
        familyId,
        refreshTokenHash: hashOpaqueToken(refreshToken),
        ipPrefix: truncateIpPrefix(meta.ip),
        userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
        expiresAt,
      });

      const updatedRelation: UserWithAuthRelations = {
        ...relation,
        user: { ...relation.user, status: 'ACTIVE', lastLoginAt: now },
      };

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_SUCCEEDED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        tenantId: primaryMembership?.tenantId ?? null,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      });

      return toAuthSessionResult({
        jwt,
        refreshToken,
        refreshMaxAgeSeconds: refreshTtlSeconds,
        sessionId: session.id,
        relation: updatedRelation,
        activeTenantId: primaryMembership?.tenantId ?? null,
        membershipId: primaryMembership?.membershipId ?? null,
      });
    },

    async refresh(rawRefreshToken: string, meta: AuthRequestMeta): Promise<AuthSessionResult> {
      if (!rawRefreshToken) {
        throw new UnauthorizedError('Refresh session is missing or expired.');
      }

      const tokenHash = hashOpaqueToken(rawRefreshToken);
      const session = await repository.findSessionByRefreshTokenHash(tokenHash);
      if (!session) {
        throw new UnauthorizedError('Refresh session is invalid or expired.');
      }

      const now = new Date();
      if (session.revokedAt !== null) {
        throw new UnauthorizedError('Refresh session has been revoked.');
      }

      if (session.expiresAt.getTime() <= now.getTime()) {
        await repository.revokeSession(session.id, 'EXPIRED', now);
        throw new UnauthorizedError('Refresh session has expired.');
      }

      const matchesPrevious =
        session.previousTokenHash !== null &&
        timingSafeEqualStrings(session.previousTokenHash, tokenHash);

      if (matchesPrevious) {
        const withinGrace =
          session.previousTokenGraceUntil !== null &&
          session.previousTokenGraceUntil.getTime() > now.getTime();

        if (!withinGrace) {
          // Replay outside 5s grace window -> revoke entire session family (ERR-004)
          const revokedIds = await repository.revokeSessionFamily(
            session.familyId,
            'TOKEN_REUSE_DETECTED',
            now
          );
          await denyRevokedSessions(revokedIds);
          await audit.log({
            eventType: AUTH_AUDIT_EVENT_TYPES.TOKEN_REUSE_DETECTED,
            outcome: 'BLOCKED',
            userId: session.userId,
            tenantId: session.activeTenantId,
            failureReason: 'TOKEN_REUSE_DETECTED',
            ip: meta.ip,
            userAgent: meta.userAgent,
            correlationId: meta.correlationId,
            metadata: { familyId: session.familyId, revokedSessions: revokedIds.length },
          });
          throw new TokenReuseDetectedError();
        }
      }

      const relation = await repository.findUserById(session.userId);
      if (!relation) {
        await repository.revokeSession(session.id, 'USER_NOT_FOUND', now);
        throw new UnauthorizedError('Refresh session is invalid.');
      }

      const eligibility = checkUserAuthEligibility(relation.user, relation.credential, now);
      if (!eligibility.allowed) {
        await repository.revokeSessionFamily(session.familyId, 'USER_INELIGIBLE', now);
        await revocationStore.revokeSession(session.id, config.security.accessTokenTtlSeconds);
        throw new AccountSuspendedError('This account is no longer permitted to sign in.');
      }

      const activeMembership =
        relation.memberships.find((m) => m.tenantId === session.activeTenantId) ??
        relation.memberships[0] ??
        null;
      const nextTenantId = activeMembership?.tenantId ?? null;

      // Rotate refresh token on active match; inside 5s multi-tab grace window mint a fresh access JWT
      // without clobbering the winning tab's already-rotated refresh token.
      let outgoingRefreshToken = rawRefreshToken;
      if (!matchesPrevious) {
        const nextRefreshToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
        const nextExpiresAt = new Date(now.getTime() + refreshTtlSeconds * 1000);
        const graceUntil = new Date(now.getTime() + AUTH_SESSION_POLICY.refreshReuseGraceMs);

        const rotated = await repository.rotateSessionRefreshToken({
          sessionId: session.id,
          previousTokenHash: tokenHash,
          newRefreshTokenHash: hashOpaqueToken(nextRefreshToken),
          graceUntil,
          expiresAt: nextExpiresAt,
          ipPrefix: truncateIpPrefix(meta.ip),
          userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
          now,
        });

        if (!rotated) {
          throw new UnauthorizedError('Session refresh conflicted. Please retry sign-in.');
        }
        outgoingRefreshToken = nextRefreshToken;
      }

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.TOKEN_REFRESHED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        tenantId: nextTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { graceWindowHit: matchesPrevious },
      });

      return toAuthSessionResult({
        jwt,
        refreshToken: outgoingRefreshToken,
        refreshMaxAgeSeconds: refreshTtlSeconds,
        sessionId: session.id,
        relation,
        activeTenantId: nextTenantId,
        membershipId: activeMembership?.membershipId ?? null,
      });
    },

    async logout({ auth, rawRefreshToken, meta }): Promise<void> {
      const nowSec = Math.floor(Date.now() / 1000);
      let userId = auth?.userId ?? null;
      let tenantId = auth?.activeTenantId ?? null;

      if (auth) {
        const remainingTtl = Math.max(1, auth.tokenExp - nowSec);
        await revocationStore.revokeJti(auth.tokenJti, remainingTtl);
        await revocationStore.revokeSession(auth.sessionId, config.security.accessTokenTtlSeconds);
        if (repository.configured) {
          await repository.revokeSession(auth.sessionId, 'USER_LOGOUT');
        }
      } else if (rawRefreshToken && repository.configured) {
        const session = await repository.findSessionByRefreshTokenHash(
          hashOpaqueToken(rawRefreshToken)
        );
        if (session) {
          userId = session.userId;
          tenantId = session.activeTenantId;
          await repository.revokeSession(session.id, 'USER_LOGOUT');
          await revocationStore.revokeSession(session.id, config.security.accessTokenTtlSeconds);
        }
      }

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.LOGOUT,
        outcome: 'SUCCESS',
        userId,
        tenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      });
    },

    async logoutAll(
      auth: AuthenticatedContext,
      meta: AuthRequestMeta
    ): Promise<{ revokedCount: number }> {
      const nowSec = Math.floor(Date.now() / 1000);
      await revocationStore.revokeJti(auth.tokenJti, Math.max(1, auth.tokenExp - nowSec));
      const revokedIds = await repository.revokeAllUserSessions(auth.userId, 'USER_LOGOUT_ALL');
      await denyRevokedSessions([auth.sessionId, ...revokedIds]);

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.LOGOUT_ALL,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedSessions: revokedIds.length },
      });

      return { revokedCount: revokedIds.length };
    },

    async getCurrentUser(auth: AuthenticatedContext): Promise<PublicUserDto> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }

      const eligibility = checkUserAuthEligibility(relation.user, relation.credential);
      if (!eligibility.allowed) {
        throw new AccountSuspendedError('This account is suspended or deactivated.');
      }

      return toPublicUserDto({
        user: relation.user,
        profile: relation.profile,
        security: relation.security,
        activeTenantId: auth.activeTenantId,
        memberships: relation.memberships,
      });
    },

    async changePassword(
      auth: AuthenticatedContext,
      input: ChangePasswordInput,
      meta: AuthRequestMeta
    ): Promise<{ revokedOtherSessions: number }> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation || !relation.credential) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }

      const currentValid = await verifyPassword(
        input.currentPassword,
        relation.credential.passwordHash,
        pepperConfig
      );
      if (!currentValid) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_FAILED,
          outcome: 'FAILURE',
          userId: auth.userId,
          tenantId: auth.activeTenantId,
          failureReason: 'CURRENT_PASSWORD_MISMATCH',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new UnauthorizedError('Current password is incorrect.');
      }

      if (input.currentPassword === input.newPassword) {
        throw new ValidationError([
          {
            field: 'newPassword',
            rule: 'PASSWORD_UNCHANGED',
            message: 'New password must be different from the current password.',
          },
        ]);
      }

      const policy = validatePasswordPolicy(input.newPassword, {
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName,
      });
      if (!policy.valid) {
        throw new ValidationError(
          policy.violations.map((v) => ({
            field: 'newPassword',
            rule: v.rule,
            message: v.message,
          })),
          'New password does not meet security policy requirements.'
        );
      }

      const { hash, pepperVersion } = await hashPassword(input.newPassword, pepperConfig);
      const revokedIds = await repository.updatePasswordAndRevokeOtherSessions({
        userId: auth.userId,
        passwordHash: hash,
        pepperVersion,
        currentSessionId: auth.sessionId,
        changedAt: new Date(),
      });
      await denyRevokedSessions(revokedIds);

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_CHANGED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedOtherSessions: revokedIds.length },
      });

      return { revokedOtherSessions: revokedIds.length };
    },

    async updateAccountStatus(params): Promise<PublicUserDto> {
      if (!params.actor.isPlatformAdmin) {
        throw new ForbiddenError('Platform administrator privileges are required.');
      }

      if (params.targetUserId === params.actor.userId && params.action !== 'activate') {
        throw new BadRequestError('Administrators cannot suspend or deactivate their own account.');
      }

      const target = await repository.findUserById(params.targetUserId);
      if (!target) {
        throw new NotFoundError('User account not found.');
      }

      const transition = resolveAccountLifecycleTransition(
        target.user.status,
        target.user.deletedAt,
        params.action
      );
      if (!transition.allowed && 'reason' in transition) {
        throw new ConflictError(transition.reason);
      }

      const shouldRevoke = params.action === 'suspend' || params.action === 'deactivate';
      const deletedAt = params.action === 'deactivate' ? new Date() : null;
      const revokeReason =
        params.action === 'deactivate' ? 'ACCOUNT_DEACTIVATED' : 'ACCOUNT_SUSPENDED';

      const revokedIds = await repository.updateAccountStatus({
        userId: target.user.id,
        targetStatus: transition.targetStatus,
        deletedAt,
        revokeSessions: shouldRevoke,
        revokeReason,
      });

      if (shouldRevoke) {
        await denyRevokedSessions(revokedIds);
      }

      const eventType =
        params.action === 'activate'
          ? AUTH_AUDIT_EVENT_TYPES.ACCOUNT_ACTIVATED
          : params.action === 'suspend'
            ? AUTH_AUDIT_EVENT_TYPES.ACCOUNT_SUSPENDED
            : AUTH_AUDIT_EVENT_TYPES.ACCOUNT_DEACTIVATED;

      await audit.log({
        eventType,
        outcome: 'SUCCESS',
        userId: target.user.id,
        ip: params.meta.ip,
        userAgent: params.meta.userAgent,
        correlationId: params.meta.correlationId,
        metadata: {
          actorUserId: params.actor.userId,
          previousStatus: target.user.status,
          newStatus: transition.targetStatus,
          reason: params.reason,
          revokedSessions: revokedIds.length,
        },
      });

      return toPublicUserDto({
        user: { ...target.user, status: transition.targetStatus, deletedAt },
        profile: target.profile,
        security: target.security,
        activeTenantId: null,
        memberships: target.memberships,
      });
    },

    async verifyAccessToken(rawToken: string): Promise<AuthenticatedContext> {
      const claims = jwt.verifyAccessToken(rawToken);

      const [jtiRevoked, sidRevoked] = await Promise.all([
        revocationStore.isJtiRevoked(claims.jti),
        revocationStore.isSessionRevoked(claims.sid),
      ]);

      if (jtiRevoked || sidRevoked) {
        throw new UnauthorizedError('Authentication session has been revoked.');
      }

      const relation = await repository.findUserById(claims.sub);
      if (!relation) {
        throw new UnauthorizedError('Authentication identity is no longer valid.');
      }

      const eligibility = checkUserAuthEligibility(relation.user, relation.credential);
      if (!eligibility.allowed && 'reason' in eligibility) {
        throw new AccountSuspendedError(
          eligibility.reason === 'suspended'
            ? 'This account is suspended.'
            : 'This account is no longer active.'
        );
      }

      return {
        userId: relation.user.id,
        sessionId: claims.sid,
        tokenJti: claims.jti,
        tokenExp: claims.exp,
        activeTenantId: claims.tid,
        membershipId: claims.mid,
        workspaceId: claims.wid,
        isPlatformAdmin: relation.user.isPlatformAdmin,
        emailVerified: relation.user.emailVerifiedAt !== null,
        amr: claims.amr,
        claims,
      };
    },
  };
}
