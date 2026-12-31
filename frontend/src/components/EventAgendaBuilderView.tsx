'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, Layers, Loader2, Mic2, Plus, Trash2 } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface TrackItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  colorHex: string | null;
  sortOrder: number;
}

interface EventSpeakerItem {
  id: string;
  speakerProfileId: string | null;
  fullName: string;
  title: string | null;
  organization: string | null;
  isFeatured: boolean;
}

interface OrgSpeakerProfile {
  id: string;
  fullName: string;
  title: string | null;
  organization: string | null;
}

interface AgendaSession {
  id: string;
  title: string;
  sessionType: string;
  trackId: string | null;
  trackName: string | null;
  trackColorHex: string | null;
  roomName: string | null;
  formattedStart: string;
  formattedEnd: string;
  speakers: { id: string; fullName: string; speakerRole?: string }[];
}

interface AgendaData {
  eventId: string;
  title: string;
  timezone: string;
  tracks: TrackItem[];
  speakers: EventSpeakerItem[];
  days: { dateKey: string; label: string; sessions: AgendaSession[] }[];
  totalSessions: number;
}

export function EventAgendaBuilderView({ eventId }: { eventId: string }) {
  const { activeTenant, activePermissions, tenantFetch } = useTenant();
  const [tab, setTab] = useState<'AGENDA' | 'TRACKS' | 'SPEAKERS'>('AGENDA');
  const [agenda, setAgenda] = useState<AgendaData | null>(null);
  const [orgSpeakers, setOrgSpeakers] = useState<OrgSpeakerProfile[]>([]);
  const [trackFilter, setTrackFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [trackName, setTrackName] = useState('');
  const [trackColor, setTrackColor] = useState('#2563EB');
  const [selectedProfileId, setSelectedProfileId] = useState('');
  const [inlineSpeakerName, setInlineSpeakerName] = useState('');
  const [inlineSpeakerTitle, setInlineSpeakerTitle] = useState('');

  const canWrite = activePermissions.has('events.write');

  const loadData = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const q = trackFilter ? `?trackId=${encodeURIComponent(trackFilter)}` : '';
      const [agRes, spRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/agenda${q}`),
        tenantFetch('/api/v1/tenants/current/speakers'),
      ]);
      const agJson = await agRes.json();
      if (!agRes.ok) throw new Error(agJson?.detail || 'Failed to load agenda.');
      setAgenda(agJson.data.agenda);
      if (spRes.ok) {
        const spJson = await spRes.json();
        setOrgSpeakers(spJson.data.speakers ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load program data.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, eventId, tenantFetch, trackFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreateTrack(e: React.FormEvent) {
    e.preventDefault();
    if (!trackName.trim()) return;
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/tracks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: trackName.trim(), colorHex: trackColor }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to create track.');
      return;
    }
    setTrackName('');
    await loadData();
  }

  async function handleDeleteTrack(trackId: string) {
    await tenantFetch(`/api/v1/tenants/current/events/${eventId}/tracks/${trackId}`, { method: 'DELETE' });
    await loadData();
  }

  async function handleAddSpeaker(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const payload = selectedProfileId
      ? { speakerProfileId: selectedProfileId }
      : { fullName: inlineSpeakerName.trim(), title: inlineSpeakerTitle.trim() || null };
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/speakers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to add speaker.');
      return;
    }
    setSelectedProfileId('');
    setInlineSpeakerName('');
    setInlineSpeakerTitle('');
    await loadData();
  }

  async function handleRemoveSpeaker(speakerId: string) {
    await tenantFetch(`/api/v1/tenants/current/events/${eventId}/speakers/${speakerId}`, { method: 'DELETE' });
    await loadData();
  }

  async function handleAssignTrack(sessionId: string, trackId: string) {
    await tenantFetch(`/api/v1/tenants/current/events/${eventId}/sessions/${sessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trackId: trackId || null }),
    });
    await loadData();
  }

  async function handleAssignSpeaker(sessionId: string, speakerId: string) {
    if (!speakerId) return;
    await tenantFetch(`/api/v1/tenants/current/events/${eventId}/sessions/${sessionId}/speakers`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ speakers: [{ speakerId, speakerRole: 'SPEAKER' }] }),
    });
    await loadData();
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading event program...
      </div>
    );
  }

  if (!agenda) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <p className="text-sm text-rose-700">{error || 'Event agenda not found.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/events/${eventId}`} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" /> Back to Event Details
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href={`/events/${eventId}/schedule`}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Manage Sessions
            </Link>
            <Link
              href="/speakers"
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Speaker Directory
            </Link>
          </div>
        </div>

        <div className="flex gap-2 border-b border-slate-200 pb-2">
          {(['AGENDA', 'TRACKS', 'SPEAKERS'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold ${
                tab === t ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
              }`}
            >
              {t === 'AGENDA'
                ? `Agenda (${agenda.totalSessions})`
                : t === 'TRACKS'
                  ? `Tracks (${agenda.tracks.length})`
                  : `Speakers (${agenda.speakers.length})`}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
        )}

        {tab === 'TRACKS' && (
          <div className="space-y-4">
            {canWrite && (
              <form onSubmit={handleCreateTrack} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap gap-3 items-center">
                <input
                  type="text"
                  required
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  placeholder="Track Name (e.g. Engineering, Leadership)"
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="color"
                  value={trackColor}
                  onChange={(e) => setTrackColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-200"
                />
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">
                  <Plus className="w-4 h-4" /> Add Track
                </button>
              </form>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {agenda.tracks.map((tr) => (
                <div key={tr.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: tr.colorHex ?? '#2563EB' }} />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{tr.name}</div>
                      <div className="text-xs text-slate-500">/{tr.slug}</div>
                    </div>
                  </div>
                  {canWrite && (
                    <button type="button" onClick={() => void handleDeleteTrack(tr.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'SPEAKERS' && (
          <div className="space-y-4">
            {canWrite && (
              <form onSubmit={handleAddSpeaker} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h2 className="text-sm font-semibold text-slate-900">Add Speaker to Event</h2>
                <select
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">— Create inline speaker OR pick from Org Directory —</option>
                  {orgSpeakers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} {s.organization ? `(${s.organization})` : ''}
                    </option>
                  ))}
                </select>
                {!selectedProfileId && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={inlineSpeakerName}
                      onChange={(e) => setInlineSpeakerName(e.target.value)}
                      placeholder="Speaker Full Name *"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={inlineSpeakerTitle}
                      onChange={(e) => setInlineSpeakerTitle(e.target.value)}
                      placeholder="Title / Role"
                      className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                    />
                  </div>
                )}
                <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium">
                  <Plus className="w-4 h-4" /> Assign to Event
                </button>
              </form>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {agenda.speakers.map((sp) => (
                <div key={sp.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{sp.fullName}</div>
                    <div className="text-xs text-slate-500">{[sp.title, sp.organization].filter(Boolean).join(' · ') || 'Speaker'}</div>
                  </div>
                  {canWrite && (
                    <button type="button" onClick={() => void handleRemoveSpeaker(sp.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'AGENDA' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Layers className="w-4 h-4 text-slate-500" />
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="">All Tracks</option>
                {agenda.tracks.map((tr) => (
                  <option key={tr.id} value={tr.id}>{tr.name}</option>
                ))}
              </select>
            </div>
            {agenda.days.map((day) => (
              <section key={day.dateKey} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  <Calendar className="w-4 h-4 text-blue-600" /> {day.label} ({agenda.timezone})
                </div>
                {day.sessions.length === 0 ? (
                  <p className="text-xs text-slate-500">No sessions scheduled on this day.</p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {day.sessions.map((s) => (
                      <li key={s.id} className="py-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">{s.title}</span>
                              {s.trackName && (
                                <span
                                  className="px-2 py-0.5 rounded-full text-[11px] font-medium text-white"
                                  style={{ backgroundColor: s.trackColorHex ?? '#2563EB' }}
                                >
                                  {s.trackName}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-3 text-xs text-slate-500 mt-1">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" /> {s.formattedStart} → {s.formattedEnd}
                              </span>
                              {s.roomName && <span>Room: {s.roomName}</span>}
                              {s.speakers.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                                  <Mic2 className="w-3.5 h-3.5" /> {s.speakers.map((sp) => sp.fullName).join(', ')}
                                </span>
                              )}
                            </div>
                          </div>
                          {canWrite && (
                            <div className="flex flex-wrap gap-2">
                              <select
                                value={s.trackId ?? ''}
                                onChange={(e) => void handleAssignTrack(s.id, e.target.value)}
                                className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              >
                                <option value="">Assign Track</option>
                                {agenda.tracks.map((tr) => (
                                  <option key={tr.id} value={tr.id}>{tr.name}</option>
                                ))}
                              </select>
                              <select
                                defaultValue=""
                                onChange={(e) => void handleAssignSpeaker(s.id, e.target.value)}
                                className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                              >
                                <option value="">Assign Speaker</option>
                                {agenda.speakers.map((sp) => (
                                  <option key={sp.id} value={sp.id}>{sp.fullName}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
