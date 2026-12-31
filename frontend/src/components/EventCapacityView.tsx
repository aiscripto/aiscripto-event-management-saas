'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowLeft, Gauge, Loader2, Users } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface CategoryBreakdown {
  id: string;
  code: string;
  label: string;
  maxQuantity: number | null;
  reservedQuantity: number;
  occupiedQuantity: number;
  remainingQuantity: number | null;
}

interface SessionBreakdown {
  id: string;
  title: string;
  capacity: number | null;
  reservedCapacity: number;
  occupiedCapacity: number;
  remainingCapacity: number | null;
}

interface CapacitySnapshot {
  eventId: string;
  title: string;
  isUnlimited: boolean;
  totalCapacity: number | null;
  reservedCapacity: number;
  occupiedCapacity: number;
  committedCapacity: number;
  remainingCapacity: number | null;
  availabilityStatus: string;
  warnings: string[];
  waitlistCounts: { waiting: number; offered: number; accepted: number; expired: number };
  categories: CategoryBreakdown[];
  sessions: SessionBreakdown[];
}

interface WaitlistEntry {
  id: string;
  positionSeq: number;
  email: string;
  fullName: string;
  quantityRequested: number;
  status: string;
  offerExpiresAt: string | null;
}

export function EventCapacityView({ eventId }: { eventId: string }) {
  const { activeTenant, activePermissions, tenantFetch } = useTenant();
  const [snapshot, setSnapshot] = useState<CapacitySnapshot | null>(null);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newCapacity, setNewCapacity] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const [wlName, setWlName] = useState('');
  const [wlEmail, setWlEmail] = useState('');
  const [wlQty, setWlQty] = useState('1');

  const canWrite = activePermissions.has('events.write');

  const loadAll = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const [capRes, wlRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/capacity`),
        tenantFetch(`/api/v1/tenants/current/events/${eventId}/waitlist`),
      ]);
      const capJson = await capRes.json();
      if (!capRes.ok) throw new Error(capJson?.detail || 'Failed to load capacity snapshot.');
      const snap: CapacitySnapshot = capJson.data.capacity;
      setSnapshot(snap);
      setNewCapacity(snap.totalCapacity !== null ? String(snap.totalCapacity) : '');
      if (wlRes.ok) {
        const wlJson = await wlRes.json();
        setWaitlist(wlJson.data?.entries ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load capacity.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, eventId, tenantFetch]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleUpdateCapacity(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/capacity`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          capacity: newCapacity.trim() ? Number(newCapacity) : null,
          reason: reason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to update capacity.');
      setReason('');
      setSuccess('Event capacity updated.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update capacity.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddWaitlist(e: React.FormEvent) {
    e.preventDefault();
    if (!wlName.trim() || !wlEmail.trim()) return;
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: wlName.trim(),
        email: wlEmail.trim(),
        quantityRequested: Number(wlQty) || 1,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json?.detail || 'Failed to add waitlist entry.');
      return;
    }
    setWlName('');
    setWlEmail('');
    setWlQty('1');
    await loadAll();
  }

  async function handleWaitlistTransition(entryId: string, status: string) {
    setError(null);
    const res = await tenantFetch(`/api/v1/tenants/current/events/${eventId}/waitlist/${entryId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Failed to update waitlist entry.');
      return;
    }
    await loadAll();
  }

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading capacity & waitlists...
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="py-16 text-center text-sm text-rose-700">{error || 'Capacity data unavailable.'}</div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-5">
        <div>
          <Link href={`/events/${eventId}`} className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mb-1.5">
            <ArrowLeft className="w-4 h-4" /> Back to Event Details
          </Link>
          <div className="flex items-center gap-2">
            <Gauge className="w-5 h-5 text-blue-600" />
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Capacity, Availability & Waitlists
            </h1>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
          {snapshot.availabilityStatus.replace(/_/g, ' ')}
        </span>
      </div>

      {error && <div className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>}
      {success && <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">{success}</div>}

      {snapshot.warnings.length > 0 && (
        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800 space-y-1">
          {snapshot.warnings.map((w) => (
            <div key={w} className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" /> <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Configured Capacity', value: snapshot.isUnlimited ? 'Unlimited' : String(snapshot.totalCapacity) },
          { label: 'Committed (Occ + Res)', value: `${snapshot.committedCapacity} (${snapshot.occupiedCapacity} + ${snapshot.reservedCapacity})` },
          { label: 'Remaining Spots', value: snapshot.remainingCapacity === null ? 'Unlimited' : String(snapshot.remainingCapacity) },
          { label: 'Waitlist (Waiting / Offered)', value: `${snapshot.waitlistCounts.waiting} / ${snapshot.waitlistCounts.offered}` },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="text-xl font-semibold text-slate-900 mt-1.5 font-mono tabular-nums">{kpi.value}</div>
          </div>
        ))}
      </div>

      {canWrite && (
        <form onSubmit={handleUpdateCapacity} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Adjust Total Event Capacity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="number"
              min={0}
              value={newCapacity}
              onChange={(e) => setNewCapacity(e.target.value)}
              placeholder="Blank = Unlimited"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="text"
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Adjustment reason (required) *"
              className="sm:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Save Capacity Adjustment'}
          </button>
        </form>
      )}

      {/* Category & Session Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Registration Category Breakdown</h2>
          {snapshot.categories.length === 0 ? (
            <p className="text-xs text-slate-500">No registration categories configured.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {snapshot.categories.map((c) => (
                <li key={c.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-slate-900">{c.label}</span>{' '}
                    <span className="text-slate-400 font-mono">({c.code})</span>
                  </div>
                  <div className="text-slate-600 font-mono">
                    {c.occupiedQuantity + c.reservedQuantity} / {c.maxQuantity ?? '∞'}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">Session Capacity Breakdown</h2>
          {snapshot.sessions.length === 0 ? (
            <p className="text-xs text-slate-500">No sessions scheduled.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {snapshot.sessions.map((s) => (
                <li key={s.id} className="py-2.5 flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{s.title}</span>
                  <span className="text-slate-600 font-mono">
                    {s.occupiedCapacity + s.reservedCapacity} / {s.capacity ?? '∞'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Waitlist Management */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Event Waitlist Queue ({waitlist.length})</h2>
        </div>

        {canWrite && (
          <form onSubmit={handleAddWaitlist} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              required
              value={wlName}
              onChange={(e) => setWlName(e.target.value)}
              placeholder="Full Name *"
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="email"
              required
              value={wlEmail}
              onChange={(e) => setWlEmail(e.target.value)}
              placeholder="Email *"
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
            <input
              type="number"
              min={1}
              max={20}
              value={wlQty}
              onChange={(e) => setWlQty(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium">
              Add to Waitlist
            </button>
          </form>
        )}

        {waitlist.length === 0 ? (
          <p className="text-xs text-slate-500">Waitlist is empty.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Attendee</th>
                  <th className="py-2 pr-3">Qty</th>
                  <th className="py-2 pr-3">Status</th>
                  {canWrite && <th className="py-2 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {waitlist.map((w) => (
                  <tr key={w.id}>
                    <td className="py-2.5 pr-3 font-mono">{w.positionSeq}</td>
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{w.fullName}</div>
                      <div className="text-slate-500">{w.email}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{w.quantityRequested}</td>
                    <td className="py-2.5 pr-3 font-medium">{w.status}</td>
                    {canWrite && (
                      <td className="py-2.5 text-right space-x-1.5">
                        {w.status === 'WAITING' && (
                          <button
                            type="button"
                            onClick={() => void handleWaitlistTransition(w.id, 'OFFERED')}
                            className="px-2 py-1 rounded border border-blue-200 text-blue-700 hover:bg-blue-50"
                          >
                            Offer Spot
                          </button>
                        )}
                        {w.status === 'OFFERED' && (
                          <button
                            type="button"
                            onClick={() => void handleWaitlistTransition(w.id, 'ACCEPTED')}
                            className="px-2 py-1 rounded border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                          >
                            Accept
                          </button>
                        )}
                        {(w.status === 'WAITING' || w.status === 'OFFERED') && (
                          <button
                            type="button"
                            onClick={() => void handleWaitlistTransition(w.id, 'REMOVED')}
                            className="px-2 py-1 rounded border border-rose-200 text-rose-700 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
