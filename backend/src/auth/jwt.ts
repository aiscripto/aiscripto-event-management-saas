import crypto from 'node:crypto';
import type { Logger } from 'pino';
import { UnauthorizedError } from '../errors/app-error.ts';
import { AUTH_SESSION_POLICY } from './constants.ts';

export interface AccessTokenClaims {
  readonly sub: string;
  readonly jti: string;
  readonly sid: string;
  readonly tid: string | null;
  readonly mid: string | null;
  readonly wid: string | null;
  readonly amr: readonly string[];
  readonly adm: boolean;
  readonly iss: string;
  readonly aud: string;
  readonly iat: number;
  readonly exp: number;
}

export interface IssueAccessTokenInput {
  readonly userId: string;
  readonly sessionId: string;
  readonly tenantId: string | null;
  readonly membershipId: string | null;
  readonly workspaceId?: string | null;
  readonly amr?: readonly string[];
  readonly isPlatformAdmin?: boolean;
  readonly ttlSeconds?: number;
}

export interface IssuedAccessToken {
  readonly token: string;
  readonly claims: AccessTokenClaims;
  readonly expiresIn: number;
  readonly kid: string;
}

export interface PublicJwk {
  readonly kty: string;
  readonly crv?: string;
  readonly x?: string;
  readonly n?: string;
  readonly e?: string;
  readonly kid: string;
  readonly use: 'sig';
  readonly alg: 'EdDSA' | 'RS256';
}

export interface JwtKeyPairConfig {
  readonly privateKeyPem?: string;
  readonly publicKeyPem?: string;
  /**
   * Optional previous public key PEM published alongside the active key in JWKS
   * during zero-downtime key rotation windows. Used strictly for verification.
   */
  readonly previousPublicKeyPem?: string;
  readonly issuer: string;
  readonly audience: string;
  readonly accessTokenTtlSeconds: number;
  readonly logger?: Logger;
  readonly isStrict?: boolean;
}

export interface JwtManager {
  readonly alg: 'EdDSA' | 'RS256';
  readonly kid: string;
  readonly isEphemeral: boolean;
  signAccessToken(input: IssueAccessTokenInput): IssuedAccessToken;
  verifyAccessToken(token: string): AccessTokenClaims;
  getJwks(): { readonly keys: readonly PublicJwk[] };
}

function base64UrlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
  return buf.toString('base64url');
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, 'base64url');
}

function computeJwkThumbprint(jwk: Record<string, unknown>): string {
  const canonical =
    jwk['kty'] === 'OKP'
      ? JSON.stringify({ crv: jwk['crv'], kty: jwk['kty'], x: jwk['x'] })
      : JSON.stringify({ e: jwk['e'], kty: jwk['kty'], n: jwk['n'] });
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('base64url').slice(0, 16);
}

function normalizePem(raw: string): string {
  return raw.includes('\\n') ? raw.replace(/\\n/g, '\n') : raw;
}

/**
 * Zero-dependency RFC 8037 EdDSA (Ed25519) JWT manager with RS256 compatibility
 * and rotating JWKS public key export (`/.well-known/jwks.json`).
 *
 * Uses configured PEM keys from environment variables (`JWT_PRIVATE_KEY` /
 * `JWT_PUBLIC_KEY`) or generates an ephemeral in-memory Ed25519 keypair when
 * unconfigured in single-instance preview/dev/test environments.
 */
