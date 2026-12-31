'use client';

import React, { useState } from 'react';
import { ArrowDown, Check, Play, Power, X } from 'lucide-react';
import { ApprovalRequest, WorkflowPipeline } from '../types';

interface WorkflowsViewProps {
  workflows: WorkflowPipeline[];
  approvals: ApprovalRequest[];
  onToggleWorkflow: (id: string) => void;
  onSimulateRun: (id: string) => void;
  onApprovalAction: (id: string, status: 'Approved' | 'Changes Requested') => void;
}

export const WorkflowsView: React.FC<WorkflowsViewProps> = ({
  workflows,
  approvals,
  onToggleWorkflow,
  onSimulateRun,
  onApprovalAction,
}) => {
  const [selectedId, setSelectedId] = useState<string>(workflows[0]?.id ?? '');
  const [runLog, setRunLog] = useState<string[]>([]);

  const selectedWorkflow = workflows.find((w) => w.id === selectedId) ?? workflows[0];

  const handleRunTest = () => {
    if (!selectedWorkflow) return;
    onSimulateRun(selectedWorkflow.id);
    const ts = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setRunLog((prev) => [
      `${ts} — Executed "${selectedWorkflow.name}" (${selectedWorkflow.steps.length} steps verified, 0 retries)`,
      ...prev.slice(0, 4),
    ]);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Pillar 03 <span aria-hidden="true">·</span> Visual Event-Bus Orchestration &amp; Human-in-the-Loop Approvals
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">
            Workflow Automation
          </h1>
        </div>

        {selectedWorkflow && (
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onToggleWorkflow(selectedWorkflow.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{selectedWorkflow.active ? 'Pause Pipeline' : 'Activate Pipeline'}</span>
            </button>
            <button
              onClick={handleRunTest}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Run Test Execution</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Pipeline List + Visual Node Flow */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Workspace Workflows</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {workflows.map((wf) => {
                const isSelected = wf.id === selectedWorkflow?.id;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    onClick={() => setSelectedId(wf.id)}
                    className={`w-full text-left px-6 py-4 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{wf.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {wf.runsLast30d.toLocaleString()} runs (30d) <span aria-hidden="true">·</span>{' '}
                        {wf.successRate.toFixed(1)}% success <span aria-hidden="true">·</span> Last run {wf.lastRun}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                        wf.active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {wf.active ? 'Active' : 'Paused'}
                    </span>
                  </button>
                );
              })}
              {workflows.length === 0 && (
                <div className="p-8 text-center text-sm text-slate-500">
                  No automated workflows configured in this workspace.
                </div>
              )}
            </div>
          </section>

          {selectedWorkflow && (
            <section className="bg-white border border-slate-200 rounded-lg p-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Node Execution Graph
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedWorkflow.name}</p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {selectedWorkflow.steps.length} nodes
                </span>
              </div>

              <div className="mt-5 space-y-2">
                {selectedWorkflow.steps.map((step, idx) => (
                  <React.Fragment key={step.id}>
                    <div className="border border-slate-200 rounded-md px-4 py-3.5 flex items-start justify-between gap-4 bg-slate-50/40">
                      <div>
                        <p className="text-xs text-slate-500">
                          {step.kind} <span aria-hidden="true">·</span> {step.domain} Domain
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-slate-900">{step.title}</p>
                        <p className="mt-1 text-xs text-slate-600">{step.detail}</p>
                      </div>
                      <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                        0{idx + 1}
                      </span>
                    </div>
                    {idx < selectedWorkflow.steps.length - 1 && (
                      <div className="flex justify-center py-0.5 text-slate-300">
                        <ArrowDown className="w-4 h-4" />
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </div>

              {runLog.length > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-100">
                  <p className="text-xs font-medium text-slate-700 mb-2">Recent Test Runs</p>
                  <ul className="space-y-1.5 font-mono text-xs text-slate-600">
                    {runLog.map((entry, idx) => (
                      <li key={idx}>{entry}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right: Approval Gates Queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-semibold text-slate-900">Human Approval Gates</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Immutable audit trail recorded on every approval decision.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {approvals.map((req) => (
              <div key={req.id} className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-slate-400">{req.id}</p>
                    <p className="text-sm font-medium text-slate-900 mt-0.5">{req.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Requested by {req.requester} <span aria-hidden="true">·</span> {req.submittedAt}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 shrink-0">
                    {req.amount}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span
                    className={`text-xs font-medium ${
                      req.status === 'Approved'
                        ? 'text-emerald-700'
                        : req.status === 'Changes Requested'
                        ? 'text-red-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {req.status}
                  </span>

                  {req.status === 'Pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => onApprovalAction(req.id, 'Changes Requested')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Request Changes</span>
                      </button>
                      <button
                        onClick={() => onApprovalAction(req.id, 'Approved')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors cursor-pointer"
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
                No approval items queued in this workspace.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
