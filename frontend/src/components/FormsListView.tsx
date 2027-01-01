'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, FileSpreadsheet, LayoutTemplate, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface FormSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  formKind: string;
  status: string;
  visibility: string;
  eventId: string | null;
  totalSubmissionsCount: number;
  updatedAt: string;
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-700',
  PUBLISHED: 'bg-emerald-100 text-emerald-700',
  PAUSED: 'bg-amber-100 text-amber-800',
  CLOSED: 'bg-rose-100 text-rose-700',
  ARCHIVED: 'bg-slate-200 text-slate-600',
};

export function FormsListView() {
  const router = useRouter();
  const { status: authStatus } = useAuth();
  const { activeTenant, activePermissions, tenantScopeKey, loading: tenantLoading, tenantFetch } = useTenant();

  const [forms, setForms] = useState<FormSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [kindFilter, setKindFilter] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templates, setTemplates] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      formKind: string;
      description: string | null;
      isPlatformTemplate: boolean;
      schemaJson: { fields?: Array<{ label: string }> };
    }>
  >([]);
  const [tplSearch, setTplSearch] = useState('');
  const [tplCategory, setTplCategory] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newKind, setNewKind] = useState('CLASSIC');
  const [creating, setCreating] = useState(false);

  const canWrite = activePermissions.size === 0 || activePermissions.has('forms.write');

  const loadForms = useCallback(async () => {
    if (!activeTenant) {
      setForms([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (statusFilter) params.set('status', statusFilter);
      if (kindFilter) params.set('formKind', kindFilter);
      const res = await tenantFetch(`/api/v1/tenants/current/forms?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to load forms.');
      setForms(json.data?.forms ?? []);
      setTotalCount(Number(json.data?.totalCount ?? 0));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load forms.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, q, statusFilter, kindFilter, tenantFetch]);

  useEffect(() => {
    if (authStatus === 'authenticated' && !tenantLoading) {
      void loadForms();
    } else if (authStatus === 'unauthenticated') {
      setLoading(false);
    }
  }, [authStatus, tenantLoading, tenantScopeKey, loadForms]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle.trim(), formKind: newKind }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to create form.');
      const createdId = json.data.form.id as string;
      router.push(`/forms/${createdId}/builder`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create form.');
      setCreating(false);
    }
  }

  async function handleDelete(formId: string) {
    if (!window.confirm('Delete this draft/archived form?')) return;
    const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}`, { method: 'DELETE' });
    if (res.ok) {
      await loadForms();
    } else {
      const json = await res.json().catch(() => ({}));
      setError(json?.detail || 'Unable to delete form.');
    }
  }

  if (authStatus === 'loading' || tenantLoading) {
    return (
      <div className="py-16 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading forms...
      </div>
    );
  }

  if (!activeTenant) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm text-slate-600">Select an organization in your workspace to manage forms.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Form Studio</h1>
          <p className="text-sm text-slate-600">
            Build standalone forms, event registration forms, surveys, and intake workflows for{' '}
            {activeTenant.organizationName}.
          </p>
        </div>
        {canWrite && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                setShowTemplates((v) => !v);
                if (templates.length === 0) {
                  const res = await tenantFetch('/api/v1/tenants/current/forms/templates');
                  const json = await res.json().catch(() => ({}));
                  setTemplates(json.data?.templates ?? []);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LayoutTemplate className="w-4 h-4" /> Templates
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Create Form
            </button>
          </div>
        )}
      </div>

      {showTemplates && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Form Template Library</h2>
              <p className="text-xs text-slate-500">Start from an AIScripto or organization template.</p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="search"
                value={tplSearch}
                onChange={(e) => setTplSearch(e.target.value)}
                placeholder="Search templates..."
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
              />
              <select
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
              >
                <option value="">All Categories</option>
                {Array.from(new Set(templates.map((t) => t.category))).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {templates
              .filter((t) => {
                if (tplCategory && t.category !== tplCategory) return false;
                if (
                  tplSearch.trim() &&
                  !t.name.toLowerCase().includes(tplSearch.trim().toLowerCase()) &&
                  !(t.description ?? '').toLowerCase().includes(tplSearch.trim().toLowerCase())
                ) {
                  return false;
                }
                return true;
              })
              .map((tpl) => (
                <div key={tpl.id} className="rounded-lg border border-slate-200 p-3.5 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{tpl.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                        {tpl.isPlatformTemplate ? 'Platform' : 'Org'}
                      </span>
                    </div>
                    <div className="text-[11px] text-blue-600 font-medium">{tpl.category}</div>
                    {tpl.description && <p className="text-xs text-slate-600">{tpl.description}</p>}
                    <div className="text-[10px] text-slate-400">
                      {tpl.schemaJson?.fields?.length ?? 0} fields
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await tenantFetch(
                        `/api/v1/tenants/current/forms/from-template/${encodeURIComponent(tpl.id)}`,
                        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) }
                      );
                      const json = await res.json();
                      if (res.ok && json.data?.form?.id) {
                        router.push(`/forms/${json.data.form.id}/builder`);
                      }
                    }}
                    className="w-full rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Use Template
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-4 items-end"
        >
          <div className="sm:col-span-6">
            <label htmlFor="new-form-title" className="block text-xs font-medium text-slate-700 mb-1">
              Form Title
            </label>
            <input
              id="new-form-title"
              type="text"
              required
              minLength={2}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Speaker Application Form"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="new-form-kind" className="block text-xs font-medium text-slate-700 mb-1">
              Form Type
            </label>
            <select
              id="new-form-kind"
              value={newKind}
              onChange={(e) => setNewKind(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="CLASSIC">Classic Form</option>
              <option value="CARD">Card Form</option>
              <option value="REGISTRATION">Event Registration</option>
              <option value="SURVEY">Survey</option>
              <option value="APPLICATION">Application</option>
            </select>
          </div>
          <div className="sm:col-span-3 flex gap-2">
            <button
              type="submit"
              disabled={creating}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Open Builder'}
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search forms by title or slug..."
              className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="PAUSED">Paused</option>
            <option value="CLOSED">Closed</option>
          </select>
          <select
            aria-label="Filter by type"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All Types</option>
            <option value="CLASSIC">Classic</option>
            <option value="CARD">Card</option>
            <option value="REGISTRATION">Registration</option>
            <option value="SURVEY">Survey</option>
            <option value="APPLICATION">Application</option>
          </select>
          <span className="text-xs text-slate-500 ml-auto">{totalCount} form(s)</span>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center text-slate-500 text-sm">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Loading forms...
          </div>
        ) : forms.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            <FileSpreadsheet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            No forms found. Click <strong>Create Form</strong> to launch the visual builder.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Form</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Submissions</th>
                  <th className="py-2.5 pr-4">Updated</th>
                  <th className="py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {forms.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4">
                      <Link href={`/forms/${f.id}/builder`} className="font-semibold text-slate-900 hover:text-blue-600">
                        {f.title}
                      </Link>
                      <div className="text-xs text-slate-500">/{f.slug}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{f.formKind}</td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[f.status] ?? 'bg-slate-100 text-slate-700'}`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-600">{f.totalSubmissionsCount}</td>
                    <td className="py-3 pr-4 text-xs text-slate-500">
                      {new Date(f.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/forms/${f.id}/builder`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Builder
                        </Link>
                        {canWrite && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await tenantFetch(`/api/v1/tenants/current/forms/${f.id}/duplicate`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({}),
                              });
                              if (res.ok) void loadForms();
                            }}
                            title="Duplicate form"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canWrite && (f.status === 'DRAFT' || f.status === 'ARCHIVED') && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(f.id)}
                            aria-label={`Delete ${f.title}`}
                            className="rounded-md border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
