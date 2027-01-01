'use client';

import React, { useState } from 'react';
import { Bell, Lock, Save, Settings2, ShieldCheck } from 'lucide-react';

export interface FormAccessRuleState {
  accessMode:
    | 'PUBLIC'
    | 'UNLISTED'
    | 'AUTHENTICATED_USER'
    | 'AUTHENTICATED_ORG'
    | 'PASSWORD_PROTECTED'
    | 'INVITE_ONLY'
    | 'EVENT_REGISTRATION';
  hasPassword?: boolean;
  password?: string;
  clearPassword?: boolean;
  allowedDomains: string[];
  requireEmailVerification: boolean;
  maxSubmissionsPerEmail: number | null;
}

export interface ExtendedFormSettings {
  internalDescription?: string | null;
  publicTitle?: string | null;
  publicDescription?: string | null;
  language?: string;
  timezone?: string;
  category?: string | null;
  acceptSubmissions?: boolean;
  opensAt?: string | null;
  maxSubmissionsPerUser?: number | null;
  duplicatePolicy?: 'ALLOW' | 'BLOCK_BY_EMAIL' | 'BLOCK_BY_USER';
  oneTimeSubmission?: boolean;
  allowSubmissionEdit?: boolean;
  confirmationMode?: 'MESSAGE' | 'REDIRECT' | 'CONFIRMATION_PAGE';
  confirmationTitle?: string;
  confirmationMessage?: string;
  redirectUrl?: string | null;
  nextStepsText?: string | null;
  closedMessage?: string;
  notifications?: {
    notifyOwnerOnSubmit?: boolean;
    sendConfirmationToRespondent?: boolean;
    ownerEmails?: string[];
    replyToEmail?: string | null;
  };
  eventIntegration?: {
    respectEventRegistrationWindow?: boolean;
    checkEventCapacity?: boolean;
  };
}

interface FormSettingsPanelProps {
  readonly slug: string;
  readonly status: string;
  readonly submissionLimit: number | null;
  readonly closesAt: string | null;
  readonly settings: ExtendedFormSettings;
  readonly accessRule: FormAccessRuleState;
  readonly hasEventId: boolean;
  readonly onChangeMeta: (patch: { submissionLimit?: number | null; closesAt?: string | null }) => void;
  readonly onChangeSettings: (patch: Partial<ExtendedFormSettings>) => void;
  readonly onSaveAccessRule: (next: FormAccessRuleState) => Promise<void>;
  readonly onClose: () => void;
}

