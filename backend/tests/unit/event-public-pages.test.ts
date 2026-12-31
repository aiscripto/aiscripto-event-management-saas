import { describe, expect, it } from 'vitest';
import { sanitizeEventHtml } from '../../src/events/constants.ts';
import { DEFAULT_PUBLIC_PAGE_CONFIG, normalizePublicPageConfig } from '../../src/events/public-service.ts';

describe('Public Event Page Config & Sanitization (PROMPT 048)', () => {
  it('returns safe defaults when input is empty or invalid', () => {
    expect(normalizePublicPageConfig(null)).toEqual(DEFAULT_PUBLIC_PAGE_CONFIG);
    expect(
      normalizePublicPageConfig({
        accentColor: 'javascript:alert(1)',
        backgroundStyle: 'neon',
        fontPair: 'comic',
        buttonStyle: '3d',
      })
    ).toEqual(DEFAULT_PUBLIC_PAGE_CONFIG);
  });

  it('preserves valid theme tokens and strips unsafe sponsor URLs', () => {
    const normalized = normalizePublicPageConfig({
      accentColor: '#0EA5E9',
      backgroundStyle: 'slate',
      fontPair: 'editorial',
      buttonStyle: 'pill',
      ctaLabel: 'Claim Seat',
      showSponsors: true,
      sponsors: [
        { name: 'Acme Cloud', tier: 'Platinum', websiteUrl: 'https://acme.example.com' },
        { name: 'Bad Sponsor', tier: 'Gold', websiteUrl: 'javascript:alert(1)' },
      ],
    });
    expect(normalized.accentColor).toBe('#0EA5E9');
    expect(normalized.backgroundStyle).toBe('slate');
    expect(normalized.fontPair).toBe('editorial');
    expect(normalized.buttonStyle).toBe('pill');
    expect(normalized.ctaLabel).toBe('Claim Seat');
    expect(normalized.sponsors[0]?.websiteUrl).toBe('https://acme.example.com');
    expect(normalized.sponsors[1]?.websiteUrl).toBeNull();
  });

  it('sanitizes dangerous scripts and event handlers from event HTML', () => {
    const dirty = '<p onclick="alert(1)">Welcome</p><script>steal()</script><a href="javascript:evil()">Link</a>';
    const clean = sanitizeEventHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>Welcome</p>');
  });
});
