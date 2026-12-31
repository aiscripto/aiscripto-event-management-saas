'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Building2,
  CheckCircle2,
  Globe,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Shield,
  Sliders,
  Webhook,
  Lock,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

type SettingsCategory =
  | 'general'
  | 'branding'
  | 'localization'
  | 'notifications'
  | 'security'
  | 'workspace'
  | 'features'
  | 'integrations'
  | 'enterprise';

interface SettingsState {
  general: {
    displayName: string;
    description: string | null;
    industry: string | null;
    websiteUrl: string | null;
    supportEmail: string | null;
    supportPhone: string | null;
  };
  branding: {
    brandDisplayName: string | null;
    logoUrl: string | null;
    faviconUrl: string | null;
    primaryColor: string;
    accentColor: string;
    appearanceMode: 'system' | 'light' | 'dark';
  };
  localization: {
    language: string;
    timezone: string;
    dateFormat: string;
    timeFormat: '12h' | '24h';
    numberFormat: string;
    displayCurrency: string;
  };
  notifications: {
    adminAlertsEnabled: boolean;
    membershipInvitationsEnabled: boolean;
    securityAlertsEnabled: boolean;
    operationalAlertsEnabled: boolean;
    eventWorkflowAlertsEnabled: boolean;
    digestFrequency: 'IMMEDIATE' | 'DAILY' | 'WEEKLY';
  };
  security: {
    requireMfaForAdmins: boolean;
    requireMfaForAllMembers: boolean;
    sessionIdleTimeoutMinutes: number;
    allowedEmailDomains: string[];
    ipAllowlistEnabled: boolean;
  };
  workspace: {
    defaultWorkspaceView: string;
    autoArchiveEventsAfterDays: number;
    allowMemberWorkspaceCreation: boolean;
    requireEventApprovalBeforePublish: boolean;
  };
  features: {
    eventsEnabled: boolean;
    formsEnabled: boolean;
    surveysEnabled: boolean;
    ticketingEnabled: boolean;
    workflowsEnabled: boolean;
    aiAssistantsEnabled: boolean;
    analyticsEnabled: boolean;
    integrationsEnabled: boolean;
    crmEnabled: boolean;
  };
  integrations: {
    webhooksEnabled: boolean;
    outboundWebhookRetryLimit: number;
    apiKeysAllowed: boolean;
  };
  enterprise: {
    ssoEnforcementMode: 'DISABLED' | 'OPTIONAL' | 'REQUIRED';
    auditLogRetentionDays: number;
    customDomainEnabled: boolean;
  };
}

interface EntitlementOverride {
  featureToggle: string;
  entitlementKey: string;
  forcedValue: false;
  reason: string;
}

