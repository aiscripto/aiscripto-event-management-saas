import crypto from 'node:crypto';

/**
 * Sentinel zero UUID used exclusively in HYBRID table functional unique indexes
 * (COALESCE(tenant_id, ZERO_UUID)) to deduplicate platform-default NULL rows.
 */
export const ZERO_UUID = '00000000-0000-0000-0000-000000000000';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Generates an RFC 9562 time-ordered UUIDv7 string using Node's CSPRNG.
 * Keeps PostgreSQL B-tree primary key indexes compact and monotonically ordered
 * across PostgreSQL 16, 17, and 18 (UDM-02).
 */
export function generateUuidV7(timestampMs: number = Date.now()): string {
  if (!Number.isFinite(timestampMs) || timestampMs < 0) {
    throw new RangeError('timestampMs must be a non-negative finite number');
  }

  const bytes = crypto.randomBytes(16);
  const ts = BigInt(Math.floor(timestampMs));

  // 48-bit Unix epoch millisecond timestamp (big-endian)
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  // Version 7 (0b0111) in high nibble of byte 6
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  // Variant 10 (RFC 9562) in top two bits of byte 8
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * Strictly validates UUID format (versions 1–8, RFC variant) excluding arbitrary strings.
 */
export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

/**
 * Validates that a value is a non-zero UUID suitable for tenant/entity identity.
 */
export function isValidEntityUuid(value: unknown): value is string {
  return isUuid(value) && value !== ZERO_UUID;
}
