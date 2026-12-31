'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, Globe, MapPin, Search, Sparkles, Users } from 'lucide-react';

export interface PublicDiscoveryItem {
  readonly eventId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly eventSlug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly summary: string | null;
  readonly eventType: string;
  readonly eventFormat: string;
  readonly status: string;
  readonly availabilityStatus: string;
  readonly startAt: string;
  readonly endAt: string;
  readonly timezone: string;
  readonly remainingCapacity: number | null;
  readonly bannerFileId: string | null;
  readonly accentColor: string | null;
  readonly tags: readonly string[];
  readonly city: string | null;
  readonly country: string | null;
}

interface DiscoveryResponse {
  readonly items: readonly PublicDiscoveryItem[];
  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
  };
}

function formatAvailabilityBadge(status: string): { label: string; cls: string } {
  switch (status) {
    case 'AVAILABLE':
      return { label: 'Open', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    case 'LIMITED_AVAILABILITY':
      return { label: 'Limited Spots', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'WAITLIST_AVAILABLE':
      return { label: 'Waitlist Open', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    case 'FULL':
      return { label: 'Full', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
    case 'NOT_YET_OPEN':
      return { label: 'Coming Soon', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
    default:
      return { label: 'Closed', cls: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
}

export function PublicEventDiscoveryView({
  initialData,
}: {
  readonly initialData: DiscoveryResponse;
}) {
  const [data, setData] = useState<DiscoveryResponse>(initialData);
  const [q, setQ] = useState('');
  const [format, setFormat] = useState('');
  const [eventType, setEventType] = useState('');
  const [city, setCity] = useState('');
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [sort, setSort] = useState<'START_ASC' | 'START_DESC' | 'RECENTLY_PUBLISHED'>('START_ASC');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  async function runSearch(nextPage = 1) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (format) params.set('format', format);
      if (eventType) params.set('type', eventType);
      if (city.trim()) params.set('city', city.trim());
      if (upcomingOnly) params.set('upcoming', 'true');
      params.set('sort', sort);
      params.set('page', String(nextPage));
      params.set('limit', '12');

      const res = await fetch(`/api/v1/public/events?${params.toString()}`);
      if (res.ok) {
        const body = (await res.json()) as { data: DiscoveryResponse };
        setData(body.data);
        setPage(nextPage);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, eventType, upcomingOnly, sort]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/discover" className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <Sparkles className="h-5 w-5 text-blue-600" aria-hidden="true" />
            <span>AIScripto Events</span>
          </Link>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm font-medium">
            <Link href="/discover" className="text-blue-600">
              Discover
            </Link>
            <Link
              href="/workspace"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-slate-700 hover:bg-slate-50"
            >
              Organizer Workspace
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Discover Public Events
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Explore published conferences, workshops, webinars, and summits across organizations.
          </p>
        </div>

        <search className="mb-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch(1);
            }}
            className="grid grid-cols-1 gap-4 md:grid-cols-12"
          >
            <div className="md:col-span-4">
              <label htmlFor="discover-q" className="block text-xs font-medium text-slate-700">
                Search events
              </label>
              <div className="relative mt-1">
                <Search
                  className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="discover-q"
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Title, summary, or organizer..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="discover-format" className="block text-xs font-medium text-slate-700">
                Format
              </label>
              <select
                id="discover-format"
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Formats</option>
                <option value="IN_PERSON">In-Person</option>
                <option value="VIRTUAL">Virtual</option>
                <option value="HYBRID">Hybrid</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="discover-type" className="block text-xs font-medium text-slate-700">
                Category
              </label>
              <select
                id="discover-type"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Types</option>
                <option value="CONFERENCE">Conference</option>
                <option value="WORKSHOP">Workshop</option>
                <option value="WEBINAR">Webinar</option>
                <option value="SEMINAR">Seminar</option>
                <option value="NETWORKING">Networking</option>
                <option value="TRAINING">Training</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="discover-city" className="block text-xs font-medium text-slate-700">
                City
              </label>
              <input
                id="discover-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Any city"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </div>

            <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <label className="inline-flex items-center gap-2 font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={upcomingOnly}
                  onChange={(e) => setUpcomingOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Upcoming events only
              </label>

              <div className="flex items-center gap-2">
                <label htmlFor="discover-sort" className="font-medium text-slate-700">
                  Sort by:
                </label>
                <select
                  id="discover-sort"
                  value={sort}
                  onChange={(e) =>
                    setSort(e.target.value as 'START_ASC' | 'START_DESC' | 'RECENTLY_PUBLISHED')
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="START_ASC">Soonest Start Date</option>
                  <option value="RECENTLY_PUBLISHED">Recently Published</option>
                  <option value="START_DESC">Latest Start Date</option>
                </select>
              </div>
            </div>
          </form>
        </search>

        {data.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Calendar className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No public events found</h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting your search keywords, format, or date filters.
            </p>
          </div>
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((ev) => {
                const badge = formatAvailabilityBadge(ev.availabilityStatus);
                const eventHref = `/e/${encodeURIComponent(ev.organizationSlug)}/${encodeURIComponent(ev.eventSlug)}`;
                return (
                  <li
                    key={ev.eventId}
                    className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                  >
                    <Link href={eventHref} className="block aspect-[16/9] bg-slate-100">
                      {ev.bannerFileId ? (
                        <img
                          src={`/api/v1/public/events/${encodeURIComponent(ev.organizationSlug)}/${encodeURIComponent(ev.eventSlug)}/media/${encodeURIComponent(ev.bannerFileId)}`}
                          alt={`${ev.title} cover`}
                          width={640}
                          height={360}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-blue-900 text-white"
                          style={
                            ev.accentColor
                              ? { background: `linear-gradient(135deg, ${ev.accentColor}, #0f172a)` }
                              : undefined
                          }
                        >
                          <Calendar className="h-10 w-10 opacity-75" aria-hidden="true" />
                        </div>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-blue-600">
                          {ev.eventFormat.replace('_', ' ')}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <h2 className="mt-2 text-lg font-semibold text-slate-900">
                        <Link href={eventHref} className="hover:text-blue-600">
                          {ev.title}
                        </Link>
                      </h2>
                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Hosted by {ev.organizationName}
                      </p>

                      {ev.summary && (
                        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{ev.summary}</p>
                      )}

                      <div className="mt-auto space-y-1.5 pt-4 text-xs text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>
                            {new Date(ev.startAt).toLocaleString(undefined, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                              timeZone: ev.timezone || 'UTC',
                            })}{' '}
                            ({ev.timezone})
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {ev.eventFormat === 'VIRTUAL' ? (
                            <Globe className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          ) : (
                            <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          )}
                          <span>
                            {ev.city
                              ? `${ev.city}${ev.country ? `, ${ev.country}` : ''}`
                              : ev.eventFormat === 'VIRTUAL'
                                ? 'Online Event'
                                : 'Location TBA'}
                          </span>
                        </div>
                        {ev.remainingCapacity !== null && (
                          <div className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            <span>{ev.remainingCapacity} spots remaining</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            {data.pagination.totalPages > 1 && (
              <nav
                aria-label="Pagination"
                className="mt-8 flex items-center justify-between border-t border-slate-200 pt-4 text-sm"
              >
                <span className="text-slate-600">
                  Page {page} of {data.pagination.totalPages} ({data.pagination.total} events)
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || loading}
                    onClick={() => void runSearch(page - 1)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.pagination.totalPages || loading}
                    onClick={() => void runSearch(page + 1)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        Powered by AIScripto Unified Enterprise Event SaaS
      </footer>
    </div>
  );
}
