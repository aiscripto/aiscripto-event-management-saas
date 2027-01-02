'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import type { BuilderField } from '@/lib/form-registry';
import { evaluateFormLogicClient, type FormLogicRule } from '@/lib/form-logic';
import {
  DEFAULT_THEME_TOKENS,
  fontFamilyCss,
  type FormThemeTokens,
} from '@/lib/form-themes';

export interface FormLayoutSettings {
  layoutMode?: 'SINGLE_COLUMN' | 'TWO_COLUMN';
  sectionSpacing?: 'COMPACT' | 'NORMAL' | 'RELAXED';
  showProgressBar?: boolean;
  showPageNumbers?: boolean;
  progressStyle?: 'BAR' | 'STEPS';
  prevButtonLabel?: string;
  nextButtonLabel?: string;
  submitButtonLabel?: string;
  confirmationTitle?: string;
  confirmationMessage?: string;
}

export interface RenderSection {
  sectionKey: string;
  parentSectionKey?: string | null;
  parentSectionId?: string | null;
  id?: string;
  title: string;
  description?: string | null;
  sectionType: 'PAGE' | 'SECTION' | string;
  pageIndex: number;
  sortOrder: number;
  layout?: {
    columns?: 1 | 2;
    spacing?: 'COMPACT' | 'NORMAL' | 'RELAXED';
    collapsible?: boolean;
    defaultCollapsed?: boolean;
    showDivider?: boolean;
    nextPageKey?: string | null;
  };
}

interface PublicFormRendererProps {
  readonly title: string;
  readonly description?: string | null;
  readonly organizationName?: string;
  readonly sections: readonly RenderSection[];
  readonly fields: readonly BuilderField[];
  readonly logicRules?: readonly FormLogicRule[];
  readonly settings?: FormLayoutSettings;
  readonly theme?: FormThemeTokens;
  readonly isPreview?: boolean;
  readonly onSubmitLive?: (answers: Record<string, unknown>) => Promise<{
    readonly referenceCode?: string;
    readonly confirmation?: {
      readonly title?: string;
      readonly message?: string;
      readonly redirectUrl?: string | null;
      readonly nextStepsText?: string | null;
    };
  }>;
}

const LAYOUT_TYPES = new Set(['HEADING', 'DESCRIPTION', 'DIVIDER', 'SPACER', 'PAGE_BREAK']);

function validateFieldClient(field: BuilderField, raw: unknown, effectiveRequired: boolean): string | null {
  if (LAYOUT_TYPES.has(field.fieldType)) return null;

  const isEmpty =
    raw === undefined ||
    raw === null ||
    raw === '' ||
    (Array.isArray(raw) && raw.length === 0);

  if (isEmpty) {
    return effectiveRequired ? `${field.label} is required.` : null;
  }

  const cfg = field.validation ?? {};
  if (field.fieldType === 'EMAIL') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(raw).trim())) {
      return `${field.label} must be a valid email address.`;
    }
  } else if (field.fieldType === 'WEBSITE') {
    if (!/^https?:\/\/\S+$/i.test(String(raw).trim())) {
      return `${field.label} must start with http:// or https://.`;
    }
  } else if (['NUMBER', 'CURRENCY', 'RATING', 'SCALE'].includes(field.fieldType)) {
    const num = Number(raw);
    if (!Number.isFinite(num)) return `${field.label} must be a valid number.`;
    if (cfg.min !== undefined && num < cfg.min) return `${field.label} must be >= ${cfg.min}.`;
    if (cfg.max !== undefined && num > cfg.max) return `${field.label} must be <= ${cfg.max}.`;
  } else if (field.fieldType === 'MULTIPLE_CHOICE' || field.fieldType === 'MULTI_SELECT') {
    const arr = Array.isArray(raw) ? raw : [raw];
    if (cfg.minSelect !== undefined && arr.length < cfg.minSelect) {
      return `Select at least ${cfg.minSelect} option(s) for ${field.label}.`;
    }
    if (cfg.maxSelect !== undefined && arr.length > cfg.maxSelect) {
      return `Select at most ${cfg.maxSelect} option(s) for ${field.label}.`;
    }
  } else if (typeof raw === 'string') {
    const str = raw.trim();
    if (cfg.minLength !== undefined && str.length < cfg.minLength) {
      return `${field.label} must be at least ${cfg.minLength} characters.`;
    }
    if (cfg.maxLength !== undefined && str.length > cfg.maxLength) {
      return `${field.label} must be at most ${cfg.maxLength} characters.`;
    }
  }
  return null;
}

