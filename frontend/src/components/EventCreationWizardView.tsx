'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  MapPin,
  Palette,
  Tag,
  Upload,
  Users,
} from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

const STEP_ICONS = [
  <FileText key="basic" className="w-4 h-4" />,
  <Tag key="type" className="w-4 h-4" />,
  <Calendar key="date" className="w-4 h-4" />,
  <MapPin key="loc" className="w-4 h-4" />,
  <Users key="reg" className="w-4 h-4" />,
  <Palette key="brand" className="w-4 h-4" />,
  <CheckCircle2 key="review" className="w-4 h-4" />,
] as const;

const STEPS = [
  'Basic Info',
  'Type & Format',
  'Date & Timezone',
  'Location',
  'Registration',
  'Branding & Media',
  'Review & Save',
] as const;

const EVENT_TYPES = [
  'CONFERENCE',
  'CORPORATE',
  'SEMINAR',
  'WORKSHOP',
  'WEBINAR',
  'TRAINING',
  'TRADE_SHOW',
  'EXHIBITION',
  'NETWORKING',
  'COMMUNITY',
  'PRODUCT_LAUNCH',
  'FUNDRAISING',
  'HYBRID_SUMMIT',
  'PRIVATE_GATHERING',
  'CUSTOM',
] as const;

interface WizardState {
  title: string;
  subtitle: string;
  slug: string;
  summary: string;
  descriptionHtml: string;
  tagsText: string;
  eventType: string;
  eventFormat: 'IN_PERSON' | 'VIRTUAL' | 'HYBRID';
  startAt: string;
  endAt: string;
  timezone: string;
  venueName: string;
  addressLine1: string;
  city: string;
  country: string;
  roomDetails: string;
  virtualPlatform: string;
  virtualDescription: string;
  virtualJoinUrl: string;
  visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  registrationStatus: 'NOT_OPEN' | 'OPEN' | 'PAUSED' | 'WAITLIST_ONLY' | 'CLOSED';
  capacity: string;
  regOpenAt: string;
  regCloseAt: string;
  accentColor: string;
  organizerName: string;
  contactEmail: string;
  websiteUrl: string;
  bannerFileId: string | null;
  logoFileId: string | null;
}

const DEFAULT_START = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 16);
const DEFAULT_END = new Date(Date.now() + 8 * 86400_000).toISOString().slice(0, 16);

const INITIAL_STATE: WizardState = {
  title: '',
  subtitle: '',
  slug: '',
  summary: '',
  descriptionHtml: '',
  tagsText: '',
  eventType: 'CONFERENCE',
  eventFormat: 'IN_PERSON',
  startAt: DEFAULT_START,
  endAt: DEFAULT_END,
  timezone: 'UTC',
  venueName: '',
  addressLine1: '',
  city: '',
  country: '',
  roomDetails: '',
  virtualPlatform: '',
  virtualDescription: '',
  virtualJoinUrl: '',
  visibility: 'PUBLIC',
  registrationStatus: 'NOT_OPEN',
  capacity: '',
  regOpenAt: '',
  regCloseAt: '',
  accentColor: '#2563EB',
  organizerName: '',
  contactEmail: '',
  websiteUrl: '',
  bannerFileId: null,
  logoFileId: null,
};

