'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Archive,
  Calendar,
  Globe,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Video,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';
import { OrganizationSelector } from '@/components/OrganizationSelector';

export interface EventSummaryItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  eventType: string;
  summary: string | null;
  eventFormat: 'IN_PERSON' | 'VIRTUAL' | 'HYBRID';
  status: string;
  registrationStatus: string;
  visibility: string;
  startAt: string;
  endAt: string;
  timezone: string;
  capacity: number | null;
  archivedAt: string | null;
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  SCHEDULED: 'bg-indigo-100 text-indigo-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
  ONGOING: 'bg-blue-100 text-blue-700',
  COMPLETED: 'bg-slate-200 text-slate-800',
  CANCELLED: 'bg-rose-100 text-rose-700',
  ARCHIVED: 'bg-amber-100 text-amber-800',
};

export function EventsListView() {
  const { status: authStatus } = useAuth();
  const { activeTenant, activePermissions, tenantScopeKey, loading: tenantLoading, tenantFetch } = useTenant();

  const [events, setEvents] = useState<EventSummaryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [offset, setOffset] = useState(0);
  const limit = 12;

  const canWrite = activePermissions.has('events.write');

  const fetchEvents = useCallback(async () => {
    if (!activeTenant) {
      setEvents([]);
      setTotalCount(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (formatFilter) params.set('eventFormat', formatFilter);
      if (showArchived) params.set('includeArchived', 'true');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      const res = await tenantFetch(`/api/v1/tenants/current/events?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.detail || json?.title || 'Failed to load events.');
      }
      setEvents(json.data.events ?? []);
      setTotalCount(Number(json.data.totalCount ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch, q, statusFilter, formatFilter, showArchived, offset]);

  useEffect(() => {
    setOffset(0);
  }, [tenantScopeKey, q, statusFilter, formatFilter, showArchived]);

  useEffect(() => {
    void fetchEvents();
  }, [fetchEvents, tenantScopeKey]);

  async function handleArchiveToggle(ev: EventSummaryItem) {
    if (!activeTenant) return;
    const isArchived = ev.status === 'ARCHIVED';
    const endpoint = isArchived
      ? `/api/v1/tenants/current/events/${ev.id}/restore`
      : `/api/v1/tenants/current/events/${ev.id}/archive`;
    const res = await tenantFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason: isArchived ? 'Restored from events list' : 'Archived from events list',
      }),
    });
    if (res.ok) {
      void fetchEvents();
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to update event archive state.');
    }
  }

  if (authStatus === 'loading' || tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading events workspace...
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <Calendar className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900">Sign in to manage events</h1>
          <Link
            href="/login"
            className="mt-4 inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/workspace" className="font-bold text-slate-900 tracking-tight shrink-0">
              EventFlow OS
            </Link>
            <div className="w-56 sm:w-68">
              <OrganizationSelector />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/speakers"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Speakers
            </Link>
            <Link
              href="/venues"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Venues
            </Link>
            <Link
              href="/workspace"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Workspace
            </Link>
            {canWrite && (
              <Link
                href="/events/new"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" /> Create Event
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Events</h1>
            <p className="text-sm text-slate-600 mt-1">
              Create, configure, and manage in-person, virtual, and hybrid events for{' '}
              <span className="font-medium text-slate-900">{activeTenant?.tenantName ?? 'your organization'}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium">
              {totalCount} {totalCount === 1 ? 'event' : 'events'}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by title, summary, or slug..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="PUBLISHED">Published</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="ARCHIVED">Archived</option>
          </select>
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700"
          >
            <option value="">All Formats</option>
            <option value="IN_PERSON">In-Person</option>
            <option value="VIRTUAL">Virtual</option>
            <option value="HYBRID">Hybrid</option>
          </select>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer px-2">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            Show Archived
          </label>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-white border border-slate-200 animate-pulse p-5" />
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <Calendar className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <h2 className="text-base font-semibold text-slate-900">No events found</h2>
            <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
              Start by launching the multi-step event creation wizard to configure your first event.
            </p>
            {canWrite && (
              <Link
                href="/events/new"
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" /> Create Your First Event
              </Link>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between hover:border-blue-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[ev.status] ?? 'bg-slate-100 text-slate-700'}`}
                    >
                      {ev.status}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      {ev.eventFormat === 'VIRTUAL' ? (
                        <Video className="w-3.5 h-3.5" />
                      ) : ev.eventFormat === 'HYBRID' ? (
                        <Globe className="w-3.5 h-3.5" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5" />
                      )}
                      {ev.eventFormat.replace('_', ' ')}
                    </span>
                  </div>
                  <Link
                    href={`/events/${ev.id}`}
                    className="text-base font-semibold text-slate-900 hover:text-blue-600 line-clamp-2"
                  >
                    {ev.title}
                  </Link>
                  <p className="text-xs text-slate-500 mt-0.5">/{ev.slug}</p>
                  {ev.summary && (
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2">{ev.summary}</p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <div>
                    <div>{new Date(ev.startAt).toLocaleDateString()}</div>
                    <div className="text-[11px]">{ev.timezone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/events/${ev.id}`}
                      className="px-2.5 py-1 rounded-md border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
                    >
                      Manage
                    </Link>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => void handleArchiveToggle(ev)}
                        title={ev.status === 'ARCHIVED' ? 'Restore Draft' : 'Archive Event'}
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        {ev.status === 'ARCHIVED' ? (
                          <RotateCcw className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalCount > limit && (
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - limit))}
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-slate-600">
              Showing {offset + 1}–{Math.min(offset + events.length, totalCount)} of {totalCount}
            </span>
            <button
              type="button"
              disabled={offset + limit >= totalCount}
              onClick={() => setOffset(offset + limit)}
              className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 bg-white disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
