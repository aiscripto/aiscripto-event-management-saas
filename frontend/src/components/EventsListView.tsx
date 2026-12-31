'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Video,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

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
  updatedAt: string;
}

interface DashboardOverview {
  summary: {
    totalEvents: number;
    draftEvents: number;
    scheduledEvents: number;
    publishedEvents: number;
    upcomingEvents: number;
    ongoingEvents: number;
    completedEvents: number;
    cancelledEvents: number;
    archivedEvents: number;
  };
  distributions: {
    byStatus: Array<{ status: string; count: number }>;
    byFormat: Array<{ format: string; count: number }>;
  };
  capacitySummary: {
    configuredEvents: number;
    totalConfiguredCapacity: number;
    totalCommittedCapacity: number;
    utilizationPct: number;
  };
  alerts: Array<{
    id: string;
    eventId: string;
    eventTitle: string;
    code: string;
    severity: 'HIGH' | 'MEDIUM' | 'LOW';
    message: string;
    actionHref: string;
  }>;
  recentActivity: Array<{
    id: string;
    occurredAt: string;
    action: string;
    targetId: string | null;
    actorName: string | null;
    actorEmail: string | null;
  }>;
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

const ALERT_BADGE: Record<string, string> = {
  HIGH: 'bg-rose-50 text-rose-700 border-rose-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  LOW: 'bg-slate-50 text-slate-700 border-slate-200',
};

export function EventsListView() {
  const router = useRouter();
  const { status: authStatus } = useAuth();
  const { activeTenant, activePermissions, tenantScopeKey, loading: tenantLoading, tenantFetch } = useTenant();

  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [events, setEvents] = useState<EventSummaryItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [formatFilter, setFormatFilter] = useState('');
  const [sortBy, setSortBy] = useState<'startAt' | 'createdAt' | 'title'>('startAt');
  const [showArchived, setShowArchived] = useState(false);
  const [offset, setOffset] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [busyAction, setBusyAction] = useState(false);

  const limit = 12;
  const canWrite = activePermissions.size === 0 || activePermissions.has('events.write');

  const fetchDashboardAndEvents = useCallback(async () => {
    if (!activeTenant) {
      setOverview(null);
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
      if (typeFilter) params.set('eventType', typeFilter);
      if (formatFilter) params.set('eventFormat', formatFilter);
      if (showArchived) params.set('includeArchived', 'true');
      params.set('sortBy', sortBy);
      params.set('sortDir', sortBy === 'title' ? 'asc' : 'desc');
      params.set('limit', String(limit));
      params.set('offset', String(offset));

      const [dashRes, listRes] = await Promise.all([
        tenantFetch('/api/v1/tenants/current/events/dashboard'),
        tenantFetch(`/api/v1/tenants/current/events?${params.toString()}`),
      ]);

      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        setOverview(dashJson.data?.overview ?? null);
      }

      const listJson = await listRes.json();
      if (!listRes.ok) {
        throw new Error(listJson?.detail || listJson?.title || 'Failed to load events.');
      }
      setEvents(listJson.data.events ?? []);
      setTotalCount(Number(listJson.data.totalCount ?? 0));
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events dashboard.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, q, statusFilter, typeFilter, formatFilter, showArchived, sortBy, offset, tenantFetch]);

  useEffect(() => {
    if (authStatus === 'authenticated' && !tenantLoading) {
      void fetchDashboardAndEvents();
    } else if (authStatus === 'unauthenticated') {
      setLoading(false);
    }
  }, [authStatus, tenantLoading, tenantScopeKey, fetchDashboardAndEvents]);

  function toggleSelectAll() {
    if (selectedIds.size === events.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(events.map((e) => e.id)));
    }
  }

