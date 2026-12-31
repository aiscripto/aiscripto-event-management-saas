import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createJwtManager } from '../../src/auth/jwt.ts';

describe('JWT EdDSA (Ed25519) & JWKS (server/auth/jwt.ts)', () => {
  it('signs and verifies EdDSA access tokens with ephemeral fallback keypair and exports JWKS', () => {
    const jwt = createJwtManager({
      issuer: 'test-issuer',
      audience: 'test-audience',
      accessTokenTtlSeconds: 900,
    });

    expect(jwt.alg).toBe('EdDSA');
    expect(jwt.isEphemeral).toBe(true);

    const jwks = jwt.getJwks();
    expect(jwks.keys).toHaveLength(1);
    expect(jwks.keys[0]?.kty).toBe('OKP');
    expect(jwks.keys[0]?.crv).toBe('Ed25519');
    expect(jwks.keys[0]?.alg).toBe('EdDSA');
    expect(jwks.keys[0]?.use).toBe('sig');
    expect(jwks.keys[0]?.kid).toBe(jwt.kid);

    const issued = jwt.signAccessToken({
      userId: '01940000-0000-7000-8000-000000000001',
      sessionId: '01940000-0000-7000-8000-000000000002',
      tenantId: '01940000-0000-7000-8000-000000000003',
      membershipId: '01940000-0000-7000-8000-000000000004',
      amr: ['pwd'],
      isPlatformAdmin: false,
    });

    const verified = jwt.verifyAccessToken(issued.token);
    expect(verified.sub).toBe('01940000-0000-7000-8000-000000000001');
    expect(verified.sid).toBe('01940000-0000-7000-8000-000000000002');
    expect(verified.tid).toBe('01940000-0000-7000-8000-000000000003');
    expect(verified.mid).toBe('01940000-0000-7000-8000-000000000004');
    expect(verified.adm).toBe(false);
    expect(verified.iss).toBe('test-issuer');
    expect(verified.aud).toBe('test-audience');
  });

  it('loads configured PEM Ed25519 keypair and rejects tampered tokens or alg:none', () => {
    const pair = crypto.generateKeyPairSync('ed25519');
    const privateKeyPem = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    const publicKeyPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();

    const jwt = createJwtManager({
      privateKeyPem,
      publicKeyPem,
      issuer: 'prod-issuer',
      audience: 'prod-api',
      accessTokenTtlSeconds: 600,
    });

    expect(jwt.isEphemeral).toBe(false);

    const issued = jwt.signAccessToken({
      userId: 'user-1',
      sessionId: 'sess-1',
      tenantId: null,
      membershipId: null,
    });

    // Tamper payload
    const [hdr, payload, sig] = issued.token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        sub: 'attacker-id',
        jti: 'j',
        sid: 's',
        iss: 'prod-issuer',
        aud: 'prod-api',
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 600,
      })
    ).toString('base64url');
    expect(() => jwt.verifyAccessToken(`${hdr}.${tamperedPayload}.${sig}`)).toThrow();

    // alg: "none" attack
    const noneHdr = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    expect(() => jwt.verifyAccessToken(`${noneHdr}.${payload}.`)).toThrow();

    // Wrong issuer/audience verifier
    const otherJwt = createJwtManager({
      privateKeyPem,
      publicKeyPem,
      issuer: 'other-issuer',
      audience: 'prod-api',
      accessTokenTtlSeconds: 600,
    });
    expect(() => otherJwt.verifyAccessToken(issued.token)).toThrow();

    // Expired token
    const expired = jwt.signAccessToken({
      userId: 'user-1',
      sessionId: 'sess-1',
      tenantId: null,
      membershipId: null,
      ttlSeconds: -120,
    });
    expect(() => jwt.verifyAccessToken(expired.token)).toThrow(/expired/i);
  });

  it('supports zero-downtime key rotation via previousPublicKeyPem in JWKS and verification', () => {
    const keyA = crypto.generateKeyPairSync('ed25519');
    const keyB = crypto.generateKeyPairSync('ed25519');
    const keyC = crypto.generateKeyPairSync('ed25519');

    const jwtA = createJwtManager({
      privateKeyPem: keyA.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem: keyA.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      issuer: 'rot-issuer',
      audience: 'rot-api',
      accessTokenTtlSeconds: 600,
    });

    const tokenFromA = jwtA.signAccessToken({
      userId: 'user-rot',
      sessionId: 'sess-rot',
      tenantId: null,
      membershipId: null,
    });

    // Rotated manager uses key B for signing and retains key A public key for verification
    const jwtRotated = createJwtManager({
      privateKeyPem: keyB.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem: keyB.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      previousPublicKeyPem: keyA.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      issuer: 'rot-issuer',
      audience: 'rot-api',
      accessTokenTtlSeconds: 600,
    });

    const jwks = jwtRotated.getJwks();
    expect(jwks.keys).toHaveLength(2);
    expect(jwks.keys.map((k) => k.kid)).toEqual([jwtRotated.kid, jwtA.kid]);

    // Token signed by previous key A still verifies cleanly
    const verifiedA = jwtRotated.verifyAccessToken(tokenFromA.token);
    expect(verifiedA.sub).toBe('user-rot');

    // New token signed by key B verifies cleanly
    const tokenFromB = jwtRotated.signAccessToken({
      userId: 'user-rot',
      sessionId: 'sess-rot',
      tenantId: null,
      membershipId: null,
    });
    expect(tokenFromB.kid).toBe(jwtRotated.kid);
    expect(jwtRotated.verifyAccessToken(tokenFromB.token).sub).toBe('user-rot');

    // Unknown key C is rejected
    const jwtC = createJwtManager({
      privateKeyPem: keyC.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem: keyC.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
      issuer: 'rot-issuer',
      audience: 'rot-api',
      accessTokenTtlSeconds: 600,
    });
    const tokenFromC = jwtC.signAccessToken({
      userId: 'user-rot',
      sessionId: 'sess-rot',
      tenantId: null,
      membershipId: null,
    });
    expect(() => jwtRotated.verifyAccessToken(tokenFromC.token)).toThrow(/no longer active/i);
  });
});
