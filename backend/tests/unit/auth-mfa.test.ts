import { describe, expect, it } from 'vitest';
import {
  buildTotpOtpAuthUri,
  createMfaChallengeStore,
  createMfaSecretCipher,
  generateQrSvgDataUri,
  generateRecoveryCodes,
  generateTotpCodeForTimestep,
  generateTotpSecret,
  getCurrentTotpTimestep,
  hashRecoveryCode,
  verifyTotpCode,
} from '../../src/auth/index.ts';

describe('MFA cryptography, TOTP, QR code, and challenge store', () => {
  it('generates and verifies RFC 6238 TOTP codes with skew tolerance and anti-replay protection', () => {
    const secret = generateTotpSecret();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);

    const nowMs = 1_767_170_400_000;
    const step = getCurrentTotpTimestep(nowMs);
    const codeNow = generateTotpCodeForTimestep(secret, step);
    const codePrev = generateTotpCodeForTimestep(secret, step - 1);

    expect(codeNow).toMatch(/^\d{6}$/);

    const okNow = verifyTotpCode({ secretBase32: secret, code: codeNow, nowMs });
    expect(okNow).toEqual({ valid: true, matchedTimestep: step });

    const okPrev = verifyTotpCode({ secretBase32: secret, code: codePrev, nowMs });
    expect(okPrev).toEqual({ valid: true, matchedTimestep: step - 1 });

    // Anti-replay: rejecting same or older timestep once consumed
    const replay = verifyTotpCode({
      secretBase32: secret,
      code: codeNow,
      lastUsedTimestep: step,
      nowMs,
    });
    expect(replay).toEqual({ valid: false, matchedTimestep: null });

    // Invalid code rejected
    expect(
      verifyTotpCode({ secretBase32: secret, code: '000000', nowMs }).valid &&
        codeNow !== '000000'
    ).toBe(false);
  });

  it('encrypts and decrypts TOTP secrets with AES-256-GCM AAD binding and fails closed in strict mode', () => {
    const cipher = createMfaSecretCipher({
      masterKey: 'test-master-encryption-key-0123456789abcdef',
      isStrict: true,
    });

    const secret = generateTotpSecret();
    const aad = 'user-1:factor-1:TOTP';
    const encrypted = cipher.encryptSecret(secret, aad);

    expect(encrypted.ciphertext.toString('utf8')).not.toContain(secret);
    expect(cipher.decryptSecret(encrypted.ciphertext, aad)).toBe(secret);

    // Wrong AAD (cross-user transplant attempt) fails authentication tag check
    expect(() => cipher.decryptSecret(encrypted.ciphertext, 'user-2:factor-1:TOTP')).toThrow();

    // Tampered ciphertext fails authentication tag check
    const tampered = Buffer.from(encrypted.ciphertext);
    tampered[tampered.length - 1] = (tampered[tampered.length - 1] ?? 0) ^ 0xff;
    expect(() => cipher.decryptSecret(tampered, aad)).toThrow();

    // Missing key in strict mode throws
    expect(() => createMfaSecretCipher({ isStrict: true })).toThrow(/ENCRYPTION_MASTER_KEY/);
  });

  it('generates server-side SVG QR data URI for otpauth:// URI without external calls', () => {
    const secret = generateTotpSecret();
    const uri = buildTotpOtpAuthUri({
      issuer: 'EventFlow OS',
      accountEmail: 'maya@example.com',
      secretBase32: secret,
    });
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${secret}`);

    const dataUri = generateQrSvgDataUri(uri);
    expect(dataUri.startsWith('data:image/svg+xml;base64,')).toBe(true);
    const decodedSvg = Buffer.from(dataUri.split(',')[1] ?? '', 'base64').toString('utf8');
    expect(decodedSvg).toContain('<svg');
    expect(decodedSvg).toContain('<path');
  });

  it('generates 10 unique recovery codes and domain-separated hashes', () => {
    const codes = generateRecoveryCodes(10);
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) {
      expect(c).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    }

    const h1 = hashRecoveryCode('user-1', codes[0]!, 'pepper');
    const h2 = hashRecoveryCode('user-1', codes[0]!.replace('-', '').toLowerCase(), 'pepper');
    const hOtherUser = hashRecoveryCode('user-2', codes[0]!, 'pepper');
    expect(h1).toBe(h2);
    expect(h1).not.toBe(hOtherUser);
    expect(h1).toMatch(/^[a-f0-9]{64}$/);
  });

  it('enforces single-use, expiration, and failed-attempt lockout on MFA challenges', async () => {
    const store = createMfaChallengeStore();
    const { rawToken } = await store.create({
      userId: 'user-1',
      activeTenantId: null,
      membershipId: null,
      ttlSeconds: 300,
    });

    // Single-use consumption
    expect(await store.consume(rawToken)).toBe(true);
    expect(await store.consume(rawToken)).toBe(false);

    // Failed attempt limit (5) invalidates challenge
    const ch2 = await store.create({
      userId: 'user-1',
      activeTenantId: null,
      membershipId: null,
      ttlSeconds: 300,
    });
    for (let i = 0; i < 5; i += 1) {
      await store.recordFailure(ch2.rawToken);
    }
    expect(await store.consume(ch2.rawToken)).toBe(false);

    // Expired challenge rejected
    const ch3 = await store.create({
      userId: 'user-1',
      activeTenantId: null,
      membershipId: null,
      ttlSeconds: -1,
    });
    expect(await store.consume(ch3.rawToken)).toBe(false);
  });
});
