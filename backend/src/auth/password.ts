import crypto from 'node:crypto';
import { hash as argon2Hash, verify as argon2Verify } from '@node-rs/argon2';
import { AUTH_LOCKOUT_POLICY, AUTH_PASSWORD_POLICY } from './constants.ts';

/**
 * Argon2id RFC 9106 baseline parameters aligned with DOC-015 §2.1:
 *   algorithm   = Argon2id (variant 2 in @node-rs/argon2)
 *   memoryCost  = 65536 KiB (64 MiB)
 *   timeCost    = 3 iterations
 *   parallelism = 4 lanes
 *   outputLen   = 32 bytes
 */
const ARGON2ID_VARIANT = 2;
const ARGON2ID_OPTIONS = {
  algorithm: ARGON2ID_VARIANT,
  memoryCost: 65_536,
  timeCost: 3,
  parallelism: 4,
  outputLen: 32,
} as const;

const COMMON_WEAK_PASSWORDS: ReadonlySet<string> = new Set([
  'password',
  'password123',
  'password1234',
  'password12345',
  '123456789012',
  '1234567890123',
  'qwertyuiop12',
  'letmein12345',
  'welcome12345',
  'admin1234567',
  'changeme1234',
  'iloveyou1234',
  'trustno11234',
  'monkey123456',
  'dragon123456',
  'master123456',
  'sunshine1234',
  'princess1234',
  'football1234',
  'abc123456789',
  'eventflow123',
  'eventflow2026',
  'eventflow2027',
]);

const SEQUENTIAL_RUN_PATTERN =
  /(?:012345|123456|234567|345678|456789|567890|abcdef|bcdefg|cdefgh|defghi|qwerty|asdfgh|zxcvbn)/i;
const REPEATED_CHAR_PATTERN = /(.)\1{4,}/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

export interface PasswordPolicyViolation {
  readonly rule: string;
  readonly message: string;
}

export interface PasswordPolicyContext {
  readonly email?: string;
  readonly fullName?: string;
}

export interface PasswordPolicyResult {
  readonly valid: boolean;
  readonly violations: readonly PasswordPolicyViolation[];
}

export interface PasswordHashResult {
  readonly hash: string;
  readonly pepperVersion: number;
}

export interface PasswordCryptoConfig {
  readonly pepper?: string;
  readonly pepperVersion?: number;
}

/**
 * Normalizes passwords consistently using Unicode NFC prior to policy check or hashing.
 * Never trims spaces — leading/trailing spaces may be intentional passphrase characters.
 */
export function normalizePasswordInput(password: string): string {
  return password.normalize('NFC');
}

/**
 * Evaluates password strength against enterprise policy rules without imposing
 * brittle legacy composition rules (aligned with NIST SP 800-63B & DOC-015 §2.1).
 */
