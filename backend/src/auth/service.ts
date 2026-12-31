import type { Logger } from 'pino';
import type { AppConfig } from '../config/config.ts';
import {
  createDefaultEmailService,
  renderPasswordChangedEmail,
  renderPasswordResetEmail,
  renderSecurityAlertEmail,
  renderVerificationEmail,
  type EmailService,
} from '../email/index.ts';
import {
  AccountLockedError,
  AccountSuspendedError,
  BadRequestError,
  CaptchaVerificationError,
  ConflictError,
  EmailNotVerifiedError,
  ForbiddenError,
  MfaChallengeExpiredError,
  MfaCodeInvalidError,
  MfaRequiredError,
  NotFoundError,
  PasswordResetTokenExpiredError,
  PasswordResetTokenInvalidError,
  PasswordResetTokenUsedError,
  RateLimitError,
  TokenReuseDetectedError,
  UnauthorizedError,
  ValidationError,
  VerificationTokenExpiredError,
  VerificationTokenInvalidError,
  VerificationTokenUsedError,
} from '../errors/app-error.ts';
import { generateUuidV7 } from '../database/uuid.ts';
import { createAuthAuditLogger, type AuthAuditLogger } from './audit.ts';
import {
  AUTH_AUDIT_EVENT_TYPES,
  AUTH_MFA_POLICY,
  AUTH_RATE_LIMITS,
  AUTH_SESSION_POLICY,
  AUTH_VERIFICATION_POLICY,
} from './constants.ts';
import {
  type AccountLifecycleAction,
  checkUserAuthEligibility,
  isValidNormalizedEmail,
  normalizeEmail,
  parseDeviceLabel,
  type PublicSessionDto,
  type PublicUserDto,
  resolveAccountLifecycleTransition,
  toPublicSessionDto,
  toPublicUserDto,
} from './identity.ts';
import type { AccessTokenClaims, JwtManager } from './jwt.ts';
import {
  buildTotpOtpAuthUri,
  createMfaSecretCipher,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  verifyTotpCode,
  type MfaSecretCipher,
} from './mfa.ts';
import { createMfaChallengeStore, type MfaChallengeStore } from './mfa-challenge-store.ts';
import { generateQrSvgDataUri } from './qr.ts';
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
import type { AuthCleanupSummary, AuthRepository, UserWithAuthRelations } from './repository.ts';
import type { TokenRevocationStore } from './token-store.ts';
import { createTurnstileVerifier, type TurnstileVerifier } from './turnstile.ts';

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
  readonly passwordConfirmation: string;
  readonly fullName: string;
  readonly acceptedTerms: boolean;
  readonly locale?: string;
  readonly timezone?: string;
  readonly turnstileToken?: string;
}

export type RegisterResult =
  | {
      readonly requiresEmailVerification: true;
      readonly verificationEmailSent: boolean;
      readonly user: PublicUserDto;
    }
  | (AuthSessionResult & {
      readonly requiresEmailVerification: false;
      readonly verificationEmailSent: boolean;
    });

export interface VerifyEmailResult {
  readonly verified: true;
  readonly email: string;
  readonly emailVerifiedAt: string;
}

export interface ResendVerificationInput {
  readonly email: string;
  readonly turnstileToken?: string;
}

export interface ResendVerificationResult {
  readonly accepted: true;
  readonly message: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface ChangePasswordInput {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly newPasswordConfirmation?: string;
}

export interface ForgotPasswordInput {
  readonly email: string;
  readonly turnstileToken?: string;
}

export interface ForgotPasswordResult {
  readonly accepted: true;
  readonly message: string;
}

export interface ResetPasswordInput {
  readonly token: string;
  readonly newPassword: string;
  readonly newPasswordConfirmation: string;
}

export interface ResetPasswordResult {
  readonly reset: true;
  readonly revokedSessions: number;
}

export interface PublicMfaFactorDto {
  readonly id: string;
  readonly factorType: string;
  readonly label: string;
  readonly verifiedAt: string | null;
  readonly lastUsedAt: string | null;
  readonly createdAt: string;
}

export interface MfaStatusResult {
  readonly mfaEnabled: boolean;
  readonly mfaEnforcedAt: string | null;
  readonly factors: readonly PublicMfaFactorDto[];
  readonly remainingRecoveryCodes: number;
  readonly supportedFutureMethods: readonly string[];
}

export interface TotpEnrollmentResult {
  readonly factorId: string;
  readonly label: string;
  readonly manualEntryKey: string;
  readonly otpauthUri: string;
  readonly qrCodeSvgDataUri: string;
}

export interface TotpActivationResult {
  readonly mfaEnabled: true;
  readonly recoveryCodes: readonly string[];
  readonly revokedOtherSessions: number;
}

export interface VerifyMfaLoginInput {
  readonly mfaChallengeToken: string;
  readonly code: string;
  readonly method?: 'totp' | 'recovery_code';
}

export interface AuthServiceOptions {
  readonly config: AppConfig;
  readonly logger: Logger;
  readonly repository: AuthRepository;
  readonly jwt: JwtManager;
  readonly rateLimiter: AuthRateLimiter;
  readonly revocationStore: TokenRevocationStore;
  readonly mfaChallengeStore?: MfaChallengeStore;
  readonly mfaCipher?: MfaSecretCipher;
  readonly auditLogger?: AuthAuditLogger;
  readonly emailService?: EmailService;
  readonly turnstileVerifier?: TurnstileVerifier;
}

export interface AuthService {
  readonly jwt: JwtManager;
  readonly isDatabaseConfigured: boolean;
  register(input: RegisterInput, meta: AuthRequestMeta): Promise<RegisterResult>;
  verifyEmail(rawToken: string, meta: AuthRequestMeta): Promise<VerifyEmailResult>;
  resendVerificationEmail(
    input: ResendVerificationInput,
    meta: AuthRequestMeta
  ): Promise<ResendVerificationResult>;
  login(input: LoginInput, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  refresh(rawRefreshToken: string, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  logout(params: {
    auth?: AuthenticatedContext;
    rawRefreshToken?: string | null;
    meta: AuthRequestMeta;
  }): Promise<void>;
  logoutAll(auth: AuthenticatedContext, meta: AuthRequestMeta): Promise<{ revokedCount: number }>;
  listSessions(auth: AuthenticatedContext): Promise<readonly PublicSessionDto[]>;
  revokeSessionById(
    auth: AuthenticatedContext,
    sessionId: string,
    meta: AuthRequestMeta
  ): Promise<{ revoked: true; isCurrentSession: boolean }>;
  revokeOtherSessions(
    auth: AuthenticatedContext,
    meta: AuthRequestMeta
  ): Promise<{ revokedCount: number }>;
  cleanupExpiredAuthRecords(retentionDays?: number): Promise<AuthCleanupSummary>;
  getCurrentUser(auth: AuthenticatedContext): Promise<PublicUserDto>;
  changePassword(
    auth: AuthenticatedContext,
    input: ChangePasswordInput,
    meta: AuthRequestMeta
  ): Promise<{ revokedOtherSessions: number }>;
  requestPasswordReset(
    input: ForgotPasswordInput,
    meta: AuthRequestMeta
  ): Promise<ForgotPasswordResult>;
  resetPassword(input: ResetPasswordInput, meta: AuthRequestMeta): Promise<ResetPasswordResult>;
  getMfaStatus(auth: AuthenticatedContext): Promise<MfaStatusResult>;
  enrollTotpMfa(
    auth: AuthenticatedContext,
    input: { readonly currentPassword: string; readonly label?: string },
    meta: AuthRequestMeta
  ): Promise<TotpEnrollmentResult>;
  activateTotpMfa(
    auth: AuthenticatedContext,
    input: { readonly factorId: string; readonly code: string },
    meta: AuthRequestMeta
  ): Promise<TotpActivationResult>;
  verifyMfaLogin(input: VerifyMfaLoginInput, meta: AuthRequestMeta): Promise<AuthSessionResult>;
  regenerateRecoveryCodes(
    auth: AuthenticatedContext,
    input: { readonly currentPassword: string; readonly code: string },
    meta: AuthRequestMeta
  ): Promise<{ readonly recoveryCodes: readonly string[]; readonly revokedOtherSessions: number }>;
  disableMfa(
    auth: AuthenticatedContext,
    input: { readonly currentPassword: string; readonly code: string },
    meta: AuthRequestMeta
  ): Promise<{ readonly mfaEnabled: false; readonly revokedOtherSessions: number }>;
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
const UNIFORM_RESEND_VERIFICATION_MSG =
  'If an unverified account exists for this email address, a new verification email has been sent.';
const UNIFORM_FORGOT_PASSWORD_MSG =
  'If an account exists for this email address, password reset instructions have been sent.';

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
      credential: params.relation.credential,
      activeTenantId: params.activeTenantId,
      memberships: params.relation.memberships,
    }),
  };
}

