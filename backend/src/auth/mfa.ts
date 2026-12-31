import crypto from 'node:crypto';
import type { Logger } from 'pino';
import { AUTH_MFA_POLICY } from './constants.ts';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes ambiguous 0/O/1/I
const ENVELOPE_VERSION = 1;
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

export interface MfaCryptoConfig {
  readonly masterKey?: string;
  readonly kmsKeyId?: string;
  readonly encryptionVersion?: number;
  readonly isStrict?: boolean;
  readonly logger?: Logger;
}

export interface EncryptedSecretPayload {
  readonly ciphertext: Buffer;
  readonly kmsKeyId: string;
  readonly encryptionVersion: number;
}

export interface TotpVerifyResult {
  readonly valid: boolean;
  readonly matchedTimestep: number | null;
}

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(encoded: string): Buffer {
  const cleaned = encoded.toUpperCase().replace(/[\s=-]+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (const ch of cleaned) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error('Invalid Base32 character in TOTP secret.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generates a 160-bit CSPRNG TOTP secret encoded in RFC 4648 Base32.
 */
export function generateTotpSecret(byteLength = AUTH_MFA_POLICY.totpSecretBytes): string {
  return base32Encode(crypto.randomBytes(byteLength));
}

/**
 * Formats an otpauth:// URI compatible with Google Authenticator, 1Password, Authy, and Microsoft Authenticator.
 */
export function buildTotpOtpAuthUri(params: {
  readonly issuer: string;
  readonly accountEmail: string;
  readonly secretBase32: string;
}): string {
  const label = `${encodeURIComponent(params.issuer)}:${encodeURIComponent(params.accountEmail)}`;
  const query = new URLSearchParams({
    secret: params.secretBase32,
    issuer: params.issuer,
    algorithm: 'SHA1',
    digits: String(AUTH_MFA_POLICY.totpDigits),
    period: String(AUTH_MFA_POLICY.totpPeriodSeconds),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

/**
 * Computes a 6-digit RFC 6238 TOTP code for a given timestep counter using HMAC-SHA1.
 */
export function generateTotpCodeForTimestep(secretBase32: string, timestep: number): string {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(timestep), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
  const binary =
    (((hmac[offset] ?? 0) & 0x7f) << 24) |
    (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
    (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
    ((hmac[offset + 3] ?? 0) & 0xff);

  const modulo = 10 ** AUTH_MFA_POLICY.totpDigits;
  return String(binary % modulo).padStart(AUTH_MFA_POLICY.totpDigits, '0');
}

export function getCurrentTotpTimestep(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / AUTH_MFA_POLICY.totpPeriodSeconds);
}

/**
 * Verifies a 6-digit TOTP code with +-1 timestep skew tolerance and strict
 * anti-replay protection (rejects any timestep <= lastUsedTimestep).
 */
export function verifyTotpCode(params: {
  readonly secretBase32: string;
  readonly code: string;
  readonly lastUsedTimestep?: number | null;
  readonly nowMs?: number;
  readonly skewSteps?: number;
}): TotpVerifyResult {
  const normalizedCode = params.code.replace(/[\s-]+/g, '').trim();
  if (!/^\d{6}$/.test(normalizedCode)) {
    return { valid: false, matchedTimestep: null };
  }

  const currentStep = getCurrentTotpTimestep(params.nowMs);
  const skew = params.skewSteps ?? AUTH_MFA_POLICY.totpSkewSteps;
  const providedBuf = Buffer.from(normalizedCode, 'utf8');

  for (let delta = -skew; delta <= skew; delta += 1) {
    const candidateStep = currentStep + delta;
    if (
      params.lastUsedTimestep !== undefined &&
      params.lastUsedTimestep !== null &&
      candidateStep <= params.lastUsedTimestep
    ) {
      continue;
    }

    const expected = generateTotpCodeForTimestep(params.secretBase32, candidateStep);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (
      providedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return { valid: true, matchedTimestep: candidateStep };
    }
  }

  return { valid: false, matchedTimestep: null };
}

/**
 * Generates N single-use CSPRNG backup recovery codes formatted as XXXX-XXXX.
 */
export function generateRecoveryCodes(count = AUTH_MFA_POLICY.recoveryCodeCount): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j += 1) {
      raw += RECOVERY_ALPHABET[(bytes[j] ?? 0) % RECOVERY_ALPHABET.length];
    }
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

export function normalizeRecoveryCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/**
 * Computes a domain-separated HMAC-SHA256 hash of a recovery code for database storage.
 */
export function hashRecoveryCode(userId: string, rawCode: string, pepper?: string): string {
  const normalized = normalizeRecoveryCode(rawCode);
  const key = pepper ? `${pepper}:mfa-recovery-v1` : 'ef-mfa-recovery-v1';
  return crypto
    .createHmac('sha256', key)
    .update(`${userId}:${normalized}`, 'utf8')
    .digest('hex');
}

export interface MfaSecretCipher {
  readonly kmsKeyId: string;
  readonly encryptionVersion: number;
  encryptSecret(secretBase32: string, aadContext: string): EncryptedSecretPayload;
  decryptSecret(ciphertext: Buffer, aadContext: string): string;
}

/**
 * AES-256-GCM envelope cipher for TOTP secrets bound to userId/factorId AAD.
 * Uses ENCRYPTION_MASTER_KEY via HKDF-SHA256; fails closed in strict mode if unset.
 */
export function createMfaSecretCipher(config: MfaCryptoConfig): MfaSecretCipher {
  const kmsKeyId = config.kmsKeyId ?? 'env-master-key-v1';
  const encryptionVersion = config.encryptionVersion ?? ENVELOPE_VERSION;

  let keyMaterial: Buffer;
  if (config.masterKey && config.masterKey.trim().length >= 16) {
    keyMaterial = Buffer.from(
      crypto.hkdfSync(
        'sha256',
        Buffer.from(config.masterKey.trim(), 'utf8'),
        Buffer.from('eventflow-mfa-totp-salt-v1', 'utf8'),
        Buffer.from('mfa-totp-secret-aes-256-gcm', 'utf8'),
        32
      )
    );
  } else if (config.isStrict) {
    throw new Error('ENCRYPTION_MASTER_KEY must be configured for MFA secret encryption.');
  } else {
    config.logger?.warn(
      { event: 'auth.mfa.ephemeral_encryption_key' },
      'ENCRYPTION_MASTER_KEY unset — using ephemeral dev/test MFA cipher key.'
    );
    keyMaterial = crypto.randomBytes(32);
  }

  return {
    kmsKeyId,
    encryptionVersion,

    encryptSecret(secretBase32: string, aadContext: string): EncryptedSecretPayload {
      const iv = crypto.randomBytes(IV_LENGTH);
      const cipher = crypto.createCipheriv('aes-256-gcm', keyMaterial, iv);
      cipher.setAAD(Buffer.from(aadContext, 'utf8'));
      const encrypted = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();
      const payload = Buffer.concat([Buffer.from([ENVELOPE_VERSION]), iv, authTag, encrypted]);
      return {
        ciphertext: payload,
        kmsKeyId,
        encryptionVersion,
      };
    },

    decryptSecret(ciphertext: Buffer, aadContext: string): string {
      if (ciphertext.length <= 1 + IV_LENGTH + TAG_LENGTH) {
        throw new Error('Invalid encrypted MFA secret payload.');
      }
      const version = ciphertext[0];
      if (version !== ENVELOPE_VERSION) {
        throw new Error(`Unsupported MFA secret envelope version: ${String(version)}`);
      }
      const iv = ciphertext.subarray(1, 1 + IV_LENGTH);
      const authTag = ciphertext.subarray(1 + IV_LENGTH, 1 + IV_LENGTH + TAG_LENGTH);
      const body = ciphertext.subarray(1 + IV_LENGTH + TAG_LENGTH);

      const decipher = crypto.createDecipheriv('aes-256-gcm', keyMaterial, iv);
      decipher.setAAD(Buffer.from(aadContext, 'utf8'));
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(body), decipher.final()]);
      return decrypted.toString('utf8');
    },
  };
}
