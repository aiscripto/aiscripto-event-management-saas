'use client';

import React from 'react';
import { COMPLETED_PROMPTS, PRODUCT_PILLARS, ROADMAP_HORIZONS } from '../data/discoveryData';

export const RoadmapView: React.FC = () => {
  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium text-slate-500">
          docs/PROJECT_STATUS.md <span aria-hidden="true">·</span> docs/product/01_PRODUCT_VISION.md
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
          168-Prompt Roadmap &amp; Product Architecture
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">
          Tracks completed Phase 01 discovery deliverables alongside the 8 core product pillars and 5 execution horizons across all 33 development phases.
        </p>
      </div>

      {/* Prompt 001-005 Tracker */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Batch 01 — Phase 01 Prompt Execution Log
          </h2>
          <span className="font-mono text-xs tabular-nums text-slate-600">
            4 / 168 Prompts Completed
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500 bg-slate-50/50">
                <th className="py-3 px-6">Prompt</th>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Deliverable File</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-6 text-right">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {COMPLETED_PROMPTS.map((item) => (
                <tr key={item.prompt} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-6 font-mono text-xs font-semibold text-slate-900 whitespace-nowrap">
                    {item.prompt}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-900">{item.title}</td>
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {item.deliverable}
                  </td>
                  <td className="py-3.5 px-4 text-xs font-medium whitespace-nowrap">
                    <span
                      className={
                        item.status === 'Completed' ? 'text-emerald-700' : 'text-blue-700'
                      }
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-6 text-right text-xs text-slate-600 whitespace-nowrap">
                    {item.approval}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 8 Core Product Pillars */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Eight Core Product Pillars</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Architectural domains unified on a single multi-tenant PostgreSQL RLS database and event bus.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {PRODUCT_PILLARS.map((pillar) => (
            <div key={pillar.number} className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500 font-mono">
                {pillar.number} <span aria-hidden="true">·</span> {pillar.phases}
              </p>
              <h3 className="mt-2 text-sm font-semibold text-slate-900">{pillar.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{pillar.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Long-Term Strategy Horizons */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            5 Execution Horizons (Batches 01–17 · Phases 01–33)
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {ROADMAP_HORIZONS.map((h) => (
            <div key={h.horizon} className="px-6 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs text-slate-500">
                  <span className="font-mono font-medium text-slate-700">{h.horizon}</span>{' '}
                  <span aria-hidden="true">·</span> {h.batches}
                </p>
                <p className="text-sm font-semibold text-slate-900">{h.title}</p>
                <p className="text-xs text-slate-600">{h.focus}</p>
              </div>
              <div className="w-full md:w-48 shrink-0">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-600 font-medium">{h.status}</span>
                  <span className="font-mono tabular-nums text-slate-700">{h.progress}%</span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600"
                    style={{ width: `${h.progress}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
