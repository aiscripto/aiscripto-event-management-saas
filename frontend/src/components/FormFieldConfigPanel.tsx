'use client';

import React from 'react';
import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import {
  getRegistryItem,
  sanitizeFieldKey,
  type BuilderField,
  type BuilderFieldValidation,
} from '@/lib/form-registry';

interface SectionOption {
  readonly sectionKey: string;
  readonly title: string;
  readonly sectionType: string;
}

export function FormFieldConfigPanel({
  field,
  sections,
  onUpdate,
  onDone,
}: {
  readonly field: BuilderField;
  readonly sections: readonly SectionOption[];
  readonly onUpdate: (patch: Partial<BuilderField>) => void;
  readonly onDone: () => void;
}) {
  const reg = getRegistryItem(field.fieldType);
  const cfg = field.validation ?? {};

  function updateValidation(patch: Partial<BuilderFieldValidation>) {
    onUpdate({ validation: { ...cfg, ...patch } });
  }

  function moveOption(idx: number, dir: -1 | 1) {
    if (!field.options) return;
    const target = idx + dir;
    if (target < 0 || target >= field.options.length) return;
    const next = [...field.options];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item!);
    onUpdate({ options: next });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Field Configuration</h2>
          <p className="text-[11px] text-slate-500">{reg?.label ?? field.fieldType}</p>
        </div>
        <button type="button" onClick={onDone} className="text-xs font-medium text-blue-600 hover:underline">
          Done
        </button>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Label</label>
        <input
          type="text"
          value={field.label}
          onChange={(e) => onUpdate({ label: e.target.value })}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Internal Field Key</label>
        <input
          type="text"
          value={field.fieldKey}
          onChange={(e) => onUpdate({ fieldKey: sanitizeFieldKey(e.target.value) })}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Help Text / Description</label>
        <input
          type="text"
          value={cfg.helpText ?? ''}
          onChange={(e) => updateValidation({ helpText: e.target.value || undefined })}
          className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
        />
      </div>

      {!reg?.isLayout && (
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Placeholder</label>
          <input
            type="text"
            value={cfg.placeholder ?? ''}
            onChange={(e) => updateValidation({ placeholder: e.target.value || undefined })}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">Section / Page</label>
        <select
          value={field.sectionKey ?? ''}
          onChange={(e) => onUpdate({ sectionKey: e.target.value || null })}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
        >
          {sections.map((s) => (
            <option key={s.sectionKey} value={s.sectionKey}>
              {s.title} ({s.sectionType})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Width</label>
          <select
            value={cfg.width ?? 'full'}
            onChange={(e) => updateValidation({ width: e.target.value as 'full' | 'half' | 'third' })}
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="full">Full (100%)</option>
            <option value="half">Half (50%)</option>
            <option value="third">Third (33%)</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">PII Class</label>
          <select
            value={field.piiClassification}
            onChange={(e) =>
              onUpdate({ piiClassification: e.target.value as BuilderField['piiClassification'] })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="NONE">None</option>
            <option value="LOW">Low</option>
            <option value="PII">PII</option>
            <option value="SENSITIVE_PII">Sensitive PII</option>
          </select>
        </div>
      </div>

      {!reg?.isLayout && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={field.isRequired}
              onChange={(e) => onUpdate({ isRequired: e.target.checked })}
              className="rounded border-slate-300"
            />
            Required field
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(cfg.readOnly)}
              onChange={(e) => updateValidation({ readOnly: e.target.checked })}
              className="rounded border-slate-300"
            />
            Read-only
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(cfg.disabled)}
              onChange={(e) => updateValidation({ disabled: e.target.checked })}
              className="rounded border-slate-300"
            />
            Disabled
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={field.isHiddenDefault}
              onChange={(e) => onUpdate({ isHiddenDefault: e.target.checked })}
              className="rounded border-slate-300"
            />
            Hidden by default
          </label>
        </div>
      )}

      {reg?.supportsText && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Min Length</label>
            <input
              type="number"
              min={0}
              value={cfg.minLength ?? ''}
              onChange={(e) =>
                updateValidation({ minLength: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Length</label>
            <input
              type="number"
              min={1}
              value={cfg.maxLength ?? ''}
              onChange={(e) =>
                updateValidation({ maxLength: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        </div>
      )}

      {reg?.supportsNumeric && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Min Value</label>
            <input
              type="number"
              value={cfg.min ?? ''}
              onChange={(e) =>
                updateValidation({ min: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Value</label>
            <input
              type="number"
              value={cfg.max ?? ''}
              onChange={(e) =>
                updateValidation({ max: e.target.value ? Number(e.target.value) : undefined })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          {field.fieldType === 'CURRENCY' && (
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Currency Code</label>
              <input
                type="text"
                maxLength={3}
                value={cfg.currencyCode ?? 'USD'}
                onChange={(e) => updateValidation({ currencyCode: e.target.value.toUpperCase() })}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs uppercase"
              />
            </div>
          )}
        </div>
      )}

      {reg?.supportsScale && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Scale Min</label>
            <input
              type="number"
              min={0}
              max={10}
              value={cfg.scaleMin ?? 1}
              onChange={(e) => updateValidation({ scaleMin: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Scale Max</label>
            <input
              type="number"
              min={2}
              max={20}
              value={cfg.scaleMax ?? 5}
              onChange={(e) => updateValidation({ scaleMax: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        </div>
      )}

      {reg?.supportsUpload && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Size (MB)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={cfg.maxFileSizeMb ?? 10}
              onChange={(e) => updateValidation({ maxFileSizeMb: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Max Files</label>
            <input
              type="number"
              min={1}
              max={20}
              value={cfg.maxFiles ?? 1}
              onChange={(e) => updateValidation({ maxFiles: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        </div>
      )}

      {reg?.supportsCalculation && (
        <div className="border-t border-slate-100 pt-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">Formula Expression</label>
          <input
            type="text"
            value={cfg.formulaExpression ?? ''}
            onChange={(e) => updateValidation({ formulaExpression: e.target.value })}
            placeholder="e.g., quantity * unit_price"
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
          />
        </div>
      )}

      {reg?.supportsMatrix && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Matrix Rows (comma-separated)
            </label>
            <input
              type="text"
              value={(cfg.matrixRows ?? ['Quality', 'Support']).join(', ')}
              onChange={(e) =>
                updateValidation({
                  matrixRows: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Matrix Columns (comma-separated)
            </label>
            <input
              type="text"
              value={(cfg.matrixColumns ?? ['Poor', 'Fair', 'Good']).join(', ')}
              onChange={(e) =>
                updateValidation({
                  matrixColumns: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        </div>
      )}

      {field.fieldType === 'SPACER' && (
        <div className="border-t border-slate-100 pt-3">
          <label className="block text-xs font-medium text-slate-700 mb-1">Height (px)</label>
          <input
            type="number"
            min={8}
            max={200}
            value={cfg.spacerHeightPx ?? 24}
            onChange={(e) => updateValidation({ spacerHeightPx: Number(e.target.value) })}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
          />
        </div>
      )}

      {field.options && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">Choice Options</span>
            <button
              type="button"
              onClick={() =>
                onUpdate({
                  options: [
                    ...(field.options ?? []),
                    {
                      value: `option_${(field.options?.length ?? 0) + 1}`,
                      label: `Option ${(field.options?.length ?? 0) + 1}`,
                    },
                  ],
                })
              }
              className="text-xs font-medium text-blue-600 hover:underline"
            >
              + Add Option
            </button>
          </div>
          {field.options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-1">
              <input
                type="text"
                value={opt.label}
                onChange={(e) =>
                  onUpdate({
                    options: (field.options ?? []).map((o, i) =>
                      i === idx ? { ...o, label: e.target.value } : o
                    ),
                  })
                }
                className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs min-w-0"
              />
              <button
                type="button"
                aria-label="Move option up"
                onClick={() => moveOption(idx, -1)}
                className="p-1 text-slate-500 hover:bg-slate-100 rounded"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label="Move option down"
                onClick={() => moveOption(idx, 1)}
                className="p-1 text-slate-500 hover:bg-slate-100 rounded"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                aria-label="Delete option"
                onClick={() =>
                  onUpdate({
                    options: (field.options ?? []).filter((_, i) => i !== idx),
                  })
                }
                className="text-rose-600 p-1 rounded hover:bg-rose-50"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
            <input
              type="checkbox"
              checked={Boolean(cfg.allowOther)}
              onChange={(e) => updateValidation({ allowOther: e.target.checked })}
              className="rounded border-slate-300"
            />
            Include &ldquo;Other&rdquo; option
          </label>
        </div>
      )}
    </div>
  );
}
