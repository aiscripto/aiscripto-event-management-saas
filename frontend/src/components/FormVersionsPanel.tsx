'use client';

import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Copy, GitCompare, History, RotateCcw } from 'lucide-react';

export interface FormVersionSummary {
  id: string;
  versionNumber: number;
  changeSummary: string | null;
  publishedAt: string;
  schemaHash: string;
}

interface VersionDiff {
  fromVersionNumber: number;
  toVersionNumber: number;
  addedFields: string[];
  removedFields: string[];
  modifiedFields: string[];
}

interface FormVersionsPanelProps {
  readonly formId: string;
  readonly activeVersionId?: string | null;
  readonly loadVersions: () => Promise<FormVersionSummary[]>;
  readonly onRestoreVersion: (versionId: string) => Promise<void>;
  readonly onCompareVersions: (fromId: string, toId: string) => Promise<VersionDiff>;
  readonly onSaveAsTemplate: (name: string, category: string) => Promise<void>;
  readonly onDuplicateForm: () => Promise<void>;
  readonly onClose: () => void;
}

export function FormVersionsPanel({
  activeVersionId,
  loadVersions,
  onRestoreVersion,
  onCompareVersions,
  onSaveAsTemplate,
  onDuplicateForm,
  onClose,
}: FormVersionsPanelProps) {
  const [versions, setVersions] = useState<FormVersionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [diff, setDiff] = useState<VersionDiff | null>(null);
  const [tplName, setTplName] = useState('');
  const [tplCat, setTplCat] = useState('General Data Collection');
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const list = await loadVersions();
        if (!cancelled) setVersions(list);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadVersions]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <div className="flex items-center gap-1.5">
          <History className="w-4 h-4 text-blue-600" />
          <h2 className="text-sm font-semibold text-slate-900">Versions & Reuse</h2>
        </div>
        <button type="button" onClick={onClose} className="text-xs text-slate-500 hover:text-slate-800">
          Done
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      {/* Quick Reuse Actions */}
      <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3">
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await onDuplicateForm();
            } finally {
              setBusy(false);
            }
          }}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Copy className="w-3.5 h-3.5" /> Duplicate Form (New Draft)
        </button>

        <div className="border-t border-slate-200 pt-2 space-y-1.5">
          <div className="text-[11px] font-medium text-slate-700">Save as Organization Template</div>
          <input
            type="text"
            value={tplName}
            onChange={(e) => setTplName(e.target.value)}
            placeholder="Template name..."
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
          />
          <select
            value={tplCat}
            onChange={(e) => setTplCat(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-xs"
          >
            <option value="Event Registration">Event Registration</option>
            <option value="Contact Form">Contact Form</option>
            <option value="Customer Feedback">Customer Feedback</option>
            <option value="Survey">Survey</option>
            <option value="Application">Application</option>
            <option value="Appointment Request">Appointment Request</option>
            <option value="Lead Generation">Lead Generation</option>
            <option value="Employee Request">Employee Request</option>
            <option value="Internal Approval Request">Internal Approval Request</option>
            <option value="General Data Collection">General Data Collection</option>
          </select>
          <button
            type="button"
            disabled={busy || tplName.trim().length < 2}
            onClick={async () => {
              setBusy(true);
              try {
                await onSaveAsTemplate(tplName.trim(), tplCat);
                setTplName('');
                setNotice('Saved to organization template library.');
              } finally {
                setBusy(false);
              }
            }}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save Template
          </button>
        </div>
      </div>

      {/* Published Version History */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">Published Versions</span>
          {versions.length >= 2 && (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await onCompareVersions(versions[1]!.id, versions[0]!.id);
                  setDiff(res);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
            >
              <GitCompare className="w-3 h-3" /> Compare Latest 2
            </button>
          )}
        </div>

        {diff && (
          <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-2.5 text-[11px] text-slate-700 space-y-1">
            <div className="font-semibold">
              Diff v{diff.fromVersionNumber} → v{diff.toVersionNumber}
            </div>
            <div>Added: {diff.addedFields.length ? diff.addedFields.join(', ') : 'None'}</div>
            <div>Removed: {diff.removedFields.length ? diff.removedFields.join(', ') : 'None'}</div>
            <div>Modified: {diff.modifiedFields.length ? diff.modifiedFields.join(', ') : 'None'}</div>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-slate-500">Loading version history...</p>
        ) : versions.length === 0 ? (
          <p className="text-xs text-slate-500">No published versions yet. Click Publish to create v1.</p>
        ) : (
          <div className="space-y-2">
            {versions.map((v) => (
              <div key={v.id} className="rounded-lg border border-slate-200 p-2.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">
                    v{v.versionNumber}{' '}
                    {v.id === activeVersionId && (
                      <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] text-emerald-700">
                        Live
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-400">
                    {new Date(v.publishedAt).toLocaleDateString()}
                  </span>
                </div>
                {v.changeSummary && <p className="text-[11px] text-slate-600">{v.changeSummary}</p>}
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onRestoreVersion(v.id);
                      setNotice(`Restored v${v.versionNumber} into draft.`);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3 h-3" /> Restore as Draft
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
