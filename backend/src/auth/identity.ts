import { z } from 'zod';
import { type UserStatus, USER_STATUSES } from './constants.ts';

const emailFormatSchema = z.string().email().max(254);

/**
 * Normalizes an email address deterministically:
 * Unicode NFC -> trim -> lowercase -> RFC 5322 validation.
 */
export function normalizeEmail(raw: string): string {
  return raw.normalize('NFC').trim().toLowerCase();
}

export function isValidNormalizedEmail(email: string): boolean {
  return emailFormatSchema.safeParse(email).success;
}

export function isUserStatus(value: unknown): value is UserStatus {
  return typeof value === 'string' && (USER_STATUSES as readonly string[]).includes(value);
}

export interface UserRecord {
  readonly id: string;
  readonly emailNormalized: string;
  readonly emailVerifiedAt: Date | null;
  readonly status: UserStatus;
  readonly isPlatformAdmin: boolean;
  readonly lastLoginAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly deletedAt: Date | null;
}

export interface UserCredentialRecord {
  readonly id: string;
  readonly userId: string;
  readonly passwordHash: string;
  readonly pepperVersion: number;
  readonly passwordChangedAt: Date;
  readonly failedLoginCount: number;
  readonly lockedUntil: Date | null;
}

export interface UserProfileRecord {
  readonly fullName: string;
  readonly displayName: string | null;
  readonly jobTitle: string | null;
  readonly locale: string;
  readonly timezone: string;
}

export interface UserSecuritySummary {
  readonly isMfaEnabled: boolean;
  readonly mfaEnforcedAt: Date | null;
}

export interface ActiveTenantMembership {
  readonly membershipId: string;
  readonly tenantId: string;
  readonly organizationId: string;
  readonly roleCode: string;
  readonly status: string;
}

export interface PublicUserDto {
  readonly id: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly emailVerifiedAt: string | null;
  readonly status: UserStatus;
  readonly isPlatformAdmin: boolean;
  readonly mfaEnabled: boolean;
  readonly profile: {
    readonly fullName: string;
    readonly displayName: string | null;
    readonly jobTitle: string | null;
    readonly locale: string;
    readonly timezone: string;
  };
  readonly activeTenantId: string | null;
  readonly memberships: readonly ActiveTenantMembership[];
  readonly passwordChangedAt: string | null;
  readonly lastLoginAt: string | null;
  readonly createdAt: string;
}

export interface PublicSessionDto {
  readonly id: string;
  readonly isCurrent: boolean;
  readonly deviceLabel: string;
  readonly ipPrefix: string | null;
  readonly userAgent: string | null;
  readonly activeTenantId: string | null;
  readonly createdAt: string;
  readonly lastSeenAt: string;
  readonly expiresAt: string;
}

export type AuthEligibility =
  | { readonly allowed: true }
  | { readonly allowed: false; readonly reason: 'deleted' | 'suspended' | 'locked'; readonly lockedUntil?: Date };

/**
 * Evaluates whether a user identity is permitted to authenticate or maintain an active session.
 */
export function checkUserAuthEligibility(
  user: Pick<UserRecord, 'status' | 'deletedAt'>,
  credential: Pick<UserCredentialRecord, 'lockedUntil'> | null,
  now: Date = new Date()
): AuthEligibility {
  if (user.deletedAt !== null || user.status === 'DELETED') {
    return { allowed: false, reason: 'deleted' };
  }
  if (user.status === 'SUSPENDED') {
    return { allowed: false, reason: 'suspended' };
  }
  if (credential?.lockedUntil && credential.lockedUntil.getTime() > now.getTime()) {
    return { allowed: false, reason: 'locked', lockedUntil: credential.lockedUntil };
  }
  if (user.status === 'LOCKED' && (!credential?.lockedUntil || credential.lockedUntil.getTime() > now.getTime())) {
    return {
      allowed: false,
      reason: 'locked',
      lockedUntil: credential?.lockedUntil ?? undefined,
    };
  }
  return { allowed: true };
}

