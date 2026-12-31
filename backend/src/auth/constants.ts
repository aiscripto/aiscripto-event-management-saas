/**
 * Canonical authentication constants aligned with DOC-014, DOC-015, and
 * PostgreSQL CHECK constraints in database/migrations/20261231000300_checks_triggers_rls_and_grants.
 */

export const USER_STATUSES = ['ACTIVE', 'LOCKED', 'SUSPENDED', 'DELETED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const AUTH_PASSWORD_POLICY = {
  minLength: 12,
  maxLength: 128,
} as const;

export const AUTH_LOCKOUT_POLICY = {
  maxFailedAttempts: 5,
  baseLockoutMinutes: 15,
  maxLockoutMinutes: 24 * 60,
} as const;

export const AUTH_RATE_LIMITS = {
  ipWindowMs: 60_000,
  ipMaxRequests: 30,
  accountWindowMs: 60_000,
  accountMaxRequests: 10,
} as const;

export const AUTH_SESSION_POLICY = {
  refreshReuseGraceMs: 5_000,
  refreshCookiePath: '/api/v1/auth',
  refreshCookieName: 'ef_refresh',
  mfaChallengeTtlSeconds: 300,
  clockSkewToleranceSeconds: 30,
  opaqueTokenBytes: 32,
} as const;

export const AUTH_AUDIT_EVENT_TYPES = {
  REGISTER_SUCCEEDED: 'auth.register.succeeded',
  REGISTER_CONFLICT: 'auth.register.conflict',
  LOGIN_SUCCEEDED: 'auth.login.succeeded',
  LOGIN_FAILED: 'auth.login.failed',
  LOGIN_LOCKED: 'auth.account.locked',
  LOGIN_BLOCKED_STATUS: 'auth.login.blocked_status',
  LOGIN_MFA_REQUIRED: 'auth.login.mfa_required',
  TOKEN_REFRESHED: 'auth.token.refreshed',
  TOKEN_REUSE_DETECTED: 'auth.token.reuse_detected',
  LOGOUT: 'auth.logout',
  LOGOUT_ALL: 'auth.logout_all',
  PASSWORD_CHANGED: 'auth.password.changed',
  ACCOUNT_ACTIVATED: 'auth.account.activated',
  ACCOUNT_SUSPENDED: 'auth.account.suspended',
  ACCOUNT_DEACTIVATED: 'auth.account.deactivated',
  RATE_LIMITED: 'auth.rate_limited',
  CSRF_REJECTED: 'auth.csrf_rejected',
} as const;

export type AuthAuditEventType =
  (typeof AUTH_AUDIT_EVENT_TYPES)[keyof typeof AUTH_AUDIT_EVENT_TYPES];

export type AuthAuditOutcome = 'SUCCESS' | 'FAILURE' | 'BLOCKED';
