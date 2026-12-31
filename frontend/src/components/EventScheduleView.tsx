'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock, Loader2, Plus, Trash2 } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface SessionItem {
  id: string;
  title: string;
  description: string | null;
  sessionType: string;
  status: string;
  roomId: string | null;
  roomName: string | null;
  startAt: string;
  endAt: string;
  formattedStart: string;
  formattedEnd: string;
  capacity: number | null;
}

interface ScheduleDay {
  dateKey: string;
  label: string;
  timezone: string;
  utcOffsetMinutes: number;
  sessions: SessionItem[];
}

interface ScheduleOverview {
  eventId: string;
  timezone: string;
  startAt: string;
  endAt: string;
  isMultiDay: boolean;
  days: ScheduleDay[];
  totalSessions: number;
}

interface VenueRoomOption {
  id: string;
  venueId: string;
  label: string;
}

export function EventScheduleView({ eventId }: { eventId: string }) {
  const { activeTenant, activePermissions, tenantFetch } = useTenant();
  const [schedule, setSchedule] = useState<ScheduleOverview | null>(null);
  const [roomOptions, setRoomOptions] = useState<VenueRoomOption[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [sessionType, setSessionType] = useState('TALK');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [selectedRoom, setSelectedRoom] = useState('');
  const [capacity, setCapacity] = useState('');

  const canWrite = activePermissions.has('events.write');

  const loadSchedule = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const [schedRes, venuesRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/schedule`),
        tenantFetch('/api/v1/tenants/current/venues'),
      ]);
      const schedJson = await schedRes.json();
      if (!schedRes.ok) throw new Error(schedJson?.detail || 'Failed to load schedule.');
      const ov: ScheduleOverview = schedJson.data.schedule;
      setSchedule(ov);
      if (!startAt && ov.startAt) {
        setStartAt(new Date(ov.startAt).toISOString().slice(0, 16));
        setEndAt(new Date(new Date(ov.startAt).getTime() + 3600_000).toISOString().slice(0, 16));
      }

      if (venuesRes.ok) {
        const vJson = await venuesRes.json();
        const opts: VenueRoomOption[] = [];
        for (const v of vJson.data?.venues ?? []) {
          const rRes = await tenantFetch(`/api/v1/tenants/current/venues/${v.id}/rooms`);
          if (rRes.ok) {
            const rJson = await rRes.json();
            for (const r of rJson.data?.rooms ?? []) {
              opts.push({ id: r.id, venueId: v.id, label: `${v.name} — ${r.name}` });
            }
          }
        }
        setRoomOptions(opts);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load event schedule.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, eventId, startAt, tenantFetch]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  async function handleCreateSession(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startAt || !endAt) return;
    setSaving(true);
    setError(null);
    try {
      const chosenRoom = roomOptions.find((r) => r.id === selectedRoom);
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          sessionType,
          startAt: new Date(startAt).toISOString(),
          endAt: new Date(endAt).toISOString(),
          venueId: chosenRoom?.venueId ?? null,
          roomId: chosenRoom?.id ?? null,
          capacity: capacity.trim() ? Number(capacity) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to add session.');
      setTitle('');
      setCapacity('');
      await loadSchedule();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create session.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSession(sessionId: string) {
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/sessions/${sessionId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadSchedule();
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Failed to delete session.');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading event schedule...
      </div>
    );
  }

  if (!schedule) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md w-full text-center">
          <p className="text-sm text-rose-700 mb-3">{error || 'Schedule not found.'}</p>
          <Link href="/events" className="text-sm text-blue-600 font-medium hover:underline">
            Back to Events
          </Link>
        </div>
      </div>
    );
  }

  const visibleDays =
    selectedDay === 'ALL' ? schedule.days : schedule.days.filter((d) => d.dateKey === selectedDay);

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
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 font-medium">
              Event TZ: {schedule.timezone}
            </span>
            <Link
              href="/venues"
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50"
            >
              Manage Venues
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
        )}

        {/* Day selector */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedDay('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
              selectedDay === 'ALL'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            All Days ({schedule.totalSessions})
          </button>
          {schedule.days.map((d) => (
            <button
              key={d.dateKey}
              type="button"
              onClick={() => setSelectedDay(d.dateKey)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                selectedDay === d.dateKey
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {d.label} ({d.sessions.length})
            </button>
          ))}
        </div>

        {/* Add Session Form */}
        {canWrite && (
          <form onSubmit={handleCreateSession} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Add Session</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Session Title *"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="KEYNOTE">Keynote</option>
                <option value="TALK">Talk</option>
                <option value="WORKSHOP">Workshop</option>
                <option value="PANEL">Panel</option>
                <option value="BREAK">Break</option>
              </select>
              <select
                value={selectedRoom}
                onChange={(e) => setSelectedRoom(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="">No Room Assigned</option>
                {roomOptions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="number"
                min={0}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="Session Capacity"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Schedule Session
            </button>
          </form>
        )}

        {/* Day-by-Day Agenda */}
        <div className="space-y-4">
          {visibleDays.map((day) => (
            <section key={day.dateKey} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Calendar className="w-4 h-4 text-blue-600" /> {day.label}
                </div>
                <span className="text-xs text-slate-500">
                  UTC{day.utcOffsetMinutes >= 0 ? `+${day.utcOffsetMinutes / 60}` : day.utcOffsetMinutes / 60}
                </span>
              </div>

              {day.sessions.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">No sessions scheduled for this day.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {day.sessions.map((s) => (
                    <li key={s.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">{s.title}</span>
                          <span className="px-2 py-0.5 rounded-full text-[11px] bg-slate-100 text-slate-700">
                            {s.sessionType}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {s.formattedStart} → {s.formattedEnd}
                          </span>
                          {s.roomName && <span>Room: {s.roomName}</span>}
                          {s.capacity !== null && <span>Cap: {s.capacity}</span>}
                        </div>
                      </div>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(s.id)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Delete session"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
