/**
 * Original AIScripto Form Theme Presets, Contrast Utilities, and Text Sanitizer (PROMPT 056).
 */

export const APPROVED_FONT_FAMILIES = [
  'Inter',
  'Plus Jakarta Sans',
  'Roboto',
  'Lora',
  'JetBrains Mono',
  'System UI',
] as const;

export type ApprovedFontFamily = (typeof APPROVED_FONT_FAMILIES)[number];

export interface FormThemeTokens {
  readonly colors: {
    readonly primary: string;
    readonly secondary: string;
    readonly background: string;
    readonly surface: string;
    readonly text: string;
    readonly mutedText: string;
    readonly border: string;
    readonly buttonBg: string;
    readonly buttonText: string;
    readonly error: string;
    readonly success: string;
  };
  readonly typography: {
    readonly fontFamily: ApprovedFontFamily;
    readonly headingSize: 'sm' | 'md' | 'lg' | 'xl';
    readonly bodySize: 'sm' | 'md' | 'lg';
    readonly labelSize: 'xs' | 'sm' | 'md';
    readonly fontWeight: '400' | '500' | '600' | '700';
    readonly lineHeight: 'tight' | 'normal' | 'relaxed';
  };
  readonly layout: {
    readonly formWidth: 'narrow' | 'medium' | 'wide';
    readonly fieldSpacing: 'compact' | 'normal' | 'relaxed';
    readonly sectionSpacing: 'compact' | 'normal' | 'relaxed';
    readonly borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'xl';
    readonly borderThickness: '0' | '1' | '2';
    readonly shadow: 'none' | 'sm' | 'md' | 'lg';
    readonly inputHeight: 'sm' | 'md' | 'lg';
    readonly buttonShape: 'square' | 'rounded' | 'pill';
    readonly alignment: 'left' | 'center';
  };
  readonly background: {
    readonly type: 'solid' | 'gradient' | 'image';
    readonly gradientFrom?: string;
    readonly gradientTo?: string;
    readonly gradientAngle?: number;
    readonly imageUrl?: string | null;
  };
  readonly branding: {
    readonly logoUrl?: string | null;
    readonly headerImageUrl?: string | null;
    readonly footerText?: string | null;
    readonly showTitle?: boolean;
    readonly showDescription?: boolean;
    readonly showPoweredBy?: boolean;
    readonly successTitle?: string | null;
    readonly successMessage?: string | null;
  };
}

export interface FormThemePreset {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly isSystemPreset: true;
  readonly tokens: FormThemeTokens;
}

export const DEFAULT_THEME_TOKENS: FormThemeTokens = {
  colors: {
    primary: '#2563EB',
    secondary: '#475569',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    mutedText: '#64748B',
    border: '#CBD5E1',
    buttonBg: '#2563EB',
    buttonText: '#FFFFFF',
    error: '#E11D48',
    success: '#059669',
  },
  typography: {
    fontFamily: 'Inter',
    headingSize: 'lg',
    bodySize: 'md',
    labelSize: 'sm',
    fontWeight: '500',
    lineHeight: 'normal',
  },
  layout: {
    formWidth: 'medium',
    fieldSpacing: 'normal',
    sectionSpacing: 'normal',
    borderRadius: 'lg',
    borderThickness: '1',
    shadow: 'sm',
    inputHeight: 'md',
    buttonShape: 'rounded',
    alignment: 'center',
  },
  background: {
    type: 'solid',
  },
  branding: {
    showTitle: true,
    showDescription: true,
    showPoweredBy: true,
  },
};

