'use client';

import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { COMPETITORS, MATRIX_ROWS } from '../data/discoveryData';
import { MatrixStatus } from '../types';

const STATUS_ABBR: Record<MatrixStatus, { short: string; style: string }> = {
  AVAILABLE: { short: 'AV', style: 'text-emerald-800 bg-emerald-50/90' },
  'PLAN RESTRICTED': { short: 'PR', style: 'text-blue-800 bg-blue-50/80' },
  'ENTERPRISE ONLY': { short: 'EO', style: 'text-amber-900 bg-amber-50/90' },
  'PARTIALLY AVAILABLE': { short: 'PA', style: 'text-slate-700 bg-slate-100' },
  'NOT AVAILABLE': { short: 'NA', style: 'text-red-800 bg-red-50/70' },
  UNVERIFIED: { short: 'UV', style: 'text-slate-400 bg-white' },
};

export const CompetitorMatrixView: React.FC = () => {
  const [groupFilter, setGroupFilter] = useState<'All' | 'Forms' | 'Events' | 'WorkflowDocs'>('All');
  const [statusHighlight, setStatusHighlight] = useState<'ALL' | MatrixStatus>('ALL');
  const [query, setQuery] = useState('');

  const visibleCompetitors = useMemo(() => {
    if (groupFilter === 'All') return COMPETITORS;
    if (groupFilter === 'Forms') {
      return COMPETITORS.filter((c) => c.group === 'Benchmark' || c.group === 'Form / Survey');
    }
    if (groupFilter === 'Events') {
      return COMPETITORS.filter((c) => c.group === 'Benchmark' || c.group === 'Event Mgmt');
    }
    return COMPETITORS.filter(
      (c) => c.group === 'Benchmark' || c.group === 'Workflow' || c.group === 'Docs & Sign'
    );
  }, [groupFilter]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MATRIX_ROWS.filter((row) => {
      const matchesText =
        !q || row.name.toLowerCase().includes(q) || row.scope.toLowerCase().includes(q);
      if (!matchesText) return false;
      if (statusHighlight === 'ALL') return true;
      return visibleCompetitors.some((c) => row.cells[c.id] === statusHighlight);
    });
  }, [query, statusHighlight, visibleCompetitors]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          PROMPT 004 Deliverable <span aria-hidden="true">·</span> docs/research/04_COMPETITOR_FEATURE_MATRIX.md{' '}
          <span aria-hidden="true">·</span> 588 Evaluated Feature Cells
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Competitor Feature Comparison Matrix (28 × 21)
        </h1>
      </div>

      {/* Verified Quantitative Breakdown from Prompt 004 */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Available (AV)', count: '111', share: '18.9%', tone: 'text-emerald-700' },
          { label: 'Plan Restricted (PR)', count: '160', share: '27.2%', tone: 'text-blue-700' },
          { label: 'Enterprise Only (EO)', count: '25', share: '4.3%', tone: 'text-amber-700' },
          { label: 'Partial (PA)', count: '119', share: '20.2%', tone: 'text-slate-700' },
          { label: 'Not Available (NA)', count: '160', share: '27.2%', tone: 'text-red-700' },
          { label: 'Unverified (UV)', count: '13', share: '2.2%', tone: 'text-slate-500' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-slate-200 rounded-lg p-3.5">
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className={`mt-1 text-lg font-semibold font-mono tabular-nums ${stat.tone}`}>
              {stat.count}{' '}
              <span className="text-xs font-normal text-slate-400">({stat.share})</span>
            </p>
          </div>
        ))}
      </div>

      {/* Interactive Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter 28 feature categories..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            {(
              [
                ['All', 'All 21 Vendors'],
                ['Forms', 'Forms & Surveys (10)'],
                ['Events', 'Event Mgmt (5)'],
                ['WorkflowDocs', 'Workflow & Docs (6)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setGroupFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  groupFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="status-highlight" className="text-xs text-slate-500 whitespace-nowrap">
            Highlight status:
          </label>
          <select
            id="status-highlight"
            value={statusHighlight}
            onChange={(e) => setStatusHighlight(e.target.value as 'ALL' | MatrixStatus)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
          >
            <option value="ALL">All Classifications</option>
            <option value="AVAILABLE">AVAILABLE (AV)</option>
            <option value="PLAN RESTRICTED">PLAN RESTRICTED (PR)</option>
            <option value="ENTERPRISE ONLY">ENTERPRISE ONLY (EO)</option>
            <option value="PARTIALLY AVAILABLE">PARTIALLY AVAILABLE (PA)</option>
            <option value="NOT AVAILABLE">NOT AVAILABLE (NA)</option>
            <option value="UNVERIFIED">UNVERIFIED (UV)</option>
          </select>
        </div>
      </div>

      {/* Scrollable High-Density Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 sticky left-0 z-10 bg-slate-50 border-r border-slate-200 min-w-[200px]">
                  Category ({visibleRows.length}/28)
                </th>
                <th className="py-3 px-3 text-center border-r border-slate-200 bg-blue-50/70 text-blue-900 font-semibold whitespace-nowrap">
                  Our SaaS
                </th>
                {visibleCompetitors.map((comp) => (
                  <th
                    key={comp.id}
                    className="py-3 px-2.5 text-center whitespace-nowrap font-medium text-slate-700"
                    title={comp.takeaway}
                  >
                    <div>{comp.name}</div>
                    <div className="text-[10px] font-mono text-slate-400 font-normal mt-0.5 tabular-nums">
                      {comp.nativeCount}/28
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 sticky left-0 z-10 bg-white border-r border-slate-200">
                    <span className="font-mono text-slate-400 mr-2 tabular-nums">{row.id}</span>
                    <span className="font-medium text-slate-900">{row.name}</span>
                  </td>
                  <td className="py-2.5 px-3 text-center border-r border-slate-200 bg-blue-50/30 font-mono font-semibold text-blue-700">
                    NATIVE
                  </td>
                  {visibleCompetitors.map((comp) => {
                    const status = row.cells[comp.id];
                    const token = STATUS_ABBR[status];
                    const dimmed = statusHighlight !== 'ALL' && status !== statusHighlight;
                    return (
                      <td
                        key={comp.id}
                        title={`${comp.name} — ${row.name}: ${status}`}
                        className={`py-2.5 px-2 text-center font-mono text-[11px] transition-opacity ${
                          dimmed ? 'opacity-20' : 'opacity-100'
                        }`}
                      >
                        <span className={`inline-block w-8 py-0.5 rounded ${token.style}`}>
                          {token.short}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
