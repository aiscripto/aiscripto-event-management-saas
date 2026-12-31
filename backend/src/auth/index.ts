import type { Logger } from 'pino';
import type { RedisManager } from '../cache/redis.ts';
import type { AppConfig } from '../config/config.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { createDefaultEmailService, type EmailService } from '../email/index.ts';
import { createJwtManager } from './jwt.ts';
import { createMfaSecretCipher } from './mfa.ts';
import { createMfaChallengeStore } from './mfa-challenge-store.ts';
import { createAuthRateLimiter } from './rate-limiter.ts';
import { createPrismaAuthRepository } from './repository.ts';
import { createAuthService, type AuthService } from './service.ts';
import { createTokenRevocationStore } from './token-store.ts';
import { createTurnstileVerifier } from './turnstile.ts';

export { createAuthAuditLogger, type AuthAuditLogger, type AuthSecurityEventInput } from './audit.ts';
export {
  AUTH_AUDIT_EVENT_TYPES,
  AUTH_LOCKOUT_POLICY,
  AUTH_MFA_POLICY,
  AUTH_PASSWORD_POLICY,
  AUTH_RATE_LIMITS,
  AUTH_SESSION_POLICY,
  AUTH_VERIFICATION_POLICY,
  USER_STATUSES,
  type AuthAuditEventType,
  type AuthAuditOutcome,
  type UserStatus,
} from './constants.ts';
export {
  clearRefreshTokenCookie,
  getRefreshTokenFromRequest,
  isCsrfRequestValid,
  parseCookies,
  setRefreshTokenCookie,
  type RefreshCookieOptions,
} from './cookies.ts';
export {
  checkUserAuthEligibility,
  isUserStatus,
  isValidNormalizedEmail,
  normalizeEmail,
  parseDeviceLabel,
  resolveAccountLifecycleTransition,
  toPublicSessionDto,
  toPublicUserDto,
  type AccountLifecycleAction,
  type ActiveTenantMembership,
  type AuthEligibility,
  type PublicSessionDto,
  type PublicUserDto,
  type UserCredentialRecord,
  type UserProfileRecord,
  type UserRecord,
  type UserSecuritySummary,
} from './identity.ts';
export {
  createJwtManager,
  type AccessTokenClaims,
  type IssueAccessTokenInput,
  type IssuedAccessToken,
  type JwtKeyPairConfig,
  type JwtManager,
  type PublicJwk,
} from './jwt.ts';
export {
  createAuthGuards,
  type AuthenticatedRequest,
  type AuthGuards,
} from './middleware.ts';
export {
  computeLockoutUntil,
  generateOpaqueToken,
  hashIdentifier,
  hashOpaqueToken,
  hashPassword,
  normalizePasswordInput,
  timingSafeEqualStrings,
  truncateIpPrefix,
  validatePasswordPolicy,
  verifyDummyPassword,
  verifyPassword,
  type PasswordCryptoConfig,
  type PasswordHashResult,
  type PasswordPolicyContext,
  type PasswordPolicyResult,
  type PasswordPolicyViolation,
} from './password.ts';
export { createAuthRateLimiter, type AuthRateLimiter, type RateLimitResult } from './rate-limiter.ts';
export {
  base32Decode,
  base32Encode,
  buildTotpOtpAuthUri,
  createMfaSecretCipher,
  generateRecoveryCodes,
  generateTotpCodeForTimestep,
  generateTotpSecret,
  getCurrentTotpTimestep,
  hashRecoveryCode,
  normalizeRecoveryCode,
  verifyTotpCode,
  type EncryptedSecretPayload,
  type MfaCryptoConfig,
  type MfaSecretCipher,
  type TotpVerifyResult,
} from './mfa.ts';
export {
  createMfaChallengeStore,
  type MfaChallengeRecord,
  type MfaChallengeStore,
} from './mfa-challenge-store.ts';
export { generateQrMatrix, generateQrSvgDataUri } from './qr.ts';
export {
  createPrismaAuthRepository,
  type AccountVerificationTokenRecord,
  type AuthCleanupSummary,
  type AuthRepository,
  type AuthSessionRecord,
  type CreateAuthAuditLogInput,
  type CreatePasswordResetTokenInput,
  type CreatePendingTotpFactorInput,
  type CreateSessionInput,
  type CreateUserIdentityInput,
  type CreateVerificationTokenInput,
  type PasswordResetTokenRecord,
  type UserMfaFactorRecord,
  type UserWithAuthRelations,
} from './repository.ts';
export { registerAuthRoutes } from './routes.ts';
export {
  createAuthService,
  type AuthenticatedContext,
  type AuthRequestMeta,
  type AuthService,
  type AuthServiceOptions,
  type AuthSessionResult,
  type ChangePasswordInput,
  type ForgotPasswordInput,
  type ForgotPasswordResult,
  type LoginInput,
  type MfaStatusResult,
  type PublicMfaFactorDto,
  type RegisterInput,
  type RegisterResult,
  type ResendVerificationInput,
  type ResendVerificationResult,
  type ResetPasswordInput,
  type ResetPasswordResult,
  type TotpActivationResult,
  type TotpEnrollmentResult,
  type VerifyEmailResult,
  type VerifyMfaLoginInput,
} from './service.ts';
export { createTokenRevocationStore, type TokenRevocationStore } from './token-store.ts';
export {
  createTurnstileVerifier,
  type TurnstileVerificationResult,
  type TurnstileVerifier,
} from './turnstile.ts';

/**
 * Wires the production authentication service backed by PostgreSQL (via Prisma),
 * EdDSA JWT signing/verification, Redis-backed rate limiting & revocation with
 * bounded local fallback, and dual-sink security event logging.
 */
export function createDefaultAuthService(params: {
  config: AppConfig;
  logger: Logger;
  prisma: PrismaDatabaseClient;
  redis?: RedisManager;
  emailService?: EmailService;
}): AuthService {
  const repository = createPrismaAuthRepository(params.prisma);
  const jwt = createJwtManager({
    privateKeyPem: params.config.security.jwtPrivateKey,
    publicKeyPem: params.config.security.jwtPublicKey,
    previousPublicKeyPem: params.config.security.jwtPreviousPublicKey,
    issuer: params.config.security.authIssuer,
    audience: params.config.security.authAudience,
    accessTokenTtlSeconds: params.config.security.accessTokenTtlSeconds,
    logger: params.logger,
    isStrict: params.config.app.isStrict,
  });
  const rateLimiter = createAuthRateLimiter(params.redis);
  const revocationStore = createTokenRevocationStore(params.redis);
  const mfaChallengeStore = createMfaChallengeStore(params.redis);
  const mfaCipher = createMfaSecretCipher({
    masterKey: params.config.security.encryptionMasterKey,
    isStrict: params.config.app.isStrict,
    logger: params.logger,
  });
  const emailService = params.emailService ?? createDefaultEmailService(params.config, params.logger);
  const turnstileVerifier = createTurnstileVerifier({
    secretKey: params.config.security.turnstileSecretKey,
    logger: params.logger,
  });

  return createAuthService({
    config: params.config,
    logger: params.logger,
    repository,
    jwt,
    rateLimiter,
    revocationStore,
    mfaChallengeStore,
    mfaCipher,
    emailService,
    turnstileVerifier,
  });
}
