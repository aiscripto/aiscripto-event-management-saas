'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface MemberItem {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  roleCode: string;
  roleName: string;
  status: string;
  joinedAt: string;
  suspendedAt: string | null;
  removedAt: string | null;
}

const ASSIGNABLE_ROLES = [
  { code: 'ORG_OWNER', label: 'Organization Owner' },
  { code: 'ORG_ADMIN', label: 'Organization Admin' },
  { code: 'EVENT_MANAGER', label: 'Event Manager' },
  { code: 'FINANCE_MANAGER', label: 'Finance Manager' },
  { code: 'STAFF', label: 'Staff' },
  { code: 'VIEWER', label: 'Viewer' },
];

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PENDING: 'bg-blue-50 text-blue-700 border-blue-200',
  SUSPENDED: 'bg-amber-50 text-amber-800 border-amber-200',
  REMOVED: 'bg-slate-200 text-slate-700 border-slate-300',
  DECLINED: 'bg-red-50 text-red-700 border-red-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function OrganizationMembersView() {
  const { status } = useAuth();
  const { activeTenant, loading: tenantLoading, tenantFetch } = useTenant();

  const [members, setMembers] = useState<MemberItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [canInvite, setCanInvite] = useState(false);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [myRoleCode, setMyRoleCode] = useState<string>('');

  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState('STAFF');
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadMembers = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('q', search.trim());
      if (statusFilter) qs.set('status', statusFilter);

      const [membersRes, meRes] = await Promise.all([
        tenantFetch(`/api/v1/tenants/current/members?${qs.toString()}`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
        tenantFetch('/api/v1/tenants/current/members/me', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
      ]);

      if (meRes.ok) {
        const meJson = (await meRes.json()) as {
          data?: { membership?: { roleCode?: string; permissions?: string[] } };
        };
        const perms = meJson.data?.membership?.permissions ?? [];
        setCanInvite(perms.includes('members.invite'));
        setCanManageRoles(perms.includes('roles.manage'));
        setMyRoleCode(meJson.data?.membership?.roleCode ?? '');
      }

      if (!membersRes.ok) {
        const err = (await membersRes.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to load members.' });
        setMembers([]);
        return;
      }
      const data = (await membersRes.json()) as { data?: { members?: MemberItem[] } };
      setMembers(data.data?.members ?? []);
    } catch {
      setFeedback({ type: 'error', message: 'Network error loading organization members.' });
    } finally {
      setLoading(false);
    }
  }, [activeTenant, search, statusFilter, tenantFetch]);

  useEffect(() => {
    if (status === 'authenticated' && activeTenant) {
      void loadMembers();
    }
  }, [status, activeTenant, loadMembers]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setAdding(true);
    setFeedback(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/members', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ email: newEmail.trim(), roleCode: newRole }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to add member.' });
        return;
      }
      setNewEmail('');
      setFeedback({ type: 'success', message: 'Member added to organization.' });
      await loadMembers();
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (membershipId: string, roleCode: string) => {
    setBusyId(membershipId);
    setFeedback(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/members/${membershipId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ roleCode }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to update member role.' });
        return;
      }
      setFeedback({ type: 'success', message: 'Member role updated.' });
      await loadMembers();
    } finally {
      setBusyId(null);
    }
  };

  const handleLifecycleAction = async (
    membershipId: string,
    action: 'suspend' | 'reactivate' | 'remove',
    memberEmail: string
  ) => {
    if (
      (action === 'suspend' || action === 'remove') &&
      !window.confirm(`Are you sure you want to ${action} ${memberEmail}?`)
    ) {
      return;
    }
    setBusyId(membershipId);
    setFeedback(null);
    try {
      const url =
        action === 'remove'
          ? `/api/v1/tenants/current/members/${membershipId}`
          : `/api/v1/tenants/current/members/${membershipId}/${action}`;
      const res = await tenantFetch(url, {
        method: action === 'remove' ? 'DELETE' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ reason: `${action} via Members dashboard` }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? `Unable to ${action} member.` });
        return;
      }
      setFeedback({ type: 'success', message: `Member ${action} completed.` });
      await loadMembers();
    } finally {
      setBusyId(null);
    }
  };

  if (status === 'loading' || tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading members...
      </div>
    );
  }

  if (status === 'unauthenticated' || !activeTenant) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center shadow-sm">
          <Users className="w-10 h-10 text-blue-600 mx-auto mb-3" />
          <h1 className="text-lg font-semibold text-slate-900">Organization Members</h1>
          <p className="text-sm text-slate-600 mt-1 mb-4">
            Sign in and select an active organization to manage members.
          </p>
          <Link
            href="/organizations"
            className="inline-flex items-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Go to Organizations
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <Link
            href="/organizations"
            className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 mb-1.5"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Organizations
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">
            {activeTenant.organizationName} — Members
          </h1>
          <p className="text-sm text-slate-600">
            Manage organization memberships, roles, and access status.
          </p>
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

        {/* Add Member Bar (Permission-aware) */}
        {canInvite && (
          <form
            onSubmit={handleAddMember}
            className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Registered User Email
              </label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="sm:w-52">
              <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {ASSIGNABLE_ROLES.filter(
                  (r) => r.code !== 'ORG_OWNER' || myRoleCode === 'ORG_OWNER'
                ).map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
            >
              {adding ? (
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
              ) : (
                <UserPlus className="w-4 h-4 mr-1.5" />
              )}
              Add Member
            </button>
          </form>
        )}

        {/* Filter & Member Table */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900"
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="REMOVED">Removed</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> Loading member directory...
            </div>
          ) : members.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No organization members match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Member</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Joined</th>
                    {(canInvite || canManageRoles) && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{m.fullName}</div>
                        <div className="text-xs text-slate-500">{m.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        {canManageRoles && m.status === 'ACTIVE' ? (
                          <select
                            disabled={busyId === m.id}
                            value={m.roleCode}
                            onChange={(e) => void handleRoleChange(m.id, e.target.value)}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white text-slate-800"
                          >
                            {ASSIGNABLE_ROLES.filter(
                              (r) => r.code !== 'ORG_OWNER' || myRoleCode === 'ORG_OWNER'
                            ).map((r) => (
                              <option key={r.code} value={r.code}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700">{m.roleName}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${
                            STATUS_BADGE[m.status] ?? STATUS_BADGE.ACTIVE
                          }`}
                        >
                          {m.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(m.joinedAt).toLocaleDateString()}
                      </td>
                      {(canInvite || canManageRoles) && (
                        <td className="px-4 py-3 text-right space-x-2">
                          {m.status === 'ACTIVE' && (
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => void handleLifecycleAction(m.id, 'suspend', m.email)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-amber-300 text-xs font-medium text-amber-800 hover:bg-amber-50"
                            >
                              <ShieldAlert className="w-3.5 h-3.5 mr-1" /> Suspend
                            </button>
                          )}
                          {(m.status === 'SUSPENDED' || m.status === 'REMOVED') && (
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => void handleLifecycleAction(m.id, 'reactivate', m.email)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-emerald-300 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reactivate
                            </button>
                          )}
                          {m.status !== 'REMOVED' && (
                            <button
                              type="button"
                              disabled={busyId === m.id}
                              onClick={() => void handleLifecycleAction(m.id, 'remove', m.email)}
                              className="inline-flex items-center px-2.5 py-1 rounded-md border border-red-300 text-xs font-medium text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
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
    </div>
  );
}
