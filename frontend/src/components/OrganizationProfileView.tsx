'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant, type TenantStatus } from '@/tenancy/TenantContext';

interface OrganizationDetail {
  id: string;
  tenantId: string;
  slug: string;
  name: string;
  legalName: string | null;
  organizationType: string | null;
  industry: string | null;
  organizationSize: string | null;
  description: string | null;
  websiteUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  logoUrl: string | null;
}

const STATUS_BADGE: Record<TenantStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  TRIAL: 'bg-blue-50 text-blue-700 border-blue-200',
  PROVISIONING: 'bg-slate-100 text-slate-700 border-slate-200',
  SUSPENDED: 'bg-amber-50 text-amber-800 border-amber-200',
  ARCHIVED: 'bg-slate-200 text-slate-700 border-slate-300',
  PENDING_DELETION: 'bg-red-50 text-red-700 border-red-200',
  PURGED: 'bg-red-100 text-red-800 border-red-300',
};

export function OrganizationProfileView() {
  const { status } = useAuth();
  const {
    tenants,
    activeTenant,
    loading,
    switching,
    switchTenant,
    refreshTenants,
    archiveCurrentOrganization,
    restoreOrganization,
    tenantFetch,
  } = useTenant();

  const [profile, setProfile] = useState<OrganizationDetail | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Editable form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [legalName, setLegalName] = useState('');
  const [organizationType, setOrganizationType] = useState('');
  const [industry, setIndustry] = useState('');
  const [organizationSize, setOrganizationSize] = useState('');
  const [description, setDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');

  const loadActiveProfile = useCallback(async () => {
    if (
      !activeTenant ||
      (activeTenant.tenantStatus !== 'ACTIVE' && activeTenant.tenantStatus !== 'TRIAL')
    ) {
      setProfile(null);
      return;
    }
    setLoadingProfile(true);
    try {
      const res = await tenantFetch('/api/v1/tenants/current', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        setProfile(null);
        return;
      }
      const payload = (await res.json()) as { data?: { organization?: OrganizationDetail } };
      const org = payload.data?.organization ?? null;
      setProfile(org);
      if (org) {
        setName(org.name ?? '');
        setSlug(org.slug ?? '');
        setLegalName(org.legalName ?? '');
        setOrganizationType(org.organizationType ?? '');
        setIndustry(org.industry ?? '');
        setOrganizationSize(org.organizationSize ?? '');
        setDescription(org.description ?? '');
        setWebsiteUrl(org.websiteUrl ?? '');
        setContactEmail(org.contactEmail ?? '');
        setContactPhone(org.contactPhone ?? '');
        setLogoUrl(org.logoUrl ?? '');
      }
    } finally {
      setLoadingProfile(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    void loadActiveProfile();
  }, [loadActiveProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/organization', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          legalName: legalName.trim() || null,
          organizationType: organizationType || null,
          industry: industry.trim() || null,
          organizationSize: organizationSize || null,
          description: description.trim() || null,
          websiteUrl: websiteUrl.trim() || null,
          contactEmail: contactEmail.trim() || null,
          contactPhone: contactPhone.trim() || null,
          logoUrl: logoUrl.trim() || null,
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({
          type: 'error',
          message: errBody.detail ?? 'Unable to update organization profile.',
        });
        return;
      }
      setFeedback({ type: 'success', message: 'Organization profile saved.' });
      await refreshTenants();
      await loadActiveProfile();
    } catch {
      setFeedback({ type: 'error', message: 'Network error while saving profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!activeTenant) return;
    if (!window.confirm(`Archive "${activeTenant.organizationName}"? Members will lose operational access until restored.`)) {
      return;
    }
    setLifecycleBusy(true);
    setFeedback(null);
    const res = await archiveCurrentOrganization('Archived via Organization Profile settings');
    setLifecycleBusy(false);
    setFeedback(
      res.ok
        ? { type: 'success', message: 'Organization archived.' }
        : { type: 'error', message: res.error ?? 'Failed to archive organization.' }
    );
  };

  const handleRestore = async (tenantId: string) => {
    setLifecycleBusy(true);
    setFeedback(null);
    const res = await restoreOrganization(tenantId, 'Restored via Organizations directory');
    setLifecycleBusy(false);
    setFeedback(
      res.ok
        ? { type: 'success', message: 'Organization restored to Active status.' }
        : { type: 'error', message: res.error ?? 'Failed to restore organization.' }
    );
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading organizations...
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <Building2 className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900">Sign in required</h1>
          <p className="text-sm text-slate-600 mt-1 mb-4">
            Sign in to view and manage your organizations.
          </p>
          <Link
            href="/login"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Link
              href="/"
              className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 mb-2"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Dashboard
            </Link>
            <h1 className="text-2xl font-semibold text-slate-900">Organizations</h1>
            <p className="text-sm text-slate-600">
              Manage your organization memberships, profile details, and lifecycle status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/organizations/members"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Members
            </Link>
            <Link
              href="/organizations/teams"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Teams
            </Link>
            <Link
              href="/organizations/invitations"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Invitations
            </Link>
            <Link
              href="/organizations/roles"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Roles
            </Link>
            <Link
              href="/organizations/settings"
              className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50"
            >
              Settings
            </Link>
            <Link
              href="/organizations/new"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Create Organization
            </Link>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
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

        {/* Directory of user's authorized organizations */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Your Organizations</h2>
          {tenants.length === 0 ? (
            <div className="text-center py-10 border border-dashed border-slate-200 rounded-lg">
              <Building2 className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-900">No organizations yet</p>
              <p className="text-sm text-slate-500 mt-1 mb-4">
                Create your first organization to start managing events, forms, and teams.
              </p>
              <Link
                href="/organizations/new"
                className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                <Plus className="w-4 h-4 mr-1.5" /> Create Organization
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenants.map((org) => {
                const isActive = activeTenant?.tenantId === org.tenantId;
                const canRestore =
                  org.tenantStatus === 'ARCHIVED' ||
                  org.tenantStatus === 'SUSPENDED' ||
                  org.tenantStatus === 'PENDING_DELETION';
                return (
                  <div
                    key={org.tenantId}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                      isActive ? 'border-blue-500 bg-blue-50/30' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900">
                            {org.organizationName}
                          </h3>
                          <p className="text-xs font-mono text-slate-500">/{org.organizationSlug}</p>
                        </div>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[org.tenantStatus]}`}
                        >
                          {org.tenantStatus}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-2">
                        Role: <span className="font-medium">{org.roleName}</span> ({org.membershipStatus})
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      {canRestore ? (
                        <button
                          type="button"
                          disabled={lifecycleBusy}
                          onClick={() => void handleRestore(org.tenantId)}
                          className="inline-flex items-center px-3 py-1.5 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" /> Restore
                        </button>
                      ) : !isActive ? (
                        <button
                          type="button"
                          disabled={switching}
                          onClick={() => void switchTenant(org.tenantId)}
                          className="inline-flex items-center px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-60"
                        >
                          Switch to Organization
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-blue-600">Active Workspace</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Active Organization Profile Editor */}
        {activeTenant && (activeTenant.tenantStatus === 'ACTIVE' || activeTenant.tenantStatus === 'TRIAL') && (
          <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Organization Profile — {activeTenant.organizationName}
                </h2>
                <p className="text-xs text-slate-500">
                  Changes apply to your active organization. Ownership transfer and billing are managed separately.
                </p>
              </div>
              {loadingProfile && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
            </div>

            {profile && (
              <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Organization Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Slug</label>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value.toLowerCase())}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Legal Name
                    </label>
                    <input
                      type="text"
                      value={legalName}
                      onChange={(e) => setLegalName(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Industry
                    </label>
                    <input
                      type="text"
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Size</label>
                    <select
                      value={organizationSize}
                      onChange={(e) => setOrganizationSize(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="">Unspecified</option>
                      <option value="1-10">1-10</option>
                      <option value="11-50">11-50</option>
                      <option value="51-200">51-200</option>
                      <option value="201-1000">201-1000</option>
                      <option value="1000+">1000+</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Website</label>
                    <input
                      type="url"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Contact Phone
                    </label>
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Logo URL</label>
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://cdn.example.com/logo.png"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <button
                    type="button"
                    disabled={lifecycleBusy}
                    onClick={() => void handleArchive()}
                    className="inline-flex items-center px-3.5 py-2 rounded-lg border border-red-300 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
                  >
                    <Archive className="w-4 h-4 mr-1.5" /> Archive Organization
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                    ) : (
                      <Save className="w-4 h-4 mr-1.5" />
                    )}
                    Save Profile
                  </button>
                </div>
              </form>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
