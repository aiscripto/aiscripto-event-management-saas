'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Archive, ArrowLeft, ExternalLink, History, Loader2, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface EventDetail {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  eventType: string;
  summary: string | null;
  descriptionHtml: string | null;
  tags: string[];
  eventFormat: 'IN_PERSON' | 'VIRTUAL' | 'HYBRID';
  status: string;
  registrationStatus: string;
  visibility: 'PUBLIC' | 'UNLISTED' | 'PRIVATE';
  startAt: string;
  endAt: string;
  timezone: string;
  capacity: number | null;
  virtualJoinUrl: string | null;
  lockVersion: number;
}

export function EventDetailView({ eventId }: { eventId: string }) {
  const router = useRouter();
  const { activeTenant, activePermissions, tenantScopeKey, tenantFetch } = useTenant();
  const initialTenantRef = useRef<string | null>(null);

  const [event, setEvent] = useState<EventDetail | null>(null);
  const [alerts, setAlerts] = useState<Array<{ id: string; severity: string; message: string; actionHref: string }>>([]);
  const [activity, setActivity] = useState<Array<{ id: string; occurredAt: string; action: string; actorName: string | null; actorEmail: string | null }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [descriptionHtml, setDescriptionHtml] = useState('');
  const [eventFormat, setEventFormat] = useState<'IN_PERSON' | 'VIRTUAL' | 'HYBRID'>('IN_PERSON');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'UNLISTED' | 'PRIVATE'>('PUBLIC');
  const [timezone, setTimezone] = useState('UTC');
  const [capacity, setCapacity] = useState('');

  const canWrite = activePermissions.has('events.write');

  // Redirect to /events if the user switches organizations while viewing an event
  useEffect(() => {
    if (!activeTenant) return;
    if (initialTenantRef.current === null) {
      initialTenantRef.current = activeTenant.tenantId;
    } else if (initialTenantRef.current !== activeTenant.tenantId) {
      router.push('/events');
    }
  }, [activeTenant, router, tenantScopeKey]);

  const loadEvent = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const [res, alertsRes, actRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}`),
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/alerts`),
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/activity?limit=15`),
      ]);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Event not found.');
      const ev: EventDetail = json.data.event;
      setEvent(ev);
      if (alertsRes.ok) {
        const aJson = await alertsRes.json();
        setAlerts(aJson.data?.alerts ?? []);
      }
      if (actRes.ok) {
        const actJson = await actRes.json();
        setActivity(actJson.data?.activity ?? []);
      }
      setTitle(ev.title);
      setSlug(ev.slug);
      setSummary(ev.summary ?? '');
      setDescriptionHtml(ev.descriptionHtml ?? '');
      setEventFormat(ev.eventFormat);
      setVisibility(ev.visibility);
      setTimezone(ev.timezone);
      setCapacity(ev.capacity !== null ? String(ev.capacity) : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load event.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch, eventId]);

  useEffect(() => {
    void loadEvent();
  }, [loadEvent]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!activeTenant || !event) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${event.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          summary: summary.trim(),
          descriptionHtml: descriptionHtml.trim() || null,
          eventFormat,
          visibility,
          timezone: timezone.trim(),
          capacity: capacity.trim() ? Number(capacity) : null,
          expectedLockVersion: event.lockVersion,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to save changes.');
      setEvent(json.data.event);
      setSuccess('Event details updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveOrRestore() {
    if (!activeTenant || !event) return;
    const isArchived = event.status === 'ARCHIVED';
    const res = await tenantFetch(
      `/api/v1/tenants/current/events/${event.id}/${isArchived ? 'restore' : 'archive'}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: isArchived ? 'Restored by manager' : 'Archived by manager' }),
      }
    );
    const json = await res.json();
    if (res.ok) {
      setEvent(json.data.event);
      setSuccess(isArchived ? 'Event restored to draft.' : 'Event archived.');
    } else {
      setError(json?.detail || 'Failed to change archive status.');
    }
  }

  async function handleDelete() {
    if (!activeTenant || !event) return;
    if (!window.confirm('Delete this draft/archived event permanently from active views?')) return;
    const res = await tenantFetch(`/api/v1/tenants/current/events/${event.id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      router.push('/events');
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to delete event.');
    }
  }

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading event...
      </div>
    );
  }

  if (!event) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-md w-full text-center">
          <p className="text-sm text-rose-700 mb-4">{error || 'Event not found.'}</p>
          <Link href="/events" className="text-sm font-medium text-blue-600 hover:underline">
            Return to Events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/events"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-800">
              {event.status}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              Reg: {event.registrationStatus}
            </span>
            {event.status === 'PUBLISHED' && event.visibility !== 'PRIVATE' && activeTenant && (
              <Link
                href={`/e/${encodeURIComponent(activeTenant.organizationSlug)}/${encodeURIComponent(event.slug)}`}
                target="_blank"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100"
              >
                <ExternalLink className="w-3.5 h-3.5" /> View Live Page
              </Link>
            )}
            <Link
              href={`/events/${event.id}/public-page`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              Public Page
            </Link>
            <Link
              href={`/events/${event.id}/capacity`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              Capacity & Waitlist
            </Link>
            <Link
              href={`/events/${event.id}/registration`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              Registration
            </Link>
            <Link
              href={`/events/${event.id}/agenda`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              Tracks & Agenda
            </Link>
            <Link
              href={`/events/${event.id}/schedule`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50"
            >
              Schedule & Sessions
            </Link>
            <Link
              href={`/events/${event.id}/publishing`}
              className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
            >
              Lifecycle & Publishing
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}
        {success && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold text-slate-900">Event Overview & Details</h1>
            <span className="text-xs text-slate-400">v{event.lockVersion}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
              <input
                type="text"
                value={title}
                disabled={!canWrite}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Slug</label>
              <input
                type="text"
                value={slug}
                disabled={!canWrite}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Summary</label>
            <textarea
              rows={2}
              value={summary}
              disabled={!canWrite}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={4}
              value={descriptionHtml}
              disabled={!canWrite}
              onChange={(e) => setDescriptionHtml(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Format</label>
              <select
                value={eventFormat}
                disabled={!canWrite}
                onChange={(e) => setEventFormat(e.target.value as EventDetail['eventFormat'])}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="IN_PERSON">In-Person</option>
                <option value="VIRTUAL">Virtual</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Visibility</label>
              <select
                value={visibility}
                disabled={!canWrite}
                onChange={(e) => setVisibility(e.target.value as EventDetail['visibility'])}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="PUBLIC">Public</option>
                <option value="UNLISTED">Unlisted</option>
                <option value="PRIVATE">Private</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Timezone</label>
              <input
                type="text"
                value={timezone}
                disabled={!canWrite}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Capacity</label>
              <input
                type="number"
                min={0}
                value={capacity}
                disabled={!canWrite}
                onChange={(e) => setCapacity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleArchiveOrRestore()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {event.status === 'ARCHIVED' ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" /> Restore Draft
                    </>
                  ) : (
                    <>
                      <Archive className="w-3.5 h-3.5" /> Archive Event
                    </>
                  )}
                </button>
                {(event.status === 'DRAFT' || event.status === 'ARCHIVED') && (
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Operational Alerts
            </h2>
            {alerts.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No operational alerts for this event.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {alerts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">
                    <span>{a.message}</span>
                    <Link href={a.actionHref} className="font-semibold underline shrink-0">
                      Open
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <History className="w-4 h-4 text-blue-600" /> Event Activity Timeline
            </h2>
            {activity.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No activity recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 max-h-56 overflow-y-auto text-xs">
                {activity.map((item) => (
                  <li key={item.id} className="border-b border-slate-100 pb-2 last:border-0">
                    <div className="font-medium text-slate-800">{item.action.replace(/^EVENT_/, '').replace(/_/g, ' ')}</div>
                    <div className="text-slate-500">
                      {item.actorName ?? item.actorEmail ?? 'System'} · {new Date(item.occurredAt).toLocaleString()}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
    </div>
  );
}
