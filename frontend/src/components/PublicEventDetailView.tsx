'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calendar, Clock, Globe, Mail, MapPin, Mic, Sparkles, Tag, Users } from 'lucide-react';

export interface PublicEventDetail {
  readonly eventId: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly eventSlug: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly summary: string | null;
  readonly descriptionHtml: string | null;
  readonly eventType: string;
  readonly eventFormat: string;
  readonly status: string;
  readonly visibility: 'PUBLIC' | 'UNLISTED';
  readonly registrationStatus: string;
  readonly availabilityStatus: string;
  readonly registrationEnabled: boolean;
  readonly startAt: string;
  readonly endAt: string;
  readonly timezone: string;
  readonly capacity: number | null;
  readonly remainingCapacity: number | null;
  readonly allowWaitlist: boolean;
  readonly bannerFileId: string | null;
  readonly logoFileId: string | null;
  readonly tags: readonly string[];
  readonly organizer: {
    readonly name: string;
    readonly contactEmail: string | null;
    readonly websiteUrl: string | null;
  };
  readonly venue: {
    readonly name: string | null;
    readonly address: Record<string, unknown> | null;
    readonly accessibilityNotes: string | null;
    readonly virtualDescription: string | null;
  };
  readonly categories: ReadonlyArray<{ readonly id: string; readonly name: string; readonly slug: string }>;
  readonly tracks: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly description: string | null;
    readonly colorHex: string | null;
  }>;
  readonly sessions: ReadonlyArray<{
    readonly id: string;
    readonly title: string;
    readonly description: string | null;
    readonly sessionType: string;
    readonly startAt: string;
    readonly endAt: string;
    readonly trackId: string | null;
    readonly roomName: string | null;
  }>;
  readonly speakers: ReadonlyArray<{
    readonly id: string;
    readonly fullName: string;
    readonly title: string | null;
    readonly organization: string | null;
    readonly bio: string | null;
    readonly photoFileId: string | null;
    readonly websiteUrl: string | null;
    readonly expertiseTags: readonly string[];
    readonly isFeatured: boolean;
  }>;
  readonly registrationCategories: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly description: string | null;
    readonly categoryType: string;
    readonly remainingQuantity: number | null;
  }>;
  readonly pageConfig: {
    readonly accentColor: string;
    readonly backgroundStyle: 'light' | 'slate' | 'warm';
    readonly fontPair: 'modern' | 'editorial' | 'mono';
    readonly buttonStyle: 'solid' | 'outline' | 'pill';
    readonly ctaLabel: string;
    readonly showHero: boolean;
    readonly showAbout: boolean;
    readonly showSchedule: boolean;
    readonly showSpeakers: boolean;
    readonly showVenue: boolean;
    readonly showSponsors: boolean;
    readonly showRegistrationCta: boolean;
    readonly showFooter: boolean;
    readonly footerText: string | null;
    readonly sponsors: ReadonlyArray<{
      readonly name: string;
      readonly tier: string;
      readonly websiteUrl?: string | null;
    }>;
  };
}

