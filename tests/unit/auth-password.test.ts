import { describe, expect, it } from 'vitest';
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
} from '../../server/auth/password.ts';

describe('Password security (server/auth/password.ts)', () => {
  it('hashes and verifies passwords with Argon2id ($argon2id$)', async () => {
    const plain = 'Harbor!Lantern#9284';
    const result = await hashPassword(plain);

    expect(result.hash).toMatch(/^\$argon2id\$/);
    expect(result.pepperVersion).toBe(0);
    expect(result.hash).not.toContain(plain);

    expect(await verifyPassword(plain, result.hash)).toBe(true);
    expect(await verifyPassword('Wrong!Lantern#9284', result.hash)).toBe(false);
  });

  it('produces unique salted hashes for identical passwords', async () => {
    const plain = 'Cedar!Bridge#4419';
    const first = await hashPassword(plain);
    const second = await hashPassword(plain);

    expect(first.hash).not.toBe(second.hash);
    expect(await verifyPassword(plain, first.hash)).toBe(true);
    expect(await verifyPassword(plain, second.hash)).toBe(true);
  });

  it('enforces server-side HMAC pepper when configured', async () => {
    const plain = 'Orchid!Compass#7731';
    const pepperCfg = { pepper: 'test-pepper-secret-value', pepperVersion: 2 };
    const result = await hashPassword(plain, pepperCfg);

    expect(result.pepperVersion).toBe(2);
    expect(await verifyPassword(plain, result.hash, pepperCfg)).toBe(true);
    expect(await verifyPassword(plain, result.hash)).toBe(false);
    expect(await verifyPassword(plain, result.hash, { pepper: 'different-pepper' })).toBe(false);
  });

  it('performs constant-time dummy Argon2id verification returning false', async () => {
    const ok = await verifyDummyPassword('nonexistent-user-attempt-123');
    expect(ok).toBe(false);
  });

  it('validates password policy rules accurately', () => {
    expect(validatePasswordPolicy('short12').valid).toBe(false);
    expect(validatePasswordPolicy('            ').valid).toBe(false);
    expect(validatePasswordPolicy('a'.repeat(129)).valid).toBe(false);
    expect(validatePasswordPolicy('password12345').valid).toBe(false);
    expect(validatePasswordPolicy('aaaaa!Strong#9').valid).toBe(false);
    expect(validatePasswordPolicy('my-qwerty-pass#9').valid).toBe(false);
    expect(
      validatePasswordPolicy('my-email-maya.chen-pass', { email: 'maya.chen@acme.com' }).valid
    ).toBe(false);
    expect(
      validatePasswordPolicy('Super-Rivera-Pass-9', { fullName: 'Alex Rivera' }).valid
    ).toBe(false);
    expect(validatePasswordPolicy('Harbor!Lantern#9284').valid).toBe(true);
  });

  it('computes progressive lockout windows cleanly', () => {
    const now = new Date('2026-12-31T00:00:00.000Z');
    expect(computeLockoutUntil(1, now)).toBeNull();
    expect(computeLockoutUntil(4, now)).toBeNull();

    const firstLock = computeLockoutUntil(5, now);
    expect(firstLock?.toISOString()).toBe('2026-12-31T00:15:00.000Z');

    const secondLock = computeLockoutUntil(10, now);
    expect(secondLock?.toISOString()).toBe('2026-12-31T00:30:00.000Z');

    const cappedLock = computeLockoutUntil(100, now);
    expect(cappedLock?.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('generates and hashes opaque tokens and privacy-safe IP helpers', () => {
    const t1 = generateOpaqueToken(32);
    const t2 = generateOpaqueToken(32);
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);

    const h1 = hashOpaqueToken(t1);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).not.toContain(t1);
    expect(timingSafeEqualStrings(h1, hashOpaqueToken(t1))).toBe(true);
    expect(timingSafeEqualStrings(h1, hashOpaqueToken(t2))).toBe(false);

    expect(truncateIpPrefix('198.51.100.42')).toBe('198.51.100.0/24');
    expect(truncateIpPrefix('2001:db8:85a3:0:0:8a2e:370:7334')).toBe('2001:db8:85a3::/48');
    expect(hashIdentifier('198.51.100.42')).toMatch(/^[a-f0-9]{64}$/);
    expect(hashIdentifier(undefined)).toBeNull();
  });
});
