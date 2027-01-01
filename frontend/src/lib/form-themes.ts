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
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    mutedText: string;
    border: string;
    buttonBg: string;
    buttonText: string;
    error: string;
    success: string;
  };
  typography: {
    fontFamily: ApprovedFontFamily;
    headingSize: 'sm' | 'md' | 'lg' | 'xl';
    bodySize: 'sm' | 'md' | 'lg';
    labelSize: 'xs' | 'sm' | 'md';
    fontWeight: '400' | '500' | '600' | '700';
    lineHeight: 'tight' | 'normal' | 'relaxed';
  };
  layout: {
    formWidth: 'narrow' | 'medium' | 'wide';
    fieldSpacing: 'compact' | 'normal' | 'relaxed';
    sectionSpacing: 'compact' | 'normal' | 'relaxed';
    borderRadius: 'none' | 'sm' | 'md' | 'lg' | 'xl';
    borderThickness: '0' | '1' | '2';
    shadow: 'none' | 'sm' | 'md' | 'lg';
    inputHeight: 'sm' | 'md' | 'lg';
    buttonShape: 'square' | 'rounded' | 'pill';
    alignment: 'left' | 'center';
  };
  background: {
    type: 'solid' | 'gradient' | 'image';
    gradientFrom?: string;
    gradientTo?: string;
    gradientAngle?: number;
    imageUrl?: string | null;
  };
  branding: {
    logoUrl?: string | null;
    headerImageUrl?: string | null;
    footerText?: string | null;
    showTitle?: boolean;
    showDescription?: boolean;
    showPoweredBy?: boolean;
    successTitle?: string | null;
    successMessage?: string | null;
  };
}

export interface FormThemeRecord {
  id: string;
  tenantId: string | null;
  slug: string;
  name: string;
  isSystemPreset: boolean;
  tokens: FormThemeTokens;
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
  background: { type: 'solid' },
  branding: {
    showTitle: true,
    showDescription: true,
    showPoweredBy: true,
  },
};

export function computeContrastRatio(hexA: string, hexB: string): number {
  const lum = (hex: string) => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return 0;
    const ch = [0, 2, 4].map((i) => {
      const s = parseInt(clean.slice(i, i + 2), 16) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const a = lum(hexA);
  const b = lum(hexB);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

export function fontFamilyCss(font: ApprovedFontFamily): string {
  switch (font) {
    case 'Inter':
      return 'Inter, ui-sans-serif, system-ui, sans-serif';
    case 'Plus Jakarta Sans':
      return '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    case 'Roboto':
      return 'Roboto, ui-sans-serif, system-ui, sans-serif';
    case 'Lora':
      return 'Lora, ui-serif, Georgia, serif';
    case 'JetBrains Mono':
      return '"JetBrains Mono", ui-monospace, monospace';
    default:
      return 'ui-sans-serif, system-ui, sans-serif';
  }
}
