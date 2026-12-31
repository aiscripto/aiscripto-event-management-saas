'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface TeamItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  teamType: string;
  status: 'ACTIVE' | 'ARCHIVED';
  memberCount: number;
}

interface TeamMember {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  teamRole: 'LEAD' | 'MEMBER';
}

interface OrgMemberOption {
  userId: string;
  email: string;
  fullName: string;
  status: string;
}

export function OrganizationTeamsView() {
  const { status } = useAuth();
  const { activeTenant, loading: tenantLoading, tenantFetch } = useTenant();

  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [orgMembers, setOrgMembers] = useState<OrgMemberOption[]>([]);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [assignUserId, setAssignUserId] = useState('');
  const [assignRole, setAssignRole] = useState<'MEMBER' | 'LEAD'>('MEMBER');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadTeams = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    try {
      const [teamsRes, membersRes] = await Promise.all([
        tenantFetch('/api/v1/tenants/current/teams?includeArchived=true', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
        tenantFetch('/api/v1/tenants/current/members?status=ACTIVE', {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }),
      ]);
      if (teamsRes.ok) {
        const j = (await teamsRes.json()) as { data?: { teams?: TeamItem[] } };
        setTeams(j.data?.teams ?? []);
      }
      if (membersRes.ok) {
        const m = (await membersRes.json()) as { data?: { members?: OrgMemberOption[] } };
        setOrgMembers(m.data?.members ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  const loadTeamMembers = useCallback(
    async (teamId: string) => {
      const res = await tenantFetch(`/api/v1/tenants/current/teams/${teamId}/members`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const j = (await res.json()) as { data?: { members?: TeamMember[] } };
        setTeamMembers(j.data?.members ?? []);
      }
    },
    [tenantFetch]
  );

  useEffect(() => {
    if (status === 'authenticated' && activeTenant) {
      void loadTeams();
    }
  }, [status, activeTenant, loadTeams]);

  useEffect(() => {
    if (selectedTeamId) {
      void loadTeamMembers(selectedTeamId);
    } else {
      setTeamMembers([]);
    }
  }, [selectedTeamId, loadTeamMembers]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/teams', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to create team.' });
        return;
      }
      setNewName('');
      setNewDesc('');
      setFeedback({ type: 'success', message: 'Team created.' });
      await loadTeams();
    } finally {
      setBusy(false);
    }
  };

  const handleArchiveToggle = async (team: TeamItem) => {
    setBusy(true);
    setFeedback(null);
    const endpoint =
      team.status === 'ARCHIVED'
        ? `/api/v1/tenants/current/teams/${team.id}/restore`
        : `/api/v1/tenants/current/teams/${team.id}/archive`;
    try {
      const res = await tenantFetch(endpoint, {
        method: 'POST',
        headers: { Accept: 'application/json', 'X-Requested-With': 'EventFlow-Web' },
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to update team status.' });
        return;
      }
      await loadTeams();
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeamId || !assignUserId) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/teams/${selectedTeamId}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ userId: assignUserId, teamRole: assignRole }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to assign team member.' });
        return;
      }
      setAssignUserId('');
      setFeedback({ type: 'success', message: 'Member assigned to team.' });
      await loadTeamMembers(selectedTeamId);
      await loadTeams();
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveTeamMember = async (userId: string) => {
    if (!selectedTeamId) return;
    setBusy(true);
    try {
      await tenantFetch(`/api/v1/tenants/current/teams/${selectedTeamId}/members/${userId}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json', 'X-Requested-With': 'EventFlow-Web' },
      });
      await loadTeamMembers(selectedTeamId);
      await loadTeams();
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading' || tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading teams...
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

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) ?? null;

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
            {activeTenant.organizationName} — Teams
          </h1>
          <p className="text-sm text-slate-600">
            Organize active organization members into operational teams.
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

        <form
          onSubmit={handleCreateTeam}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Team Name</label>
            <input
              type="text"
              required
              minLength={2}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Registration Ops"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="On-site check-in & badge printing"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
          >
            <Plus className="w-4 h-4 mr-1.5" /> Create Team
          </button>
        </form>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Organization Teams</h2>
            {loading ? (
              <p className="text-sm text-slate-500">Loading teams...</p>
            ) : teams.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">No teams created yet.</p>
            ) : (
              teams.map((team) => (
                <div
                  key={team.id}
                  onClick={() => setSelectedTeamId(team.id)}
                  className={`p-3.5 rounded-lg border cursor-pointer flex items-center justify-between gap-3 ${
                    selectedTeamId === team.id
                      ? 'border-blue-500 bg-blue-50/40'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-slate-900">{team.name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {team.status}
                      </span>
                    </div>
                    {team.description && (
                      <p className="text-xs text-slate-500 mt-0.5">{team.description}</p>
                    )}
                    <p className="text-xs text-slate-400 mt-1">{team.memberCount} members</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleArchiveToggle(team);
                    }}
                    className="inline-flex items-center px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-white"
                  >
                    {team.status === 'ARCHIVED' ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 mr-1" /> Restore
                      </>
                    ) : (
                      <>
                        <Archive className="w-3.5 h-3.5 mr-1" /> Archive
                      </>
                    )}
                  </button>
                </div>
              ))
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              {selectedTeam ? `${selectedTeam.name} — Members` : 'Select a team'}
            </h2>
            {selectedTeam && selectedTeam.status === 'ACTIVE' && (
              <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-2">
                <select
                  required
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">Select active org member...</option>
                  {orgMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.fullName} ({m.email})
                    </option>
                  ))}
                </select>
                <select
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as 'MEMBER' | 'LEAD')}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="MEMBER">Member</option>
                  <option value="LEAD">Lead</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                >
                  <UserPlus className="w-4 h-4 mr-1" /> Assign
                </button>
              </form>
            )}

            {selectedTeam && (
              <div className="divide-y divide-slate-100">
                {teamMembers.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">No members assigned to this team yet.</p>
                ) : (
                  teamMembers.map((tm) => (
                    <div key={tm.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{tm.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {tm.email} • {tm.teamRole}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveTeamMember(tm.userId)}
                        className="text-xs text-red-600 hover:underline inline-flex items-center"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