export function createJwtManager(config: JwtKeyPairConfig): JwtManager {
  let privateKey: crypto.KeyObject;
  let publicKey: crypto.KeyObject;
  let isEphemeral = false;

  if (config.privateKeyPem && config.publicKeyPem) {
    privateKey = crypto.createPrivateKey(normalizePem(config.privateKeyPem));
    publicKey = crypto.createPublicKey(normalizePem(config.publicKeyPem));
  } else {
    const generated = crypto.generateKeyPairSync('ed25519');
    privateKey = generated.privateKey;
    publicKey = generated.publicKey;
    isEphemeral = true;

    config.logger?.warn(
      { event: 'auth.jwt.ephemeral_keypair' },
      config.isStrict
        ? 'JWT_PRIVATE_KEY/JWT_PUBLIC_KEY unset — generated ephemeral in-memory Ed25519 keypair; configure persistent keys for multi-instance production.'
        : 'Using ephemeral in-memory Ed25519 keypair for JWT signing (dev/test mode).'
    );
  }

function buildPublicKeyEntry(keyObj: crypto.KeyObject): {
  alg: 'EdDSA' | 'RS256';
  kid: string;
  jwk: PublicJwk;
  publicKey: crypto.KeyObject;
} {
  const keyType = keyObj.asymmetricKeyType;
  let alg: 'EdDSA' | 'RS256';
  if (keyType === 'ed25519') {
    alg = 'EdDSA';
  } else if (keyType === 'rsa') {
    alg = 'RS256';
  } else {
    throw new Error(`Unsupported JWT signing key type: ${String(keyType)}. Use Ed25519 or RSA.`);
  }

  const exportedJwk = keyObj.export({ format: 'jwk' }) as Record<string, unknown>;
  const kid = computeJwkThumbprint(exportedJwk);
  const jwk: PublicJwk =
    alg === 'EdDSA'
      ? {
          kty: 'OKP',
          crv: 'Ed25519',
          x: String(exportedJwk['x']),
          kid,
          use: 'sig',
          alg: 'EdDSA',
        }
      : {
          kty: 'RSA',
          n: String(exportedJwk['n']),
          e: String(exportedJwk['e']),
          kid,
          use: 'sig',
          alg: 'RS256',
        };

  return { alg, kid, jwk, publicKey: keyObj };
}

  const primaryEntry = buildPublicKeyEntry(publicKey);
  const { alg, kid } = primaryEntry;

  const verificationKeys = new Map<string, ReturnType<typeof buildPublicKeyEntry>>();
  verificationKeys.set(primaryEntry.kid, primaryEntry);

  if (config.previousPublicKeyPem) {
    const prevKeyObj = crypto.createPublicKey(normalizePem(config.previousPublicKeyPem));
    const prevEntry = buildPublicKeyEntry(prevKeyObj);
    if (!verificationKeys.has(prevEntry.kid)) {
      verificationKeys.set(prevEntry.kid, prevEntry);
    }
  }

  return {
    alg,
    kid,
    isEphemeral,

    signAccessToken(input: IssueAccessTokenInput): IssuedAccessToken {
      const nowSec = Math.floor(Date.now() / 1000);
      const ttlSeconds = input.ttlSeconds ?? config.accessTokenTtlSeconds;

      const claims: AccessTokenClaims = {
        sub: input.userId,
        jti: crypto.randomUUID(),
        sid: input.sessionId,
        tid: input.tenantId,
        mid: input.membershipId,
        wid: input.workspaceId ?? null,
        amr: input.amr ?? ['pwd'],
        adm: Boolean(input.isPlatformAdmin),
        iss: config.issuer,
        aud: config.audience,
        iat: nowSec,
        exp: nowSec + ttlSeconds,
      };

      const headerSegment = base64UrlEncode(JSON.stringify({ alg, typ: 'JWT', kid }));
      const payloadSegment = base64UrlEncode(JSON.stringify(claims));
      const signingInput = `${headerSegment}.${payloadSegment}`;

      const signature =
        alg === 'EdDSA'
          ? crypto.sign(null, Buffer.from(signingInput, 'utf8'), privateKey)
          : crypto.sign('RSA-SHA256', Buffer.from(signingInput, 'utf8'), privateKey);

      return {
        token: `${signingInput}.${base64UrlEncode(signature)}`,
        claims,
        expiresIn: ttlSeconds,
        kid,
      };
    },

    verifyAccessToken(token: string): AccessTokenClaims {
      const segments = token.split('.');
      if (segments.length !== 3) {
        throw new UnauthorizedError('Invalid or malformed authentication token.');
      }

      const [headerSeg, payloadSeg, sigSeg] = segments;
      if (!headerSeg || !payloadSeg || !sigSeg) {
        throw new UnauthorizedError('Invalid or malformed authentication token.');
      }

      let header: Record<string, unknown>;
      try {
        header = JSON.parse(base64UrlDecode(headerSeg).toString('utf8')) as Record<string, unknown>;
      } catch {
        throw new UnauthorizedError('Invalid or malformed authentication token.');
      }

      // Strictly reject alg confusion / alg:"none" / unexpected algorithms
      if (header['typ'] !== 'JWT') {
        throw new UnauthorizedError('Invalid authentication token type.');
      }

      const headerKid = typeof header['kid'] === 'string' ? header['kid'] : kid;
      const keyEntry = verificationKeys.get(headerKid);
      if (!keyEntry) {
        throw new UnauthorizedError('Authentication token key identifier is no longer active.');
      }

      if (header['alg'] !== keyEntry.alg) {
        throw new UnauthorizedError('Invalid authentication token algorithm.');
      }

      const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, 'utf8');
      const signature = base64UrlDecode(sigSeg);

      const isValidSignature =
        keyEntry.alg === 'EdDSA'
          ? crypto.verify(null, signingInput, keyEntry.publicKey, signature)
          : crypto.verify('RSA-SHA256', signingInput, keyEntry.publicKey, signature);

      if (!isValidSignature) {
        throw new UnauthorizedError('Invalid authentication token signature.');
      }

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(base64UrlDecode(payloadSeg).toString('utf8')) as Record<
          string,
          unknown
        >;
      } catch {
        throw new UnauthorizedError('Invalid authentication token payload.');
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const skew = AUTH_SESSION_POLICY.clockSkewToleranceSeconds;

      if (payload['iss'] !== config.issuer || payload['aud'] !== config.audience) {
        throw new UnauthorizedError('Invalid authentication token issuer or audience.');
      }

      const exp = payload['exp'];
      const iat = payload['iat'];
      if (typeof exp !== 'number' || typeof iat !== 'number') {
        throw new UnauthorizedError('Authentication token is missing required timestamps.');
      }

      if (nowSec >= exp + skew) {
        throw new UnauthorizedError('Authentication token has expired.');
      }
      if (iat > nowSec + skew) {
        throw new UnauthorizedError('Authentication token is not yet valid.');
      }

      if (
        typeof payload['sub'] !== 'string' ||
        typeof payload['jti'] !== 'string' ||
        typeof payload['sid'] !== 'string'
      ) {
        throw new UnauthorizedError('Authentication token is missing required identity claims.');
      }

      return {
        sub: payload['sub'],
        jti: payload['jti'],
        sid: payload['sid'],
        tid: typeof payload['tid'] === 'string' ? payload['tid'] : null,
        mid: typeof payload['mid'] === 'string' ? payload['mid'] : null,
        wid: typeof payload['wid'] === 'string' ? payload['wid'] : null,
        amr: Array.isArray(payload['amr'])
          ? payload['amr'].filter((item): item is string => typeof item === 'string')
          : ['pwd'],
        adm: payload['adm'] === true,
        iss: config.issuer,
        aud: config.audience,
        iat,
        exp,
      };
    },

    getJwks(): { readonly keys: readonly PublicJwk[] } {
      return { keys: Array.from(verificationKeys.values()).map((entry) => entry.jwk) };
    },
  };
}
