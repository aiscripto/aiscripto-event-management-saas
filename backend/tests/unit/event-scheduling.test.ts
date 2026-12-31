import { describe, expect, it } from 'vitest';
import {
  decryptVirtualAccessSecret,
  encryptVirtualAccessSecret,
  getDateKeyInTimezone,
  getEventCalendarDays,
  getTimezoneOffsetMinutes,
} from '../../src/events/timezone.ts';

describe('Event Scheduling, Timezone & DST Unit Tests (PROMPT 044)', () => {
  it('computes single-day, multi-day, and midnight-spanning calendar days in event timezone', () => {
    // Single-day in UTC
    const single = getEventCalendarDays(
      new Date('2027-06-15T09:00:00.000Z'),
      new Date('2027-06-15T17:00:00.000Z'),
      'UTC'
    );
    expect(single.map((d) => d.dateKey)).toEqual(['2027-06-15']);

    // Midnight boundary in America/New_York (EDT = UTC-4): 2027-06-15 23:00 EDT -> 2027-06-16 02:00 EDT
    const midnightSpan = getEventCalendarDays(
      new Date('2027-06-16T03:00:00.000Z'),
      new Date('2027-06-16T06:00:00.000Z'),
      'America/New_York'
    );
    expect(midnightSpan.map((d) => d.dateKey)).toEqual(['2027-06-15', '2027-06-16']);

    // Multi-day in Asia/Tokyo (UTC+9)
    const multiDay = getEventCalendarDays(
      new Date('2027-07-01T00:00:00.000Z'),
      new Date('2027-07-03T09:00:00.000Z'),
      'Asia/Tokyo'
    );
    expect(multiDay.map((d) => d.dateKey)).toEqual(['2027-07-01', '2027-07-02', '2027-07-03']);
    expect(getDateKeyInTimezone(new Date('2027-07-01T16:00:00.000Z'), 'Asia/Tokyo')).toBe('2027-07-02');
  });

  it('accurately detects Daylight Saving Time (DST) offset changes in America/New_York', () => {
    // 2027 US DST starts Sunday 2027-03-14 02:00 local (07:00 UTC)
    const beforeDst = getTimezoneOffsetMinutes(new Date('2027-03-14T05:00:00.000Z'), 'America/New_York');
    const afterDst = getTimezoneOffsetMinutes(new Date('2027-03-14T08:00:00.000Z'), 'America/New_York');
    expect(beforeDst).toBe(-300); // EST (UTC-5)
    expect(afterDst).toBe(-240); // EDT (UTC-4)
  });

  it('encrypts and decrypts virtual access secrets with AAD tenant/entity binding', () => {
    const enc = encryptVirtualAccessSecret('HOST-KEY-9942', 'tenantA:venue1', 'seed-123');
    expect(enc).not.toContain('HOST-KEY-9942');
    expect(decryptVirtualAccessSecret(enc, 'tenantA:venue1', 'seed-123')).toBe('HOST-KEY-9942');
    expect(() => decryptVirtualAccessSecret(enc, 'tenantB:venue1', 'seed-123')).toThrow();
  });
});
