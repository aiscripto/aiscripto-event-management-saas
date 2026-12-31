'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from 'lucide-react';
import { FieldType, FormField, FormSubmission } from '../types';

interface FormBuilderViewProps {
  fields: FormField[];
  submissions: FormSubmission[];
  onUpdateFields: (fields: FormField[]) => void;
  onAddSubmission: (submission: FormSubmission) => void;
}

export const FormBuilderView: React.FC<FormBuilderViewProps> = ({
  fields,
  submissions,
  onUpdateFields,
  onAddSubmission,
}) => {
  const [activeTab, setActiveTab] = useState<'studio' | 'submissions'>('studio');
  const [newLabel, setNewLabel] = useState('');
  const [newType, setNewType] = useState<FieldType>('text');

  // Live form renderer input values
  const [values, setValues] = useState<Record<string, string | boolean>>({
    'f-name': '',
    'f-email': '',
    'f-track': 'Executive All-Access ($1,290)',
    'f-dietary': '',
    'f-waiver': false,
  });
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const field: FormField = {
      id: `f-${Date.now()}`,
      label: newLabel.trim(),
      type: newType,
      required: false,
      placeholder: `Enter ${newLabel.trim().toLowerCase()}`,
      options: newType === 'select' ? ['Option A', 'Option B', 'Option C'] : undefined,
    };
    onUpdateFields([...fields, field]);
    setNewLabel('');
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const next = [...fields];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onUpdateFields(next);
  };

  const handleToggleRequired = (id: string) => {
    onUpdateFields(
      fields.map((f) => (f.id === id ? { ...f, required: !f.required } : f))
    );
  };

  const handleRemoveField = (id: string) => {
    onUpdateFields(fields.filter((f) => f.id !== id));
  };

  const isFieldVisible = (field: FormField) => {
    if (!field.conditionalOn) return true;
    return values[field.conditionalOn.fieldId] === field.conditionalOn.equalsValue;
  };

  const selectedTrack = String(values['f-track'] ?? '');
  const calculatedFee = selectedTrack.includes('1,290')
    ? 1290
    : selectedTrack.includes('690')
    ? 690
    : 149;

  const handleLiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = String(values['f-name'] || 'Anonymous Registrant').trim();
    const email = String(values['f-email'] || 'attendee@company.com').trim();
    const dietary = String(values['f-dietary'] || 'None').trim();
    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const submission: FormSubmission = {
      id: `SUB-${Math.floor(9042 + Math.random() * 900)}`,
      submittedAt: timestamp,
      respondentName: name,
      respondentEmail: email,
      attendanceType: selectedTrack || 'Standard Conference Pass ($690)',
      dietaryNotes: dietary || 'None',
      status: calculatedFee >= 1000 ? 'Pending Review' : 'Synced to CRM',
      calculatedFee,
    };

    onAddSubmission(submission);
    setSubmitBanner(
      `Submission ${submission.id} recorded and routed (${submission.status}).`
    );
    setValues((prev) => ({
      ...prev,
      'f-name': '',
      'f-email': '',
      'f-dietary': '',
      'f-waiver': false,
    }));
    setTimeout(() => setSubmitBanner(null), 5000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pillar 02 <span aria-hidden="true">·</span> Versioned JSON Schema, Conditional Logic &amp; Live Renderer
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Enterprise Form Studio
          </h1>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          <button
            onClick={() => setActiveTab('studio')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'studio'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Builder &amp; Live Preview
          </button>
          <button
            onClick={() => setActiveTab('submissions')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'submissions'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Submissions ({submissions.length})
          </button>
        </div>
      </div>

      {activeTab === 'studio' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Field Schema Editor */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Form Schema Fields</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Reorder fields, toggle validation, or add new questions — updates live preview instantly.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {fields.length} fields
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {index + 1}. {field.label}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Type: {field.type} <span aria-hidden="true">·</span>{' '}
                      {field.required ? 'Required' : 'Optional'}
                      {field.conditionalOn && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="text-blue-700 font-medium">
                            Conditional rule active
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleRequired(field.id)}
                      className={`px-2 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                        field.required
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      Req
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={index === 0}
                      aria-label="Move field up"
                      className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={index === fields.length - 1}
                      aria-label="Move field down"
                      className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveField(field.id)}
                      aria-label="Remove field"
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Field Row */}
            <form
              onSubmit={handleAddField}
              className="p-5 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row gap-3"
            >
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="New field label (e.g., Company Size)"
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as FieldType)}
                className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              >
                <option value="text">Short Text</option>
                <option value="email">Email</option>
                <option value="select">Dropdown</option>
                <option value="textarea">Long Text</option>
                <option value="checkbox">Checkbox</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Field</span>
              </button>
            </form>
          </section>

          {/* Right: Interactive Form Renderer */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Live Public Form Renderer
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Try switching Attendance Package to see conditional logic and real-time fee calculation.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-blue-700">
                Total: ${calculatedFee.toLocaleString()}
              </span>
            </div>

            {submitBanner && (
              <div className="mx-6 mt-5 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-md flex items-center gap-2 text-xs font-medium text-emerald-800">
                <Check className="w-4 h-4 shrink-0" />
                <span>{submitBanner}</span>
              </div>
            )}

            <form onSubmit={handleLiveSubmit} className="p-6 space-y-4">
              {fields.map((field) => {
                if (!isFieldVisible(field)) return null;

                if (field.type === 'checkbox') {
                  return (
                    <label
                      key={field.id}
                      className="flex items-start gap-2.5 pt-1 cursor-pointer text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        required={field.required}
                        checked={Boolean(values[field.id])}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.id]: e.target.checked }))
                        }
                        className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <span>
                        {field.label}
                        {field.required && <span className="text-red-600 ml-0.5">*</span>}
                      </span>
                    </label>
                  );
                }

                return (
                  <div key={field.id}>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {field.label}
                      {field.required && <span className="text-red-600 ml-0.5">*</span>}
                      {field.conditionalOn && (
                        <span className="ml-2 text-blue-700 font-normal">
                          (Shown via conditional rule)
                        </span>
                      )}
                    </label>

                    {field.type === 'select' ? (
                      <select
                        required={field.required}
                        value={String(values[field.id] ?? field.options?.[0] ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : field.type === 'textarea' ? (
                      <textarea
                        rows={3}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={String(values[field.id] ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    ) : (
                      <input
                        type={field.type}
                        required={field.required}
                        placeholder={field.placeholder}
                        value={String(values[field.id] ?? '')}
                        onChange={(e) =>
                          setValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                      />
                    )}
                  </div>
                );
              })}

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Calculated registration fee:{' '}
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    ${calculatedFee.toLocaleString()}.00
                  </span>
                </p>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Submit Test Registration
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Recorded Form Submissions</h2>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {submissions.length} total rows
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Submission ID</th>
                  <th className="py-3 px-4">Respondent</th>
                  <th className="py-3 px-4">Selected Package</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-6 text-right">Workflow State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {sub.id}
                      <div className="text-slate-400 mt-0.5">{sub.submittedAt}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900">{sub.respondentName}</p>
                      <p className="text-xs text-slate-500">{sub.respondentEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      {sub.attendanceType}
                      {sub.dietaryNotes && sub.dietaryNotes !== 'None' && (
                        <div className="text-slate-400 mt-0.5">Note: {sub.dietaryNotes}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-900">
                      ${sub.calculatedFee.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-6 text-right text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          sub.status === 'Pending Review'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }
                      >
                        {sub.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
