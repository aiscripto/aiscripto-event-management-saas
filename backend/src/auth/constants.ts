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
  registerIpWindowMs: 15 * 60_000,
  registerIpMaxRequests: 20,
  accountWindowMs: 60_000,
  accountMaxRequests: 10,
  verifyIpWindowMs: 60_000,
  verifyIpMaxRequests: 15,
  resendIpWindowMs: 15 * 60_000,
  resendIpMaxRequests: 10,
  resendAccountWindowMs: 15 * 60_000,
  resendAccountMaxRequests: 3,
  passwordForgotIpWindowMs: 15 * 60_000,
  passwordForgotIpMaxRequests: 10,
  passwordForgotAccountWindowMs: 15 * 60_000,
  passwordForgotAccountMaxRequests: 3,
  passwordResetIpWindowMs: 60_000,
  passwordResetIpMaxRequests: 15,
  mfaVerifyIpWindowMs: 60_000,
  mfaVerifyIpMaxRequests: 15,
  mfaManageIpWindowMs: 60_000,
  mfaManageIpMaxRequests: 15,
} as const;

export const AUTH_MFA_POLICY = {
  totpSecretBytes: 20,
  totpDigits: 6,
  totpPeriodSeconds: 30,
  totpSkewSteps: 1,
  recoveryCodeCount: 10,
  maxChallengeAttempts: 5,
  maxKnownDevices: 20,
} as const;

export const AUTH_VERIFICATION_POLICY = {
  tokenTypeEmailVerification: 'EMAIL_VERIFICATION',
  opaqueTokenBytes: 32,
  defaultTtlHours: 24,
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
  EMAIL_VERIFICATION_SENT: 'auth.email_verification.sent',
  EMAIL_VERIFICATION_DELIVERY_FAILED: 'auth.email_verification.delivery_failed',
  EMAIL_VERIFICATION_RESENT: 'auth.email_verification.resent',
  EMAIL_VERIFICATION_RESEND_THROTTLED: 'auth.email_verification.resend_throttled',
  EMAIL_VERIFIED: 'auth.email_verification.verified',
  EMAIL_VERIFICATION_FAILED: 'auth.email_verification.failed',
  LOGIN_SUCCEEDED: 'auth.login.succeeded',
  LOGIN_FAILED: 'auth.login.failed',
  LOGIN_LOCKED: 'auth.account.locked',
  LOGIN_BLOCKED_STATUS: 'auth.login.blocked_status',
  LOGIN_BLOCKED_UNVERIFIED: 'auth.login.blocked_unverified',
  LOGIN_MFA_REQUIRED: 'auth.login.mfa_required',
  LOGIN_NEW_DEVICE: 'auth.login.new_device',
  MFA_ENROLL_STARTED: 'auth.mfa.enroll_started',
  MFA_ENABLED: 'auth.mfa.enabled',
  MFA_DISABLED: 'auth.mfa.disabled',
  MFA_VERIFY_SUCCEEDED: 'auth.mfa.verify_succeeded',
  MFA_VERIFY_FAILED: 'auth.mfa.verify_failed',
  MFA_RECOVERY_CODE_USED: 'auth.mfa.recovery_code_used',
  MFA_RECOVERY_CODES_REGENERATED: 'auth.mfa.recovery_codes_regenerated',
  CAPTCHA_FAILED: 'auth.captcha.failed',
  TOKEN_REFRESHED: 'auth.token.refreshed',
  TOKEN_REUSE_DETECTED: 'auth.token.reuse_detected',
  LOGOUT: 'auth.logout',
  LOGOUT_ALL: 'auth.logout_all',
  SESSION_REVOKED: 'auth.session.revoked',
  SESSION_REVOKED_OTHERS: 'auth.session.revoked_others',
  SESSION_EXPIRED: 'auth.session.expired',
  PASSWORD_CHANGED: 'auth.password.changed',
  PASSWORD_RESET_REQUESTED: 'auth.password.reset_requested',
  PASSWORD_RESET_THROTTLED: 'auth.password.reset_throttled',
  PASSWORD_RESET_COMPLETED: 'auth.password.reset_completed',
  PASSWORD_RESET_FAILED: 'auth.password.reset_failed',
  ACCOUNT_ACTIVATED: 'auth.account.activated',
  ACCOUNT_SUSPENDED: 'auth.account.suspended',
  ACCOUNT_DEACTIVATED: 'auth.account.deactivated',
  RATE_LIMITED: 'auth.rate_limited',
  CSRF_REJECTED: 'auth.csrf_rejected',
} as const;

export type AuthAuditEventType =
  (typeof AUTH_AUDIT_EVENT_TYPES)[keyof typeof AUTH_AUDIT_EVENT_TYPES];

export type AuthAuditOutcome = 'SUCCESS' | 'FAILURE' | 'BLOCKED';
