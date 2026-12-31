import type { Logger } from 'pino';
import type { RedisManager } from '../cache/redis.ts';
import type { AppConfig } from '../config/config.ts';
import type { PrismaDatabaseClient } from '../database/prisma.ts';
import { createJwtManager } from './jwt.ts';
import { createAuthRateLimiter } from './rate-limiter.ts';
import { createPrismaAuthRepository } from './repository.ts';
import { createAuthService, type AuthService } from './service.ts';
import { createTokenRevocationStore } from './token-store.ts';

export { createAuthAuditLogger, type AuthAuditLogger, type AuthSecurityEventInput } from './audit.ts';
export {
  AUTH_AUDIT_EVENT_TYPES,
  AUTH_LOCKOUT_POLICY,
  AUTH_PASSWORD_POLICY,
  AUTH_RATE_LIMITS,
  AUTH_SESSION_POLICY,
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
} from './cookies.ts';
export {
  checkUserAuthEligibility,
  isUserStatus,
  isValidNormalizedEmail,
  normalizeEmail,
  resolveAccountLifecycleTransition,
  toPublicUserDto,
  type AccountLifecycleAction,
  type ActiveTenantMembership,
  type AuthEligibility,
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
  createPrismaAuthRepository,
  type AuthRepository,
  type AuthSessionRecord,
  type CreateAuthAuditLogInput,
  type CreateSessionInput,
  type CreateUserIdentityInput,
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
  type LoginInput,
  type RegisterInput,
} from './service.ts';
export { createTokenRevocationStore, type TokenRevocationStore } from './token-store.ts';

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
}): AuthService {
  const repository = createPrismaAuthRepository(params.prisma);
  const jwt = createJwtManager({
    privateKeyPem: params.config.security.jwtPrivateKey,
    publicKeyPem: params.config.security.jwtPublicKey,
    issuer: params.config.security.authIssuer,
    audience: params.config.security.authAudience,
    accessTokenTtlSeconds: params.config.security.accessTokenTtlSeconds,
    logger: params.logger,
    isStrict: params.config.app.isStrict,
  });
  const rateLimiter = createAuthRateLimiter(params.redis);
  const revocationStore = createTokenRevocationStore(params.redis);

  return createAuthService({
    config: params.config,
    logger: params.logger,
    repository,
    jwt,
    rateLimiter,
    revocationStore,
  });
}
