'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GitBranch, Plus, Save, Trash2 } from 'lucide-react';
import type { BuilderField } from '@/lib/form-registry';
import {
  ACTION_LABELS,
  getCompatibleOperators,
  OPERATOR_LABELS,
  type FormLogicRule,
  type LogicActionType,
  type LogicLeafCondition,
  type LogicOperator,
} from '@/lib/form-logic';

interface SectionRef {
  readonly sectionKey: string;
  readonly title: string;
  readonly sectionType: string;
}

interface FormRuleEditorPanelProps {
  readonly rules: readonly FormLogicRule[];
  readonly fields: readonly BuilderField[];
  readonly sections: readonly SectionRef[];
  readonly onChangeRules: (next: FormLogicRule[]) => void;
  readonly onSaveRules: () => Promise<void>;
  readonly saving: boolean;
  readonly saveError: string | null;
  readonly warnings: readonly string[];
  readonly onClose: () => void;
}

export function FormRuleEditorPanel({
  rules,
  fields,
  sections,
  onChangeRules,
  onSaveRules,
  saving,
  saveError,
  warnings,
  onClose,
}: FormRuleEditorPanelProps) {
  const [expandedRuleKey, setExpandedRuleKey] = useState<string | null>(rules[0]?.ruleKey ?? null);

  const inputFields = fields.filter(
    (f) => !['HEADING', 'DESCRIPTION', 'DIVIDER', 'SPACER', 'PAGE_BREAK'].includes(f.fieldType)
  );
  const pages = sections.filter((s) => s.sectionType === 'PAGE');
  const childSections = sections.filter((s) => s.sectionType === 'SECTION');

  function addRule() {
    const firstField = inputFields[0];
    if (!firstField) return;
    const ruleKey = `rule_${Date.now().toString(36)}`;
    const next: FormLogicRule = {
      ruleKey,
      ruleType: 'SHOW_FIELD',
      priority: rules.length,
      isEnabled: true,
      conditionAst: {
        kind: 'GROUP',
        combinator: 'AND',
        items: [
          {
            kind: 'CONDITION',
            fieldKey: firstField.fieldKey,
            operator: getCompatibleOperators(firstField.fieldType)[0] ?? 'EQUALS',
            value: '',
          },
        ],
      },
      action: {
        type: 'SHOW_FIELD',
        targetFieldKey: inputFields[1]?.fieldKey ?? firstField.fieldKey,
      },
    };
    onChangeRules([...rules, next]);
    setExpandedRuleKey(ruleKey);
  }

  function moveRule(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= rules.length) return;
    const next = [...rules];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item!);
    onChangeRules(next.map((r, i) => ({ ...r, priority: i })));
  }

  function updateRule(ruleKey: string, patch: Partial<FormLogicRule>) {
    onChangeRules(rules.map((r) => (r.ruleKey === ruleKey ? { ...r, ...patch } : r)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5">
          <GitBranch className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Conditional Logic</h2>
        </div>
        <button type="button" onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800">
          Done
        </button>
      </div>

      {saveError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
          {saveError}
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 space-y-1">
          {warnings.map((w, i) => (
            <div key={i}>• {w}</div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={inputFields.length === 0}
          onClick={addRule}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" /> Add Rule
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSaveRules()}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Rules'}
        </button>
      </div>

      {rules.length === 0 ? (
        <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
          No conditional rules yet. Click &quot;Add Rule&quot; to show/hide fields, require inputs, or branch pages.
        </p>
      ) : (
        <div className="space-y-2.5">
          {rules.map((rule, idx) => {
            const isOpen = expandedRuleKey === rule.ruleKey;
            const leafItems = rule.conditionAst.items.filter(
              (i): i is LogicLeafCondition => i.kind === 'CONDITION'
            );
            return (
              <div key={rule.ruleKey} className="rounded-lg border border-slate-200 bg-slate-50/40 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setExpandedRuleKey(isOpen ? null : rule.ruleKey)}
                    className="text-left text-xs font-semibold text-slate-800 truncate flex-1"
                  >
                    #{idx + 1} · {ACTION_LABELS[rule.action.type]}
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRule(idx, -1)}
                    className="p-1 text-slate-500 hover:text-slate-800"
                    title="Move up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRule(idx, 1)}
                    className="p-1 text-slate-500 hover:text-slate-800"
                    title="Move down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeRules(rules.filter((r) => r.ruleKey !== rule.ruleKey))}
                    className="p-1 text-rose-600 hover:text-rose-800"
                    title="Delete rule"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-slate-200 pt-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-600">Match</span>
                      <select
                        value={rule.conditionAst.combinator}
                        onChange={(e) =>
                          updateRule(rule.ruleKey, {
                            conditionAst: {
                              ...rule.conditionAst,
                              combinator: e.target.value as 'AND' | 'OR',
                            },
                          })
                        }
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px]"
                      >
                        <option value="AND">ALL conditions (AND)</option>
                        <option value="OR">ANY condition (OR)</option>
                      </select>
                    </div>

                    {leafItems.map((cond, cIdx) => {
                      const srcField = inputFields.find((f) => f.fieldKey === cond.fieldKey) ?? inputFields[0];
                      const ops = getCompatibleOperators(srcField?.fieldType ?? 'SHORT_TEXT');
                      const needsVal = cond.operator !== 'IS_EMPTY' && cond.operator !== 'IS_NOT_EMPTY';
                      return (
                        <div key={cIdx} className="space-y-1 rounded border border-slate-200 bg-white p-2">
                          <select
                            value={cond.fieldKey}
                            onChange={(e) => {
                              const nextField = inputFields.find((f) => f.fieldKey === e.target.value);
                              const nextOp = getCompatibleOperators(nextField?.fieldType ?? 'SHORT_TEXT')[0] ?? 'EQUALS';
                              const nextItems = leafItems.map((it, i) =>
                                i === cIdx ? { ...it, fieldKey: e.target.value, operator: nextOp } : it
                              );
                              updateRule(rule.ruleKey, {
                                conditionAst: { ...rule.conditionAst, items: nextItems },
                              });
                            }}
                            className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          >
                            {inputFields.map((f) => (
                              <option key={f.fieldKey} value={f.fieldKey}>
                                {f.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex gap-1">
                            <select
                              value={cond.operator}
                              onChange={(e) => {
                                const nextItems = leafItems.map((it, i) =>
                                  i === cIdx ? { ...it, operator: e.target.value as LogicOperator } : it
                                );
                                updateRule(rule.ruleKey, {
                                  conditionAst: { ...rule.conditionAst, items: nextItems },
                                });
                              }}
                              className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              {ops.map((op) => (
                                <option key={op} value={op}>
                                  {OPERATOR_LABELS[op]}
                                </option>
                              ))}
                            </select>
                            {leafItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateRule(rule.ruleKey, {
                                    conditionAst: {
                                      ...rule.conditionAst,
                                      items: leafItems.filter((_, i) => i !== cIdx),
                                    },
                                  })
                                }
                                className="text-rose-600 px-1"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>

                          {needsVal && (
                            <input
                              type="text"
                              value={cond.value === null || cond.value === undefined ? '' : String(cond.value)}
                              onChange={(e) => {
                                const nextItems = leafItems.map((it, i) =>
                                  i === cIdx ? { ...it, value: e.target.value } : it
                                );
                                updateRule(rule.ruleKey, {
                                  conditionAst: { ...rule.conditionAst, items: nextItems },
                                });
                              }}
                              placeholder="Expected value..."
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        const f = inputFields[0];
                        if (!f) return;
                        updateRule(rule.ruleKey, {
                          conditionAst: {
                            ...rule.conditionAst,
                            items: [
                              ...leafItems,
                              {
                                kind: 'CONDITION',
                                fieldKey: f.fieldKey,
                                operator: getCompatibleOperators(f.fieldType)[0] ?? 'EQUALS',
                                value: '',
                              },
                            ],
                          },
                        });
                      }}
                      className="text-[11px] font-medium text-blue-600 hover:underline"
                    >
                      + Add Condition
                    </button>

                    <div className="border-t border-slate-200 pt-2 space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-600">Then Action</label>
                      <select
                        value={rule.action.type}
                        onChange={(e) =>
                          updateRule(rule.ruleKey, {
                            action: { type: e.target.value as LogicActionType },
                          })
                        }
                        className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                      >
                        {Object.entries(ACTION_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>

                      {['SHOW_FIELD', 'HIDE_FIELD', 'REQUIRE_FIELD', 'OPTIONAL_FIELD'].includes(rule.action.type) && (
                        <select
                          value={rule.action.targetFieldKey ?? ''}
                          onChange={(e) =>
                            updateRule(rule.ruleKey, {
                              action: { ...rule.action, targetFieldKey: e.target.value || null },
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="">Select target field...</option>
                          {fields.map((f) => (
                            <option key={f.fieldKey} value={f.fieldKey}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      )}

                      {['SHOW_SECTION', 'HIDE_SECTION'].includes(rule.action.type) && (
                        <select
                          value={rule.action.targetSectionKey ?? ''}
                          onChange={(e) =>
                            updateRule(rule.ruleKey, {
                              action: { ...rule.action, targetSectionKey: e.target.value || null },
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="">Select target section...</option>
                          {childSections.map((s) => (
                            <option key={s.sectionKey} value={s.sectionKey}>
                              {s.title}
                            </option>
                          ))}
                        </select>
                      )}

                      {['NAVIGATE_TO_PAGE', 'SKIP_PAGE'].includes(rule.action.type) && (
                        <select
                          value={rule.action.targetPageKey ?? ''}
                          onChange={(e) =>
                            updateRule(rule.ruleKey, {
                              action: { ...rule.action, targetPageKey: e.target.value || null },
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          <option value="">Select target page...</option>
                          {pages.map((p) => (
                            <option key={p.sectionKey} value={p.sectionKey}>
                              {p.title}
                            </option>
                          ))}
                        </select>
                      )}

                      {rule.action.type === 'DISPLAY_CONTENT' && (
                        <input
                          type="text"
                          value={rule.action.contentText ?? ''}
                          onChange={(e) =>
                            updateRule(rule.ruleKey, {
                              action: { ...rule.action, contentText: e.target.value },
                            })
                          }
                          placeholder="Conditional notice text..."
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
