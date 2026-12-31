'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  Rocket,
  XCircle,
} from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface PublishCheck {
  code: string;
  label: string;
  passed: boolean;
  message: string;
}

interface EventPreview {
  isPreview: true;
  isPubliclyAccessible: boolean;
  eventId: string;
  slug: string;
  title: string;
  summary: string | null;
  eventType: string;
  eventFormat: string;
  status: string;
  registrationStatus: string;
  visibility: string;
  startAt: string;
  endAt: string;
  timezone: string;
  capacity: number | null;
  checklist: { ready: boolean; checks: PublishCheck[] };
}

interface HistoryEntry {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  occurredAt: string;
}

export function EventPublishingView({ eventId }: { eventId: string }) {
  const { activeTenant, activePermissions, tenantFetch } = useTenant();
  const [preview, setPreview] = useState<EventPreview | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [openRegOnPublish, setOpenRegOnPublish] = useState(true);
  const [scheduleAt, setScheduleAt] = useState('');
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelConfirmed, setCancelConfirmed] = useState(false);

  const canPublish = activePermissions.has('events.publish');
  const canWrite = activePermissions.has('events.write');

  const loadAll = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const [prevRes, histRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/preview`),
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/status-history`),
      ]);
      const prevJson = await prevRes.json();
      const histJson = await histRes.json();
      if (!prevRes.ok) throw new Error(prevJson?.detail || 'Unable to load publishing state.');
      setPreview(prevJson.data.preview);
      setHistory(histRes.ok ? histJson.data.history ?? [] : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load publishing controls.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, eventId, tenantFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function runAction(
    path: string,
    method: 'POST' | 'PATCH',
    body: Record<string, unknown>,
    successMsg: string
  ) {
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        const details = Array.isArray(json?.errors)
          ? json.errors.map((e: { message: string }) => e.message).join('; ')
          : null;
        throw new Error(details || json?.detail || 'Lifecycle action failed.');
      }
      setSuccess(successMsg);
      setShowCancelDialog(false);
      setCancelReason('');
      setCancelConfirmed(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lifecycle action failed.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading publishing controls...
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md w-full text-center">
          <p className="text-sm text-rose-700 mb-3">{error || 'Event not found.'}</p>
          <Link href="/events" className="text-sm text-blue-600 font-medium hover:underline">
            Back to Events
          </Link>
        </div>
      </div>
    );
  }

  const isDraftOrScheduled = preview.status === 'DRAFT' || preview.status === 'SCHEDULED';
  const isPublishedOrOngoing = preview.status === 'PUBLISHED' || preview.status === 'ONGOING';

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={`/events/${eventId}`}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Event Details
          </Link>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-900">
              Status: {preview.status}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              Registration: {preview.registrationStatus}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
              {preview.visibility}
            </span>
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 columns: Pre-Flight Checklist & Controls */}
          <div className="lg:col-span-2 space-y-6">
            {/* Checklist */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Pre-Flight Publish Checklist</h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    preview.checklist.ready
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {preview.checklist.ready ? 'Ready to Publish' : 'Action Required'}
                </span>
              </div>
              <ul className="divide-y divide-slate-100">
                {preview.checklist.checks.map((c) => (
                  <li key={c.code} className="py-2.5 flex items-start gap-3 text-sm">
                    {c.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-medium text-slate-900">{c.label}</div>
                      <div className="text-xs text-slate-600">{c.message}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* Publishing & Lifecycle Controls */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
              <h2 className="text-base font-semibold text-slate-900">Publishing & Lifecycle Controls</h2>

              {canPublish && isDraftOrScheduled && (
                <div className="space-y-4 border-b border-slate-100 pb-5">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={openRegOnPublish}
                      onChange={(e) => setOpenRegOnPublish(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    Open registration immediately upon publishing
                  </label>
                  <button
                    type="button"
                    disabled={busy || !preview.checklist.ready}
                    onClick={() =>
                      void runAction(
                        '/publish',
                        'POST',
                        { openRegistration: openRegOnPublish },
                        'Event published successfully.'
                      )
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-40"
                  >
                    <Rocket className="w-4 h-4" /> Publish Immediately
                  </button>

                  {preview.status === 'DRAFT' && (
                    <div className="pt-2 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                      <input
                        type="datetime-local"
                        value={scheduleAt}
                        onChange={(e) => setScheduleAt(e.target.value)}
                        className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={busy || !preview.checklist.ready || !scheduleAt}
                        onClick={() =>
                          void runAction(
                            '/schedule-publish',
                            'POST',
                            { scheduledPublishAt: new Date(scheduleAt).toISOString() },
                            'Event scheduled for publication.'
                          )
                        }
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 text-sm font-medium hover:bg-indigo-100 disabled:opacity-40"
                      >
                        <CalendarClock className="w-4 h-4" /> Schedule Publish
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Registration Availability (Decoupled from Event Status) */}
              {canWrite && isPublishedOrOngoing && (
                <div className="space-y-2 border-b border-slate-100 pb-5">
                  <div className="text-sm font-medium text-slate-800">Registration Availability</div>
                  <div className="flex flex-wrap gap-2">
                    {(['NOT_OPEN', 'OPEN', 'PAUSED', 'WAITLIST_ONLY', 'CLOSED'] as const).map((rs) => (
                      <button
                        key={rs}
                        type="button"
                        disabled={busy || preview.registrationStatus === rs}
                        onClick={() =>
                          void runAction(
                            '/registration-status',
                            'PATCH',
                            { registrationStatus: rs },
                            `Registration status set to ${rs}.`
                          )
                        }
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                          preview.registrationStatus === rs
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {rs.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Operational Transitions */}
              <div className="flex flex-wrap gap-2">
                {canWrite && preview.status === 'PUBLISHED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction('/status', 'POST', { targetStatus: 'ONGOING' }, 'Event marked Ongoing.')
                    }
                    className="px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100"
                  >
                    Start Event (Ongoing)
                  </button>
                )}
                {canWrite && preview.status === 'ONGOING' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction('/status', 'POST', { targetStatus: 'COMPLETED' }, 'Event marked Completed.')
                    }
                    className="px-3.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100"
                  >
                    Complete Event
                  </button>
                )}
                {canPublish && (preview.status === 'PUBLISHED' || preview.status === 'SCHEDULED') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction('/unpublish', 'POST', {}, 'Event unpublished back to Draft.')
                    }
                    className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                  >
                    Unpublish to Draft
                  </button>
                )}
                {canPublish &&
                  (preview.status === 'SCHEDULED' ||
                    preview.status === 'PUBLISHED' ||
                    preview.status === 'ONGOING') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setShowCancelDialog(true)}
                      className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-medium hover:bg-rose-100"
                    >
                      Cancel Event
                    </button>
                  )}
              </div>

              {showCancelDialog && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-rose-800">
                    <AlertTriangle className="w-4 h-4" /> Confirm Event Cancellation
                  </div>
                  <p className="text-xs text-rose-700">
                    Cancelling immediately closes registration and logs a permanent audit entry. Automatic
                    payment refunds are not issued by this action.
                  </p>
                  <textarea
                    rows={2}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Provide cancellation reason (minimum 5 characters)..."
                    className="w-full px-3 py-2 text-sm border border-rose-200 rounded-lg bg-white"
                  />
                  <label className="flex items-center gap-2 text-xs text-rose-800">
                    <input
                      type="checkbox"
                      checked={cancelConfirmed}
                      onChange={(e) => setCancelConfirmed(e.target.checked)}
                    />
                    I confirm I want to cancel this event.
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy || !cancelConfirmed || cancelReason.trim().length < 5}
                      onClick={() =>
                        void runAction(
                          '/cancel',
                          'POST',
                          { reason: cancelReason.trim(), confirmCancellation: true },
                          'Event cancelled.'
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium disabled:opacity-40"
                    >
                      Confirm Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCancelDialog(false)}
                      className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right column: Publication Preview & Lifecycle History */}
          <div className="space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Eye className="w-4 h-4 text-blue-600" /> Publication Preview
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                <div className="font-semibold text-sm text-slate-900">{preview.title}</div>
                <div className="text-slate-500 font-mono">/{preview.slug}</div>
                {preview.summary && <p className="text-slate-600">{preview.summary}</p>}
                <div className="pt-1 text-slate-500">
                  {new Date(preview.startAt).toLocaleString()} ({preview.timezone})
                </div>
                <div className="text-[11px] font-medium text-slate-600">
                  Publicly accessible now: {preview.isPubliclyAccessible ? 'Yes' : 'No (Draft / Private)'}
                </div>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <History className="w-4 h-4 text-slate-600" /> Lifecycle History
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No status transitions recorded yet.</p>
              ) : (
                <ul className="space-y-3">
                  {history.map((h) => (
                    <li key={h.id} className="text-xs border-l-2 border-blue-200 pl-3">
                      <div className="font-semibold text-slate-800">
                        {h.fromStatus ? `${h.fromStatus} → ${h.toStatus}` : h.toStatus}
                      </div>
                      {h.reason && <div className="text-slate-600 mt-0.5">{h.reason}</div>}
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(h.occurredAt).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