export function FormSettingsPanel({
  slug,
  status,
  submissionLimit,
  closesAt,
  settings,
  accessRule,
  hasEventId,
  onChangeMeta,
  onChangeSettings,
  onSaveAccessRule,
  onClose,
}: FormSettingsPanelProps) {
  const [tab, setTab] = useState<'general' | 'submissions' | 'access' | 'confirm'>('general');
  const [draftAccess, setDraftAccess] = useState<FormAccessRuleState>(accessRule);
  const [savingAccess, setSavingAccess] = useState(false);
  const [accessMsg, setAccessMsg] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5">
          <Settings2 className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Settings & Access</h2>
        </div>
        <button type="button" onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800">
          Done
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 text-[11px] font-medium">
        {(
          [
            ['general', 'General'],
            ['submissions', 'Limits'],
            ['access', 'Access'],
            ['confirm', 'Notify'],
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

      {tab === 'general' && (
        <div className="space-y-3">
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
            <div>
              Status: <span className="font-semibold text-slate-800">{status}</span>
            </div>
            <div className="truncate">
              Slug: <span className="font-mono text-slate-800">{slug}</span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Public Title Override</label>
            <input
              type="text"
              value={settings.publicTitle ?? ''}
              onChange={(e) => onChangeSettings({ publicTitle: e.target.value || null })}
              placeholder="Defaults to form title"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Public Description</label>
            <textarea
              rows={2}
              value={settings.publicDescription ?? ''}
              onChange={(e) => onChangeSettings({ publicDescription: e.target.value || null })}
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Internal Notes</label>
            <textarea
              rows={2}
              value={settings.internalDescription ?? ''}
              onChange={(e) => onChangeSettings({ internalDescription: e.target.value || null })}
              placeholder="Visible only to organization editors"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Language</label>
              <select
                value={settings.language ?? 'en'}
                onChange={(e) => onChangeSettings({ language: e.target.value })}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
              >
                <option value="en">English (en)</option>
                <option value="es">Spanish (es)</option>
                <option value="fr">French (fr)</option>
                <option value="de">German (de)</option>
                <option value="ar">Arabic (ar)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={settings.category ?? ''}
                onChange={(e) => onChangeSettings({ category: e.target.value || null })}
                placeholder="e.g. Registration"
                className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'submissions' && (
        <div className="space-y-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
            <input
              type="checkbox"
              checked={settings.acceptSubmissions !== false}
              onChange={(e) => onChangeSettings({ acceptSubmissions: e.target.checked })}
              className="rounded border-slate-300"
            />
            Accept submissions
          </label>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Max Total Submissions</label>
            <input
              type="number"
              min={1}
              value={submissionLimit ?? ''}
              onChange={(e) =>
                onChangeMeta({ submissionLimit: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="Unlimited"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Closes At (UTC)</label>
            <input
              type="datetime-local"
              value={closesAt ? closesAt.slice(0, 16) : ''}
              onChange={(e) =>
                onChangeMeta({
                  closesAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                })
              }
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Duplicate Policy</label>
            <select
              value={settings.duplicatePolicy ?? 'ALLOW'}
              onChange={(e) =>
                onChangeSettings({
                  duplicatePolicy: e.target.value as ExtendedFormSettings['duplicatePolicy'],
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="ALLOW">Allow multiple submissions</option>
              <option value="BLOCK_BY_EMAIL">One per email address</option>
              <option value="BLOCK_BY_USER">One per authenticated user</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(settings.oneTimeSubmission)}
              onChange={(e) => onChangeSettings({ oneTimeSubmission: e.target.checked })}
              className="rounded border-slate-300"
            />
            Enforce strict one-time submission
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(settings.allowSubmissionEdit)}
              onChange={(e) => onChangeSettings({ allowSubmissionEdit: e.target.checked })}
              className="rounded border-slate-300"
            />
            Allow respondents to edit after submit
          </label>

          {hasEventId && (
            <div className="border-t border-slate-100 pt-2 space-y-2">
              <div className="text-[11px] font-semibold text-slate-700">Event Integration</div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(settings.eventIntegration?.checkEventCapacity)}
                  onChange={(e) =>
                    onChangeSettings({
                      eventIntegration: {
                        ...(settings.eventIntegration ?? {}),
                        checkEventCapacity: e.target.checked,
                      },
                    })
                  }
                  className="rounded border-slate-300"
                />
                Enforce linked event capacity
              </label>
            </div>
          )}
        </div>
      )}

      {tab === 'access' && (
        <div className="space-y-3">
          {accessMsg && (
            <div className="rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-[11px] text-emerald-700">
              {accessMsg}
            </div>
          )}
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Access Mode</label>
            <select
              value={draftAccess.accessMode}
              onChange={(e) =>
                setDraftAccess((p) => ({
                  ...p,
                  accessMode: e.target.value as FormAccessRuleState['accessMode'],
                }))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="PUBLIC">Public Access</option>
              <option value="UNLISTED">Unlisted (Link Only)</option>
              <option value="AUTHENTICATED_USER">Authenticated Users Only</option>
              <option value="AUTHENTICATED_ORG">Organization Members Only</option>
              <option value="PASSWORD_PROTECTED">Password Protected</option>
              <option value="INVITE_ONLY">Invitation / Domain Restricted</option>
              <option value="EVENT_REGISTRATION">Event Registration Flow</option>
            </select>
          </div>

          {draftAccess.accessMode === 'PASSWORD_PROTECTED' && (
            <div>
              <label className="flex items-center gap-1 text-[11px] font-medium text-slate-700 mb-1">
                <Lock className="w-3 h-3" /> Form Password{' '}
                {draftAccess.hasPassword && <span className="text-emerald-600">(Set)</span>}
              </label>
              <input
                type="password"
                value={draftAccess.password ?? ''}
                onChange={(e) => setDraftAccess((p) => ({ ...p, password: e.target.value }))}
                placeholder={draftAccess.hasPassword ? 'Leave blank to keep existing' : 'Min 6 characters'}
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">
              Allowed Email Domains (comma-separated)
            </label>
            <input
              type="text"
              value={draftAccess.allowedDomains.join(', ')}
              onChange={(e) =>
                setDraftAccess((p) => ({
                  ...p,
                  allowedDomains: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                }))
              }
              placeholder="e.g. acme.com, partner.org"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <button
            type="button"
            disabled={savingAccess}
            onClick={async () => {
              setSavingAccess(true);
              setAccessMsg(null);
              try {
                await onSaveAccessRule(draftAccess);
                setAccessMsg('Access rule saved.');
              } finally {
                setSavingAccess(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> {savingAccess ? 'Saving...' : 'Save Access Rule'}
          </button>
        </div>
      )}

      {tab === 'confirm' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Confirmation Mode</label>
            <select
              value={settings.confirmationMode ?? 'MESSAGE'}
              onChange={(e) =>
                onChangeSettings({
                  confirmationMode: e.target.value as ExtendedFormSettings['confirmationMode'],
                })
              }
              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              <option value="MESSAGE">Inline Confirmation Message</option>
              <option value="CONFIRMATION_PAGE">Confirmation Page w/ Reference</option>
              <option value="REDIRECT">Redirect to URL</option>
            </select>
          </div>

          {settings.confirmationMode === 'REDIRECT' && (
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Safe Redirect URL</label>
              <input
                type="url"
                value={settings.redirectUrl ?? ''}
                onChange={(e) => onChangeSettings({ redirectUrl: e.target.value || null })}
                placeholder="https://example.com/thank-you"
                className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Closed Form Message</label>
            <input
              type="text"
              value={settings.closedMessage ?? ''}
              onChange={(e) => onChangeSettings({ closedMessage: e.target.value || undefined })}
              placeholder="This form is closed."
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="border-t border-slate-100 pt-2 space-y-2">
            <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
              <Bell className="w-3.5 h-3.5" /> Notifications
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(settings.notifications?.notifyOwnerOnSubmit)}
                onChange={(e) =>
                  onChangeSettings({
                    notifications: {
                      ...(settings.notifications ?? {}),
                      notifyOwnerOnSubmit: e.target.checked,
                    },
                  })
                }
                className="rounded border-slate-300"
              />
              Notify form owner on submission
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(settings.notifications?.sendConfirmationToRespondent)}
                onChange={(e) =>
                  onChangeSettings({
                    notifications: {
                      ...(settings.notifications ?? {}),
                      sendConfirmationToRespondent: e.target.checked,
                    },
                  })
                }
                className="rounded border-slate-300"
              />
              Send confirmation email to respondent
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
