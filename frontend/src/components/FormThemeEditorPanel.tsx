'use client';

import React, { useState } from 'react';
import { AlertTriangle, Copy, Palette, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import {
  APPROVED_FONT_FAMILIES,
  computeContrastRatio,
  DEFAULT_THEME_TOKENS,
  type ApprovedFontFamily,
  type FormThemeRecord,
  type FormThemeTokens,
} from '@/lib/form-themes';

interface FormThemeEditorPanelProps {
  readonly themes: readonly FormThemeRecord[];
  readonly activeThemeId: string | null;
  readonly tokens: FormThemeTokens;
  readonly onChangeTokens: (next: FormThemeTokens) => void;
  readonly onSelectTheme: (theme: FormThemeRecord) => void;
  readonly onSaveCustomTheme: (name: string) => Promise<void>;
  readonly onRenameTheme: (themeId: string, name: string) => Promise<void>;
  readonly onDuplicateTheme: (themeId: string) => Promise<void>;
  readonly onDeleteTheme: (themeId: string) => Promise<void>;
  readonly onUploadAsset: (file: File) => Promise<string>;
  readonly onClose: () => void;
}

export function FormThemeEditorPanel({
  themes,
  activeThemeId,
  tokens,
  onChangeTokens,
  onSelectTheme,
  onSaveCustomTheme,
  onRenameTheme,
  onDuplicateTheme,
  onDeleteTheme,
  onUploadAsset,
  onClose,
}: FormThemeEditorPanelProps) {
  const [tab, setTab] = useState<'presets' | 'colors' | 'type' | 'layout' | 'branding'>('presets');
  const [customName, setCustomName] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const activeTheme = themes.find((t) => t.id === activeThemeId) ?? null;
  const textContrast = computeContrastRatio(tokens.colors.text, tokens.colors.surface);
  const btnContrast = computeContrastRatio(tokens.colors.buttonText, tokens.colors.buttonBg);

  function updateColors(patch: Partial<FormThemeTokens['colors']>) {
    onChangeTokens({ ...tokens, colors: { ...tokens.colors, ...patch } });
  }

  function updateTypography(patch: Partial<FormThemeTokens['typography']>) {
    onChangeTokens({ ...tokens, typography: { ...tokens.typography, ...patch } });
  }

  function updateLayout(patch: Partial<FormThemeTokens['layout']>) {
    onChangeTokens({ ...tokens, layout: { ...tokens.layout, ...patch } });
  }

  function updateBackground(patch: Partial<FormThemeTokens['background']>) {
    onChangeTokens({ ...tokens, background: { ...tokens.background, ...patch } });
  }

  function updateBranding(patch: Partial<FormThemeTokens['branding']>) {
    onChangeTokens({ ...tokens, branding: { ...tokens.branding, ...patch } });
  }

  async function handleFileSelect(
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logoUrl' | 'headerImageUrl' | 'bgImageUrl'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setBusy(true);
    try {
      const url = await onUploadAsset(file);
      if (target === 'bgImageUrl') {
        updateBackground({ type: 'image', imageUrl: url });
      } else {
        updateBranding({ [target]: url });
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5">
          <Palette className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Theme & Branding</h2>
        </div>
        <button type="button" onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800">
          Done
        </button>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-5 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-medium">
        {(
          [
            ['presets', 'Presets'],
            ['colors', 'Colors'],
            ['type', 'Type'],
            ['layout', 'Layout'],
            ['branding', 'Brand'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-md py-1 transition ${
              tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(textContrast < 4.5 || btnContrast < 4.5) && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <div>
            WCAG AA contrast warning:
            {textContrast < 4.5 && ` Body text (${textContrast}:1 < 4.5:1).`}
            {btnContrast < 4.5 && ` Button text (${btnContrast}:1 < 4.5:1).`}
          </div>
        </div>
      )}

      {tab === 'presets' && (
        <div className="space-y-3">
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {themes.map((t) => {
              const selected = t.id === activeThemeId;
              return (
                <div
                  key={t.id}
                  className={`flex items-center justify-between rounded-lg border p-2.5 text-xs ${
                    selected ? 'border-blue-600 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTheme(t)}
                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-slate-300 shrink-0"
                      style={{ backgroundColor: t.tokens.colors.primary }}
                    />
                    <span className="font-medium text-slate-800 truncate">{t.name}</span>
                    {t.isSystemPreset && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
                        Preset
                      </span>
                    )}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Duplicate theme"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onDuplicateTheme(t.id);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="p-1 text-slate-500 hover:text-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    {!t.isSystemPreset && (
                      <button
                        type="button"
                        title="Delete custom theme"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await onDeleteTheme(t.id);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="p-1 text-rose-600 hover:text-rose-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-100 pt-3 space-y-2">
            <label className="block text-[11px] font-medium text-slate-700">Save Current as Custom Theme</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Acme Summit 2027"
                className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={busy || customName.trim().length < 2}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await onSaveCustomTheme(customName.trim());
                    setCustomName('');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
              >
                <Save className="w-3.5 h-3.5" /> Save
              </button>
            </div>
            {activeTheme && !activeTheme.isSystemPreset && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const next = window.prompt('Rename custom theme:', activeTheme.name);
                  if (next && next.trim().length >= 2) {
                    setBusy(true);
                    try {
                      await onRenameTheme(activeTheme.id, next.trim());
                    } finally {
                      setBusy(false);
                    }
                  }
                }}
                className="text-[11px] text-blue-600 hover:underline mr-3"
              >
                Rename Active Theme
              </button>
            )}
            <button
              type="button"
              onClick={() => onChangeTokens(DEFAULT_THEME_TOKENS)}
              className="inline-flex items-center gap-1 text-[11px] text-slate-600 hover:text-slate-900"
            >
              <RotateCcw className="w-3 h-3" /> Reset to Default
            </button>
          </div>
        </div>
      )}

      {tab === 'colors' && (
        <div className="grid grid-cols-2 gap-2.5">
          {(
            [
              ['primary', 'Primary'],
              ['secondary', 'Secondary'],
              ['background', 'Page BG'],
              ['surface', 'Form Surface'],
              ['text', 'Body Text'],
              ['mutedText', 'Muted Text'],
              ['border', 'Border'],
              ['buttonBg', 'Button BG'],
              ['buttonText', 'Button Text'],
              ['error', 'Error'],
              ['success', 'Success'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-700">{label}</span>
              <div className="flex items-center gap-1.5 rounded-md border border-slate-300 px-2 py-1">
                <input
                  type="color"
                  value={tokens.colors[key]}
                  onChange={(e) => updateColors({ [key]: e.target.value.toUpperCase() })}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="font-mono text-[11px] text-slate-700">{tokens.colors[key]}</span>
              </div>
            </label>
          ))}
        </div>
      )}

      {tab === 'type' && (
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Approved Font Family</label>
            <select
              value={tokens.typography.fontFamily}
              onChange={(e) => updateTypography({ fontFamily: e.target.value as ApprovedFontFamily })}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {APPROVED_FONT_FAMILIES.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Heading Size</label>
              <select
                value={tokens.typography.headingSize}
                onChange={(e) =>
                  updateTypography({ headingSize: e.target.value as FormThemeTokens['typography']['headingSize'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
                <option value="xl">Extra Large</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Body Size</label>
              <select
                value={tokens.typography.bodySize}
                onChange={(e) =>
                  updateTypography({ bodySize: e.target.value as FormThemeTokens['typography']['bodySize'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Font Weight</label>
              <select
                value={tokens.typography.fontWeight}
                onChange={(e) =>
                  updateTypography({ fontWeight: e.target.value as FormThemeTokens['typography']['fontWeight'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="400">Regular (400)</option>
                <option value="500">Medium (500)</option>
                <option value="600">Semibold (600)</option>
                <option value="700">Bold (700)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Line Height</label>
              <select
                value={tokens.typography.lineHeight}
                onChange={(e) =>
                  updateTypography({ lineHeight: e.target.value as FormThemeTokens['typography']['lineHeight'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="tight">Tight</option>
                <option value="normal">Normal</option>
                <option value="relaxed">Relaxed</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {tab === 'layout' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Form Width</label>
              <select
                value={tokens.layout.formWidth}
                onChange={(e) =>
                  updateLayout({ formWidth: e.target.value as FormThemeTokens['layout']['formWidth'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="narrow">Narrow (540px)</option>
                <option value="medium">Medium (720px)</option>
                <option value="wide">Wide (900px)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Corner Radius</label>
              <select
                value={tokens.layout.borderRadius}
                onChange={(e) =>
                  updateLayout({ borderRadius: e.target.value as FormThemeTokens['layout']['borderRadius'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="none">Square</option>
                <option value="sm">Small</option>
                <option value="md">Medium</option>
                <option value="lg">Large</option>
                <option value="xl">Extra Large</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Shadow</label>
              <select
                value={tokens.layout.shadow}
                onChange={(e) =>
                  updateLayout({ shadow: e.target.value as FormThemeTokens['layout']['shadow'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="none">None</option>
                <option value="sm">Subtle</option>
                <option value="md">Medium</option>
                <option value="lg">Elevated</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Button Shape</label>
              <select
                value={tokens.layout.buttonShape}
                onChange={(e) =>
                  updateLayout({ buttonShape: e.target.value as FormThemeTokens['layout']['buttonShape'] })
                }
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="square">Square</option>
                <option value="rounded">Rounded</option>
                <option value="pill">Pill</option>
              </select>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-2 space-y-2">
            <label className="block text-[11px] font-medium text-slate-700">Background Style</label>
            <select
              value={tokens.background.type}
              onChange={(e) =>
                updateBackground({ type: e.target.value as FormThemeTokens['background']['type'] })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
            >
              <option value="solid">Solid Color</option>
              <option value="gradient">Gradient</option>
              <option value="image">Background Image</option>
            </select>
            {tokens.background.type === 'gradient' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="color"
                  value={tokens.background.gradientFrom ?? tokens.colors.background}
                  onChange={(e) => updateBackground({ gradientFrom: e.target.value.toUpperCase() })}
                  className="h-7 w-full rounded border border-slate-300"
                />
                <input
                  type="color"
                  value={tokens.background.gradientTo ?? '#E2E8F0'}
                  onChange={(e) => updateBackground({ gradientTo: e.target.value.toUpperCase() })}
                  className="h-7 w-full rounded border border-slate-300"
                />
              </div>
            )}
            {tokens.background.type === 'image' && (
              <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-slate-50">
                <Upload className="w-3.5 h-3.5" /> Upload Background
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileSelect(e, 'bgImageUrl')}
                />
              </label>
            )}
          </div>
        </div>
      )}

      {tab === 'branding' && (
        <div className="space-y-3">
          {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" /> Logo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleFileSelect(e, 'logoUrl')}
              />
            </label>
            <label className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" /> Header Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleFileSelect(e, 'headerImageUrl')}
              />
            </label>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Footer Text</label>
            <input
              type="text"
              value={tokens.branding.footerText ?? ''}
              onChange={(e) => updateBranding({ footerText: e.target.value || null })}
              placeholder="© 2027 Your Organization"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Success Title</label>
            <input
              type="text"
              value={tokens.branding.successTitle ?? ''}
              onChange={(e) => updateBranding({ successTitle: e.target.value || null })}
              placeholder="Thank you!"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Success Message</label>
            <textarea
              rows={2}
              value={tokens.branding.successMessage ?? ''}
              onChange={(e) => updateBranding({ successMessage: e.target.value || null })}
              placeholder="Your submission has been received."
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={tokens.branding.showPoweredBy !== false}
              onChange={(e) => updateBranding({ showPoweredBy: e.target.checked })}
              className="rounded border-slate-300"
            />
            Show &quot;Powered by AIScripto&quot; footer
          </label>
        </div>
      )}
    </div>
  );
}