export type AccountLifecycleAction = 'activate' | 'suspend' | 'deactivate';

const LIFECYCLE_TARGET_STATUS: Record<AccountLifecycleAction, UserStatus> = {
  activate: 'ACTIVE',
  suspend: 'SUSPENDED',
  deactivate: 'DELETED',
};

/**
 * Resolves the target status for an account lifecycle transition and rejects invalid transitions
 * (e.g., reactivating a permanently deactivated/deleted account).
 */
export function resolveAccountLifecycleTransition(
  currentStatus: UserStatus,
  deletedAt: Date | null,
  action: AccountLifecycleAction
): { allowed: true; targetStatus: UserStatus } | { allowed: false; reason: string } {
  const targetStatus = LIFECYCLE_TARGET_STATUS[action];

  if (deletedAt !== null || currentStatus === 'DELETED') {
    return { allowed: false, reason: 'Deactivated accounts cannot be transitioned.' };
  }

  if (currentStatus === targetStatus) {
    return { allowed: false, reason: `Account is already in ${targetStatus} status.` };
  }

  return { allowed: true, targetStatus };
}

/**
 * Strict allowlist DTO projection — never exposes password hashes, peppers, MFA secrets,
 * or internal lockout counters to API consumers.
 */
export function toPublicUserDto(params: {
  user: UserRecord;
  profile: UserProfileRecord | null;
  security: UserSecuritySummary | null;
  credential?: Pick<UserCredentialRecord, 'passwordChangedAt'> | null;
  activeTenantId: string | null;
  memberships: readonly ActiveTenantMembership[];
}): PublicUserDto {
  const { user, profile, security, credential, activeTenantId, memberships } = params;
  return {
    id: user.id,
    email: user.emailNormalized,
    emailVerified: user.emailVerifiedAt !== null,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    status: user.status,
    isPlatformAdmin: user.isPlatformAdmin,
    mfaEnabled: security?.isMfaEnabled ?? false,
    profile: {
      fullName: profile?.fullName ?? '',
      displayName: profile?.displayName ?? null,
      jobTitle: profile?.jobTitle ?? null,
      locale: profile?.locale ?? 'en-US',
      timezone: profile?.timezone ?? 'UTC',
    },
    activeTenantId,
    memberships,
    passwordChangedAt: credential?.passwordChangedAt
      ? credential.passwordChangedAt.toISOString()
      : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Derives a human-readable device/browser summary from a User-Agent string
 * for the user-facing Security & Active Sessions screen.
 */
export function parseDeviceLabel(userAgent: string | null): string {
  if (!userAgent || userAgent.trim() === '') return 'Unknown device';
  const ua = userAgent;

  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Microsoft Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = 'Safari';
  else if (/curl|supertest|node-fetch|undici/i.test(ua)) browser = 'API Client';

  let os = '';
  if (/iPhone|iPad|iOS/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return os ? `${browser} on ${os}` : browser;
}

/**
 * Safe session projection for user-facing session management UI.
 * Never exposes refreshTokenHash, previousTokenHash, or familyId.
 */
export function toPublicSessionDto(
  session: {
    readonly id: string;
    readonly ipPrefix: string | null;
    readonly userAgent: string | null;
    readonly activeTenantId: string | null;
    readonly createdAt: Date;
    readonly lastSeenAt: Date;
    readonly expiresAt: Date;
  },
  currentSessionId: string
): PublicSessionDto {
  return {
    id: session.id,
    isCurrent: session.id === currentSessionId,
    deviceLabel: parseDeviceLabel(session.userAgent),
    ipPrefix: session.ipPrefix,
    userAgent: session.userAgent,
    activeTenantId: session.activeTenantId,
    createdAt: session.createdAt.toISOString(),
    lastSeenAt: session.lastSeenAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
  };
}
