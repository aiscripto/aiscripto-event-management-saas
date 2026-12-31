import type { Response } from 'express';
import { describe, expect, it } from 'vitest';
import {
  clearRefreshTokenCookie,
  isCsrfRequestValid,
  parseCookies,
  setRefreshTokenCookie,
} from '../../server/auth/cookies.ts';
import {
  checkUserAuthEligibility,
  normalizeEmail,
  resolveAccountLifecycleTransition,
  toPublicUserDto,
} from '../../server/auth/identity.ts';
import { createAuthRateLimiter } from '../../server/auth/rate-limiter.ts';
import { createTokenRevocationStore } from '../../server/auth/token-store.ts';

function createMockRes() {
  const headers = new Map<string, string | string[]>();
  return {
    headers,
    res: {
      getHeader(name: string) {
        return headers.get(name.toLowerCase());
      },
      setHeader(name: string, value: string | string[]) {
        headers.set(name.toLowerCase(), value);
      },
    } as unknown as Response,
  };
}

describe('Identity, cookies, CSRF, rate limiter, and revocation store', () => {
  it('normalizes email addresses and enforces account eligibility and lifecycle rules', () => {
    expect(normalizeEmail('  Maya.Chen@Acme.COM ')).toBe('maya.chen@acme.com');

    expect(checkUserAuthEligibility({ status: 'ACTIVE', deletedAt: null }, null)).toEqual({
      allowed: true,
    });
    expect(checkUserAuthEligibility({ status: 'SUSPENDED', deletedAt: null }, null)).toEqual({
      allowed: false,
      reason: 'suspended',
    });
    expect(checkUserAuthEligibility({ status: 'ACTIVE', deletedAt: new Date() }, null)).toEqual({
      allowed: false,
      reason: 'deleted',
    });

    const future = new Date(Date.now() + 60_000);
    expect(
      checkUserAuthEligibility({ status: 'LOCKED', deletedAt: null }, { lockedUntil: future })
        .allowed
    ).toBe(false);

    // Expired temporary lock allows authentication again
    const past = new Date(Date.now() - 60_000);
    expect(
      checkUserAuthEligibility({ status: 'LOCKED', deletedAt: null }, { lockedUntil: past }).allowed
    ).toBe(true);

    expect(resolveAccountLifecycleTransition('ACTIVE', null, 'suspend')).toEqual({
      allowed: true,
      targetStatus: 'SUSPENDED',
    });
    expect(resolveAccountLifecycleTransition('DELETED', new Date(), 'activate').allowed).toBe(
      false
    );
    expect(resolveAccountLifecycleTransition('SUSPENDED', null, 'suspend').allowed).toBe(false);
  });

  it('projects strict allowlist DTOs without sensitive credential fields', () => {
    const now = new Date('2026-12-31T00:00:00.000Z');
    const dto = toPublicUserDto({
      user: {
        id: 'u1',
        emailNormalized: 'user@example.com',
        emailVerifiedAt: null,
        status: 'ACTIVE',
        isPlatformAdmin: false,
        lastLoginAt: now,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      },
      profile: {
        fullName: 'Maya Chen',
        displayName: 'Maya',
        jobTitle: 'Director',
        locale: 'en-US',
        timezone: 'UTC',
      },
      security: { isMfaEnabled: false, mfaEnforcedAt: null },
      activeTenantId: null,
      memberships: [],
    });

    expect(dto.email).toBe('user@example.com');
    expect(dto.emailVerified).toBe(false);
    expect(dto).not.toHaveProperty('passwordHash');
    expect(dto).not.toHaveProperty('pepperVersion');
    expect(dto).not.toHaveProperty('failedLoginCount');
  });

  it('parses cookies and sets hardened HttpOnly Secure SameSite=None Partitioned refresh cookies', () => {
    expect(parseCookies('foo=bar; ef_refresh=abc%20123; empty=')).toEqual({
      foo: 'bar',
      ef_refresh: 'abc 123',
      empty: '',
    });

    const { res, headers } = createMockRes();
    setRefreshTokenCookie(res, 'opaque-token-123456', 3600);
    const setCookie = String(headers.get('set-cookie'));

    expect(setCookie).toContain('ef_refresh=opaque-token-123456');
    expect(setCookie).toContain('Path=/api/v1/auth');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=None');
    expect(setCookie).toContain('Partitioned');

    const cleared = createMockRes();
    clearRefreshTokenCookie(cleared.res);
    expect(String(cleared.headers.get('set-cookie'))).toContain('Max-Age=0');
  });

  it('verifies CSRF requests via custom header or matching Origin/Host', () => {
    expect(isCsrfRequestValid({ headers: { 'x-requested-with': 'EventFlow-Web' } })).toBe(true);

    expect(
      isCsrfRequestValid({
        headers: { origin: 'https://app.example.com', host: 'app.example.com' },
      })
    ).toBe(true);

    expect(
      isCsrfRequestValid({
        headers: { origin: 'https://evil.example.com', host: 'app.example.com' },
      })
    ).toBe(false);

    expect(isCsrfRequestValid({ headers: { host: 'app.example.com' } })).toBe(false);
  });

  it('enforces bounded rate limits and immediate token revocation TTL entries', async () => {
    const limiter = createAuthRateLimiter();
    expect((await limiter.consume('ip:1', 2, 60_000)).allowed).toBe(true);
    expect((await limiter.consume('ip:1', 2, 60_000)).allowed).toBe(true);
    const blocked = await limiter.consume('ip:1', 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    const store = createTokenRevocationStore();
    expect(await store.isJtiRevoked('jti-1')).toBe(false);
    await store.revokeJti('jti-1', 60);
    expect(await store.isJtiRevoked('jti-1')).toBe(true);

    expect(await store.isSessionRevoked('sid-1')).toBe(false);
    await store.revokeSession('sid-1', 60);
    expect(await store.isSessionRevoked('sid-1')).toBe(true);
  });
});