export const AISCRIPTO_THEME_PRESETS: readonly FormThemePreset[] = [
  {
    id: 'preset-professional',
    slug: 'professional',
    name: 'Professional',
    description: 'Crisp slate canvas with cobalt accents for enterprise intake and registrations.',
    isSystemPreset: true,
    tokens: DEFAULT_THEME_TOKENS,
  },
  {
    id: 'preset-minimal',
    slug: 'minimal',
    name: 'Minimal',
    description: 'Clean monochrome surface with subtle borders and generous whitespace.',
    isSystemPreset: true,
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      colors: {
        primary: '#18181B',
        secondary: '#52525B',
        background: '#FFFFFF',
        surface: '#FFFFFF',
        text: '#09090B',
        mutedText: '#71717A',
        border: '#E4E4E7',
        buttonBg: '#18181B',
        buttonText: '#FFFFFF',
        error: '#DC2626',
        success: '#16A34A',
      },
      layout: { ...DEFAULT_THEME_TOKENS.layout, shadow: 'none', borderRadius: 'sm' },
    },
  },
  {
    id: 'preset-corporate',
    slug: 'corporate',
    name: 'Corporate',
    description: 'Authoritative deep navy palette tailored for executive and B2B workflows.',
    isSystemPreset: true,
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      colors: {
        primary: '#1E3A8A',
        secondary: '#334155',
        background: '#F1F5F9',
        surface: '#FFFFFF',
        text: '#0F172A',
        mutedText: '#475569',
        border: '#CBD5E1',
        buttonBg: '#1E3A8A',
        buttonText: '#FFFFFF',
        error: '#B91C1C',
        success: '#047857',
      },
      typography: { ...DEFAULT_THEME_TOKENS.typography, fontFamily: 'Plus Jakarta Sans' },
      layout: { ...DEFAULT_THEME_TOKENS.layout, borderRadius: 'md', shadow: 'md' },
    },
  },
  {
    id: 'preset-modern',
    slug: 'modern',
    name: 'Modern',
    description: 'Soft indigo gradient backdrop with rounded pill controls.',
    isSystemPreset: true,
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      colors: {
        primary: '#4F46E5',
        secondary: '#6366F1',
        background: '#EEF2FF',
        surface: '#FFFFFF',
        text: '#1E1B4B',
        mutedText: '#4338CA',
        border: '#C7D2FE',
        buttonBg: '#4F46E5',
        buttonText: '#FFFFFF',
        error: '#E11D48',
        success: '#059669',
      },
      layout: { ...DEFAULT_THEME_TOKENS.layout, borderRadius: 'xl', buttonShape: 'pill', shadow: 'lg' },
      background: {
        type: 'gradient',
        gradientFrom: '#EEF2FF',
        gradientTo: '#E0E7FF',
        gradientAngle: 135,
      },
    },
  },
  {
    id: 'preset-event',
    slug: 'event',
    name: 'Event',
    description: 'High-contrast emerald and charcoal theme designed for conferences and ticketing.',
    isSystemPreset: true,
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      colors: {
        primary: '#059669',
        secondary: '#0F766E',
        background: '#ECFDF5',
        surface: '#FFFFFF',
        text: '#064E3B',
        mutedText: '#047857',
        border: '#A7F3D0',
        buttonBg: '#059669',
        buttonText: '#FFFFFF',
        error: '#DC2626',
        success: '#059669',
      },
      typography: { ...DEFAULT_THEME_TOKENS.typography, headingSize: 'xl', fontWeight: '600' },
    },
  },
  {
    id: 'preset-survey',
    slug: 'survey',
    name: 'Survey',
    description: 'Warm editorial typography and teal accents for feedback and questionnaires.',
    isSystemPreset: true,
    tokens: {
      ...DEFAULT_THEME_TOKENS,
      colors: {
        primary: '#0D9488',
        secondary: '#57534E',
        background: '#FAFAF9',
        surface: '#FFFFFF',
        text: '#1C1917',
        mutedText: '#78716C',
        border: '#D6D3D1',
        buttonBg: '#0D9488',
        buttonText: '#FFFFFF',
        error: '#DC2626',
        success: '#0D9488',
      },
      typography: { ...DEFAULT_THEME_TOKENS.typography, fontFamily: 'Lora', lineHeight: 'relaxed' },
    },
  },
];

export function sanitizeThemeText(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim();
  return cleaned || null;
}

function linearizeChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lumA = hexLuminance(hexA);
  const lumB = hexLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}