const CATEGORIES: Array<{ id: SettingsCategory; label: string; icon: React.ReactNode }> = [
  { id: 'general', label: 'General', icon: <Building2 className="w-4 h-4" /> },
  { id: 'branding', label: 'Branding & Appearance', icon: <Palette className="w-4 h-4" /> },
  { id: 'localization', label: 'Localization', icon: <Globe className="w-4 h-4" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" /> },
  { id: 'security', label: 'Security', icon: <Shield className="w-4 h-4" /> },
  { id: 'workspace', label: 'Workspace', icon: <Layers className="w-4 h-4" /> },
  { id: 'features', label: 'Modules & Features', icon: <Sliders className="w-4 h-4" /> },
  { id: 'integrations', label: 'Integrations', icon: <Webhook className="w-4 h-4" /> },
  { id: 'enterprise', label: 'Enterprise', icon: <Lock className="w-4 h-4" /> },
];

export function OrganizationSettingsView() {
  const { status } = useAuth();
  const { activeTenant, loading: tenantLoading, tenantFetch } = useTenant();

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general');
  const [savedSettings, setSavedSettings] = useState<SettingsState | null>(null);
  const [draft, setDraft] = useState<SettingsState | null>(null);
  const [lockVersion, setLockVersion] = useState<number>(1);
  const [entitlementOverrides, setEntitlementOverrides] = useState<EntitlementOverride[]>([]);
  const [canManage, setCanManage] = useState(false);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const isDirty =
    savedSettings !== null &&
    draft !== null &&
    JSON.stringify(savedSettings[activeCategory]) !== JSON.stringify(draft[activeCategory]);

  // Unsaved-change browser navigation protection
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const loadSettings = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setFeedback(null);
    try {
      const [effRes, curRes] = await Promise.all([
        tenantFetch('/api/v1/tenants/current/settings/effective', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
        tenantFetch('/api/v1/tenants/current', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
      ]);
      if (curRes.ok) {
        const curJson = (await curRes.json()) as {
          data?: { membership?: { permissions?: string[] } };
        };
        const perms = curJson.data?.membership?.permissions ?? [];
        setCanManage(perms.includes('org.manage'));
      }
      if (!effRes.ok) {
        const err = (await effRes.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to load settings.' });
        return;
      }
      const effJson = (await effRes.json()) as {
        data: {
          settings: SettingsState;
          lockVersion: number;
          entitlementOverrides: EntitlementOverride[];
        };
      };
      setSavedSettings(effJson.data.settings);
      setDraft(structuredClone(effJson.data.settings));
      setLockVersion(effJson.data.lockVersion);
      setEntitlementOverrides(effJson.data.entitlementOverrides ?? []);
    } catch {
      setFeedback({ type: 'error', message: 'Network error while loading organization settings.' });
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    if (status === 'authenticated' && activeTenant) {
      void loadSettings();
    }
  }, [status, activeTenant, loadSettings]);

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft || !canManage) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/settings/${activeCategory}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({
          expectedLockVersion: lockVersion,
          ...draft[activeCategory],
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Failed to save settings.' });
        return;
      }
      const payload = (await res.json()) as {
        data: { settings: SettingsState; lockVersion: number };
      };
      setSavedSettings(payload.data.settings);
      setDraft(structuredClone(payload.data.settings));
      setLockVersion(payload.data.lockVersion);
      setFeedback({ type: 'success', message: `Saved ${activeCategory} settings.` });
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleResetCategory = async () => {
    if (!canManage) return;
    if (!window.confirm(`Reset ${activeCategory} settings back to defaults?`)) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/settings/${activeCategory}/reset`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ expectedLockVersion: lockVersion }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Failed to reset settings.' });
        return;
      }
      const payload = (await res.json()) as {
        data: { settings: SettingsState; lockVersion: number };
      };
      setSavedSettings(payload.data.settings);
      setDraft(structuredClone(payload.data.settings));
      setLockVersion(payload.data.lockVersion);
      setFeedback({ type: 'success', message: `Reset ${activeCategory} settings to defaults.` });
    } catch {
      setFeedback({ type: 'error', message: 'Network error while resetting settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    if (savedSettings) {
      setDraft(structuredClone(savedSettings));
      setFeedback(null);
    }
  };

  if (status === 'loading' || tenantLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading organization settings...
      </div>
    );
  }

  if (status === 'unauthenticated' || !activeTenant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <Sliders className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900">Organization Settings</h1>
          <p className="text-sm text-slate-600 mt-1 mb-4">
            Sign in and select an active organization to view or manage settings.
          </p>
          <Link
            href="/organizations"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Go to Organizations
          </Link>
        </div>
      </div>
    );
  }

  const updateField = <K extends SettingsCategory, F extends keyof SettingsState[K]>(
    cat: K,
    field: F,
    value: SettingsState[K][F]
  ) => {
    setDraft((prev) =>
      prev ? { ...prev, [cat]: { ...prev[cat], [field]: value } } : prev
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <Link
              href="/organizations"
              className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 mb-1.5"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Organizations
            </Link>
            <h1 className="text-2xl font-semibold text-slate-900">
              {activeTenant.organizationName} — Settings
            </h1>
            <p className="text-sm text-slate-600">
              Centralized organization configuration (Version v{lockVersion}
              {!canManage ? ' • Read-only view' : ''})
            </p>
          </div>
          {isDirty && (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
              Unsaved changes in {activeCategory}
            </span>
          )}
        </div>

        {feedback && (
          <div
            className={`mb-5 flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Category Navigation */}
          <nav className="lg:col-span-1 bg-white border border-slate-200 rounded-xl p-2 h-fit space-y-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  if (isDirty && !window.confirm('Discard unsaved changes in this category?')) {
                    return;
                  }
                  if (savedSettings) setDraft(structuredClone(savedSettings));
                  setActiveCategory(cat.id);
                  setFeedback(null);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition ${
                  activeCategory === cat.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cat.icon}
                <span>{cat.label}</span>
              </button>
            ))}
          </nav>

          {/* Settings Form Area */}
          {draft && (
            <form
              onSubmit={handleSaveCategory}
              className="lg:col-span-3 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
            >
              <div className="p-6 space-y-4">
                {activeCategory === 'general' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">General Settings</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Display Name
                        </label>
                        <input
                          type="text"
                          disabled={!canManage}
                          value={draft.general.displayName}
                          onChange={(e) => updateField('general', 'displayName', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Support Email
                        </label>
                        <input
                          type="email"
                          disabled={!canManage}
                          value={draft.general.supportEmail ?? ''}
                          onChange={(e) =>
                            updateField('general', 'supportEmail', e.target.value || null)
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={3}
                        disabled={!canManage}
                        value={draft.general.description ?? ''}
                        onChange={(e) =>
                          updateField('general', 'description', e.target.value || null)
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                      />
                    </div>
                  </>
                )}

                {activeCategory === 'branding' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Branding & Appearance</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Brand Display Name
                        </label>
                        <input
                          type="text"
                          disabled={!canManage}
                          value={draft.branding.brandDisplayName ?? ''}
                          onChange={(e) =>
                            updateField('branding', 'brandDisplayName', e.target.value || null)
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Appearance Mode
                        </label>
                        <select
                          disabled={!canManage}
                          value={draft.branding.appearanceMode}
                          onChange={(e) =>
                            updateField(
                              'branding',
                              'appearanceMode',
                              e.target.value as 'system' | 'light' | 'dark'
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                          <option value="system">System</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Primary Color (#RRGGBB)
                        </label>
                        <input
                          type="text"
                          disabled={!canManage}
                          value={draft.branding.primaryColor}
                          onChange={(e) => updateField('branding', 'primaryColor', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Logo URL (PNG/JPG/WebP HTTPS)
                        </label>
                        <input
                          type="url"
                          disabled={!canManage}
                          value={draft.branding.logoUrl ?? ''}
                          onChange={(e) => updateField('branding', 'logoUrl', e.target.value || null)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                  </>
                )}

                {activeCategory === 'localization' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Localization</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Language
                        </label>
                        <select
                          disabled={!canManage}
                          value={draft.localization.language}
                          onChange={(e) => updateField('localization', 'language', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                        >
                          <option value="en-US">English (US)</option>
                          <option value="en-GB">English (UK)</option>
                          <option value="es-ES">Spanish</option>
                          <option value="fr-FR">French</option>
                          <option value="de-DE">German</option>
                          <option value="ar-AE">Arabic</option>
                          <option value="ja-JP">Japanese</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Timezone (IANA)
                        </label>
                        <input
                          type="text"
                          disabled={!canManage}
                          value={draft.localization.timezone}
                          onChange={(e) => updateField('localization', 'timezone', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono disabled:bg-slate-50"
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Date Format
                        </label>
                        <select
                          disabled={!canManage}
                          value={draft.localization.dateFormat}
                          onChange={(e) => updateField('localization', 'dateFormat', e.target.value)}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                        >
                          <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                          <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                          <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                          <option value="MMM D, YYYY">MMM D, YYYY</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Display Currency (Display Only)
                        </label>
                        <select
                          disabled={!canManage}
                          value={draft.localization.displayCurrency}
                          onChange={(e) =>
                            updateField('localization', 'displayCurrency', e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                        >
                          <option value="USD">USD</option>
                          <option value="EUR">EUR</option>
                          <option value="GBP">GBP</option>
                          <option value="CAD">CAD</option>
                          <option value="AUD">AUD</option>
                          <option value="AED">AED</option>
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {activeCategory === 'notifications' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">
                      Organization Notification Defaults
                    </h2>
                    <p className="text-xs text-slate-500">
                      These organization defaults do not expose or overwrite private member preferences.
                    </p>
                    <div className="space-y-3">
                      {(
                        [
                          ['adminAlertsEnabled', 'Organization Administration Alerts'],
                          ['membershipInvitationsEnabled', 'Membership Invitation Alerts'],
                          ['securityAlertsEnabled', 'Security & Authentication Alerts'],
                          ['operationalAlertsEnabled', 'Operational Alerts'],
                          ['eventWorkflowAlertsEnabled', 'Event & Workflow Alerts'],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2.5 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            disabled={!canManage}
                            checked={draft.notifications[key]}
                            onChange={(e) => updateField('notifications', key, e.target.checked)}
                            className="rounded border-slate-300 text-blue-600"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}

                {activeCategory === 'security' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Security Settings</h2>
                    <div className="space-y-3">
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.security.requireMfaForAdmins}
                          onChange={(e) =>
                            updateField('security', 'requireMfaForAdmins', e.target.checked)
                          }
                        />
                        <span>Require MFA for Organization Administrators</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.security.requireMfaForAllMembers}
                          onChange={(e) =>
                            updateField('security', 'requireMfaForAllMembers', e.target.checked)
                          }
                        />
                        <span>Require MFA for All Organization Members</span>
                      </label>
                      <div className="max-w-xs">
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Session Idle Timeout (minutes)
                        </label>
                        <input
                          type="number"
                          min={15}
                          max={1440}
                          disabled={!canManage}
                          value={draft.security.sessionIdleTimeoutMinutes}
                          onChange={(e) =>
                            updateField(
                              'security',
                              'sessionIdleTimeoutMinutes',
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                  </>
                )}

                {activeCategory === 'workspace' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Workspace Preferences</h2>
                    <div className="space-y-3">
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.workspace.allowMemberWorkspaceCreation}
                          onChange={(e) =>
                            updateField(
                              'workspace',
                              'allowMemberWorkspaceCreation',
                              e.target.checked
                            )
                          }
                        />
                        <span>Allow members to create workspaces</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.workspace.requireEventApprovalBeforePublish}
                          onChange={(e) =>
                            updateField(
                              'workspace',
                              'requireEventApprovalBeforePublish',
                              e.target.checked
                            )
                          }
                        />
                        <span>Require approval workflow before publishing events</span>
                      </label>
                    </div>
                  </>
                )}

                {activeCategory === 'features' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Modules & Features</h2>
                    {entitlementOverrides.length > 0 && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                        Some modules are restricted by your subscription plan entitlements and cannot be enabled via settings toggles.
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(Object.keys(draft.features) as Array<keyof SettingsState['features']>).map(
                        (key) => {
                          const overridden = entitlementOverrides.find(
                            (o) => o.featureToggle === key
                          );
                          return (
                            <label
                              key={key}
                              className="flex items-center justify-between p-3 rounded-lg border border-slate-200 text-sm"
                            >
                              <span className="text-slate-700 font-medium">
                                {key.replace(/Enabled$/, '')}
                                {overridden && (
                                  <span className="ml-2 text-xs text-amber-700">(Plan locked)</span>
                                )}
                              </span>
                              <input
                                type="checkbox"
                                disabled={!canManage || Boolean(overridden)}
                                checked={overridden ? false : draft.features[key]}
                                onChange={(e) => updateField('features', key, e.target.checked)}
                              />
                            </label>
                          );
                        }
                      )}
                    </div>
                  </>
                )}

                {activeCategory === 'integrations' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">Integration Preferences</h2>
                    <div className="space-y-3">
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.integrations.webhooksEnabled}
                          onChange={(e) =>
                            updateField('integrations', 'webhooksEnabled', e.target.checked)
                          }
                        />
                        <span>Enable Outbound Webhooks</span>
                      </label>
                      <label className="flex items-center gap-2.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          disabled={!canManage}
                          checked={draft.integrations.apiKeysAllowed}
                          onChange={(e) =>
                            updateField('integrations', 'apiKeysAllowed', e.target.checked)
                          }
                        />
                        <span>Allow Organization API Keys</span>
                      </label>
                    </div>
                  </>
                )}

                {activeCategory === 'enterprise' && (
                  <>
                    <h2 className="text-base font-semibold text-slate-900">
                      Enterprise Configuration
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          SSO Enforcement Mode
                        </label>
                        <select
                          disabled={!canManage}
                          value={draft.enterprise.ssoEnforcementMode}
                          onChange={(e) =>
                            updateField(
                              'enterprise',
                              'ssoEnforcementMode',
                              e.target.value as 'DISABLED' | 'OPTIONAL' | 'REQUIRED'
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white disabled:bg-slate-50"
                        >
                          <option value="DISABLED">Disabled</option>
                          <option value="OPTIONAL">Optional</option>
                          <option value="REQUIRED">Required</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Audit Log Retention (days)
                        </label>
                        <input
                          type="number"
                          min={30}
                          max={2555}
                          disabled={!canManage}
                          value={draft.enterprise.auditLogRetentionDays}
                          onChange={(e) =>
                            updateField(
                              'enterprise',
                              'auditLogRetentionDays',
                              Number(e.target.value)
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {canManage && (
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleResetCategory()}
                    className="inline-flex items-center px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white disabled:opacity-60"
                  >
                    <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Reset to Defaults
                  </button>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      disabled={!isDirty || saving}
                      onClick={handleCancel}
                      className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-white disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!isDirty || saving}
                      className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                    >
                      {saving ? (
                        <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                      ) : (
                        <Save className="w-4 h-4 mr-1.5" />
                      )}
                      Save Changes
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
