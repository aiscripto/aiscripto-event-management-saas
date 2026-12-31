import { describe, expect, it } from 'vitest';
import {
  CATEGORY_SCHEMAS,
  DEFAULT_ORGANIZATION_SETTINGS,
  mergeWithDefaultSettings,
  updateAllSettingsBodySchema,
} from '../../src/tenancy/index.ts';

describe('Organization settings schema validation, branding safety & localization (PROMPT 035)', () => {
  it('rejects XSS/script/SVG branding URLs and invalid hex colors', () => {
    expect(
      CATEGORY_SCHEMAS.branding.safeParse({
        logoUrl: 'javascript:alert(1)',
      }).success
    ).toBe(false);

    expect(
      CATEGORY_SCHEMAS.branding.safeParse({
        logoUrl: 'https://cdn.example.com/evil.svg',
      }).success
    ).toBe(false);

    expect(
      CATEGORY_SCHEMAS.branding.safeParse({
        primaryColor: 'red',
      }).success
    ).toBe(false);

    expect(
      CATEGORY_SCHEMAS.branding.safeParse({
        logoUrl: 'https://cdn.example.com/logo.png',
        primaryColor: '#1D4ED8',
        appearanceMode: 'dark',
      }).success
    ).toBe(true);
  });

  it('validates IANA timezones and strict localization preferences without arbitrary JSON keys', () => {
    expect(
      CATEGORY_SCHEMAS.localization.safeParse({
        language: 'en-GB',
        timezone: 'Europe/London',
        dateFormat: 'DD/MM/YYYY',
        timeFormat: '24h',
        displayCurrency: 'GBP',
      }).success
    ).toBe(true);

    expect(
      CATEGORY_SCHEMAS.localization.safeParse({
        timezone: 'Not/A_Real_Zone',
      }).success
    ).toBe(false);

    // Rejects arbitrary unknown properties (preventing unvalidated JSON injection)
    expect(
      updateAllSettingsBodySchema.safeParse({
        arbitraryKey: { hacked: true },
      }).success
    ).toBe(false);
  });

  it('merges partial persisted values cleanly with canonical defaults', () => {
    const merged = mergeWithDefaultSettings(
      { localization: { timezone: 'Asia/Dubai', displayCurrency: 'AED' } },
      'Horizon Events'
    );
    expect(merged.general.displayName).toBe('Horizon Events');
    expect(merged.localization.timezone).toBe('Asia/Dubai');
    expect(merged.localization.displayCurrency).toBe('AED');
    expect(merged.localization.language).toBe(DEFAULT_ORGANIZATION_SETTINGS.localization.language);
    expect(merged.notifications.securityAlertsEnabled).toBe(true);
  });
});
