'use client';

import React, { useState } from 'react';
import { Download, Search } from 'lucide-react';
import { CrmContact, LedgerTransaction } from '../types';

interface CrmPaymentsViewProps {
  contacts: CrmContact[];
  ledger: LedgerTransaction[];
}

export const CrmPaymentsView: React.FC<CrmPaymentsViewProps> = ({ contacts, ledger }) => {
  const [viewMode, setViewMode] = useState<'crm' | 'ledger'>('crm');
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<string>('All');

  const segments = ['All', 'Enterprise Buyer', 'VIP Attendee', 'Speaker', 'Sponsor', 'Agency Partner'];

  const filteredContacts = contacts.filter((c) => {
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q);
    const matchesSeg = segmentFilter === 'All' || c.segment === segmentFilter;
    return matchesQuery && matchesSeg;
  });

  const filteredLedger = ledger.filter((txn) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      txn.description.toLowerCase().includes(q) ||
      txn.contactName.toLowerCase().includes(q) ||
      txn.id.toLowerCase().includes(q)
    );
  });

  const totalGross = filteredLedger.reduce((sum, t) => sum + t.grossAmount, 0);
  const totalNet = filteredLedger.reduce((sum, t) => sum + t.netAmount, 0);

  const handleExportCsv = () => {
    const rows =
      viewMode === 'crm'
        ? [
            ['ID', 'Name', 'Email', 'Company', 'Segment', 'Events Attended', 'Lifetime Spend'],
            ...filteredContacts.map((c) => [
              c.id,
              c.name,
              c.email,
              c.company,
              c.segment,
              String(c.eventsAttended),
              String(c.lifetimeSpend),
            ]),
          ]
        : [
            ['Transaction ID', 'Date', 'Description', 'Contact', 'Channel', 'Gross', 'Net', 'Status'],
            ...filteredLedger.map((t) => [
              t.id,
              t.date,
              t.description,
              t.contactName,
              t.channel,
              t.grossAmount.toFixed(2),
              t.netAmount.toFixed(2),
              t.status,
            ]),
          ];

    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = viewMode === 'crm' ? 'crm-contacts.csv' : 'financial-ledger.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pillars 05 &amp; 06 <span aria-hidden="true">·</span> Native Contact Graph, Consent Ledger &amp; Double-Entry Payments
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            CRM &amp; Financial Ledger
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              onClick={() => setViewMode('crm')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'crm'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              CRM Contacts ({contacts.length})
            </button>
            <button
              onClick={() => setViewMode('ledger')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'ledger'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Financial Ledger ({ledger.length})
            </button>
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              viewMode === 'crm'
                ? 'Filter contacts by name, company, or email...'
                : 'Filter ledger by transaction ID, contact, or item...'
            }
            className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          />
        </div>

        {viewMode === 'crm' ? (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {segments.map((seg) => (
              <button
                key={seg}
                onClick={() => setSegmentFilter(seg)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  segmentFilter === seg
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {seg}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-6 text-xs text-slate-600 font-mono tabular-nums">
            <span>Gross: ${totalGross.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
            <span>Platform Fee: $0.00</span>
            <span className="font-semibold text-slate-900">
              Net Settled: ${totalNet.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </span>
          </div>
        )}
      </div>

      {/* Data Grid */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {viewMode === 'crm' ? (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/60">
                  <th className="py-3 px-6">Contact</th>
                  <th className="py-3 px-4">Company &amp; Role</th>
                  <th className="py-3 px-4">Segment</th>
                  <th className="py-3 px-4">Consent</th>
                  <th className="py-3 px-4 text-right">Events</th>
                  <th className="py-3 px-6 text-right">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredContacts.map((contact) => (
                  <tr key={contact.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-slate-900">{contact.name}</p>
                      <p className="text-xs text-slate-500">{contact.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="text-slate-900 text-xs font-medium">{contact.company}</p>
                      <p className="text-xs text-slate-500">{contact.role}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {contact.segment}
                      <div className="text-slate-400 mt-0.5">{contact.lastActivity}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      Email: {contact.consentEmail ? 'Opt-In' : 'Off'}{' '}
                      <span aria-hidden="true">·</span> SMS: {contact.consentSms ? 'Opt-In' : 'Off'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                      {contact.eventsAttended}
                    </td>
                    <td className="py-3.5 px-6 text-right font-mono text-xs font-medium tabular-nums text-slate-900">
                      ${contact.lifetimeSpend.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {filteredContacts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 px-6 text-center text-sm text-slate-500">
                      No contacts match your filter criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/60">
                  <th className="py-3 px-6">Transaction</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Net</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredLedger.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-6">
                      <p className="font-medium text-slate-900 text-xs">{txn.description}</p>
                      <p className="text-xs font-mono text-slate-400 mt-0.5">
                        {txn.id} · {txn.date}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {txn.contactName}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {txn.channel}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                      ${txn.grossAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs font-medium tabular-nums text-slate-900">
                      ${txn.netAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 px-6 text-right text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          txn.status === 'Settled'
                            ? 'text-emerald-700'
                            : txn.status === 'Pending'
                            ? 'text-amber-700'
                            : 'text-red-700'
                        }
                      >
                        {txn.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {filteredLedger.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 px-6 text-center text-sm text-slate-500">
                      No financial ledger entries match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
};