export function PublicFormRenderer({
  title,
  description,
  organizationName,
  sections,
  fields,
  logicRules = [],
  settings = {},
  theme,
  isPreview = false,
  onSubmitLive,
}: PublicFormRendererProps) {
  const activeTheme = theme ?? DEFAULT_THEME_TOKENS;
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      if (s.layout?.defaultCollapsed) init[s.sectionKey] = true;
    }
    return init;
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmationResult, setConfirmationResult] = useState<{
    referenceCode?: string;
    title?: string;
    message?: string;
    nextStepsText?: string | null;
  } | null>(null);

  const pages = useMemo(() => {
    const pgs = sections
      .filter((s) => s.sectionType === 'PAGE')
      .sort((a, b) => a.pageIndex - b.pageIndex || a.sortOrder - b.sortOrder);
    if (pgs.length > 0) return pgs;
    return [
      {
        sectionKey: 'page-1',
        parentSectionKey: null,
        title: 'Page 1',
        sectionType: 'PAGE',
        pageIndex: 0,
        sortOrder: 0,
      },
    ];
  }, [sections]);

  const safeIdx = Math.min(currentPageIdx, Math.max(0, pages.length - 1));
  const activePage = pages[safeIdx]!;

  const pageSections = useMemo(() => {
    const children = sections
      .filter(
        (s) =>
          s.sectionType === 'SECTION' &&
          (s.parentSectionKey === activePage.sectionKey ||
            (activePage.id && s.parentSectionId === activePage.id) ||
            s.pageIndex === activePage.pageIndex)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return [activePage, ...children];
  }, [sections, activePage]);

  const sectionFieldsMap = useMemo(() => {
    const secKeyById = new Map(sections.filter((s) => s.id).map((s) => [s.id!, s.sectionKey]));
    const map = new Map<string, BuilderField[]>();
    for (const f of [...fields].sort((a, b) => a.sortOrder - b.sortOrder)) {
      const resolvedKey =
        f.sectionKey ??
        (f as { sectionId?: string | null }).sectionId
          ? secKeyById.get((f as { sectionId?: string | null }).sectionId ?? '') ?? activePage.sectionKey
          : activePage.sectionKey;
      const list = map.get(resolvedKey) ?? [];
      list.push(f);
      map.set(resolvedKey, list);
    }
    return map;
  }, [fields, sections, activePage.sectionKey]);

  const logicState = useMemo(
    () => evaluateFormLogicClient(logicRules, fields, sections, values),
    [logicRules, fields, sections, values]
  );

  const formSpacing = settings.sectionSpacing ?? 'NORMAL';
  const spacingClass =
    formSpacing === 'COMPACT' ? 'space-y-3' : formSpacing === 'RELAXED' ? 'space-y-8' : 'space-y-5';

  function setValue(fieldKey: string, val: unknown) {
    setValues((prev) => ({ ...prev, [fieldKey]: val }));
    if (errors[fieldKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[fieldKey];
        return next;
      });
    }
  }

  function validateCurrentPage(): boolean {
    const nextErrors: Record<string, string> = {};
    for (const sec of pageSections) {
      if (logicState.sectionVisibility[sec.sectionKey] === false) continue;
      const secFields = sectionFieldsMap.get(sec.sectionKey) ?? [];
      for (const fld of secFields) {
        if (!logicState.fieldVisibility[fld.fieldKey]) continue;
        const err = validateFieldClient(
          fld,
          values[fld.fieldKey],
          Boolean(logicState.fieldRequired[fld.fieldKey])
        );
        if (err) nextErrors[fld.fieldKey] = err;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleNext() {
    if (!validateCurrentPage()) return;
    const targetKey = logicState.navigateToPageKey || activePage.layout?.nextPageKey;
    if (targetKey) {
      const targetIdx = pages.findIndex((p) => p.sectionKey === targetKey);
      if (targetIdx >= 0 && !logicState.skippedPages.has(pages[targetIdx]!.sectionKey)) {
        setCurrentPageIdx(targetIdx);
        return;
      }
    }
    let nextIdx = safeIdx + 1;
    while (nextIdx < pages.length && logicState.skippedPages.has(pages[nextIdx]!.sectionKey)) {
      nextIdx += 1;
    }
    if (nextIdx < pages.length) {
      setCurrentPageIdx(nextIdx);
    } else {
      setSubmitted(true);
    }
  }

  function handlePrev() {
    let prevIdx = safeIdx - 1;
    while (prevIdx >= 0 && logicState.skippedPages.has(pages[prevIdx]!.sectionKey)) {
      prevIdx -= 1;
    }
    if (prevIdx >= 0) setCurrentPageIdx(prevIdx);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateCurrentPage()) return;
    if (isPreview || !onSubmitLive) {
      setSubmitted(true);
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await onSubmitLive(values);
      if (res.confirmation?.redirectUrl) {
        window.location.assign(res.confirmation.redirectUrl);
        return;
      }
      setConfirmationResult({
        referenceCode: res.referenceCode,
        title: res.confirmation?.title,
        message: res.confirmation?.message,
        nextStepsText: res.confirmation?.nextStepsText,
      });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit form.');
    } finally {
      setSubmitting(false);
    }
  }

  const maxWidthClass =
    activeTheme.layout.formWidth === 'narrow'
      ? 'max-w-xl'
      : activeTheme.layout.formWidth === 'wide'
        ? 'max-w-4xl'
        : 'max-w-3xl';
  const radiusClass =
    activeTheme.layout.borderRadius === 'none'
      ? 'rounded-none'
      : activeTheme.layout.borderRadius === 'sm'
        ? 'rounded-md'
        : activeTheme.layout.borderRadius === 'md'
          ? 'rounded-lg'
          : activeTheme.layout.borderRadius === 'xl'
            ? 'rounded-3xl'
            : 'rounded-2xl';
  const shadowClass =
    activeTheme.layout.shadow === 'none'
      ? 'shadow-none'
      : activeTheme.layout.shadow === 'md'
        ? 'shadow-md'
        : activeTheme.layout.shadow === 'lg'
          ? 'shadow-xl'
          : 'shadow-sm';
  const btnShapeClass =
    activeTheme.layout.buttonShape === 'square'
      ? 'rounded-none'
      : activeTheme.layout.buttonShape === 'pill'
        ? 'rounded-full'
        : 'rounded-lg';

  const wrapperBgStyle: React.CSSProperties =
    activeTheme.background.type === 'gradient'
      ? {
          backgroundImage: `linear-gradient(${activeTheme.background.gradientAngle ?? 135}deg, ${
            activeTheme.background.gradientFrom ?? activeTheme.colors.background
          }, ${activeTheme.background.gradientTo ?? '#E2E8F0'})`,
        }
      : activeTheme.background.type === 'image' && activeTheme.background.imageUrl
        ? {
            backgroundColor: activeTheme.colors.background,
            backgroundImage: `url(${activeTheme.background.imageUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }
        : { backgroundColor: activeTheme.colors.background };

  if (submitted) {
    return (
      <div style={wrapperBgStyle} className="rounded-2xl p-4 sm:p-6">
        <div
          style={{
            backgroundColor: activeTheme.colors.surface,
            borderColor: activeTheme.colors.border,
            color: activeTheme.colors.text,
            fontFamily: fontFamilyCss(activeTheme.typography.fontFamily),
          }}
          className={`mx-auto max-w-2xl ${radiusClass} border p-8 text-center ${shadowClass} space-y-4`}
        >
          <CheckCircle2 className="mx-auto h-12 w-12" style={{ color: activeTheme.colors.success }} />
          <h2 className="text-2xl font-bold">
            {confirmationResult?.title ||
              activeTheme.branding.successTitle ||
              settings.confirmationTitle ||
              'Thank you!'}
          </h2>
          <p className="text-sm" style={{ color: activeTheme.colors.mutedText }}>
            {confirmationResult?.message ||
              activeTheme.branding.successMessage ||
              settings.confirmationMessage ||
              'Your form responses have been validated.'}
          </p>
          {confirmationResult?.referenceCode && (
            <div className="inline-block rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-mono text-slate-700">
              Reference: {confirmationResult.referenceCode}
            </div>
          )}
          {confirmationResult?.nextStepsText && (
            <p className="text-xs text-slate-600">{confirmationResult.nextStepsText}</p>
          )}
          {isPreview && (
            <button
              type="button"
              onClick={() => {
                setSubmitted(false);
                setCurrentPageIdx(0);
              }}
              className={`${btnShapeClass} border px-4 py-2 text-xs font-medium`}
              style={{ borderColor: activeTheme.colors.border, color: activeTheme.colors.text }}
            >
              Reset Preview
            </button>
          )}
        </div>
      </div>
    );
  }

  const showProgress = settings.showProgressBar !== false && pages.length > 1;
  const progressPct = Math.round(((safeIdx + 1) / pages.length) * 100);

  return (
    <div style={wrapperBgStyle} className="rounded-2xl p-3 sm:p-6">
      <form
        onSubmit={handleSubmit}
        style={{
          backgroundColor: activeTheme.colors.surface,
          borderColor: activeTheme.colors.border,
          borderWidth: `${activeTheme.layout.borderThickness}px`,
          color: activeTheme.colors.text,
          fontFamily: fontFamilyCss(activeTheme.typography.fontFamily),
        }}
        className={`${activeTheme.layout.alignment === 'left' ? '' : 'mx-auto'} ${maxWidthClass} ${radiusClass} border p-6 sm:p-8 ${shadowClass} space-y-6`}
      >
        {activeTheme.branding.headerImageUrl && (
          <img
            src={activeTheme.branding.headerImageUrl}
            alt={`${title} header`}
            className="w-full max-h-48 object-cover rounded-xl"
          />
        )}

        <div className="border-b pb-4 space-y-2" style={{ borderColor: activeTheme.colors.border }}>
          {activeTheme.branding.logoUrl && (
            <img
              src={activeTheme.branding.logoUrl}
              alt={`${organizationName ?? title} logo`}
              className="h-10 w-auto object-contain"
            />
          )}
          {organizationName && (
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: activeTheme.colors.primary }}>
              {organizationName}
            </div>
          )}
          {activeTheme.branding.showTitle !== false && (
            <h1 className="text-2xl font-bold">{title || 'Untitled Form'}</h1>
          )}
          {activeTheme.branding.showDescription !== false && description && (
            <p className="text-sm" style={{ color: activeTheme.colors.mutedText }}>
              {description}
            </p>
          )}
        </div>

      {showProgress && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>
              {settings.showPageNumbers !== false
                ? `Page ${safeIdx + 1} of ${pages.length}: ${activePage.title}`
                : activePage.title}
            </span>
            <span>{progressPct}%</span>
          </div>
          {settings.progressStyle === 'STEPS' ? (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {pages.map((pg, idx) => (
                <div
                  key={pg.sectionKey}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${
                    idx === safeIdx
                      ? 'bg-blue-600 text-white'
                      : idx < safeIdx
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <span>{idx + 1}.</span>
                  <span>{pg.title || `Page ${idx + 1}`}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {logicState.conditionalMessages.length > 0 && (
        <div className="space-y-2">
          {logicState.conditionalMessages.map((m) => (
            <div
              key={m.ruleKey}
              className="rounded-lg border px-4 py-2.5 text-sm"
              style={{
                borderColor: activeTheme.colors.primary,
                backgroundColor: `${activeTheme.colors.primary}12`,
                color: activeTheme.colors.text,
              }}
            >
              {m.text}
            </div>
          ))}
        </div>
      )}

      <div className={spacingClass}>
        {pageSections.map((sec) => {
          if (logicState.sectionVisibility[sec.sectionKey] === false) return null;
          const secFields = sectionFieldsMap.get(sec.sectionKey) ?? [];
          if (sec.sectionType === 'PAGE' && secFields.length === 0 && pageSections.length > 1) {
            return null;
          }
          const cols = sec.layout?.columns ?? (settings.layoutMode === 'TWO_COLUMN' ? 2 : 1);
          const isCollapsed = Boolean(collapsed[sec.sectionKey]);
          const isCollapsible = Boolean(sec.layout?.collapsible && sec.sectionType === 'SECTION');

          return (
            <div
              key={sec.sectionKey}
              className={
                sec.sectionType === 'SECTION'
                  ? 'rounded-xl border border-slate-200 bg-slate-50/40 p-4 sm:p-5 space-y-4'
                  : 'space-y-4'
              }
            >
              {(sec.sectionType === 'SECTION' || sec.description) && (
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {sec.sectionType === 'SECTION' && (
                      <h2 className="text-base font-semibold text-slate-900">{sec.title}</h2>
                    )}
                    {sec.description && (
                      <p className="text-xs text-slate-600 mt-0.5">{sec.description}</p>
                    )}
                  </div>
                  {isCollapsible && (
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsed((prev) => ({ ...prev, [sec.sectionKey]: !prev[sec.sectionKey] }))
                      }
                      className="rounded p-1 text-slate-500 hover:bg-slate-100"
                      aria-label={isCollapsed ? `Expand ${sec.title}` : `Collapse ${sec.title}`}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>
              )}

              {sec.layout?.showDivider && <hr className="border-slate-200" />}

              {!isCollapsed && (
                <div
                  className={
                    cols === 2 ? 'grid grid-cols-1 md:grid-cols-2 gap-4' : 'grid grid-cols-1 gap-4'
                  }
                >
                  {secFields.map((fld) => {
                    if (!logicState.fieldVisibility[fld.fieldKey]) return null;
                    const effReq = Boolean(logicState.fieldRequired[fld.fieldKey]);
                    const width = fld.validation?.width ?? 'full';
                    const colSpanClass =
                      cols === 2 && (width === 'half' || width === 'third')
                        ? 'md:col-span-1'
                        : cols === 2
                          ? 'md:col-span-2'
                          : 'col-span-1';
                    const err = errors[fld.fieldKey];

                    return (
                      <div key={fld.fieldKey} className={`${colSpanClass} space-y-1.5`}>
                        {fld.fieldType === 'HEADING' ? (
                          <h3 className="text-lg font-semibold text-slate-900 pt-1">{fld.label}</h3>
                        ) : fld.fieldType === 'DESCRIPTION' ? (
                          <p className="text-sm text-slate-600">{fld.validation?.helpText || fld.label}</p>
                        ) : fld.fieldType === 'DIVIDER' ? (
                          <hr className="border-slate-200 my-2" />
                        ) : fld.fieldType === 'SPACER' ? (
                          <div style={{ height: `${fld.validation?.spacerHeightPx ?? 24}px` }} />
                        ) : (
                          <>
                            <label
                              htmlFor={`fld-${fld.fieldKey}`}
                              className="block text-sm font-medium text-slate-800"
                            >
                              {fld.label}{' '}
                              {effReq && <span className="text-rose-600" aria-hidden="true">*</span>}
                            </label>
                            {renderInteractiveInput(
                              fld,
                              values[fld.fieldKey],
                              (v) => setValue(fld.fieldKey, v),
                              Boolean(err)
                            )}
                            {fld.validation?.helpText && (
                              <p id={`help-${fld.fieldKey}`} className="text-xs text-slate-500">
                                {fld.validation.helpText}
                              </p>
                            )}
                            {err && (
                              <p
                                id={`err-${fld.fieldKey}`}
                                role="alert"
                                className="inline-flex items-center gap-1 text-xs text-rose-600"
                              >
                                <AlertCircle className="w-3.5 h-3.5" /> {err}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {submitError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {submitError}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        {safeIdx > 0 ? (
          <button
            type="button"
            onClick={handlePrev}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {settings.prevButtonLabel || 'Previous'}
          </button>
        ) : (
          <div />
        )}

        {safeIdx < pages.length - 1 ? (
          <button
            type="button"
            onClick={handleNext}
            style={{
              backgroundColor: activeTheme.colors.buttonBg,
              color: activeTheme.colors.buttonText,
            }}
            className={`${btnShapeClass} px-5 py-2 text-sm font-semibold transition hover:opacity-90`}
          >
            {settings.nextButtonLabel || 'Next'}
          </button>
        ) : (
          <button
            type="submit"
            disabled={submitting}
            style={{
              backgroundColor: activeTheme.colors.buttonBg,
              color: activeTheme.colors.buttonText,
            }}
            className={`${btnShapeClass} px-5 py-2 text-sm font-semibold transition hover:opacity-90 disabled:opacity-50`}
          >
            {submitting ? 'Submitting...' : settings.submitButtonLabel || 'Submit'}
          </button>
        )}
      </div>

      {(activeTheme.branding.footerText || activeTheme.branding.showPoweredBy !== false) && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
          style={{ borderColor: activeTheme.colors.border, color: activeTheme.colors.mutedText }}
        >
          <span>{activeTheme.branding.footerText ?? ''}</span>
          {activeTheme.branding.showPoweredBy !== false && (
            <span className="ml-auto font-medium">Powered by AIScripto</span>
          )}
        </div>
      )}
    </form>
    </div>
  );
}

function renderInteractiveInput(
  field: BuilderField,
  value: unknown,
  onChange: (val: unknown) => void,
  hasError = false
) {
  const cfg = field.validation ?? {};
  const disabled = Boolean(cfg.disabled);
  const readOnly = Boolean(cfg.readOnly);
  const inputId = `fld-${field.fieldKey}`;
  const baseClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-100';

  switch (field.fieldType) {
    case 'LONG_TEXT':
      return (
        <textarea
          id={inputId}
          aria-invalid={hasError}
          rows={3}
          disabled={disabled}
          readOnly={readOnly}
          placeholder={cfg.placeholder || ''}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
    case 'DROPDOWN':
    case 'SEARCHABLE_DROPDOWN':
      return (
        <select
          id={inputId}
          aria-invalid={hasError}
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        >
          <option value="">{cfg.placeholder || 'Select an option...'}</option>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'SINGLE_CHOICE':
      return (
        <div className="space-y-1.5">
          {(field.options ?? []).map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="radio"
                name={field.fieldKey}
                disabled={disabled}
                checked={value === o.value}
                onChange={() => onChange(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
      );
    case 'MULTIPLE_CHOICE':
    case 'MULTI_SELECT': {
      const selected = Array.isArray(value) ? value.map(String) : [];
      return (
        <div className="space-y-1.5">
          {(field.options ?? []).map((o) => {
            const checked = selected.includes(o.value);
            return (
              <label key={o.value} className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={checked}
                  onChange={(e) => {
                    if (e.target.checked) onChange([...selected, o.value]);
                    else onChange(selected.filter((s) => s !== o.value));
                  }}
                />
                {o.label}
              </label>
            );
          })}
        </div>
      );
    }
    case 'CHECKBOX':
    case 'YES_NO':
      return (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            disabled={disabled}
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
          />
          {field.fieldType === 'YES_NO' ? 'Yes' : cfg.placeholder || 'Confirm'}
        </label>
      );
    case 'NUMBER':
    case 'CURRENCY':
    case 'RATING':
    case 'SCALE':
      return (
        <input
          type="number"
          disabled={disabled}
          readOnly={readOnly}
          min={cfg.min ?? cfg.scaleMin}
          max={cfg.max ?? cfg.scaleMax}
          step={cfg.step ?? 'any'}
          placeholder={cfg.placeholder || ''}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
    case 'DATE':
      return (
        <input
          type="date"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
    case 'TIME':
      return (
        <input
          type="time"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
    case 'DATETIME':
      return (
        <input
          type="datetime-local"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
    case 'DATE_RANGE': {
      const range = (typeof value === 'object' && value !== null ? value : {}) as {
        start?: string;
        end?: string;
      };
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="date"
            disabled={disabled}
            value={range.start ?? ''}
            onChange={(e) => onChange({ ...range, start: e.target.value })}
            className={baseClass}
          />
          <input
            type="date"
            disabled={disabled}
            value={range.end ?? ''}
            onChange={(e) => onChange({ ...range, end: e.target.value })}
            className={baseClass}
          />
        </div>
      );
    }
    default:
      return (
        <input
          type={
            field.fieldType === 'EMAIL'
              ? 'email'
              : field.fieldType === 'WEBSITE'
                ? 'url'
                : field.fieldType === 'PHONE'
                  ? 'tel'
                  : 'text'
          }
          disabled={disabled}
          readOnly={readOnly}
          placeholder={cfg.placeholder || ''}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          className={baseClass}
        />
      );
  }
}