export function EventCreationWizardView() {
  const router = useRouter();
  const { activeTenant, tenantFetch } = useTenant();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<WizardState>(INITIAL_STATE);
  const [slugStatus, setSlugStatus] = useState<{ checked: boolean; available: boolean; message?: string }>({
    checked: false,
    available: true,
  });
  const [uploading, setUploading] = useState<'BANNER' | 'LOGO' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Restore saved draft per tenant from sessionStorage
  useEffect(() => {
    if (!activeTenant) return;
    const key = `aiscripto:event-wizard:${activeTenant.tenantId}`;
    const raw = typeof window !== 'undefined' ? window.sessionStorage.getItem(key) : null;
    if (raw) {
      try {
        setForm({ ...INITIAL_STATE, ...JSON.parse(raw) });
      } catch {
        // ignore corrupted draft
      }
    }
  }, [activeTenant]);

  // Persist wizard progress in sessionStorage
  useEffect(() => {
    if (!activeTenant || typeof window === 'undefined') return;
    const key = `aiscripto:event-wizard:${activeTenant.tenantId}`;
    window.sessionStorage.setItem(key, JSON.stringify(form));
  }, [activeTenant, form]);

  function updateField<K extends keyof WizardState>(key: K, value: WizardState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function checkSlug(candidate: string) {
    if (!activeTenant || candidate.trim().length < 3) return;
    const res = await tenantFetch(
      `/api/v1/tenants/current/events/slug-availability?slug=${encodeURIComponent(candidate)}`
    );
    if (res.ok) {
      const json = await res.json();
      setSlugStatus({
        checked: true,
        available: Boolean(json.data.available),
        message: json.data.reason,
      });
    }
  }

  async function handleImageUpload(kind: 'BANNER' | 'LOGO', file: File) {
    if (!activeTenant) return;
    setUploading(kind);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await tenantFetch('/api/v1/tenants/current/events/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind,
          filename: file.name,
          contentType: file.type,
          dataBase64: dataUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Media upload failed.');
      if (kind === 'BANNER') updateField('bannerFileId', json.data.media.fileId);
      if (kind === 'LOGO') updateField('logoFileId', json.data.media.fileId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(null);
    }
  }

  async function handleSubmit() {
    if (!activeTenant) return;
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        slug: form.slug.trim() || undefined,
        eventType: form.eventType,
        eventFormat: form.eventFormat,
        summary: form.summary.trim(),
        descriptionHtml: form.descriptionHtml.trim() || null,
        tags: form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        startAt: new Date(form.startAt).toISOString(),
        endAt: new Date(form.endAt).toISOString(),
        timezone: form.timezone.trim() || 'UTC',
        visibility: form.visibility,
        registrationStatus: form.registrationStatus,
        capacity: form.capacity.trim() ? Number(form.capacity) : null,
        regOpenAt: form.regOpenAt ? new Date(form.regOpenAt).toISOString() : null,
        regCloseAt: form.regCloseAt ? new Date(form.regCloseAt).toISOString() : null,
        virtualJoinUrl: form.virtualJoinUrl.trim() || null,
        bannerFileId: form.bannerFileId,
        branding: {
          logoFileId: form.logoFileId,
          accentColor: form.accentColor || null,
        },
        organizerMeta: {
          organizerName: form.organizerName.trim() || null,
          contactEmail: form.contactEmail.trim() || null,
          websiteUrl: form.websiteUrl.trim() || null,
        },
        locationDetails: {
          venueName: form.venueName.trim() || null,
          addressLine1: form.addressLine1.trim() || null,
          city: form.city.trim() || null,
          country: form.country.trim() || null,
          roomDetails: form.roomDetails.trim() || null,
          virtualPlatform: form.virtualPlatform.trim() || null,
          virtualDescription: form.virtualDescription.trim() || null,
        },
      };

      const res = await tenantFetch('/api/v1/tenants/current/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        const fieldMsg = Array.isArray(json?.errors)
          ? json.errors.map((e: { field: string; message: string }) => `${e.field}: ${e.message}`).join('; ')
          : null;
        throw new Error(fieldMsg || json?.detail || 'Failed to create event.');
      }

      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(`aiscripto:event-wizard:${activeTenant.tenantId}`);
      }
      router.push(`/events/${json.data.event.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create event.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>
          <span className="text-xs font-medium text-slate-500">
            Step {step + 1} of {STEPS.length}: {STEPS[step]}
          </span>
        </div>

        {/* Tabbed Stepper (matches OrganizationHubView) */}
        <div
          role="tablist"
          aria-label="Event creation steps"
          className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-slate-200 pb-0 w-full"
        >
          {STEPS.map((label, idx) => {
            const isActive = idx === step;
            const isDone = idx < step;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStep(idx)}
                className={`group inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium whitespace-nowrap rounded-t-xl border transition-colors cursor-pointer -mb-px shrink-0 ${
                  isActive
                    ? 'bg-white text-slate-900 border-slate-200 border-b-white shadow-sm'
                    : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900 hover:bg-white/60'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600 group-hover:bg-slate-300'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className={isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'}>
                  {STEP_ICONS[idx]}
                </span>
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-sm">
          {step === 0 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Basic Information</h2>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Event Name *</label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="Global SaaS Architecture Summit 2027"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Event Slug</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => updateField('slug', e.target.value)}
                    onBlur={() => void checkSlug(form.slug)}
                    placeholder="global-saas-summit-2027 (auto-generated if blank)"
                    className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => void checkSlug(form.slug || form.title)}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    Check Slug
                  </button>
                </div>
                {slugStatus.checked && (
                  <p className={`text-xs mt-1 ${slugStatus.available ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {slugStatus.available ? 'Slug is available.' : slugStatus.message || 'Slug unavailable.'}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Summary *</label>
                <textarea
                  rows={2}
                  value={form.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  placeholder="Concise overview shown on event cards and search listings."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Description</label>
                <textarea
                  rows={4}
                  value={form.descriptionHtml}
                  onChange={(e) => updateField('descriptionHtml', e.target.value)}
                  placeholder="Detailed event program, audience, and highlights."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={form.tagsText}
                  onChange={(e) => updateField('tagsText', e.target.value)}
                  placeholder="saas, engineering, enterprise"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Event Type & Format</h2>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Event Type *</label>
                <select
                  value={form.eventType}
                  onChange={(e) => updateField('eventType', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Delivery Format *</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['IN_PERSON', 'VIRTUAL', 'HYBRID'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => updateField('eventFormat', fmt)}
                      className={`p-3 rounded-xl border text-left ${
                        form.eventFormat === fmt
                          ? 'border-blue-600 bg-blue-50 text-blue-800'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <div className="text-sm font-semibold">{fmt.replace('_', ' ')}</div>
                      <div className="text-xs opacity-80 mt-0.5">
                        {fmt === 'IN_PERSON'
                          ? 'Physical venue & rooms'
                          : fmt === 'VIRTUAL'
                            ? 'Online stream or webinar'
                            : 'Physical + virtual attendance'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Date & Timezone</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    value={form.startAt}
                    onChange={(e) => updateField('startAt', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">End Date & Time *</label>
                  <input
                    type="datetime-local"
                    value={form.endAt}
                    onChange={(e) => updateField('endAt', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">IANA Timezone *</label>
                <input
                  type="text"
                  value={form.timezone}
                  onChange={(e) => updateField('timezone', e.target.value)}
                  placeholder="UTC, America/New_York, Europe/London"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Venue & Location</h2>
              {(form.eventFormat === 'IN_PERSON' || form.eventFormat === 'HYBRID') && (
                <div className="space-y-3 border-b border-slate-100 pb-4">
                  <h3 className="text-sm font-semibold text-slate-800">Physical Venue</h3>
                  <input
                    type="text"
                    value={form.venueName}
                    onChange={(e) => updateField('venueName', e.target.value)}
                    placeholder="Venue Name (e.g. Moscone Center)"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="text"
                    value={form.addressLine1}
                    onChange={(e) => updateField('addressLine1', e.target.value)}
                    placeholder="Street Address"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={form.city}
                      onChange={(e) => updateField('city', e.target.value)}
                      placeholder="City"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={form.country}
                      onChange={(e) => updateField('country', e.target.value)}
                      placeholder="Country"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                  <input
                    type="text"
                    value={form.roomDetails}
                    onChange={(e) => updateField('roomDetails', e.target.value)}
                    placeholder="Hall / Room / Check-In Instructions"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              )}
              {(form.eventFormat === 'VIRTUAL' || form.eventFormat === 'HYBRID') && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-800">Virtual Location</h3>
                  <input
                    type="text"
                    value={form.virtualPlatform}
                    onChange={(e) => updateField('virtualPlatform', e.target.value)}
                    placeholder="Platform (Zoom, Microsoft Teams, YouTube Live)"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <input
                    type="url"
                    value={form.virtualJoinUrl}
                    onChange={(e) => updateField('virtualJoinUrl', e.target.value)}
                    placeholder="https://stream.example.com/live"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                  <textarea
                    rows={2}
                    value={form.virtualDescription}
                    onChange={(e) => updateField('virtualDescription', e.target.value)}
                    placeholder="Virtual attendance instructions"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              )}
            </>
          )}

          {step === 4 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Registration & Visibility</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Visibility</label>
                  <select
                    value={form.visibility}
                    onChange={(e) => updateField('visibility', e.target.value as WizardState['visibility'])}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="UNLISTED">Unlisted</option>
                    <option value="PRIVATE">Private</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration Status</label>
                  <select
                    value={form.registrationStatus}
                    onChange={(e) =>
                      updateField('registrationStatus', e.target.value as WizardState['registrationStatus'])
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="NOT_OPEN">Not Open</option>
                    <option value="OPEN">Open</option>
                    <option value="PAUSED">Paused</option>
                    <option value="WAITLIST_ONLY">Waitlist Only</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Capacity (optional)</label>
                <input
                  type="number"
                  min={0}
                  value={form.capacity}
                  onChange={(e) => updateField('capacity', e.target.value)}
                  placeholder="Leave blank for unlimited"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration Opens</label>
                  <input
                    type="datetime-local"
                    value={form.regOpenAt}
                    onChange={(e) => updateField('regOpenAt', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Registration Closes</label>
                  <input
                    type="datetime-local"
                    value={form.regCloseAt}
                    onChange={(e) => updateField('regCloseAt', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </>
          )}

          {step === 5 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Branding, Media & Organizer</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="border border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:bg-slate-50">
                  <Upload className="w-5 h-5 text-slate-500 mx-auto mb-1" />
                  <span className="text-xs font-medium text-slate-700 block">
                    {uploading === 'BANNER'
                      ? 'Uploading banner...'
                      : form.bannerFileId
                        ? 'Cover Banner Uploaded ✓'
                        : 'Upload Cover Banner (PNG/JPEG/WebP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImageUpload('BANNER', f);
                    }}
                  />
                </label>
                <label className="border border-dashed border-slate-300 rounded-xl p-4 text-center cursor-pointer hover:bg-slate-50">
                  <Upload className="w-5 h-5 text-slate-500 mx-auto mb-1" />
                  <span className="text-xs font-medium text-slate-700 block">
                    {uploading === 'LOGO'
                      ? 'Uploading logo...'
                      : form.logoFileId
                        ? 'Event Logo Uploaded ✓'
                        : 'Upload Event Logo (PNG/JPEG/WebP)'}
                  </span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImageUpload('LOGO', f);
                    }}
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={form.organizerName}
                  onChange={(e) => updateField('organizerName', e.target.value)}
                  placeholder="Organizer Display Name"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="email"
                  value={form.contactEmail}
                  onChange={(e) => updateField('contactEmail', e.target.value)}
                  placeholder="Contact Email"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <input
                type="url"
                value={form.websiteUrl}
                onChange={(e) => updateField('websiteUrl', e.target.value)}
                placeholder="Event Website URL (https://...)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </>
          )}

          {step === 6 && (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Review & Save Draft</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 rounded-lg p-4">
                <div>
                  <dt className="text-xs text-slate-500">Title</dt>
                  <dd className="font-medium text-slate-900">{form.title || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Type / Format</dt>
                  <dd className="font-medium text-slate-900">
                    {form.eventType} · {form.eventFormat}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Schedule ({form.timezone})</dt>
                  <dd className="font-medium text-slate-900">
                    {form.startAt} → {form.endAt}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Visibility & Registration</dt>
                  <dd className="font-medium text-slate-900">
                    {form.visibility} · {form.registrationStatus}
                  </dd>
                </div>
              </dl>
            </>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep(Math.max(0, step - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Previous
            </button>
            {step < STEPS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep(Math.min(STEPS.length - 1, step + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                Next <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Save Event Draft
              </button>
            )}
          </div>
        </div>
    </div>
  );
}
