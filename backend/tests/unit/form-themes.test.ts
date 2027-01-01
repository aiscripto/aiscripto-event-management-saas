import { describe, expect, it } from 'vitest';
import {
  AISCRIPTO_THEME_PRESETS,
  computeContrastRatio,
  formThemeTokensSchema,
  sanitizeThemeText,
} from '../../src/forms/index.ts';

describe('Form Themes, Presets, Sanitization & Contrast (PROMPT 056)', () => {
  it('validates all 6 original AIScripto theme presets against formThemeTokensSchema', () => {
    expect(AISCRIPTO_THEME_PRESETS.length).toBe(6);
    for (const preset of AISCRIPTO_THEME_PRESETS) {
      const parsed = formThemeTokensSchema.safeParse(preset.tokens);
      expect(parsed.success, `Preset ${preset.slug} failed validation`).toBe(true);
    }
  });

  it('rejects unsafe fonts, invalid hex colors, javascript: URLs, and unknown CSS keys', () => {
    const base = AISCRIPTO_THEME_PRESETS[0]!.tokens;

    const badFont = formThemeTokensSchema.safeParse({
      ...base,
      typography: { ...base.typography, fontFamily: 'expression(alert(1))' },
    });
    expect(badFont.success).toBe(false);

    const badColor = formThemeTokensSchema.safeParse({
      ...base,
      colors: { ...base.colors, primary: 'red; background: url(javascript:alert(1))' },
    });
    expect(badColor.success).toBe(false);

    const badUrl = formThemeTokensSchema.safeParse({
      ...base,
      branding: { ...base.branding, logoUrl: 'javascript:alert(1)' },
    });
    expect(badUrl.success).toBe(false);

    const unknownKey = formThemeTokensSchema.safeParse({
      ...base,
      rawCss: 'body { display: none; }',
    });
    expect(unknownKey.success).toBe(false);
  });

  it('sanitizes HTML tags and event handlers from branding text and computes WCAG contrast accurately', () => {
    expect(sanitizeThemeText('<script>alert(1)</script>Hello <b>World</b>')).toBe('alert(1)Hello World');
    expect(sanitizeThemeText('javascript:alert(1) onclick=hack() Safe Footer')).toBe(
      'alert(1) hack() Safe Footer'
    );

    expect(computeContrastRatio('#0F172A', '#FFFFFF')).toBeGreaterThan(15);
    expect(computeContrastRatio('#CBD5E1', '#FFFFFF')).toBeLessThan(4.5);
  });
});
