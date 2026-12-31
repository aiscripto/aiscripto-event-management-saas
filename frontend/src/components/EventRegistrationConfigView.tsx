'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ClipboardList, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface FieldCfg {
  key: string;
  label: string;
  enabled: boolean;
  required: boolean;
}

interface RegCategory {
  id: string;
  code: string;
  categoryType: string;
  label: string;
  description: string | null;
  visibility: string;
  isActive: boolean;
  requiresApproval: boolean;
  inviteOnly: boolean;
  maxQuantity: number | null;
}

interface AvailableForm {
  id: string;
  title: string;
  slug: string;
  status: string;
}

const CAT_TYPES = [
  'GENERAL_ADMISSION',
  'VIP',
  'SPEAKER',
  'SPONSOR',
  'EXHIBITOR',
  'STAFF',
  'VOLUNTEER',
  'MEDIA',
  'INVITE_ONLY',
  'CUSTOM',
] as const;

export function EventRegistrationConfigView({ eventId }: { eventId: string }) {
  const { activeTenant, activePermissions, tenantFetch } = useTenant();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(false);
  const [timezone, setTimezone] = useState('UTC');
  const [mode, setMode] = useState<'OPEN' | 'INVITE_ONLY' | 'APPROVAL_REQUIRED'>('OPEN');
  const [regOpenAt, setRegOpenAt] = useState('');
  const [regCloseAt, setRegCloseAt] = useState('');
  const [registrationFormId, setRegistrationFormId] = useState('');
  const [requireApproval, setRequireApproval] = useState(false);
  const [allowWaitlist, setAllowWaitlist] = useState(true);
  const [maxRegistrations, setMaxRegistrations] = useState('');
  const [maxPerOrder, setMaxPerOrder] = useState('5');
  const [duplicateEmailPolicy, setDuplicateEmailPolicy] = useState<'BLOCK' | 'ALLOW_MULTIPLE' | 'UPDATE_EXISTING'>('BLOCK');
  const [consentRequired, setConsentRequired] = useState(false);
  const [consentText, setConsentText] = useState('');
  const [instructions, setInstructions] = useState('');
  const [confirmationMessage, setConfirmationMessage] = useState('');
  const [fields, setFields] = useState<FieldCfg[]>([]);
  const [categories, setCategories] = useState<RegCategory[]>([]);
  const [forms, setForms] = useState<AvailableForm[]>([]);

  const [newCatType, setNewCatType] = useState<string>('GENERAL_ADMISSION');
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatMax, setNewCatMax] = useState('');

  const canWrite = activePermissions.has('events.write');

  const loadAll = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const [cfgRes, formRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/registration-config`),
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/available-forms`),
      ]);
      const cfgJson = await cfgRes.json();
      if (!cfgRes.ok) throw new Error(cfgJson?.detail || 'Failed to load registration config.');
      const view = cfgJson.data.registrationConfig;
      setEnabled(Boolean(view.config.enabled));
      setTimezone(view.config.timezone ?? 'UTC');
      setMode(view.config.mode ?? 'OPEN');
      setRegOpenAt(view.regOpenAt ? new Date(view.regOpenAt).toISOString().slice(0, 16) : '');
      setRegCloseAt(view.regCloseAt ? new Date(view.regCloseAt).toISOString().slice(0, 16) : '');
      setRegistrationFormId(view.registrationFormId ?? '');
      setRequireApproval(Boolean(view.config.requireApproval));
      setAllowWaitlist(Boolean(view.config.allowWaitlist));
      setMaxRegistrations(view.config.maxRegistrations !== null ? String(view.config.maxRegistrations) : '');
      setMaxPerOrder(String(view.config.maxPerOrder ?? 5));
      setDuplicateEmailPolicy(view.config.duplicateEmailPolicy ?? 'BLOCK');
      setConsentRequired(Boolean(view.config.consentRequired));
      setConsentText(view.config.consentText ?? '');
      setInstructions(view.config.instructions ?? '');
      setConfirmationMessage(view.config.confirmationMessage ?? '');
      setFields(view.config.defaultFields ?? []);
      setCategories(view.categories ?? []);
      if (formRes.ok) {
        const fJson = await formRes.json();
        setForms(fJson.data?.forms ?? []);
      }
      setDirty(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load registration configuration.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, eventId, tenantFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/registration-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          timezone: timezone.trim() || 'UTC',
          mode,
          regOpenAt: regOpenAt ? new Date(regOpenAt).toISOString() : null,
          regCloseAt: regCloseAt ? new Date(regCloseAt).toISOString() : null,
          registrationFormId: registrationFormId || null,
          requireApproval,
          allowWaitlist,
          maxRegistrations: maxRegistrations.trim() ? Number(maxRegistrations) : null,
          maxPerOrder: Number(maxPerOrder) || 5,
          duplicateEmailPolicy,
          consentRequired,
          consentText: consentText.trim() || null,
          instructions: instructions.trim() || null,
          confirmationMessage: confirmationMessage.trim() || null,
          defaultFields: fields,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to save registration settings.');
      setDirty(false);
      setSuccess('Registration configuration saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save configuration.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!newCatLabel.trim()) return;
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/registration-categories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryType: newCatType,
        label: newCatLabel.trim(),
        maxQuantity: newCatMax.trim() ? Number(newCatMax) : null,
      }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to add category.');
      return;
    }
    setNewCatLabel('');
    setNewCatMax('');
    await loadAll();
  }

  async function handleDeleteCategory(catId: string) {
    await tenantFetch(`/api/v1/tenants/current/events/${eventId}/registration-categories/${catId}`, {
      method: 'DELETE',
    });
    await loadAll();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading registration configuration...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link href={`/events/${eventId}`} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" /> Back to Event Details
          </Link>
          {dirty && <span className="text-xs font-medium text-amber-700">Unsaved changes</span>}
        </div>

        <div className="flex items-center gap-2">
          <ClipboardList className="w-6 h-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-900">Registration Configuration</h1>
        </div>

        {error && <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}
        {success && <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{success}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleSave} className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setEnabled(e.target.checked);
                    setDirty(true);
                  }}
                />
                Enable Event Registration
              </label>
              <select
                value={mode}
                disabled={!canWrite}
                onChange={(e) => {
                  setMode(e.target.value as typeof mode);
                  setDirty(true);
                }}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="OPEN">Open Registration</option>
                <option value="APPROVAL_REQUIRED">Approval Required</option>
                <option value="INVITE_ONLY">Invite Only</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Opens At</label>
                <input
                  type="datetime-local"
                  value={regOpenAt}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setRegOpenAt(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Closes At</label>
                <input
                  type="datetime-local"
                  value={regCloseAt}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setRegCloseAt(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Timezone</label>
                <input
                  type="text"
                  value={timezone}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setTimezone(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {/* Form Builder Integration */}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Linked Registration Form (Form Builder Integration)
              </label>
              <select
                value={registrationFormId}
                disabled={!canWrite}
                onChange={(e) => {
                  setRegistrationFormId(e.target.value);
                  setDirty(true);
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">Use Default Event Registration Fields</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.title} ({f.status})
                  </option>
                ))}
              </select>
            </div>

            {/* Limits & Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Registrations</label>
                <input
                  type="number"
                  min={1}
                  value={maxRegistrations}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setMaxRegistrations(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Unlimited"
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Max Per Order</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxPerOrder}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setMaxPerOrder(e.target.value);
                    setDirty(true);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Duplicate Email</label>
                <select
                  value={duplicateEmailPolicy}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setDuplicateEmailPolicy(e.target.value as typeof duplicateEmailPolicy);
                    setDirty(true);
                  }}
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="BLOCK">Block Duplicate</option>
                  <option value="ALLOW_MULTIPLE">Allow Multiple</option>
                  <option value="UPDATE_EXISTING">Update Existing</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-700">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={requireApproval}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setRequireApproval(e.target.checked);
                    setDirty(true);
                  }}
                />
                Require Organizer Approval
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={allowWaitlist}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setAllowWaitlist(e.target.checked);
                    setDirty(true);
                  }}
                />
                Enable Waitlist Eligibility
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={consentRequired}
                  disabled={!canWrite}
                  onChange={(e) => {
                    setConsentRequired(e.target.checked);
                    setDirty(true);
                  }}
                />
                Require Attendee Consent
              </label>
            </div>

            {consentRequired && (
              <textarea
                rows={2}
                value={consentText}
                disabled={!canWrite}
                onChange={(e) => {
                  setConsentText(e.target.value);
                  setDirty(true);
                }}
                placeholder="Enter required consent / privacy agreement statement..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            )}

            {/* Attendee Fields */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-800">Attendee Information Fields</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {fields.map((f, idx) => (
                  <div key={f.key} className="p-2.5 rounded-lg border border-slate-200 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{f.label}</span>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={f.enabled}
                          disabled={!canWrite || f.key === 'email' || f.key === 'fullName'}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = { ...f, enabled: e.target.checked, required: e.target.checked ? f.required : false };
                            setFields(next);
                            setDirty(true);
                          }}
                        />
                        Show
                      </label>
                      <label className="flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={f.required}
                          disabled={!canWrite || !f.enabled || f.key === 'email' || f.key === 'fullName'}
                          onChange={(e) => {
                            const next = [...fields];
                            next[idx] = { ...f, required: e.target.checked };
                            setFields(next);
                            setDirty(true);
                          }}
                        />
                        Req
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <textarea
              rows={2}
              value={instructions}
              disabled={!canWrite}
              onChange={(e) => {
                setInstructions(e.target.value);
                setDirty(true);
              }}
              placeholder="Registration instructions shown to attendees..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
            <textarea
              rows={2}
              value={confirmationMessage}
              disabled={!canWrite}
              onChange={(e) => {
                setConfirmationMessage(e.target.value);
                setDirty(true);
              }}
              placeholder="Confirmation message..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />

            {canWrite && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Registration Configuration
              </button>
            )}
          </form>

          {/* Right column: Registration Categories & Preview */}
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">Registration Categories ({categories.length})</h2>
              {canWrite && (
                <form onSubmit={handleAddCategory} className="space-y-2">
                  <select
                    value={newCatType}
                    onChange={(e) => setNewCatType(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
                  >
                    {CAT_TYPES.map((t) => (
                      <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={newCatLabel}
                    onChange={(e) => setNewCatLabel(e.target.value)}
                    placeholder="Category Label (e.g. VIP Pass)"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newCatMax}
                    onChange={(e) => setNewCatMax(e.target.value)}
                    placeholder="Max Quantity (optional)"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <button type="submit" className="w-full inline-flex justify-center items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium">
                    <Plus className="w-3.5 h-3.5" /> Add Category
                  </button>
                </form>
              )}
              <ul className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <li key={c.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-800">{c.label}</div>
                      <div className="text-slate-500">
                        {c.categoryType.replace(/_/g, ' ')}
                        {c.maxQuantity !== null ? ` · Max ${c.maxQuantity}` : ''}
                      </div>
                    </div>
                    {canWrite && (
                      <button type="button" onClick={() => void handleDeleteCategory(c.id)} className="p-1 text-rose-600 hover:bg-rose-50 rounded">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2 text-xs">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Eye className="w-4 h-4 text-blue-600" /> Registration Preview
              </div>
              <div className="text-slate-600">
                Status: <strong>{enabled ? 'Enabled' : 'Disabled'}</strong> · Mode: <strong>{mode}</strong>
              </div>
              <div className="text-slate-600">
                Active Fields: {fields.filter((f) => f.enabled).map((f) => f.label).join(', ')}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