export function createAuthService(options: AuthServiceOptions): AuthService {
  const { config, logger, repository, jwt, rateLimiter, revocationStore } = options;
  const audit = options.auditLogger ?? createAuthAuditLogger(logger, repository);
  const emailService = options.emailService ?? createDefaultEmailService(config, logger);
  const turnstileVerifier =
    options.turnstileVerifier ??
    createTurnstileVerifier({ secretKey: config.security.turnstileSecretKey, logger });
  const mfaChallengeStore = options.mfaChallengeStore ?? createMfaChallengeStore();
  const mfaCipher =
    options.mfaCipher ??
    createMfaSecretCipher({
      masterKey: config.security.encryptionMasterKey,
      isStrict: config.app.isStrict,
      logger,
    });

  function buildTotpAad(userId: string, factorId: string): string {
    return `${userId}:${factorId}:TOTP`;
  }

  async function sendSecurityAlertSafe(params: {
    email: string;
    fullName: string;
    eventTitle: string;
    eventDetail: string;
    occurredAt: Date;
    meta: AuthRequestMeta;
  }): Promise<void> {
    const rendered = renderSecurityAlertEmail({
      fullName: params.fullName,
      eventTitle: params.eventTitle,
      eventDetail: params.eventDetail,
      occurredAtIso: params.occurredAt.toISOString(),
      appName: 'EventFlow OS',
    });
    await emailService.sendWithRetry({
      to: params.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: rendered.templateName,
      correlationId: params.meta.correlationId,
    });
  }

  async function checkAndAlertNewDevice(
    relation: UserWithAuthRelations,
    meta: AuthRequestMeta,
    now: Date
  ): Promise<void> {
    const ipPrefix = truncateIpPrefix(meta.ip) ?? 'unknown';
    const deviceLabel = parseDeviceLabel(meta.userAgent ?? null);
    const deviceHash = hashIdentifier(`${ipPrefix}:${deviceLabel}`, 'ef-device-v1');
    if (!deviceHash) return;

    const { isNewDevice } = await repository.recordKnownDeviceHash(
      relation.user.id,
      deviceHash,
      AUTH_MFA_POLICY.maxKnownDevices
    );
    if (!isNewDevice) return;

    await audit.log({
      eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_NEW_DEVICE,
      outcome: 'SUCCESS',
      userId: relation.user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      correlationId: meta.correlationId,
      metadata: { deviceLabel, ipPrefix },
    });

    await sendSecurityAlertSafe({
      email: relation.user.emailNormalized,
      fullName: relation.profile?.fullName ?? '',
      eventTitle: 'New device sign-in detected',
      eventDetail: `A sign-in to your account succeeded from ${deviceLabel} (network ${ipPrefix}).`,
      occurredAt: now,
      meta,
    });
  }

  const pepperConfig = {
    pepper: config.security.passwordPepper,
    pepperVersion: config.security.pepperVersion,
  };
  const refreshTtlSeconds = config.security.refreshTokenTtlDays * 24 * 60 * 60;
  const sessionIdleTimeoutMs = config.security.sessionIdleTimeoutDays * 24 * 60 * 60 * 1000;
  const verificationTtlMs = config.security.emailVerificationTtlHours * 60 * 60 * 1000;
  const passwordResetTtlMs = config.security.passwordResetTtlMinutes * 60 * 1000;
  const appBaseUrl = (config.app.appUrl ?? 'http://localhost:3000').replace(/\/+$/, '');

  function buildVerificationUrl(rawToken: string): string {
    return `${appBaseUrl}/verify-email?token=${encodeURIComponent(rawToken)}`;
  }

  function buildPasswordResetUrl(rawToken: string): string {
    return `${appBaseUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
  }

  async function sendPasswordChangedNoticeSafe(params: {
    email: string;
    fullName: string;
    changedAt: Date;
    reason: 'change' | 'reset';
    meta: AuthRequestMeta;
  }): Promise<void> {
    const rendered = renderPasswordChangedEmail({
      fullName: params.fullName,
      changedAtIso: params.changedAt.toISOString(),
      reason: params.reason,
      appName: 'EventFlow OS',
    });
    await emailService.sendWithRetry({
      to: params.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: rendered.templateName,
      correlationId: params.meta.correlationId,
    });
  }

  async function sendVerificationEmailSafe(params: {
    userId: string;
    email: string;
    fullName: string;
    rawToken: string;
    isResend: boolean;
    meta: AuthRequestMeta;
  }): Promise<boolean> {
    const rendered = renderVerificationEmail({
      fullName: params.fullName,
      verificationUrl: buildVerificationUrl(params.rawToken),
      expiresInHours: config.security.emailVerificationTtlHours,
      appName: 'EventFlow OS',
    });

    const delivery = await emailService.sendWithRetry({
      to: params.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      templateName: rendered.templateName,
      correlationId: params.meta.correlationId,
    });

    if (delivery.delivered) {
      await audit.log({
        eventType: params.isResend
          ? AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_RESENT
          : AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_SENT,
        outcome: 'SUCCESS',
        userId: params.userId,
        ip: params.meta.ip,
        userAgent: params.meta.userAgent,
        correlationId: params.meta.correlationId,
        metadata: {
          provider: delivery.provider,
          attempts: delivery.attempts,
          messageId: delivery.messageId,
        },
      });
      return true;
    }

    await audit.log({
      eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_DELIVERY_FAILED,
      outcome: 'FAILURE',
      userId: params.userId,
      failureReason: delivery.errorCode ?? 'EMAIL_DELIVERY_FAILED',
      ip: params.meta.ip,
      userAgent: params.meta.userAgent,
      correlationId: params.meta.correlationId,
      metadata: {
        provider: delivery.provider,
        attempts: delivery.attempts,
      },
    });
    return false;
  }

  async function verifyBotProtection(
    token: string | undefined,
    meta: AuthRequestMeta,
    scope: string
  ): Promise<void> {
    if (!turnstileVerifier.enabled) return;
    const result = await turnstileVerifier.verify(token, meta.ip);
    if (!result.verified) {
      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.CAPTCHA_FAILED,
        outcome: 'BLOCKED',
        failureReason: scope,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { scope, errorCodes: result.errorCodes },
      });
      throw new CaptchaVerificationError();
    }
  }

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
      const limitsByScope: Record<string, { max: number; windowMs: number }> = {
        register: {
          max: AUTH_RATE_LIMITS.registerIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.registerIpWindowMs,
        },
        verify_email: {
          max: AUTH_RATE_LIMITS.verifyIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.verifyIpWindowMs,
        },
        resend_verification: {
          max: AUTH_RATE_LIMITS.resendIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.resendIpWindowMs,
        },
        password_forgot: {
          max: AUTH_RATE_LIMITS.passwordForgotIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.passwordForgotIpWindowMs,
        },
        password_reset: {
          max: AUTH_RATE_LIMITS.passwordResetIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.passwordResetIpWindowMs,
        },
        mfa_verify: {
          max: AUTH_RATE_LIMITS.mfaVerifyIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.mfaVerifyIpWindowMs,
        },
        mfa_manage: {
          max: AUTH_RATE_LIMITS.mfaManageIpMaxRequests,
          windowMs: AUTH_RATE_LIMITS.mfaManageIpWindowMs,
        },
      };
      const policy = limitsByScope[scope] ?? {
        max: AUTH_RATE_LIMITS.ipMaxRequests,
        windowMs: AUTH_RATE_LIMITS.ipWindowMs,
      };
      return enforceRateLimit(
        `ip:${scope}:${ipHash}`,
        policy.max,
        policy.windowMs,
        meta,
        `ip:${scope}`
      );
    },

    async register(input: RegisterInput, meta: AuthRequestMeta): Promise<RegisterResult> {
      await verifyBotProtection(input.turnstileToken, meta, 'register');

      const emailNormalized = normalizeEmail(input.email);
      if (!isValidNormalizedEmail(emailNormalized)) {
        throw new ValidationError([
          { field: 'email', rule: 'INVALID_EMAIL', message: 'Enter a valid email address.' },
        ]);
      }

      if (input.acceptedTerms !== true) {
        throw new ValidationError([
          {
            field: 'acceptedTerms',
            rule: 'TERMS_REQUIRED',
            message: 'You must accept the Terms of Service and Privacy Policy to create an account.',
          },
        ]);
      }

      if (input.password !== input.passwordConfirmation) {
        throw new ValidationError([
          {
            field: 'passwordConfirmation',
            rule: 'PASSWORD_MISMATCH',
            message: 'Password confirmation does not match.',
          },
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
      const rawVerificationToken = generateOpaqueToken(AUTH_VERIFICATION_POLICY.opaqueTokenBytes);
      const verificationTokenHash = hashOpaqueToken(rawVerificationToken);
      const verificationExpiresAt = new Date(Date.now() + verificationTtlMs);

      const relation = await repository.createUserWithCredential({
        emailNormalized,
        fullName: input.fullName.trim(),
        passwordHash: hash,
        pepperVersion,
        locale: input.locale,
        timezone: input.timezone,
        verificationToken: {
          tokenType: AUTH_VERIFICATION_POLICY.tokenTypeEmailVerification,
          tokenHash: verificationTokenHash,
          targetEmail: emailNormalized,
          expiresAt: verificationExpiresAt,
        },
      });

      const verificationEmailSent = await sendVerificationEmailSafe({
        userId: relation.user.id,
        email: emailNormalized,
        fullName: relation.profile?.fullName ?? input.fullName.trim(),
        rawToken: rawVerificationToken,
        isResend: false,
        meta,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.REGISTER_SUCCEEDED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: {
          requireVerifiedEmailOnLogin: config.security.requireVerifiedEmailOnLogin,
          verificationEmailSent,
        },
      });

      if (config.security.requireVerifiedEmailOnLogin) {
        return {
          requiresEmailVerification: true,
          verificationEmailSent,
          user: toPublicUserDto({
            user: relation.user,
            profile: relation.profile,
            security: relation.security,
            activeTenantId: null,
            memberships: relation.memberships,
          }),
        };
      }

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

      return {
        ...toAuthSessionResult({
          jwt,
          refreshToken,
          refreshMaxAgeSeconds: refreshTtlSeconds,
          sessionId: session.id,
          relation,
          activeTenantId: null,
          membershipId: null,
        }),
        requiresEmailVerification: false,
        verificationEmailSent,
      };
    },

    async verifyEmail(rawToken: string, meta: AuthRequestMeta): Promise<VerifyEmailResult> {
      const trimmed = rawToken.trim();
      if (trimmed.length < 16 || trimmed.length > 256) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          failureReason: 'INVALID_TOKEN_FORMAT',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenInvalidError();
      }

      const tokenHash = hashOpaqueToken(trimmed);
      const tokenRecord = await repository.findVerificationTokenByHash(tokenHash);
      if (
        !tokenRecord ||
        tokenRecord.tokenType !== AUTH_VERIFICATION_POLICY.tokenTypeEmailVerification
      ) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          failureReason: 'INVALID_TOKEN',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenInvalidError();
      }

      const relation = await repository.findUserById(tokenRecord.userId);
      if (!relation) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          failureReason: 'USER_NOT_FOUND',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenInvalidError();
      }

      if (relation.user.deletedAt !== null || relation.user.status === 'DELETED') {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason: 'ACCOUNT_DELETED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new AccountSuspendedError('This account has been deactivated.');
      }

      if (relation.user.status === 'SUSPENDED') {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason: 'ACCOUNT_SUSPENDED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new AccountSuspendedError(
          'This account is suspended. Contact your organization administrator.'
        );
      }

      if (tokenRecord.consumedAt !== null) {
        const alreadyVerified = relation.user.emailVerifiedAt !== null;
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'TOKEN_ALREADY_USED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
          metadata: { alreadyVerified },
        });
        throw new VerificationTokenUsedError(
          alreadyVerified
            ? 'This verification link has already been used and your email is verified. You can sign in now.'
            : 'This verification link has already been used or superseded. Please request a new verification email.',
          { meta: { reason: 'already_used', alreadyVerified } }
        );
      }

      const now = new Date();
      if (tokenRecord.expiresAt.getTime() <= now.getTime()) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'TOKEN_EXPIRED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenExpiredError();
      }

      if (relation.user.emailVerifiedAt !== null) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'ALREADY_VERIFIED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenUsedError(
          'Your email address is already verified. You can sign in now.',
          { meta: { reason: 'already_verified', alreadyVerified: true } }
        );
      }

      const { consumed } = await repository.consumeVerificationTokenAndVerifyUser({
        tokenId: tokenRecord.id,
        userId: relation.user.id,
        verifiedAt: now,
      });

      if (!consumed) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'TOKEN_CONSUME_RACE',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new VerificationTokenUsedError(
          'This verification link has already been used or expired.',
          { meta: { reason: 'already_used', alreadyVerified: true } }
        );
      }

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFIED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
      });

      return {
        verified: true,
        email: relation.user.emailNormalized,
        emailVerifiedAt: now.toISOString(),
      };
    },

    async resendVerificationEmail(
      input: ResendVerificationInput,
      meta: AuthRequestMeta
    ): Promise<ResendVerificationResult> {
      await verifyBotProtection(input.turnstileToken, meta, 'resend_verification');

      const emailNormalized = normalizeEmail(input.email);
      if (!isValidNormalizedEmail(emailNormalized)) {
        throw new ValidationError([
          { field: 'email', rule: 'INVALID_EMAIL', message: 'Enter a valid email address.' },
        ]);
      }

      const emailHash = hashIdentifier(emailNormalized) ?? 'invalid';
      const ipHash = hashIdentifier(meta.ip) ?? 'unknown';

      await enforceRateLimit(
        `resend:${ipHash}:${emailHash}`,
        AUTH_RATE_LIMITS.resendAccountMaxRequests,
        AUTH_RATE_LIMITS.resendAccountWindowMs,
        meta,
        'resend_verification_account'
      );

      const relation = await repository.findUserByEmail(emailNormalized);
      if (
        !relation ||
        relation.user.deletedAt !== null ||
        relation.user.status !== 'ACTIVE' ||
        relation.user.emailVerifiedAt !== null
      ) {
        // Strict anti-enumeration: identical 202 response whether email is unknown, verified, or suspended
        return {
          accepted: true,
          message: UNIFORM_RESEND_VERIFICATION_MSG,
        };
      }

      const now = new Date();
      const cooldownSince = new Date(
        now.getTime() - config.security.verificationResendCooldownSeconds * 1000
      );
      const recentInCooldown = await repository.countRecentVerificationTokens(
        relation.user.id,
        cooldownSince
      );
      const hourSince = new Date(now.getTime() - 60 * 60 * 1000);
      const recentInHour = await repository.countRecentVerificationTokens(
        relation.user.id,
        hourSince
      );

      if (
        recentInCooldown > 0 ||
        recentInHour >= config.security.verificationMaxResendsPerHour
      ) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.EMAIL_VERIFICATION_RESEND_THROTTLED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason:
            recentInCooldown > 0 ? 'RESEND_COOLDOWN_ACTIVE' : 'RESEND_HOURLY_CAP_EXCEEDED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        return {
          accepted: true,
          message: UNIFORM_RESEND_VERIFICATION_MSG,
        };
      }

      const rawVerificationToken = generateOpaqueToken(AUTH_VERIFICATION_POLICY.opaqueTokenBytes);
      const verificationTokenHash = hashOpaqueToken(rawVerificationToken);
      const verificationExpiresAt = new Date(now.getTime() + verificationTtlMs);

      await repository.createVerificationToken({
        userId: relation.user.id,
        tokenType: AUTH_VERIFICATION_POLICY.tokenTypeEmailVerification,
        tokenHash: verificationTokenHash,
        targetEmail: emailNormalized,
        expiresAt: verificationExpiresAt,
      });

      await sendVerificationEmailSafe({
        userId: relation.user.id,
        email: emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        rawToken: rawVerificationToken,
        isResend: true,
        meta,
      });

      return {
        accepted: true,
        message: UNIFORM_RESEND_VERIFICATION_MSG,
      };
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

      // Enforce verified-email login policy ONLY after credential verification to prevent enumeration
      if (config.security.requireVerifiedEmailOnLogin && relation.user.emailVerifiedAt === null) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_BLOCKED_UNVERIFIED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason: 'EMAIL_NOT_VERIFIED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new EmailNotVerifiedError();
      }

      // If MFA is enabled, create a short-lived single-use challenge and halt before issuing any session
      if (relation.security?.isMfaEnabled) {
        const primaryMembership = relation.memberships[0] ?? null;
        const challenge = await mfaChallengeStore.create({
          userId: relation.user.id,
          activeTenantId: primaryMembership?.tenantId ?? null,
          membershipId: primaryMembership?.membershipId ?? null,
        });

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
          {
            meta: {
              mfaRequired: true,
              mfaChallengeToken: challenge.rawToken,
              expiresIn: challenge.expiresIn,
              allowedMethods: ['totp', 'recovery_code'],
            },
          }
        );
      }

      await repository.recordSuccessfulLogin(relation.user.id, now);
      await checkAndAlertNewDevice(relation, meta, now);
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
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.SESSION_EXPIRED,
          outcome: 'BLOCKED',
          userId: session.userId,
          tenantId: session.activeTenantId,
          failureReason: 'ABSOLUTE_TTL_EXPIRED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new UnauthorizedError('Refresh session has expired.');
      }

      if (now.getTime() - session.lastSeenAt.getTime() > sessionIdleTimeoutMs) {
        await repository.revokeSession(session.id, 'IDLE_TIMEOUT', now);
        await revocationStore.revokeSession(session.id, config.security.accessTokenTtlSeconds);
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.SESSION_EXPIRED,
          outcome: 'BLOCKED',
          userId: session.userId,
          tenantId: session.activeTenantId,
          failureReason: 'IDLE_TIMEOUT_EXPIRED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new UnauthorizedError('Session expired due to inactivity. Please sign in again.');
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

    async listSessions(auth: AuthenticatedContext): Promise<readonly PublicSessionDto[]> {
      const now = new Date();
      const sessions = await repository.listActiveUserSessions(auth.userId, now);
      return sessions
        .filter((s) => now.getTime() - s.lastSeenAt.getTime() <= sessionIdleTimeoutMs)
        .map((s) => toPublicSessionDto(s, auth.sessionId));
    },

    async revokeSessionById(
      auth: AuthenticatedContext,
      sessionId: string,
      meta: AuthRequestMeta
    ): Promise<{ revoked: true; isCurrentSession: boolean }> {
      const session = await repository.findSessionById(sessionId);
      if (!session || session.userId !== auth.userId) {
        throw new NotFoundError('Session not found.');
      }

      const now = new Date();
      const isCurrentSession = session.id === auth.sessionId;
      await repository.revokeSession(session.id, 'USER_REVOKED_SESSION', now);
      await revocationStore.revokeSession(session.id, config.security.accessTokenTtlSeconds);

      if (isCurrentSession) {
        const nowSec = Math.floor(now.getTime() / 1000);
        await revocationStore.revokeJti(auth.tokenJti, Math.max(1, auth.tokenExp - nowSec));
      }

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.SESSION_REVOKED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedSessionId: session.id, isCurrentSession },
      });

      return { revoked: true, isCurrentSession };
    },

    async revokeOtherSessions(
      auth: AuthenticatedContext,
      meta: AuthRequestMeta
    ): Promise<{ revokedCount: number }> {
      const revokedIds = await repository.revokeOtherUserSessions(
        auth.userId,
        auth.sessionId,
        'USER_REVOKED_OTHER_SESSIONS',
        new Date()
      );
      await denyRevokedSessions(revokedIds);

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.SESSION_REVOKED_OTHERS,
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

    async cleanupExpiredAuthRecords(retentionDays = 7): Promise<AuthCleanupSummary> {
      const safeDays = Math.max(0, retentionDays);
      const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
      return repository.cleanupExpiredAuthRecords(cutoff);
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
        credential: relation.credential,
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

      if (
        input.newPasswordConfirmation !== undefined &&
        input.newPassword !== input.newPasswordConfirmation
      ) {
        throw new ValidationError([
          {
            field: 'newPasswordConfirmation',
            rule: 'PASSWORD_MISMATCH',
            message: 'New password confirmation does not match.',
          },
        ]);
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

      const changedAt = new Date();
      const { hash, pepperVersion } = await hashPassword(input.newPassword, pepperConfig);
      const revokedIds = await repository.updatePasswordAndRevokeOtherSessions({
        userId: auth.userId,
        passwordHash: hash,
        pepperVersion,
        currentSessionId: auth.sessionId,
        changedAt,
      });
      await denyRevokedSessions(revokedIds);

      await sendPasswordChangedNoticeSafe({
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        changedAt,
        reason: 'change',
        meta,
      });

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

    async requestPasswordReset(
      input: ForgotPasswordInput,
      meta: AuthRequestMeta
    ): Promise<ForgotPasswordResult> {
      await verifyBotProtection(input.turnstileToken, meta, 'password_forgot');

      const emailNormalized = normalizeEmail(input.email);
      if (!isValidNormalizedEmail(emailNormalized)) {
        throw new ValidationError([
          { field: 'email', rule: 'INVALID_EMAIL', message: 'Enter a valid email address.' },
        ]);
      }

      const emailHash = hashIdentifier(emailNormalized) ?? 'invalid';
      const ipHash = hashIdentifier(meta.ip) ?? 'unknown';

      await enforceRateLimit(
        `pwd_forgot:${ipHash}:${emailHash}`,
        AUTH_RATE_LIMITS.passwordForgotAccountMaxRequests,
        AUTH_RATE_LIMITS.passwordForgotAccountWindowMs,
        meta,
        'password_forgot_account'
      );

      const relation = await repository.findUserByEmail(emailNormalized);
      if (
        !relation ||
        !relation.credential ||
        relation.user.deletedAt !== null ||
        relation.user.status === 'SUSPENDED'
      ) {
        // Strict anti-enumeration: identical 202 response for unknown/suspended/deleted emails
        return {
          accepted: true,
          message: UNIFORM_FORGOT_PASSWORD_MSG,
        };
      }

      const now = new Date();
      const cooldownSince = new Date(
        now.getTime() - config.security.passwordResetCooldownSeconds * 1000
      );
      const recentInCooldown = await repository.countRecentPasswordResetTokens(
        relation.user.id,
        cooldownSince
      );
      const hourSince = new Date(now.getTime() - 60 * 60 * 1000);
      const recentInHour = await repository.countRecentPasswordResetTokens(
        relation.user.id,
        hourSince
      );

      if (
        recentInCooldown > 0 ||
        recentInHour >= config.security.passwordResetMaxPerHour
      ) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_THROTTLED,
          outcome: 'BLOCKED',
          userId: relation.user.id,
          failureReason:
            recentInCooldown > 0 ? 'RESET_COOLDOWN_ACTIVE' : 'RESET_HOURLY_CAP_EXCEEDED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        return {
          accepted: true,
          message: UNIFORM_FORGOT_PASSWORD_MSG,
        };
      }

      const rawResetToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
      const resetTokenHash = hashOpaqueToken(rawResetToken);
      const expiresAt = new Date(now.getTime() + passwordResetTtlMs);

      await repository.createPasswordResetToken({
        userId: relation.user.id,
        tokenHash: resetTokenHash,
        requestedIpHash: hashIdentifier(meta.ip),
        expiresAt,
      });

      const rendered = renderPasswordResetEmail({
        fullName: relation.profile?.fullName ?? '',
        resetUrl: buildPasswordResetUrl(rawResetToken),
        expiresInMinutes: config.security.passwordResetTtlMinutes,
        appName: 'EventFlow OS',
      });

      const delivery = await emailService.sendWithRetry({
        to: emailNormalized,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        templateName: rendered.templateName,
        correlationId: meta.correlationId,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_REQUESTED,
        outcome: delivery.delivered ? 'SUCCESS' : 'FAILURE',
        userId: relation.user.id,
        failureReason: delivery.delivered ? null : (delivery.errorCode ?? 'EMAIL_DELIVERY_FAILED'),
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: {
          provider: delivery.provider,
          attempts: delivery.attempts,
        },
      });

      return {
        accepted: true,
        message: UNIFORM_FORGOT_PASSWORD_MSG,
      };
    },

    async resetPassword(
      input: ResetPasswordInput,
      meta: AuthRequestMeta
    ): Promise<ResetPasswordResult> {
      const trimmedToken = input.token.trim();
      if (trimmedToken.length < 16 || trimmedToken.length > 256) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_FAILED,
          outcome: 'FAILURE',
          failureReason: 'INVALID_TOKEN_FORMAT',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new PasswordResetTokenInvalidError();
      }

      if (input.newPassword !== input.newPasswordConfirmation) {
        throw new ValidationError([
          {
            field: 'newPasswordConfirmation',
            rule: 'PASSWORD_MISMATCH',
            message: 'New password confirmation does not match.',
          },
        ]);
      }

      const tokenHash = hashOpaqueToken(trimmedToken);
      const tokenRecord = await repository.findPasswordResetTokenByHash(tokenHash);
      if (!tokenRecord) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_FAILED,
          outcome: 'FAILURE',
          failureReason: 'INVALID_TOKEN',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new PasswordResetTokenInvalidError();
      }

      const relation = await repository.findUserById(tokenRecord.userId);
      if (!relation || !relation.credential) {
        throw new PasswordResetTokenInvalidError();
      }

      if (relation.user.deletedAt !== null || relation.user.status === 'DELETED') {
        throw new AccountSuspendedError('This account has been deactivated.');
      }
      if (relation.user.status === 'SUSPENDED') {
        throw new AccountSuspendedError(
          'This account is suspended. Contact your organization administrator.'
        );
      }

      if (tokenRecord.consumedAt !== null) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'TOKEN_ALREADY_USED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new PasswordResetTokenUsedError();
      }

      const now = new Date();
      if (tokenRecord.expiresAt.getTime() <= now.getTime()) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: 'TOKEN_EXPIRED',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new PasswordResetTokenExpiredError();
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

      const isReusingCurrent = await verifyPassword(
        input.newPassword,
        relation.credential.passwordHash,
        pepperConfig
      );
      if (isReusingCurrent) {
        throw new ValidationError([
          {
            field: 'newPassword',
            rule: 'PASSWORD_REUSED',
            message: 'New password must be different from your current password.',
          },
        ]);
      }

      const { hash, pepperVersion } = await hashPassword(input.newPassword, pepperConfig);
      const { consumed, revokedSessionIds } =
        await repository.consumePasswordResetAndRevokeAllSessions({
          tokenId: tokenRecord.id,
          userId: relation.user.id,
          passwordHash: hash,
          pepperVersion,
          changedAt: now,
        });

      if (!consumed) {
        throw new PasswordResetTokenUsedError();
      }

      await denyRevokedSessions(revokedSessionIds);

      await sendPasswordChangedNoticeSafe({
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        changedAt: now,
        reason: 'reset',
        meta,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.PASSWORD_RESET_COMPLETED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedSessions: revokedSessionIds.length },
      });

      return {
        reset: true,
        revokedSessions: revokedSessionIds.length,
      };
    },

    async getMfaStatus(auth: AuthenticatedContext): Promise<MfaStatusResult> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }

      const [factors, remainingRecoveryCodes] = await Promise.all([
        repository.findMfaFactorsByUserId(auth.userId),
        repository.countRemainingRecoveryCodes(auth.userId),
      ]);

      return {
        mfaEnabled: relation.security?.isMfaEnabled ?? false,
        mfaEnforcedAt: relation.security?.mfaEnforcedAt
          ? relation.security.mfaEnforcedAt.toISOString()
          : null,
        factors: factors
          .filter((f) => f.verifiedAt !== null)
          .map((f) => ({
            id: f.id,
            factorType: f.factorType,
            label: f.label,
            verifiedAt: f.verifiedAt ? f.verifiedAt.toISOString() : null,
            lastUsedAt: f.lastUsedAt ? f.lastUsedAt.toISOString() : null,
            createdAt: f.createdAt.toISOString(),
          })),
        remainingRecoveryCodes,
        supportedFutureMethods: ['webauthn'],
      };
    },

    async enrollTotpMfa(
      auth: AuthenticatedContext,
      input: { readonly currentPassword: string; readonly label?: string },
      meta: AuthRequestMeta
    ): Promise<TotpEnrollmentResult> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation || !relation.credential) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }

      if (relation.security?.isMfaEnabled) {
        throw new ConflictError('Multi-factor authentication is already enabled on this account.');
      }

      const pwdValid = await verifyPassword(
        input.currentPassword,
        relation.credential.passwordHash,
        pepperConfig
      );
      if (!pwdValid) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_FAILED,
          outcome: 'FAILURE',
          userId: auth.userId,
          failureReason: 'MFA_ENROLL_PASSWORD_MISMATCH',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new UnauthorizedError('Current password is incorrect.');
      }

      const factorId = generateUuidV7();
      const label = (input.label?.trim() || 'Authenticator App').slice(0, 80);
      const secretBase32 = generateTotpSecret();
      const encrypted = mfaCipher.encryptSecret(secretBase32, buildTotpAad(auth.userId, factorId));

      await repository.createPendingTotpFactor({
        id: factorId,
        userId: auth.userId,
        label,
        totpSecretCiphertext: encrypted.ciphertext,
        kmsKeyId: encrypted.kmsKeyId,
        encryptionVersion: encrypted.encryptionVersion,
      });

      const otpauthUri = buildTotpOtpAuthUri({
        issuer: 'EventFlow OS',
        accountEmail: relation.user.emailNormalized,
        secretBase32,
      });
      const qrCodeSvgDataUri = generateQrSvgDataUri(otpauthUri);

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.MFA_ENROLL_STARTED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { factorId, factorType: 'TOTP' },
      });

      return {
        factorId,
        label,
        manualEntryKey: secretBase32,
        otpauthUri,
        qrCodeSvgDataUri,
      };
    },

    async activateTotpMfa(
      auth: AuthenticatedContext,
      input: { readonly factorId: string; readonly code: string },
      meta: AuthRequestMeta
    ): Promise<TotpActivationResult> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }

      const factor = await repository.findMfaFactorById(auth.userId, input.factorId);
      if (!factor || factor.factorType !== 'TOTP' || !factor.totpSecretCiphertext) {
        throw new NotFoundError('Pending authenticator setup was not found.');
      }
      if (factor.verifiedAt !== null) {
        throw new ConflictError('This authenticator factor is already verified.');
      }

      const secretBase32 = mfaCipher.decryptSecret(
        factor.totpSecretCiphertext,
        buildTotpAad(auth.userId, factor.id)
      );
      const check = verifyTotpCode({
        secretBase32,
        code: input.code,
        lastUsedTimestep: factor.lastUsedTimestep,
      });

      if (!check.valid || check.matchedTimestep === null) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.MFA_VERIFY_FAILED,
          outcome: 'FAILURE',
          userId: auth.userId,
          failureReason: 'INVALID_ENROLLMENT_TOTP',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new MfaCodeInvalidError('The 6-digit authenticator code is invalid. Please try again.');
      }

      const now = new Date();
      const recoveryCodes = generateRecoveryCodes();
      const recoveryCodeHashes = recoveryCodes.map((code) =>
        hashRecoveryCode(auth.userId, code, config.security.passwordPepper)
      );

      const { revokedSessionIds } = await repository.activateTotpFactorAndStoreRecoveryCodes({
        userId: auth.userId,
        factorId: factor.id,
        timestep: check.matchedTimestep,
        recoveryCodeHashes,
        currentSessionId: auth.sessionId,
        now,
      });
      await denyRevokedSessions(revokedSessionIds);

      await sendSecurityAlertSafe({
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        eventTitle: 'Multi-factor authentication enabled',
        eventDetail:
          'Authenticator app MFA was enabled on your account, backup recovery codes were generated, and other active sessions were signed out.',
        occurredAt: now,
        meta,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.MFA_ENABLED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { factorId: factor.id, revokedOtherSessions: revokedSessionIds.length },
      });

      return {
        mfaEnabled: true,
        recoveryCodes,
        revokedOtherSessions: revokedSessionIds.length,
      };
    },

    async verifyMfaLogin(
      input: VerifyMfaLoginInput,
      meta: AuthRequestMeta
    ): Promise<AuthSessionResult> {
      const challenge = await mfaChallengeStore.get(input.mfaChallengeToken);
      const now = new Date();
      if (!challenge || challenge.consumed || challenge.expiresAtMs <= now.getTime()) {
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.MFA_VERIFY_FAILED,
          outcome: 'FAILURE',
          failureReason: 'CHALLENGE_EXPIRED_OR_INVALID',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
        });
        throw new MfaChallengeExpiredError();
      }

      const relation = await repository.findUserById(challenge.userId);
      if (!relation) {
        throw new MfaChallengeExpiredError();
      }

      const eligibility = checkUserAuthEligibility(relation.user, relation.credential, now);
      if (!eligibility.allowed) {
        await mfaChallengeStore.consume(input.mfaChallengeToken);
        throw new AccountSuspendedError('This account is not permitted to sign in.');
      }

      const method = input.method ?? 'totp';
      let verified = false;
      let usedRecoveryCode = false;

      if (method === 'recovery_code') {
        const codeHash = hashRecoveryCode(
          relation.user.id,
          input.code,
          config.security.passwordPepper
        );
        verified = await repository.consumeRecoveryCode(relation.user.id, codeHash, now);
        usedRecoveryCode = verified;
      } else {
        const factors = await repository.findMfaFactorsByUserId(relation.user.id);
        const totpFactors = factors.filter(
          (f) => f.factorType === 'TOTP' && f.verifiedAt !== null && f.totpSecretCiphertext !== null
        );
        for (const factor of totpFactors) {
          const secretBase32 = mfaCipher.decryptSecret(
            factor.totpSecretCiphertext!,
            buildTotpAad(relation.user.id, factor.id)
          );
          const check = verifyTotpCode({
            secretBase32,
            code: input.code,
            lastUsedTimestep: factor.lastUsedTimestep,
            nowMs: now.getTime(),
          });
          if (check.valid && check.matchedTimestep !== null) {
            await repository.updateMfaFactorLastUsed(factor.id, check.matchedTimestep, now);
            verified = true;
            break;
          }
        }
      }

      if (!verified) {
        const updated = await mfaChallengeStore.recordFailure(input.mfaChallengeToken);
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.MFA_VERIFY_FAILED,
          outcome: 'FAILURE',
          userId: relation.user.id,
          failureReason: method === 'recovery_code' ? 'INVALID_RECOVERY_CODE' : 'INVALID_TOTP_CODE',
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
          metadata: {
            method,
            failedAttempts: updated?.failedAttempts ?? 1,
          },
        });

        if (updated && updated.failedAttempts >= updated.maxAttempts) {
          throw new MfaChallengeExpiredError(
            'Too many failed verification attempts. Please sign in again.'
          );
        }
        throw new MfaCodeInvalidError();
      }

      const consumed = await mfaChallengeStore.consume(input.mfaChallengeToken);
      if (!consumed) {
        throw new MfaChallengeExpiredError();
      }

      await repository.recordSuccessfulLogin(relation.user.id, now);
      await checkAndAlertNewDevice(relation, meta, now);

      const refreshToken = generateOpaqueToken(AUTH_SESSION_POLICY.opaqueTokenBytes);
      const familyId = generateUuidV7();
      const expiresAt = new Date(now.getTime() + refreshTtlSeconds * 1000);

      const session = await repository.createSession({
        userId: relation.user.id,
        activeTenantId: challenge.activeTenantId,
        familyId,
        refreshTokenHash: hashOpaqueToken(refreshToken),
        ipPrefix: truncateIpPrefix(meta.ip),
        userAgent: meta.userAgent ? meta.userAgent.slice(0, 512) : null,
        mfaVerifiedAt: now,
        expiresAt,
      });

      if (usedRecoveryCode) {
        const remaining = await repository.countRemainingRecoveryCodes(relation.user.id);
        await audit.log({
          eventType: AUTH_AUDIT_EVENT_TYPES.MFA_RECOVERY_CODE_USED,
          outcome: 'SUCCESS',
          userId: relation.user.id,
          tenantId: challenge.activeTenantId,
          ip: meta.ip,
          userAgent: meta.userAgent,
          correlationId: meta.correlationId,
          metadata: { remainingRecoveryCodes: remaining },
        });

        await sendSecurityAlertSafe({
          email: relation.user.emailNormalized,
          fullName: relation.profile?.fullName ?? '',
          eventTitle: 'Backup recovery code used to sign in',
          eventDetail: `A single-use recovery code was used to complete sign-in. You have ${remaining} recovery code(s) remaining.`,
          occurredAt: now,
          meta,
        });
      }

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.MFA_VERIFY_SUCCEEDED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        tenantId: challenge.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { method },
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.LOGIN_SUCCEEDED,
        outcome: 'SUCCESS',
        userId: relation.user.id,
        tenantId: challenge.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { mfaMethod: method },
      });

      const updatedRelation: UserWithAuthRelations = {
        ...relation,
        user: { ...relation.user, status: 'ACTIVE', lastLoginAt: now },
      };

      return toAuthSessionResult({
        jwt,
        refreshToken,
        refreshMaxAgeSeconds: refreshTtlSeconds,
        sessionId: session.id,
        relation: updatedRelation,
        activeTenantId: challenge.activeTenantId,
        membershipId: challenge.membershipId,
        amr: ['pwd', usedRecoveryCode ? 'recovery' : 'mfa'],
      });
    },

    async regenerateRecoveryCodes(
      auth: AuthenticatedContext,
      input: { readonly currentPassword: string; readonly code: string },
      meta: AuthRequestMeta
    ): Promise<{ readonly recoveryCodes: readonly string[]; readonly revokedOtherSessions: number }> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation || !relation.credential) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }
      if (!relation.security?.isMfaEnabled) {
        throw new BadRequestError('Multi-factor authentication is not enabled on this account.');
      }

      const pwdValid = await verifyPassword(
        input.currentPassword,
        relation.credential.passwordHash,
        pepperConfig
      );
      if (!pwdValid) {
        throw new UnauthorizedError('Current password is incorrect.');
      }

      const factors = await repository.findMfaFactorsByUserId(auth.userId);
      const totpFactor = factors.find(
        (f) => f.factorType === 'TOTP' && f.verifiedAt !== null && f.totpSecretCiphertext !== null
      );
      if (!totpFactor || !totpFactor.totpSecretCiphertext) {
        throw new BadRequestError('No verified authenticator app found.');
      }

      const secretBase32 = mfaCipher.decryptSecret(
        totpFactor.totpSecretCiphertext,
        buildTotpAad(auth.userId, totpFactor.id)
      );
      const check = verifyTotpCode({
        secretBase32,
        code: input.code,
        lastUsedTimestep: totpFactor.lastUsedTimestep,
      });
      if (!check.valid || check.matchedTimestep === null) {
        throw new MfaCodeInvalidError();
      }

      const now = new Date();
      await repository.updateMfaFactorLastUsed(totpFactor.id, check.matchedTimestep, now);

      const recoveryCodes = generateRecoveryCodes();
      const recoveryCodeHashes = recoveryCodes.map((code) =>
        hashRecoveryCode(auth.userId, code, config.security.passwordPepper)
      );

      const { revokedSessionIds } = await repository.replaceRecoveryCodesAndRevokeOtherSessions({
        userId: auth.userId,
        recoveryCodeHashes,
        currentSessionId: auth.sessionId,
        now,
      });
      await denyRevokedSessions(revokedSessionIds);

      await sendSecurityAlertSafe({
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        eventTitle: 'MFA recovery codes regenerated',
        eventDetail:
          'New backup recovery codes were generated for your account. All previous recovery codes are now invalid.',
        occurredAt: now,
        meta,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.MFA_RECOVERY_CODES_REGENERATED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedOtherSessions: revokedSessionIds.length },
      });

      return {
        recoveryCodes,
        revokedOtherSessions: revokedSessionIds.length,
      };
    },

    async disableMfa(
      auth: AuthenticatedContext,
      input: { readonly currentPassword: string; readonly code: string },
      meta: AuthRequestMeta
    ): Promise<{ readonly mfaEnabled: false; readonly revokedOtherSessions: number }> {
      const relation = await repository.findUserById(auth.userId);
      if (!relation || !relation.credential) {
        throw new UnauthorizedError('Authenticated user identity was not found.');
      }
      if (!relation.security?.isMfaEnabled) {
        throw new BadRequestError('Multi-factor authentication is already disabled.');
      }

      const pwdValid = await verifyPassword(
        input.currentPassword,
        relation.credential.passwordHash,
        pepperConfig
      );
      if (!pwdValid) {
        throw new UnauthorizedError('Current password is incorrect.');
      }

      const now = new Date();
      let factorVerified = false;
      const factors = await repository.findMfaFactorsByUserId(auth.userId);
      const totpFactor = factors.find(
        (f) => f.factorType === 'TOTP' && f.verifiedAt !== null && f.totpSecretCiphertext !== null
      );
      if (totpFactor && totpFactor.totpSecretCiphertext) {
        const secretBase32 = mfaCipher.decryptSecret(
          totpFactor.totpSecretCiphertext,
          buildTotpAad(auth.userId, totpFactor.id)
        );
        const check = verifyTotpCode({
          secretBase32,
          code: input.code,
          lastUsedTimestep: totpFactor.lastUsedTimestep,
          nowMs: now.getTime(),
        });
        if (check.valid) {
          factorVerified = true;
        }
      }

      if (!factorVerified) {
        const codeHash = hashRecoveryCode(auth.userId, input.code, config.security.passwordPepper);
        factorVerified = await repository.consumeRecoveryCode(auth.userId, codeHash, now);
      }

      if (!factorVerified) {
        throw new MfaCodeInvalidError();
      }

      const { revokedSessionIds } = await repository.disableMfaAndRevokeOtherSessions({
        userId: auth.userId,
        currentSessionId: auth.sessionId,
        now,
      });
      await denyRevokedSessions(revokedSessionIds);

      await sendSecurityAlertSafe({
        email: relation.user.emailNormalized,
        fullName: relation.profile?.fullName ?? '',
        eventTitle: 'Multi-factor authentication disabled',
        eventDetail:
          'Multi-factor authentication was disabled on your account and all other active sessions were signed out.',
        occurredAt: now,
        meta,
      });

      await audit.log({
        eventType: AUTH_AUDIT_EVENT_TYPES.MFA_DISABLED,
        outcome: 'SUCCESS',
        userId: auth.userId,
        tenantId: auth.activeTenantId,
        ip: meta.ip,
        userAgent: meta.userAgent,
        correlationId: meta.correlationId,
        metadata: { revokedOtherSessions: revokedSessionIds.length },
      });

      return {
        mfaEnabled: false,
        revokedOtherSessions: revokedSessionIds.length,
      };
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

      const [relation, session] = await Promise.all([
        repository.findUserById(claims.sub),
        repository.findSessionById(claims.sid),
      ]);

      if (!relation) {
        throw new UnauthorizedError('Authentication identity is no longer valid.');
      }

      const now = new Date();
      if (
        !session ||
        session.userId !== relation.user.id ||
        session.revokedAt !== null ||
        session.expiresAt.getTime() <= now.getTime() ||
        now.getTime() - session.lastSeenAt.getTime() > sessionIdleTimeoutMs
      ) {
        await revocationStore.revokeSession(claims.sid, config.security.accessTokenTtlSeconds);
        throw new UnauthorizedError('Authentication session is expired or has been revoked.');
      }

      const eligibility = checkUserAuthEligibility(relation.user, relation.credential, now);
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
