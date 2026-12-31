import crypto from 'node:crypto';
import { isValidIanaTimezone } from './constants.ts';

export interface EventCalendarDay {
  readonly dateKey: string; // YYYY-MM-DD in event timezone
  readonly label: string;
  readonly timezone: string;
  readonly utcOffsetMinutes: number;
}

/**
 * Returns YYYY-MM-DD for a UTC instant in the specified IANA timezone.
 * Never depends on the host/server local timezone.
 */
export function getDateKeyInTimezone(date: Date, timezone: string): string {
  const tz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Computes the exact UTC offset in minutes for an instant in a given IANA timezone,
 * accurately reflecting Daylight Saving Time (DST) transitions.
 */
export function getTimezoneOffsetMinutes(date: Date, timezone: string): number {
  const tz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtcMs = Date.UTC(
    getNum('year'),
    getNum('month') - 1,
    getNum('day'),
    getNum('hour'),
    getNum('minute'),
    getNum('second')
  );
  const roundedUtcMs = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtcMs - roundedUtcMs) / 60_000);
}

/**
 * Computes all calendar days spanned by [startAt, endAt] in the event's IANA timezone,
 * including single-day, multi-day, midnight-spanning, and DST-boundary events.
 */
export function getEventCalendarDays(
  startAt: Date,
  endAt: Date,
  timezone: string
): readonly EventCalendarDay[] {
  const tz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  const days: EventCalendarDay[] = [];
  const seen = new Set<string>();

  // Step by 6 hours so we never miss a day across short DST/midnight spans, plus always check endAt
  const stepMs = 6 * 60 * 60 * 1000;
  const startMs = startAt.getTime();
  const endMs = Math.max(startMs, endAt.getTime() - 1);

  for (let t = startMs; t <= endMs; t += stepMs) {
    const d = new Date(t);
    const key = getDateKeyInTimezone(d, tz);
    if (!seen.has(key)) {
      seen.add(key);
      days.push({
        dateKey: key,
        label: new Intl.DateTimeFormat('en-US', {
          timeZone: tz,
          weekday: 'short',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }).format(d),
        timezone: tz,
        utcOffsetMinutes: getTimezoneOffsetMinutes(d, tz),
      });
    }
  }

  const endInstant = new Date(endMs);
  const endKey = getDateKeyInTimezone(endInstant, tz);
  if (!seen.has(endKey)) {
    seen.add(endKey);
    days.push({
      dateKey: endKey,
      label: new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(endInstant),
      timezone: tz,
      utcOffsetMinutes: getTimezoneOffsetMinutes(endInstant, tz),
    });
  }

  return days;
}

/**
 * Formats an instant in the target IANA timezone (ISO-like human string with short TZ name).
 */
export function formatInstantInTimezone(date: Date, timezone: string): string {
  const tz = isValidIanaTimezone(timezone) ? timezone : 'UTC';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}

/**
 * Encrypts virtual event passcodes / host keys using AES-256-GCM bound to AAD (`tenantId:entityId`).
 */
export function encryptVirtualAccessSecret(
  plaintext: string,
  aad: string,
  secretSeed: string
): string {
  const key = crypto.createHash('sha256').update(secretSeed).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptVirtualAccessSecret(
  encoded: string,
  aad: string,
  secretSeed: string
): string {
  const [version, ivB64, tagB64, ctB64] = encoded.split(':');
  if (version !== 'v1' || !ivB64 || !tagB64 || !ctB64) {
    throw new Error('Invalid encrypted virtual access secret format.');
  }
  const key = crypto.createHash('sha256').update(secretSeed).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(ctB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
