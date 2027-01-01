'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, AlertCircle } from 'lucide-react';
import type { BuilderField } from '@/lib/form-registry';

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
  readonly settings?: FormLayoutSettings;
  readonly isPreview?: boolean;
}

const LAYOUT_TYPES = new Set(['HEADING', 'DESCRIPTION', 'DIVIDER', 'SPACER', 'PAGE_BREAK']);

function validateFieldClient(field: BuilderField, raw: unknown): string | null {
  if (LAYOUT_TYPES.has(field.fieldType) || field.isHiddenDefault) return null;

  const isEmpty =
    raw === undefined ||
    raw === null ||
    raw === '' ||
    (Array.isArray(raw) && raw.length === 0);

  if (isEmpty) {
    return field.isRequired ? `${field.label} is required.` : null;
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
  settings = {},
  isPreview = false,
}: PublicFormRendererProps) {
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
      const secFields = sectionFieldsMap.get(sec.sectionKey) ?? [];
      for (const fld of secFields) {
        const err = validateFieldClient(fld, values[fld.fieldKey]);
        if (err) nextErrors[fld.fieldKey] = err;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleNext() {
    if (!validateCurrentPage()) return;
    const targetKey = activePage.layout?.nextPageKey;
    if (targetKey) {
      const targetIdx = pages.findIndex((p) => p.sectionKey === targetKey);
      if (targetIdx >= 0) {
        setCurrentPageIdx(targetIdx);
        return;
      }
    }
    if (safeIdx < pages.length - 1) {
      setCurrentPageIdx(safeIdx + 1);
    }
  }

  function handlePrev() {
    if (safeIdx > 0) setCurrentPageIdx(safeIdx - 1);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validateCurrentPage()) return;
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm space-y-4">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="text-2xl font-bold text-slate-900">
          {settings.confirmationTitle || 'Thank you!'}
        </h2>
        <p className="text-sm text-slate-600">
          {settings.confirmationMessage || 'Your form responses have been validated.'}
        </p>
        {isPreview && (
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setCurrentPageIdx(0);
            }}
            className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Preview
          </button>
        )}
      </div>
    );
  }

  const showProgress = settings.showProgressBar !== false && pages.length > 1;
  const progressPct = Math.round(((safeIdx + 1) / pages.length) * 100);

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="border-b border-slate-100 pb-4 space-y-1">
        {organizationName && (
          <div className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            {organizationName}
          </div>
        )}
        <h1 className="text-2xl font-bold text-slate-900">{title || 'Untitled Form'}</h1>
        {description && <p className="text-sm text-slate-600">{description}</p>}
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

      <div className={spacingClass}>
        {pageSections.map((sec) => {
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
                    if (fld.isHiddenDefault) return null;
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
                            <label className="block text-sm font-medium text-slate-800">
                              {fld.label}{' '}
                              {fld.isRequired && <span className="text-rose-600">*</span>}
                            </label>
                            {renderInteractiveInput(fld, values[fld.fieldKey], (v) =>
                              setValue(fld.fieldKey, v)
                            )}
                            {fld.validation?.helpText && (
                              <p className="text-xs text-slate-500">{fld.validation.helpText}</p>
                            )}
                            {err && (
                              <p className="inline-flex items-center gap-1 text-xs text-rose-600">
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
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {settings.nextButtonLabel || 'Next'}
          </button>
        ) : (
          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {settings.submitButtonLabel || 'Submit'}
          </button>
        )}
      </div>
    </form>
  );
}

function renderInteractiveInput(
  field: BuilderField,
  value: unknown,
  onChange: (val: unknown) => void
) {
  const cfg = field.validation ?? {};
  const disabled = Boolean(cfg.disabled);
  const readOnly = Boolean(cfg.readOnly);
  const baseClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none disabled:bg-slate-100';

  switch (field.fieldType) {
    case 'LONG_TEXT':
      return (
        <textarea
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
