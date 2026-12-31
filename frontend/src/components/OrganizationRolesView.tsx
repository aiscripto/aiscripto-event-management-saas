'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Shield,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface PermissionItem {
  key: string;
  domain: string;
  label: string;
  description: string;
  isSensitive: boolean;
  isPiiUnmask: boolean;
}

interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  archivedAt: string | null;
  permissions: string[];
  assignedMemberCount: number;
}

export function OrganizationRolesView() {
  const { status } = useAuth();
  const { activeTenant, loading: tenantLoading, tenantFetch } = useTenant();

  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [myPermissions, setMyPermissions] = useState<Set<string>>(new Set());

  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [mode, setMode] = useState<'view' | 'create' | 'edit'>('view');
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formPerms, setFormPerms] = useState<Set<string>>(new Set(['org.read']));

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionItem[]>();
    for (const p of permissions) {
      const list = groups.get(p.domain) ?? [];
      list.push(p);
      groups.set(p.domain, list);
    }
    return Array.from(groups.entries());
  }, [permissions]);

  const loadData = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    try {
      const [rolesRes, permsRes, meRes] = await Promise.all([
        tenantFetch('/api/v1/tenants/current/roles', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
        tenantFetch('/api/v1/tenants/current/permissions', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
        tenantFetch('/api/v1/tenants/current/members/me', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
      ]);
      if (meRes.ok) {
        const me = (await meRes.json()) as {
          data?: { membership?: { permissions?: string[] } };
        };
        const pList = me.data?.membership?.permissions ?? [];
        setMyPermissions(new Set(pList));
        setCanManageRoles(pList.includes('roles.manage'));
      }
      if (rolesRes.ok) {
        const r = (await rolesRes.json()) as { data?: { roles?: RoleItem[] } };
        setRoles(r.data?.roles ?? []);
      }
      if (permsRes.ok) {
        const p = (await permsRes.json()) as { data?: { permissions?: PermissionItem[] } };
        setPermissions(p.data?.permissions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    if (status === 'authenticated' && activeTenant) {
      void loadData();
    }
  }, [status, activeTenant, loadData]);

  const startCreate = () => {
    setMode('create');
    setSelectedRoleId(null);
    setFormName('');
    setFormDesc('');
    setFormPerms(new Set(['org.read']));
    setFeedback(null);
  };

  const startEdit = (role: RoleItem) => {
    setMode('edit');
    setSelectedRoleId(role.id);
    setFormName(role.name);
    setFormDesc(role.description ?? '');
    setFormPerms(new Set(role.permissions));
    setFeedback(null);
  };

  const togglePerm = (key: string) => {
    setFormPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || formPerms.size === 0) {
      setFeedback({ type: 'error', message: 'Provide a role name and at least one permission.' });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      const url =
        mode === 'create'
          ? '/api/v1/tenants/current/roles'
          : `/api/v1/tenants/current/roles/${selectedRoleId}`;
      const res = await tenantFetch(url, {
        method: mode === 'create' ? 'POST' : 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({
          name: formName.trim(),
          description: formDesc.trim() || null,
          permissions: Array.from(formPerms),
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to save role.' });
        return;
      }
      setFeedback({
        type: 'success',
        message: mode === 'create' ? 'Custom role created.' : 'Custom role updated.',
      });
      setMode('view');
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveRole = async (role: RoleItem) => {
    if (!window.confirm(`Archive custom role "${role.name}"?`)) return;
    setFeedback(null);
    const res = await tenantFetch(`/api/v1/tenants/current/roles/${role.id}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json', 'X-Requested-With': 'EventFlow-Web' },
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { detail?: string };
      setFeedback({ type: 'error', message: err.detail ?? 'Unable to archive role.' });
      return;
    }
    setFeedback({ type: 'success', message: `Archived role "${role.name}".` });
    setSelectedRoleId(null);
    await loadData();
  };

  if (status === 'loading' || tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading roles & permissions...
      </div>
    );
  }

  if (status === 'unauthenticated' || !activeTenant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <Link href="/organizations" className="text-blue-600 underline text-sm">
          Return to Organizations
        </Link>
      </div>
    );
  }

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? null;

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <Link
              href="/organizations"
              className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 mb-1.5"
            >
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Organizations
            </Link>
            <h1 className="text-2xl font-semibold text-slate-900">
              {activeTenant.organizationName} — Roles & Permissions
            </h1>
            <p className="text-sm text-slate-600">
              Configure organization RBAC roles. Built-in roles are protected; custom roles can only grant permissions within your delegation scope.
            </p>
          </div>
          {canManageRoles && (
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 shrink-0"
            >
              <Plus className="w-4 h-4 mr-1.5" /> Create Custom Role
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2.5 p-3.5 rounded-lg border text-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Role List */}
          <section className="lg:col-span-1 bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-2.5 h-fit">
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Shield className="w-4 h-4 text-blue-600" /> Organization Roles
            </h2>
            {loading ? (
              <p className="text-sm text-slate-500">Loading roles...</p>
            ) : (
              roles.map((role) => (
                <div
                  key={role.id}
                  onClick={() => {
                    setSelectedRoleId(role.id);
                    setMode('view');
                  }}
                  className={`p-3 rounded-lg border cursor-pointer ${
                    selectedRoleId === role.id
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm text-slate-900">{role.name}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {role.isSystem ? 'Built-in' : 'Custom'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {role.permissions.length} permissions • {role.assignedMemberCount} members
                  </p>
                </div>
              ))
            )}
          </section>

          {/* Details / Create / Edit Panel */}
          <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm p-6">
            {mode === 'create' || mode === 'edit' ? (
              <form onSubmit={handleSaveRole} className="space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  {mode === 'create' ? 'Create Custom Role' : `Edit Role: ${formName}`}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Role Name
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="Event Coordinator"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Description
                    </label>
                    <input
                      type="text"
                      value={formDesc}
                      onChange={(e) => setFormDesc(e.target.value)}
                      placeholder="Manages events and attendee check-in"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-4 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Permission Groups
                  </p>
                  {groupedPermissions.map(([domain, items]) => (
                    <div key={domain} className="border border-slate-200 rounded-lg p-3.5 space-y-2">
                      <h3 className="text-xs font-semibold uppercase text-slate-700">{domain}</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {items.map((perm) => {
                          const canGrant = myPermissions.has(perm.key);
                          return (
                            <label
                              key={perm.key}
                              className={`flex items-start gap-2 text-xs p-2 rounded border ${
                                canGrant
                                  ? 'border-slate-100 hover:bg-slate-50'
                                  : 'border-slate-100 bg-slate-50 opacity-50'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={!canGrant}
                                checked={formPerms.has(perm.key)}
                                onChange={() => togglePerm(perm.key)}
                                className="mt-0.5"
                              />
                              <div>
                                <div className="font-medium text-slate-900 flex items-center gap-1.5">
                                  <span>{perm.label}</span>
                                  {perm.isSensitive && (
                                    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 text-[10px]">
                                      <AlertTriangle className="w-2.5 h-2.5 mr-0.5" /> Sensitive
                                    </span>
                                  )}
                                </div>
                                <p className="text-slate-500">{perm.description}</p>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                    ) : (
                      <Save className="w-4 h-4 mr-1.5" />
                    )}
                    Save Role
                  </button>
                </div>
              </form>
            ) : selectedRole ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">{selectedRole.name}</h2>
                    <p className="text-xs font-mono text-slate-500">{selectedRole.code}</p>
                    {selectedRole.description && (
                      <p className="text-sm text-slate-600 mt-1">{selectedRole.description}</p>
                    )}
                  </div>
                  {canManageRoles && !selectedRole.isSystem && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => startEdit(selectedRole)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit Role
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleArchiveRole(selectedRole)}
                        className="inline-flex items-center px-3 py-1.5 rounded-lg border border-red-300 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Archive className="w-3.5 h-3.5 mr-1" /> Archive
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                    Granted Permissions ({selectedRole.permissions.length})
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedRole.permissions.map((p) => (
                      <span
                        key={p}
                        className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-mono text-xs"
                      >
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-slate-500">
                Select a role on the left to inspect its permissions, or create a new custom role.
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
