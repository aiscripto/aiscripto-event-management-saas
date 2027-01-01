'use client';

import React from 'react';
import { Star, Upload } from 'lucide-react';
import type { BuilderField } from '@/lib/form-registry';

export function FormFieldPreview({ field }: { readonly field: BuilderField }) {
  const cfg = field.validation ?? {};
  const placeholder = cfg.placeholder ?? '';

  if (field.fieldType === 'HEADING') {
    return <h3 className="text-lg font-bold text-slate-900">{field.label}</h3>;
  }
  if (field.fieldType === 'DESCRIPTION') {
    return <p className="text-sm text-slate-600">{cfg.helpText || field.label}</p>;
  }
  if (field.fieldType === 'DIVIDER') {
    return <hr className="border-slate-200 my-2" />;
  }
  if (field.fieldType === 'SPACER') {
    return <div style={{ height: `${cfg.spacerHeightPx ?? 24}px` }} aria-hidden="true" />;
  }

  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-slate-800">
        {field.label}
        {field.isRequired && <span className="text-rose-600 ml-1">*</span>}
        {field.isHiddenDefault && (
          <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">
            Hidden
          </span>
        )}
      </label>

      {cfg.helpText && <p className="text-xs text-slate-500">{cfg.helpText}</p>}

      {field.fieldType === 'LONG_TEXT' && (
        <textarea
          disabled
          rows={3}
          placeholder={placeholder || 'Paragraph answer...'}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-sm"
        />
      )}

      {(field.fieldType === 'DROPDOWN' ||
        field.fieldType === 'SEARCHABLE_DROPDOWN' ||
        field.fieldType === 'MULTI_SELECT') && (
        <select disabled className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
          <option>{placeholder || 'Select an option...'}</option>
          {(field.options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}

      {(field.fieldType === 'SINGLE_CHOICE' || field.fieldType === 'MULTIPLE_CHOICE') && (
        <div className="space-y-1.5">
          {(field.options ?? []).map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input
                disabled
                type={field.fieldType === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'}
                className="border-slate-300"
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}

      {field.fieldType === 'CHECKBOX' && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input disabled type="checkbox" className="rounded border-slate-300" />
          <span>{placeholder || 'I agree'}</span>
        </label>
      )}

      {field.fieldType === 'YES_NO' && (
        <div className="flex gap-2">
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-700">
            Yes
          </span>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-medium text-slate-700">
            No
          </span>
        </div>
      )}

      {field.fieldType === 'RATING' && (
        <div className="flex gap-1.5 text-amber-400">
          {Array.from({ length: cfg.scaleMax ?? 5 }, (_, i) => (
            <Star key={i} className="w-5 h-5" />
          ))}
        </div>
      )}

      {field.fieldType === 'SCALE' && (
        <div className="flex items-center gap-2">
          {cfg.scaleMinLabel && <span className="text-xs text-slate-500">{cfg.scaleMinLabel}</span>}
          <div className="flex gap-1">
            {Array.from(
              { length: (cfg.scaleMax ?? 5) - (cfg.scaleMin ?? 1) + 1 },
              (_, i) => (cfg.scaleMin ?? 1) + i
            ).map((n) => (
              <span
                key={n}
                className="h-8 w-8 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-center text-xs font-medium text-slate-700"
              >
                {n}
              </span>
            ))}
          </div>
          {cfg.scaleMaxLabel && <span className="text-xs text-slate-500">{cfg.scaleMaxLabel}</span>}
        </div>
      )}

      {(field.fieldType === 'FILE_UPLOAD' || field.fieldType === 'IMAGE_UPLOAD') && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
          <Upload className="w-4 h-4 mx-auto mb-1 text-slate-400" />
          Drop {field.fieldType === 'IMAGE_UPLOAD' ? 'images' : 'files'} here (max {cfg.maxFileSizeMb ?? 10} MB)
        </div>
      )}

      {field.fieldType === 'SIGNATURE' && (
        <div className="h-20 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400">
          Signature pad area
        </div>
      )}

      {field.fieldType === 'MATRIX' && (
        <div className="overflow-x-auto">
          <table className="w-full border border-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-2 text-left" />
                {(cfg.matrixColumns ?? ['Poor', 'Fair', 'Good']).map((col) => (
                  <th key={col} className="p-2 text-center font-medium text-slate-700">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(cfg.matrixRows ?? ['Row 1', 'Row 2']).map((row) => (
                <tr key={row} className="border-t border-slate-200">
                  <td className="p-2 font-medium text-slate-700">{row}</td>
                  {(cfg.matrixColumns ?? ['Poor', 'Fair', 'Good']).map((col) => (
                    <td key={col} className="p-2 text-center">
                      <input disabled type={cfg.matrixInputType === 'CHECKBOX' ? 'checkbox' : 'radio'} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {field.fieldType === 'ADDRESS' && (
        <div className="grid grid-cols-2 gap-2">
          <input disabled placeholder="Street Address" className="col-span-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs" />
          <input disabled placeholder="City" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs" />
          <input disabled placeholder="Postal Code" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs" />
        </div>
      )}

      {field.fieldType === 'DATE_RANGE' && (
        <div className="grid grid-cols-2 gap-2">
          <input disabled type="date" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs" />
          <input disabled type="date" className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs" />
        </div>
      )}

      {field.fieldType === 'CALCULATION' && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono text-slate-600">
          = {cfg.formulaExpression || '0'}
        </div>
      )}

      {![
        'LONG_TEXT',
        'DROPDOWN',
        'SEARCHABLE_DROPDOWN',
        'MULTI_SELECT',
        'SINGLE_CHOICE',
        'MULTIPLE_CHOICE',
        'CHECKBOX',
        'YES_NO',
        'RATING',
        'SCALE',
        'FILE_UPLOAD',
        'IMAGE_UPLOAD',
        'SIGNATURE',
        'MATRIX',
        'ADDRESS',
        'DATE_RANGE',
        'CALCULATION',
      ].includes(field.fieldType) && (
        <div className="flex items-center">
          {field.fieldType === 'CURRENCY' && (
            <span className="rounded-l-lg border border-r-0 border-slate-200 bg-slate-100 px-2.5 py-2 text-xs font-medium text-slate-600">
              {cfg.currencyCode ?? 'USD'}
            </span>
          )}
          <input
            disabled
            type="text"
            placeholder={placeholder || `[${field.fieldType}]`}
            className={`w-full border border-slate-200 bg-slate-50 px-3 py-2 text-sm ${
              field.fieldType === 'CURRENCY' ? 'rounded-r-lg' : 'rounded-lg'
            }`}
          />
        </div>
      )}
    </div>
  );
}
