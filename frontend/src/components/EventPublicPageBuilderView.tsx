'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Loader2, Save } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface PublicPageConfig {
  accentColor: string;
  backgroundStyle: 'light' | 'slate' | 'warm';
  fontPair: 'modern' | 'editorial' | 'mono';
  buttonStyle: 'solid' | 'outline' | 'pill';
  ctaLabel: string;
  showHero: boolean;
  showAbout: boolean;
  showSchedule: boolean;
  showSpeakers: boolean;
  showVenue: boolean;
  showSponsors: boolean;
  showRegistrationCta: boolean;
  showFooter: boolean;
  footerText: string | null;
}

export function EventPublicPageBuilderView({ eventId }: { readonly eventId: string }) {
  const { activeTenant, tenantFetch } = useTenant();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [eventSlug, setEventSlug] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState<string>('Event');
  const [config, setConfig] = useState<PublicPageConfig | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!activeTenant) return;
      setLoading(true);
      try {
        const [evRes, cfgRes] = await Promise.all([
          tenantFetch(`/api/v1/tenants/current/events/${eventId}`),
          tenantFetch(`/api/v1/tenants/current/events/${eventId}/public-page-config`),
        ]);
        if (!active) return;
        if (evRes.ok) {
          const evJson = await evRes.json();
          setEventSlug(evJson.data?.event?.slug ?? null);
          setEventTitle(evJson.data?.event?.title ?? 'Event');
        }
        if (cfgRes.ok) {
          const cfgJson = await cfgRes.json();
          setConfig(cfgJson.data?.config ?? null);
        } else {
          setError('Failed to load public page configuration.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [activeTenant, eventId, tenantFetch]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/public-page-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.detail || 'Failed to save public page settings.');
      } else {
        setConfig(json.data.config);
        setSuccess('Public page theme and section configuration saved.');
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading public page builder...
      </div>
    );
  }

  if (!config) {
    return <div className="p-6 text-sm text-rose-700">{error ?? 'Configuration unavailable.'}</div>;
  }

  const publicUrl =
    activeTenant && eventSlug
      ? `/e/${encodeURIComponent(activeTenant.organizationSlug)}/${encodeURIComponent(eventSlug)}`
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/events/${eventId}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to {eventTitle}
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">Public Page Builder & Theme</h1>
          <p className="text-sm text-slate-600">
            Customize public page sections, approved theme tokens, and call-to-action presentation.
          </p>
        </div>

        {publicUrl && (
          <Link
            href={publicUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <ExternalLink className="w-3.5 h-3.5" /> View Public Page
          </Link>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="pb-accent" className="block text-xs font-medium text-slate-700">
              Primary Brand Color (Hex)
            </label>
            <input
              id="pb-accent"
              type="text"
              value={config.accentColor}
              onChange={(e) => setConfig({ ...config, accentColor: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="pb-bg" className="block text-xs font-medium text-slate-700">
              Background Style
            </label>
            <select
              id="pb-bg"
              value={config.backgroundStyle}
              onChange={(e) =>
                setConfig({ ...config, backgroundStyle: e.target.value as 'light' | 'slate' | 'warm' })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="light">Clean Light</option>
              <option value="slate">Soft Slate</option>
              <option value="warm">Warm Paper</option>
            </select>
          </div>

          <div>
            <label htmlFor="pb-font" className="block text-xs font-medium text-slate-700">
              Typography Pairing
            </label>
            <select
              id="pb-font"
              value={config.fontPair}
              onChange={(e) =>
                setConfig({ ...config, fontPair: e.target.value as 'modern' | 'editorial' | 'mono' })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="modern">Modern Sans</option>
              <option value="editorial">Editorial Serif</option>
              <option value="mono">Technical Mono</option>
            </select>
          </div>

          <div>
            <label htmlFor="pb-btn" className="block text-xs font-medium text-slate-700">
              Button Style
            </label>
            <select
              id="pb-btn"
              value={config.buttonStyle}
              onChange={(e) =>
                setConfig({ ...config, buttonStyle: e.target.value as 'solid' | 'outline' | 'pill' })
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="solid">Solid Rounded</option>
              <option value="pill">Pill</option>
              <option value="outline">Outline</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pb-cta" className="block text-xs font-medium text-slate-700">
              Registration CTA Label
            </label>
            <input
              id="pb-cta"
              type="text"
              value={config.ctaLabel}
              onChange={(e) => setConfig({ ...config, ctaLabel: e.target.value })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pb-footer" className="block text-xs font-medium text-slate-700">
              Custom Footer Text (optional)
            </label>
            <input
              id="pb-footer"
              type="text"
              value={config.footerText ?? ''}
              onChange={(e) => setConfig({ ...config, footerText: e.target.value || null })}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <fieldset className="border-t border-slate-100 pt-5">
          <legend className="text-sm font-semibold text-slate-900">Visible Page Sections</legend>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm text-slate-700">
            {(
              [
                ['showHero', 'Hero & Key Info'],
                ['showAbout', 'About Section'],
                ['showSchedule', 'Schedule & Agenda'],
                ['showSpeakers', 'Speakers'],
                ['showVenue', 'Venue & Access'],
                ['showSponsors', 'Sponsors'],
                ['showRegistrationCta', 'Registration CTA'],
                ['showFooter', 'Footer'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config[key]}
                  onChange={(e) => setConfig({ ...config, [key]: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end border-t border-slate-100 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Public Page Config'}
          </button>
        </div>
      </form>
    </div>
  );
}
