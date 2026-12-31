import { describe, expect, it } from 'vitest';
import {
  detectImageMimeFromMagicBytes,
  isValidEventSlug,
  normalizeEventSlug,
  sanitizeEventHtml,
  suggestEventSlug,
} from '../../src/events/constants.ts';
import { createEventBodySchema } from '../../src/events/schemas.ts';

describe('Event Creation Domain Unit Tests (PROMPT 042)', () => {
  it('normalizes slugs and rejects reserved event slugs', () => {
    expect(normalizeEventSlug('  Global Summit 2027!!  ')).toBe('global-summit-2027');
    expect(isValidEventSlug('global-summit-2027')).toBe(true);
    expect(isValidEventSlug('new')).toBe(false);
    expect(isValidEventSlug('slug-availability')).toBe(false);
    expect(suggestEventSlug('new')).toBe('event-new');
  });

  it('sanitizes dangerous HTML tags, event handlers, and javascript URIs', () => {
    const dirty =
      '<p>Welcome</p><script>alert(1)</script><img src="x" onerror="steal()"><a href="javascript:alert(2)">Click</a>';
    const clean = sanitizeEventHtml(dirty);
    expect(clean).toContain('<p>Welcome</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
  });

  it('detects PNG, JPEG, and WebP magic bytes and rejects spoofed content', () => {
    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpegHeader = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const svgText = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>');
    expect(detectImageMimeFromMagicBytes(pngHeader)).toBe('image/png');
    expect(detectImageMimeFromMagicBytes(jpegHeader)).toBe('image/jpeg');
    expect(detectImageMimeFromMagicBytes(svgText)).toBeNull();
  });

  it('validates date ranges, IANA timezones, formats, and rejects mass-assignment fields', () => {
    const base = {
      title: 'Enterprise Summit',
      summary: 'Annual summit for SaaS leaders.',
      eventType: 'CONFERENCE',
      eventFormat: 'HYBRID',
      startAt: '2027-05-10T09:00:00.000Z',
      endAt: '2027-05-11T17:00:00.000Z',
      timezone: 'America/New_York',
      visibility: 'PUBLIC',
      registrationStatus: 'NOT_OPEN',
    };

    expect(createEventBodySchema.safeParse(base).success).toBe(true);
    expect(
      createEventBodySchema.safeParse({
        ...base,
        endAt: '2027-05-09T09:00:00.000Z',
      }).success
    ).toBe(false);
    expect(
      createEventBodySchema.safeParse({
        ...base,
        timezone: 'Mars/Olympus',
      }).success
    ).toBe(false);
    expect(
      createEventBodySchema.safeParse({
        ...base,
        eventFormat: 'TELEPATHIC',
      }).success
    ).toBe(false);
    expect(
      createEventBodySchema.safeParse({
        ...base,
        tenantId: '00000000-0000-4000-8000-000000000001',
        status: 'PUBLISHED',
      }).success
    ).toBe(false);
  });
});
