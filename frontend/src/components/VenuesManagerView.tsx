'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive, ArrowLeft, Building2, DoorOpen, Globe, Loader2, MapPin, Plus, Video } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface VenueRoom {
  id: string;
  name: string;
  floor: string | null;
  capacity: number | null;
  roomType: string;
  status: string;
}

interface VenueItem {
  id: string;
  name: string;
  slug: string;
  venueType: 'PHYSICAL' | 'VIRTUAL' | 'HYBRID';
  timezone: string;
  maxCapacity: number | null;
  status: string;
  address: { city?: string; country?: string; street1?: string };
  hasPrivateVirtualAccess: boolean;
}

export function VenuesManagerView() {
  const { activeTenant, activePermissions, tenantScopeKey, tenantFetch } = useTenant();
  const [venues, setVenues] = useState<VenueItem[]>([]);
  const [roomsByVenue, setRoomsByVenue] = useState<Record<string, VenueRoom[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [venueType, setVenueType] = useState<'PHYSICAL' | 'VIRTUAL' | 'HYBRID'>('PHYSICAL');
  const [timezone, setTimezone] = useState('UTC');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('');
  const [virtualPlatform, setVirtualPlatform] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const [roomDrafts, setRoomDrafts] = useState<Record<string, { name: string; floor: string; capacity: string }>>({});

  const canWrite = activePermissions.has('events.write');

  const loadVenues = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/venues');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to load venues.');
      const list: VenueItem[] = json.data.venues ?? [];
      setVenues(list);
      const roomEntries = await Promise.all(
        list.map(async (v) => {
          const rRes = await tenantFetch(`/api/v1/tenants/current/venues/${v.id}/rooms`);
          const rJson = await rRes.json().catch(() => ({ data: { rooms: [] } }));
          return [v.id, rJson.data?.rooms ?? []] as const;
        })
      );
      setRoomsByVenue(Object.fromEntries(roomEntries));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load venues.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    void loadVenues();
  }, [loadVenues, tenantScopeKey]);

  async function handleCreateVenue(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/venues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          venueType,
          timezone: timezone.trim() || 'UTC',
          maxCapacity: maxCapacity.trim() ? Number(maxCapacity) : null,
          address: city || country ? { city: city.trim() || undefined, country: country.trim() || undefined } : undefined,
          virtualPlatformMeta:
            virtualPlatform || meetingUrl
              ? {
                  platformName: virtualPlatform.trim() || undefined,
                  meetingUrl: meetingUrl.trim() || undefined,
                }
              : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to create venue.');
      setName('');
      setCity('');
      setCountry('');
      setMaxCapacity('');
      setVirtualPlatform('');
      setMeetingUrl('');
      await loadVenues();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create venue.');
    } finally {
      setCreating(false);
    }
  }

  async function handleAddRoom(venueId: string) {
    const draft = roomDrafts[venueId];
    if (!draft?.name?.trim()) return;
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/venues/${venueId}/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: draft.name.trim(),
        floor: draft.floor.trim() || null,
        capacity: draft.capacity.trim() ? Number(draft.capacity) : null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.detail || 'Failed to add room.');
      return;
    }
    setRoomDrafts((prev) => ({ ...prev, [venueId]: { name: '', floor: '', capacity: '' } }));
    await loadVenues();
  }

  async function handleArchiveVenue(venueId: string) {
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/venues/${venueId}/archive`, {
      method: 'POST',
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Cannot archive venue.');
      return;
    }
    await loadVenues();
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-4 h-4" /> Back to Events
          </Link>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Venues & Rooms</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage reusable physical, virtual, and hybrid venues and session rooms for your organization.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
        )}

        {canWrite && (
          <form onSubmit={handleCreateVenue} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Add Reusable Venue</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Venue Name *"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={venueType}
                onChange={(e) => setVenueType(e.target.value as VenueItem['venueType'])}
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="PHYSICAL">Physical</option>
                <option value="VIRTUAL">Virtual</option>
                <option value="HYBRID">Hybrid</option>
              </select>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                placeholder="IANA Timezone (e.g. America/New_York)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City (Physical/Hybrid)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder="Country"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="number"
                min={0}
                value={maxCapacity}
                onChange={(e) => setMaxCapacity(e.target.value)}
                placeholder="Max Capacity"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            {(venueType === 'VIRTUAL' || venueType === 'HYBRID') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={virtualPlatform}
                  onChange={(e) => setVirtualPlatform(e.target.value)}
                  placeholder="Virtual Platform (Zoom, Teams, Custom)"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  placeholder="Meeting / Stream URL (https://...)"
                  className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Venue
            </button>
          </form>
        )}

        {loading ? (
          <div className="py-12 flex justify-center text-slate-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading venues...
          </div>
        ) : venues.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            No venues created yet.
          </div>
        ) : (
          <div className="space-y-4">
            {venues.map((v) => {
              const rooms = roomsByVenue[v.id] ?? [];
              const draft = roomDrafts[v.id] ?? { name: '', floor: '', capacity: '' };
              return (
                <div key={v.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        {v.venueType === 'VIRTUAL' ? (
                          <Video className="w-4 h-4 text-blue-600" />
                        ) : v.venueType === 'HYBRID' ? (
                          <Globe className="w-4 h-4 text-indigo-600" />
                        ) : (
                          <MapPin className="w-4 h-4 text-emerald-600" />
                        )}
                        <h3 className="text-base font-semibold text-slate-900">{v.name}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700">
                          {v.venueType}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Timezone: {v.timezone}
                        {v.address?.city ? ` · ${v.address.city}` : ''}
                        {v.maxCapacity !== null ? ` · Max Capacity: ${v.maxCapacity}` : ''}
                      </p>
                    </div>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={() => void handleArchiveVenue(v.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                  </div>

                  {/* Rooms */}
                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <DoorOpen className="w-3.5 h-3.5" /> Rooms & Spaces ({rooms.length})
                    </div>
                    {rooms.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {rooms.map((r) => (
                          <div key={r.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                            <div className="font-semibold text-slate-800">{r.name}</div>
                            <div className="text-slate-500">
                              {r.floor ? `Floor ${r.floor} · ` : ''}
                              {r.capacity !== null ? `Cap ${r.capacity}` : 'Unlimited'} · {r.status}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {canWrite && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [v.id]: { ...draft, name: e.target.value } }))
                          }
                          placeholder="New room name"
                          className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={draft.floor}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [v.id]: { ...draft, floor: e.target.value } }))
                          }
                          placeholder="Floor"
                          className="w-24 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                        <input
                          type="number"
                          min={0}
                          value={draft.capacity}
                          onChange={(e) =>
                            setRoomDrafts((p) => ({ ...p, [v.id]: { ...draft, capacity: e.target.value } }))
                          }
                          placeholder="Capacity"
                          className="w-24 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddRoom(v.id)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                        >
                          Add Room
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
