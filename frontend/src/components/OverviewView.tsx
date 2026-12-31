'use client';

import React from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import {
  ApprovalRequest,
  CrmContact,
  EventItem,
  FormSubmission,
  LedgerTransaction,
  NavSection,
  WorkflowPipeline,
  WorkspaceTenant,
} from '../types';

interface OverviewViewProps {
  workspace: WorkspaceTenant;
  events: EventItem[];
  submissions: FormSubmission[];
  workflows: WorkflowPipeline[];
  approvals: ApprovalRequest[];
  contacts: CrmContact[];
  ledger: LedgerTransaction[];
  onNavigate: (section: NavSection) => void;
  onApprovalAction: (id: string, status: 'Approved' | 'Changes Requested') => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  workspace,
  events,
  submissions,
  workflows,
  approvals,
  contacts,
  ledger,
  onNavigate,
  onApprovalAction,
}) => {
  const totalTicketsSold = events.reduce(
    (sum, evt) => sum + evt.tiers.reduce((tSum, tier) => tSum + tier.sold, 0),
    0
  );
  const totalCapacity = events.reduce(
    (sum, evt) => sum + evt.tiers.reduce((tSum, tier) => tSum + tier.capacity, 0),
    0
  );
  const totalCheckedIn = events.reduce(
    (sum, evt) => sum + evt.attendees.filter((a) => a.checkedIn).length,
    0
  );
  const totalTrackedAttendees = events.reduce((sum, evt) => sum + evt.attendees.length, 0);

  const grossRevenue = ledger.reduce((sum, txn) => sum + txn.grossAmount, 0);
  const workflowRuns = workflows.reduce((sum, wf) => sum + wf.runsLast30d, 0);
  const pendingApprovals = approvals.filter((a) => a.status === 'Pending');

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="space-y-8">
      {/* Workspace context intro */}
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {workspace.segment} <span aria-hidden="true">·</span> {workspace.domain}{' '}
            <span aria-hidden="true">·</span> {workspace.rlsRegion}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Operations Overview
          </h1>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <button
            onClick={() => onNavigate('matrix')}
            className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>View Prompt 004 Competitor Matrix</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-slate-300" aria-hidden="true">
            /
          </span>
          <button
            onClick={() => onNavigate('roadmap')}
            className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Phase 01 Roadmap (4 / 168 Prompts)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4-column flat KPI strip */}
      <section aria-label="Key Performance Metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Ledger Gross Volume</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {formatCurrency(grossRevenue)}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            0% platform ticket surcharge <span aria-hidden="true">·</span> {ledger.length} entries
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Tickets Issued</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {totalTicketsSold.toLocaleString()}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {totalCapacity.toLocaleString()}
            </span>
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {totalCapacity > 0 ? Math.round((totalTicketsSold / totalCapacity) * 100) : 0}% capacity filled{' '}
            <span aria-hidden="true">·</span> {events.length} active events
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Workflow Executions (30d)</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {workflowRuns.toLocaleString()}
          </p>
          <p className="mt-2 text-xs text-emerald-700 font-medium">
            99.8% delivery reliability <span className="text-slate-400 font-normal">·</span>{' '}
            <span className="text-slate-500 font-normal">{workflows.length} pipelines</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">Pending Approvals</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {pendingApprovals.length}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            {pendingApprovals.length > 0 ? (
              <span className="text-amber-700 font-medium">Action required in queue</span>
            ) : (
              <span className="text-emerald-700 font-medium">All approval gates cleared</span>
            )}
          </p>
        </div>
      </section>

      {/* Unified Cross-Domain Pipeline Summary */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Unified Event-to-Revenue-to-CRM Continuity
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Single transactional model connecting registration forms, payments, approvals, QR passes, and CRM records.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            6 Core Domains Synchronized
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
          <button
            onClick={() => onNavigate('forms')}
            className="text-left pt-3 sm:pt-0 sm:pl-0 group cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-blue-700 transition-colors">
              01. Form Submissions
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {submissions.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Conditional logic active</p>
          </button>

          <button
            onClick={() => onNavigate('crm')}
            className="text-left pt-3 sm:pt-0 sm:pl-6 group cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-blue-700 transition-colors">
              02. Payment Ledger
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {formatCurrency(grossRevenue)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Idempotent webhooks</p>
          </button>

          <button
            onClick={() => onNavigate('workflows')}
            className="text-left pt-3 sm:pt-0 sm:pl-6 group cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-blue-700 transition-colors">
              03. Approval Gates
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {approvals.filter((a) => a.status === 'Approved').length} / {approvals.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Human-in-the-loop SLA</p>
          </button>

          <button
            onClick={() => onNavigate('events')}
            className="text-left pt-3 sm:pt-0 sm:pl-6 group cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-blue-700 transition-colors">
              04. On-Site QR Check-In
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {totalCheckedIn} / {totalTrackedAttendees}
            </p>
            <p className="mt-1 text-xs text-slate-500">Offline PWA ready</p>
          </button>

          <button
            onClick={() => onNavigate('crm')}
            className="text-left pt-3 sm:pt-0 sm:pl-6 group cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-blue-700 transition-colors">
              05. Unified CRM Contacts
            </p>
            <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
              {contacts.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">Consent & history synced</p>
          </button>
        </div>
      </section>

      {/* Bottom 2-column operational panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Events Summary Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Active Workspace Events</h2>
            <button
              onClick={() => onNavigate('events')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage all events
            </button>
          </div>
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Event</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4 text-right">Sold / Cap</th>
                  <th className="py-3 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {events.map((evt) => {
                  const sold = evt.tiers.reduce((s, t) => s + t.sold, 0);
                  const cap = evt.tiers.reduce((s, t) => s + t.capacity, 0);
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => onNavigate('events')}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-slate-900">{evt.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{evt.customDomain}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {evt.dateRange}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {sold.toLocaleString()} / {cap.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-6 text-right text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            evt.status === 'Published'
                              ? 'text-emerald-700'
                              : evt.status === 'Sold Out'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }
                        >
                          {evt.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {events.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 px-6 text-center text-sm text-slate-500">
                      No events scheduled in this workspace yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Human Approval Queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Workflow Approval Queue</h2>
            <button
              onClick={() => onNavigate('workflows')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open workflows
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {approvals.map((item) => (
              <div key={item.id} className="p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{item.title}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {item.requester} <span aria-hidden="true">·</span> {item.submittedAt}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-medium tabular-nums text-slate-900 shrink-0">
                    {item.amount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`text-xs font-medium ${
                      item.status === 'Approved'
                        ? 'text-emerald-700'
                        : item.status === 'Changes Requested'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {item.status}
                  </span>

                  {item.status === 'Pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onApprovalAction(item.id, 'Changes Requested')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Request Changes</span>
                      </button>
                      <button
                        onClick={() => onApprovalAction(item.id, 'Approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {approvals.length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                No approval requests in this workspace.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
