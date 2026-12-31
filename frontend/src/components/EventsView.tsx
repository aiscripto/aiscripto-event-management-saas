'use client';

import React, { useState } from 'react';
import { Calendar, CheckCircle2, Globe, MapPin, Plus, QrCode, Search, X } from 'lucide-react';
import { EventItem } from '../types';

interface EventsViewProps {
  events: EventItem[];
  workspaceId: string;
  onCreateEvent: (newEvent: EventItem) => void;
  onToggleCheckIn: (eventId: string, attendeeId: string) => void;
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
}

export const EventsView: React.FC<EventsViewProps> = ({
  events,
  workspaceId,
  onCreateEvent,
  onToggleCheckIn,
  showCreateModal,
  onCloseCreateModal,
  onOpenCreateModal,
}) => {
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id ?? '');
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'checked-in' | 'pending'>('all');

  // Create Event modal form state
  const [title, setTitle] = useState('');
  const [dateRange, setDateRange] = useState('Aug 19–20, 2026');
  const [location, setLocation] = useState('Convention Center, Austin');
  const [customDomain, setCustomDomain] = useState('summit2026.acmeglobal.io');
  const [tierPrice, setTierPrice] = useState('495');
  const [tierCap, setTierCap] = useState('300');

  const activeEvent = events.find((e) => e.id === selectedEventId) ?? events[0];

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const id = `evt-${Date.now()}`;
    const created: EventItem = {
      id,
      workspaceId,
      title: title.trim(),
      dateRange: dateRange.trim() || 'TBD 2026',
      location: location.trim() || 'Virtual & Hybrid',
      customDomain: customDomain.trim() || 'event.acmeglobal.io',
      status: 'Published',
      coverImage: '/images/event_workshop_banner_1798628980324.jpg',
      tiers: [
        {
          id: `t-${Date.now()}`,
          name: 'General Admission',
          price: Number(tierPrice) || 0,
          sold: 0,
          capacity: Number(tierCap) || 100,
        },
      ],
      attendees: [
        {
          id: `att-${Date.now()}`,
          name: 'Elena Vance (Host Test Pass)',
          email: 'elena.vance@acmeglobal.io',
          company: 'Acme Global',
          tier: 'General Admission',
          qrCode: `QR-NEW-${Math.floor(10000 + Math.random() * 89999)}`,
          checkedIn: false,
          waiverSigned: true,
        },
      ],
    };
    onCreateEvent(created);
    setSelectedEventId(id);
    setTitle('');
    onCloseCreateModal();
  };

  const filteredAttendees = (activeEvent?.attendees ?? []).filter((att) => {
    const q = attendeeSearch.trim().toLowerCase();
    const matchesQuery =
      !q ||
      att.name.toLowerCase().includes(q) ||
      att.company.toLowerCase().includes(q) ||
      att.qrCode.toLowerCase().includes(q);
    const matchesStatus =
      filterMode === 'all' ||
      (filterMode === 'checked-in' && att.checkedIn) ||
      (filterMode === 'pending' && !att.checkedIn);
    return matchesQuery && matchesStatus;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pillar 01 <span aria-hidden="true">·</span> Multi-Tier Ticketing, Custom Domains &amp; Staff PWA Check-In
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Events &amp; Ticketing
          </h1>
        </div>
        <button
          onClick={onOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Event</span>
        </button>
      </div>

      {/* Event Portfolio Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {events.map((evt) => {
          const isSelected = activeEvent?.id === evt.id;
          const totalSold = evt.tiers.reduce((s, t) => s + t.sold, 0);
          const totalCap = evt.tiers.reduce((s, t) => s + t.capacity, 0);
          const pct = totalCap > 0 ? Math.round((totalSold / totalCap) * 100) : 0;

          return (
            <button
              key={evt.id}
              type="button"
              onClick={() => setSelectedEventId(evt.id)}
              className={`text-left bg-white rounded-lg overflow-hidden border transition-colors cursor-pointer ${
                isSelected
                  ? 'border-blue-600 ring-1 ring-blue-600'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="relative h-44 w-full bg-slate-900 overflow-hidden">
                {evt.coverImage ? (
                  <img
                    src={evt.coverImage}
                    alt={evt.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center text-slate-400 text-xs">
                    {evt.title}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white">
                  <p className="text-xs text-slate-200">
                    {evt.status} <span aria-hidden="true">·</span> {evt.customDomain}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold leading-snug">{evt.title}</h2>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    {evt.dateRange}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {evt.location}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    {evt.customDomain}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-600 font-medium">Ticket Inventory</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {totalSold.toLocaleString()} / {totalCap.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Event Ticketing + Live QR Check-In Workspace */}
      {activeEvent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Ticket Tiers Table */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Ticket Tiers — {activeEvent.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atomic inventory reservation with zero platform per-ticket surcharges.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {activeEvent.tiers.map((tier) => {
                const fill = tier.capacity > 0 ? Math.round((tier.sold / tier.capacity) * 100) : 0;
                return (
                  <div key={tier.id} className="px-6 py-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-slate-900">{tier.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {tier.sold} sold / {tier.capacity} cap ({fill}%)
                      </p>
                    </div>
                    <p className="text-sm font-semibold font-mono tabular-nums text-slate-900">
                      {tier.price === 0 ? 'Free' : `$${tier.price.toLocaleString()}`}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Interactive On-Site QR Check-In Scanner Simulator */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  On-Site QR Check-In Roster
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click any attendee to simulate cryptographic QR pass scan and offline-ready sync.
                </p>
              </div>
              <div className="font-mono text-xs tabular-nums text-slate-700 shrink-0">
                {activeEvent.attendees.filter((a) => a.checkedIn).length} /{' '}
                {activeEvent.attendees.length} Checked In
              </div>
            </div>

            {/* Search and Filter Controls */}
            <div className="px-6 py-3 border-b border-slate-100 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={attendeeSearch}
                  onChange={(e) => setAttendeeSearch(e.target.value)}
                  placeholder="Search attendee or QR code..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md self-start">
                {(['all', 'checked-in', 'pending'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setFilterMode(mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filterMode === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'all' ? 'All' : mode === 'checked-in' ? 'Checked In' : 'Not Scanned'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6">Attendee</th>
                    <th className="py-2.5 px-4">QR Pass</th>
                    <th className="py-2.5 px-4">Waiver</th>
                    <th className="py-2.5 px-6 text-right">Check-In Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredAttendees.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-6">
                        <p className="text-sm font-medium text-slate-900">{att.name}</p>
                        <p className="text-xs text-slate-500">
                          {att.company} <span aria-hidden="true">·</span> {att.tier}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                        {att.qrCode}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={att.waiverSigned ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                          {att.waiverSigned ? 'Signed' : 'Pending Sign'}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <button
                          onClick={() => onToggleCheckIn(activeEvent.id, att.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                            att.checkedIn
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          {att.checkedIn ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Checked In ({att.checkedInAt})</span>
                            </>
                          ) : (
                            <>
                              <QrCode className="w-3.5 h-3.5" />
                              <span>Scan QR Pass</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredAttendees.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 px-6 text-center text-slate-500">
                        No attendees match the current filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg shadow-lg overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Create New Event</h2>
              <button
                onClick={onCloseCreateModal}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitEvent} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Event Name</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Enterprise AI Governance Forum 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date Range</label>
                  <input
                    type="text"
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  White-Label Custom Domain
                </label>
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Base Ticket Price (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tierPrice}
                    onChange={(e) => setTierPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Seat Capacity
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={tierCap}
                    onChange={(e) => setTierCap(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={onCloseCreateModal}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
                >
                  Publish Event
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