export function validatePasswordPolicy(
  rawPassword: string,
  context: PasswordPolicyContext = {}
): PasswordPolicyResult {
  const password = normalizePasswordInput(rawPassword);
  const violations: PasswordPolicyViolation[] = [];

  if (password.length < AUTH_PASSWORD_POLICY.minLength) {
    violations.push({
      rule: 'PASSWORD_TOO_SHORT',
      message: `Password must be at least ${AUTH_PASSWORD_POLICY.minLength} characters long.`,
    });
  }

  if (password.length > AUTH_PASSWORD_POLICY.maxLength) {
    violations.push({
      rule: 'PASSWORD_TOO_LONG',
      message: `Password must not exceed ${AUTH_PASSWORD_POLICY.maxLength} characters.`,
    });
  }

  if (password.trim().length === 0) {
    violations.push({
      rule: 'PASSWORD_BLANK',
      message: 'Password cannot consist solely of whitespace.',
    });
  }

  if (CONTROL_CHAR_PATTERN.test(password)) {
    violations.push({
      rule: 'PASSWORD_INVALID_CHARS',
      message: 'Password cannot contain non-printable control characters.',
    });
  }

  const lower = password.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower) || COMMON_WEAK_PASSWORDS.has(lower.replace(/[\s!@#$%^&*_-]+$/g, ''))) {
    violations.push({
      rule: 'PASSWORD_TOO_COMMON',
      message: 'Choose a less common password or passphrase.',
    });
  }

  if (REPEATED_CHAR_PATTERN.test(password)) {
    violations.push({
      rule: 'PASSWORD_REPETITIVE',
      message: 'Password cannot contain 5 or more identical consecutive characters.',
    });
  }

  if (password.length >= AUTH_PASSWORD_POLICY.minLength && SEQUENTIAL_RUN_PATTERN.test(password)) {
    violations.push({
      rule: 'PASSWORD_SEQUENTIAL',
      message: 'Password should avoid predictable keyboard or numeric sequences.',
    });
  }

  if (context.email) {
    const localPart = context.email.toLowerCase().split('@')[0] ?? '';
    if (localPart.length >= 4 && lower.includes(localPart)) {
      violations.push({
        rule: 'PASSWORD_CONTAINS_EMAIL',
        message: 'Password must not contain your email username.',
      });
    }
  }

  if (context.fullName) {
    const nameTokens = context.fullName
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 4);
    if (nameTokens.some((token) => lower.includes(token))) {
      violations.push({
        rule: 'PASSWORD_CONTAINS_NAME',
        message: 'Password must not contain your name.',
      });
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}

function applyPepper(normalizedPassword: string, pepper?: string): string {
  if (!pepper) {
    return normalizedPassword;
  }
  return crypto.createHmac('sha256', pepper).update(normalizedPassword, 'utf8').digest('base64url');
}

/**
 * Hashes a password with Argon2id (64 MiB, t=3, p=4) and optional server-side HMAC pepper.
 */
export async function hashPassword(
  rawPassword: string,
  config: PasswordCryptoConfig = {}
): Promise<PasswordHashResult> {
  const normalized = normalizePasswordInput(rawPassword);
  const input = applyPepper(normalized, config.pepper);
  const hash = await argon2Hash(input, ARGON2ID_OPTIONS);
  return {
    hash,
    pepperVersion: config.pepper ? (config.pepperVersion ?? 1) : 0,
  };
}

/**
 * Verifies a plaintext password against a stored Argon2id hash.
 * Uses constant-time verification inside the native Argon2id library.
 */
export async function verifyPassword(
  rawPassword: string,
  storedHash: string,
  config: PasswordCryptoConfig = {}
): Promise<boolean> {
  if (!rawPassword || !storedHash) {
    return false;
  }
  try {
    const normalized = normalizePasswordInput(rawPassword);
    const input = applyPepper(normalized, config.pepper);
    return await argon2Verify(storedHash, input, ARGON2ID_OPTIONS);
  } catch {
    return false;
  }
}

let cachedDummyHashPromise: Promise<string> | null = null;

/**
 * Performs a real Argon2id verification against a dummy hash when an email does not exist,
 * preventing timing-based user enumeration during sign-in.
 */
export async function verifyDummyPassword(
  rawPassword: string,
  config: PasswordCryptoConfig = {}
): Promise<false> {
  if (!cachedDummyHashPromise) {
    const randomSeed = crypto.randomBytes(24).toString('base64url');
    cachedDummyHashPromise = argon2Hash(randomSeed, ARGON2ID_OPTIONS);
  }
  const dummyHash = await cachedDummyHashPromise;
  await verifyPassword(rawPassword, dummyHash, config);
  return false;
}

/**
 * Computes progressive lockout duration after repeated failed login attempts.
 * 5 failures -> 15 min, doubling on subsequent threshold breaches up to 24 hours.
 */
export function computeLockoutUntil(failedLoginCount: number, now: Date = new Date()): Date | null {
  if (failedLoginCount < AUTH_LOCKOUT_POLICY.maxFailedAttempts) {
    return null;
  }
  const extraAttempts = failedLoginCount - AUTH_LOCKOUT_POLICY.maxFailedAttempts;
  const step = Math.floor(extraAttempts / AUTH_LOCKOUT_POLICY.maxFailedAttempts);
  const minutes = Math.min(
    AUTH_LOCKOUT_POLICY.baseLockoutMinutes * 2 ** step,
    AUTH_LOCKOUT_POLICY.maxLockoutMinutes
  );
  return new Date(now.getTime() + minutes * 60_000);
}

/**
 * Generates a high-entropy CSPRNG opaque token (URL-safe base64).
 */
export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

/**
 * Computes a SHA-256 hex digest for opaque tokens (refresh tokens, reset tokens, etc.).
 * Raw opaque tokens are never persisted in PostgreSQL.
 */
export function hashOpaqueToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

/**
 * Constant-time string comparison via SHA-256 digests so buffer lengths never leak.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Truncates an IP address to a privacy-preserving prefix for session metadata storage.
 */
export function truncateIpPrefix(ip: string | undefined): string | null {
  if (!ip) return null;
  const cleaned = ip.trim();
  if (!cleaned) return null;
  if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
  }
  if (cleaned.includes(':')) {
    const parts = cleaned.split(':');
    return `${parts.slice(0, 3).join(':')}::/48`;
  }
  return cleaned.slice(0, 64);
}

/**
 * Computes a privacy-preserving SHA-256 hash of an IP or identifier for audit logs & rate keys.
 */
export function hashIdentifier(value: string | undefined, salt = 'ef-auth-v1'): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return crypto.createHmac('sha256', salt).update(trimmed, 'utf8').digest('hex');
}