  function toggleSelect(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  async function handleDuplicate(eventId: string) {
    setBusyAction(true);
    setError(null);
    setNotice(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/duplicate`, {
        method: 'POST',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.detail || 'Failed to duplicate event.');
      } else {
        setNotice(`Duplicated as "${json.data.event.title}".`);
        await fetchDashboardAndEvents();
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleBulkArchive() {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Archive ${selectedIds.size} selected event(s)?`)) return;
    setBusyAction(true);
    setError(null);
    setNotice(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/events/bulk/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventIds: Array.from(selectedIds), reason: 'Bulk archived from dashboard' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json?.detail || 'Bulk archive failed.');
      } else {
        setNotice(`Archived ${json.data.archivedCount} event(s).`);
        await fetchDashboardAndEvents();
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handleExportCsv(ids?: string[]) {
    setBusyAction(true);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/events/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ids && ids.length > 0 ? { eventIds: ids } : {}),
      });
      if (!res.ok) {
        setError('Failed to export events CSV.');
        return;
      }
      const csv = await res.text();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'events-export.csv';
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setBusyAction(false);
    }
  }

  if (authStatus === 'loading' || tenantLoading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading event operations...
      </div>
    );
  }

  if (!activeTenant) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Select or create an organization in your workspace to manage events.</p>
        <Link href="/workspace" className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline">
          Open Workspace Hub
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Event Management Dashboard</h1>
          <p className="text-sm text-slate-600">
            Centralized operations, metrics, alerts, and quick actions for {activeTenant.organizationName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyAction}
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          {canWrite && (
            <Link
              href="/events/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="w-3.5 h-3.5" /> New Event
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">{notice}</div>
      )}

      {overview && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
            {[
              { label: 'Total Events', value: overview.summary.totalEvents },
              { label: 'Published', value: overview.summary.publishedEvents },
              { label: 'Upcoming', value: overview.summary.upcomingEvents },
              { label: 'Drafts', value: overview.summary.draftEvents },
              {
                label: 'Capacity Used',
                value:
                  overview.capacitySummary.configuredEvents > 0
                    ? `${overview.capacitySummary.utilizationPct}%`
                    : '—',
              },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{card.label}</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">{card.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <AlertTriangle className="w-4 h-4 text-amber-500" /> Operational Alerts
                </h2>
                <span className="text-xs text-slate-500">{overview.alerts.length} active</span>
              </div>
              {overview.alerts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">All active events look healthy. No operational alerts.</p>
              ) : (
                <ul className="mt-3 space-y-2 max-h-52 overflow-y-auto">
                  {overview.alerts.slice(0, 8).map((alert) => (
                    <li
                      key={alert.id}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${ALERT_BADGE[alert.severity] ?? ALERT_BADGE.LOW}`}
                    >
                      <div>
                        <span className="font-semibold">{alert.eventTitle}:</span> {alert.message}
                      </div>
                      <Link href={alert.actionHref} className="shrink-0 font-semibold underline">
                        Resolve
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <History className="w-4 h-4 text-blue-600" /> Recent Activity
              </h2>
              {overview.recentActivity.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">No recorded event activity yet.</p>
              ) : (
                <ul className="mt-3 space-y-2.5 max-h-52 overflow-y-auto text-xs">
                  {overview.recentActivity.slice(0, 8).map((item) => (
                    <li key={item.id} className="border-b border-slate-100 pb-2 last:border-0">
                      <div className="font-medium text-slate-800">{item.action.replace(/^EVENT_/, '').replace(/_/g, ' ')}</div>
                      <div className="text-slate-500">
                        {item.actorName ?? item.actorEmail ?? 'System'} ·{' '}
                        {new Date(item.occurredAt).toLocaleString()}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setOffset(0);
              }}
              placeholder="Search events by title, slug, or summary..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setOffset(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="PUBLISHED">Published</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setOffset(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Types</option>
            <option value="CONFERENCE">Conference</option>
            <option value="WORKSHOP">Workshop</option>
            <option value="WEBINAR">Webinar</option>
            <option value="SEMINAR">Seminar</option>
            <option value="NETWORKING">Networking</option>
          </select>

          <select
            aria-label="Filter by format"
            value={formatFilter}
            onChange={(e) => {
              setFormatFilter(e.target.value);
              setOffset(0);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Formats</option>
            <option value="IN_PERSON">In-Person</option>
            <option value="VIRTUAL">Virtual</option>
            <option value="HYBRID">Hybrid</option>
          </select>

          <select
            aria-label="Sort events"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'startAt' | 'createdAt' | 'title')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="startAt">Sort: Event Date</option>
            <option value="createdAt">Sort: Created Date</option>
            <option value="title">Sort: Title (A–Z)</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => {
                setShowArchived(e.target.checked);
                setOffset(0);
              }}
              className="rounded border-slate-300"
            />
            Show Archived
          </label>

          <div className="ml-auto flex items-center rounded-lg border border-slate-200 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Table view"
              className={`rounded-md p-1.5 ${viewMode === 'table' ? 'bg-slate-100 text-slate-900' : 'text-slate-500'}`}
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-label="Card view"
              className={`rounded-md p-1.5 ${viewMode === 'cards' ? 'bg-slate-100 text-slate-900' : 'text-slate-500'}`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs">
            <span className="font-semibold text-blue-900">{selectedIds.size} event(s) selected</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleExportCsv(Array.from(selectedIds))}
                className="rounded-md bg-white px-2.5 py-1 font-medium text-slate-700 border border-slate-200 hover:bg-slate-50"
              >
                Export Selected
              </button>
              {canWrite && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => void handleBulkArchive()}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 font-medium text-white hover:bg-amber-700"
                >
                  <Archive className="w-3.5 h-3.5" /> Bulk Archive
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-12 flex items-center justify-center text-slate-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading events...
          </div>
        ) : events.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No events match your current filters.
          </div>
        ) : viewMode === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-3">
                    <input
                      type="checkbox"
                      aria-label="Select all events"
                      checked={selectedIds.size === events.length && events.length > 0}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="py-2.5 pr-4">Event</th>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Format</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Registration</th>
                  <th className="py-2.5 pr-4">Capacity</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${ev.title}`}
                        checked={selectedIds.has(ev.id)}
                        onChange={() => toggleSelect(ev.id)}
                      />
                    </td>
                    <td className="py-3 pr-4">
                      <Link href={`/events/${ev.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
                        {ev.title}
                      </Link>
                      <div className="text-xs text-slate-500">/{ev.slug}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {new Date(ev.startAt).toLocaleDateString()} ({ev.timezone})
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {ev.eventFormat.replace('_', ' ')}
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[ev.status] ?? 'bg-slate-100 text-slate-700'}`}>
                        {ev.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{ev.registrationStatus}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{ev.capacity ?? 'Unlimited'}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => router.push(`/events/${ev.id}`)}
                          className="rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Manage
                        </button>
                        {canWrite && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleDuplicate(ev.id)}
                            title="Duplicate event"
                            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {ev.status === 'PUBLISHED' && ev.visibility !== 'PRIVATE' && (
                          <Link
                            href={`/e/${encodeURIComponent(activeTenant.organizationSlug)}/${encodeURIComponent(ev.slug)}`}
                            target="_blank"
                            title="View public page"
                            className="rounded-md border border-slate-200 p-1 text-blue-600 hover:bg-blue-50"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <div key={ev.id} className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[ev.status] ?? 'bg-slate-100 text-slate-700'}`}>
                      {ev.status}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      {ev.eventFormat === 'VIRTUAL' ? <Video className="w-3.5 h-3.5" /> : ev.eventFormat === 'HYBRID' ? <Globe className="w-3.5 h-3.5" /> : <MapPin className="w-3.5 h-3.5" />}
                      {ev.eventFormat.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="mt-2 font-semibold text-slate-900">
                    <Link href={`/events/${ev.id}`} className="hover:text-blue-600">
                      {ev.title}
                    </Link>
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(ev.startAt).toLocaleDateString()} ({ev.timezone})
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <Link href={`/events/${ev.id}/publishing`} className="font-medium text-blue-600 hover:underline">
                    Publishing & Status
                  </Link>
                  <Link href={`/events/${ev.id}/capacity`} className="font-medium text-slate-600 hover:underline">
                    Capacity
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}

        {totalCount > limit && (
          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
            <span>
              Showing {offset + 1}–{Math.min(offset + limit, totalCount)} of {totalCount}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
                className="rounded-md border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={offset + limit >= totalCount}
                onClick={() => setOffset(offset + limit)}
                className="rounded-md border border-slate-200 px-3 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