export function PublicEventDetailView({ event }: { readonly event: PublicEventDetail }) {
  const [selectedTrackId, setSelectedTrackId] = useState<string>('ALL');

  const filteredSessions = useMemo(() => {
    if (selectedTrackId === 'ALL') return event.sessions;
    return event.sessions.filter((s) => s.trackId === selectedTrackId);
  }, [event.sessions, selectedTrackId]);

  const bgClass =
    event.pageConfig.backgroundStyle === 'slate'
      ? 'bg-slate-100'
      : event.pageConfig.backgroundStyle === 'warm'
        ? 'bg-amber-50/40'
        : 'bg-slate-50';

  const fontClass =
    event.pageConfig.fontPair === 'mono'
      ? 'font-mono'
      : event.pageConfig.fontPair === 'editorial'
        ? 'font-serif'
        : 'font-sans';

  const btnRadiusClass = event.pageConfig.buttonStyle === 'pill' ? 'rounded-full' : 'rounded-lg';

  const mediaBase = `/api/v1/public/events/${encodeURIComponent(event.organizationSlug)}/${encodeURIComponent(event.eventSlug)}/media`;

  const trackMap = new Map(event.tracks.map((t) => [t.id, t]));

  return (
    <div className={`min-h-screen flex flex-col text-slate-900 ${bgClass} ${fontClass}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-blue-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <header className="border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {event.logoFileId ? (
              <img
                src={`${mediaBase}/${encodeURIComponent(event.logoFileId)}`}
                alt={`${event.organizationName} logo`}
                width={32}
                height={32}
                className="h-8 w-8 rounded-md object-cover"
              />
            ) : (
              <Sparkles className="h-5 w-5" style={{ color: event.pageConfig.accentColor }} aria-hidden="true" />
            )}
            <span className="text-sm font-semibold text-slate-800">{event.organizationName}</span>
          </div>
          <nav aria-label="Primary" className="flex items-center gap-4 text-sm font-medium">
            <Link href="/discover" className="text-slate-600 hover:text-slate-900">
              All Events
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 space-y-10">
        {event.pageConfig.showHero && (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {event.bannerFileId && (
              <div className="aspect-[21/9] w-full bg-slate-900">
                <img
                  src={`${mediaBase}/${encodeURIComponent(event.bannerFileId)}`}
                  alt={`${event.title} banner`}
                  width={1200}
                  height={514}
                  fetchPriority="high"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide">
                <span
                  className="rounded-full px-2.5 py-0.5 text-white"
                  style={{ backgroundColor: event.pageConfig.accentColor }}
                >
                  {event.eventFormat.replace('_', ' ')}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                  {event.eventType.replace('_', ' ')}
                </span>
                {event.categories.map((cat) => (
                  <span key={cat.id} className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-700">
                    {cat.name}
                  </span>
                ))}
              </div>

              <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                {event.title}
              </h1>
              {event.subtitle && <p className="mt-2 text-lg text-slate-600">{event.subtitle}</p>}
              {event.summary && <p className="mt-3 text-base text-slate-700">{event.summary}</p>}

              <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 text-sm text-slate-700 sm:grid-cols-3">
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-slate-900">Date & Time</div>
                    <div>
                      {new Date(event.startAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: event.timezone || 'UTC',
                      })}
                    </div>
                    <div className="text-xs text-slate-500">Timezone: {event.timezone}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  {event.eventFormat === 'VIRTUAL' ? (
                    <Globe className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  ) : (
                    <MapPin className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  )}
                  <div>
                    <div className="font-semibold text-slate-900">Location</div>
                    <div>
                      {event.venue.name ??
                        (event.eventFormat === 'VIRTUAL' ? 'Virtual Event' : 'Venue TBA')}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Users className="mt-0.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                  <div>
                    <div className="font-semibold text-slate-900">Availability</div>
                    <div>
                      {event.availabilityStatus.replace(/_/g, ' ')}
                      {event.remainingCapacity !== null && ` (${event.remainingCapacity} left)`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {event.pageConfig.showAbout && event.descriptionHtml && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">About This Event</h2>
            <div
              className="prose prose-slate mt-4 max-w-none text-sm leading-relaxed text-slate-700"
              dangerouslySetInnerHTML={{ __html: event.descriptionHtml }}
            />
            {event.tags.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {event.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                  >
                    <Tag className="h-3 w-3" aria-hidden="true" />
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </section>
        )}

        {event.pageConfig.showSchedule && event.sessions.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-bold text-slate-900">Event Agenda & Sessions</h2>
              {event.tracks.length > 0 && (
                <div className="flex items-center gap-2">
                  <label htmlFor="agenda-track-filter" className="text-xs font-medium text-slate-600">
                    Track:
                  </label>
                  <select
                    id="agenda-track-filter"
                    value={selectedTrackId}
                    onChange={(e) => setSelectedTrackId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    <option value="ALL">All Tracks</option>
                    {event.tracks.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <ol className="mt-6 space-y-4">
              {filteredSessions.map((session) => {
                const track = session.trackId ? trackMap.get(session.trackId) : undefined;
                return (
                  <li
                    key={session.id}
                    className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(session.startAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: event.timezone || 'UTC',
                        })}{' '}
                        –{' '}
                        {new Date(session.endAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          timeZone: event.timezone || 'UTC',
                        })}
                      </span>
                      <div className="flex items-center gap-2">
                        {track && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
                            {track.name}
                          </span>
                        )}
                        {session.roomName && <span>{session.roomName}</span>}
                      </div>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-slate-900">{session.title}</h3>
                    {session.description && (
                      <p className="mt-1 text-sm text-slate-600">{session.description}</p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {event.pageConfig.showSpeakers && event.speakers.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Speakers</h2>
            <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {event.speakers.map((sp) => (
                <li key={sp.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-3">
                    {sp.photoFileId ? (
                      <img
                        src={`${mediaBase}/${encodeURIComponent(sp.photoFileId)}`}
                        alt={sp.fullName}
                        width={56}
                        height={56}
                        loading="lazy"
                        className="h-14 w-14 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                        <Mic className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{sp.fullName}</h3>
                      {(sp.title || sp.organization) && (
                        <p className="text-xs text-slate-600">
                          {[sp.title, sp.organization].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>
                  {sp.bio && <p className="mt-3 text-xs leading-relaxed text-slate-600">{sp.bio}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {event.pageConfig.showVenue && (event.venue.name || event.venue.virtualDescription) && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Venue & Access</h2>
            {event.venue.name && (
              <p className="mt-2 text-base font-medium text-slate-800">{event.venue.name}</p>
            )}
            {event.venue.virtualDescription && (
              <p className="mt-2 text-sm text-slate-600">{event.venue.virtualDescription}</p>
            )}
            {event.venue.accessibilityNotes && (
              <p className="mt-2 text-xs text-slate-500">
                Accessibility: {event.venue.accessibilityNotes}
              </p>
            )}
          </section>
        )}

        {event.pageConfig.showSponsors && event.pageConfig.sponsors.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <h2 className="text-xl font-bold text-slate-900">Sponsors & Partners</h2>
            <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {event.pageConfig.sponsors.map((sp, idx) => (
                <li key={`${sp.name}-${idx}`} className="rounded-xl border border-slate-200 p-4">
                  <div className="text-xs font-semibold uppercase text-slate-500">{sp.tier}</div>
                  <div className="mt-1 text-base font-semibold text-slate-900">{sp.name}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {event.pageConfig.showRegistrationCta && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Registration</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Status: <span className="font-semibold">{event.availabilityStatus.replace(/_/g, ' ')}</span>
                </p>
                {event.registrationCategories.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {event.registrationCategories.map((c) => (
                      <li
                        key={c.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                      >
                        <span className="font-semibold text-slate-800">{c.label}</span>
                        {c.remainingQuantity !== null && (
                          <span className="ml-1.5 text-slate-500">({c.remainingQuantity} left)</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {event.registrationEnabled &&
              (event.availabilityStatus === 'AVAILABLE' ||
                event.availabilityStatus === 'LIMITED_AVAILABILITY' ||
                event.availabilityStatus === 'WAITLIST_AVAILABLE') ? (
                <a
                  href={`#registration-info`}
                  className={`inline-flex items-center justify-center px-6 py-3 text-sm font-semibold ${btnRadiusClass} ${
                    event.pageConfig.buttonStyle === 'outline'
                      ? 'border-2 bg-white'
                      : 'text-white'
                  }`}
                  style={
                    event.pageConfig.buttonStyle === 'outline'
                      ? {
                          borderColor: event.pageConfig.accentColor,
                          color: event.pageConfig.accentColor,
                        }
                      : { backgroundColor: event.pageConfig.accentColor }
                  }
                >
                  {event.availabilityStatus === 'WAITLIST_AVAILABLE'
                    ? 'Join Waitlist'
                    : event.pageConfig.ctaLabel}
                </a>
              ) : (
                <span className="inline-flex items-center rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600">
                  Registration Unavailable
                </span>
              )}
            </div>
            {event.organizer.contactEmail && (
              <p id="registration-info" className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Questions? Contact organizer at {event.organizer.contactEmail}
              </p>
            )}
          </section>
        )}
      </main>

      {event.pageConfig.showFooter && (
        <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
          {event.pageConfig.footerText ?? `Hosted by ${event.organizationName} on AIScripto Events`}
        </footer>
      )}
    </div>
  );
}
