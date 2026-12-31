'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface InvitationItem {
  id: string;
  email: string;
  roleCode: string;
  roleName: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export function OrganizationInvitationsView() {
  const { status } = useAuth();
  const { activeTenant, loading: tenantLoading, tenantFetch } = useTenant();

  const [invitations, setInvitations] = useState<InvitationItem[]>([]);
  const [email, setEmail] = useState('');
  const [roleCode, setRoleCode] = useState('STAFF');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadInvitations = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/invitations', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const j = (await res.json()) as { data?: { invitations?: InvitationItem[] } };
        setInvitations(j.data?.invitations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    if (status === 'authenticated' && activeTenant) {
      void loadInvitations();
    }
  }, [status, activeTenant, loadInvitations]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/invitations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ email: email.trim(), roleCode }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setFeedback({ type: 'error', message: err.detail ?? 'Unable to create invitation.' });
        return;
      }
      const data = (await res.json()) as {
        data?: { emailDelivered?: boolean; emailProvider?: string };
      };
      setEmail('');
      setFeedback({
        type: 'success',
        message: data.data?.emailDelivered
          ? `Invitation created and email sent via ${data.data.emailProvider}.`
          : `Invitation created, but email delivery was not completed (provider: ${data.data?.emailProvider ?? 'unconfigured'}).`,
      });
      await loadInvitations();
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async (id: string) => {
    setFeedback(null);
    const res = await tenantFetch(`/api/v1/tenants/current/invitations/${id}/resend`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'X-Requested-With': 'EventFlow-Web' },
    });
    if (res.ok) {
      setFeedback({ type: 'success', message: 'Invitation resent with a fresh expiration window.' });
      await loadInvitations();
    }
  };

  const handleRevoke = async (id: string) => {
    if (!window.confirm('Revoke this pending invitation?')) return;
    setFeedback(null);
    const res = await tenantFetch(`/api/v1/tenants/current/invitations/${id}`, {
      method: 'DELETE',
      headers: { Accept: 'application/json', 'X-Requested-With': 'EventFlow-Web' },
    });
    if (res.ok) {
      setFeedback({ type: 'success', message: 'Invitation revoked.' });
      await loadInvitations();
    }
  };

  if (status === 'loading' || tenantLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading invitations...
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

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <Link
            href="/organizations"
            className="inline-flex items-center text-sm font-medium text-slate-600 hover:text-slate-900 mb-1.5"
          >
            <ArrowLeft className="w-4 h-4 mr-1.5" /> Back to Organizations
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">
            {activeTenant.organizationName} — Invitations
          </h1>
          <p className="text-sm text-slate-600">
            Send secure, expiring invitations to onboard new or existing users.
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
          onSubmit={handleInvite}
          className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Invitee Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:w-52">
            <label className="block text-xs font-medium text-slate-700 mb-1">Role</label>
            <select
              value={roleCode}
              onChange={(e) => setRoleCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="ORG_ADMIN">Organization Admin</option>
              <option value="EVENT_MANAGER">Event Manager</option>
              <option value="FINANCE_MANAGER">Finance Manager</option>
              <option value="STAFF">Staff</option>
              <option value="VIEWER">Viewer</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
            ) : (
              <Send className="w-4 h-4 mr-1.5" />
            )}
            Send Invitation
          </button>
        </form>

        <section className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Mail className="w-4 h-4 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Invitation History</h2>
          </div>
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading invitations...</div>
          ) : invitations.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No invitations sent yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {invitations.map((inv) => (
                <div
                  key={inv.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">{inv.email}</p>
                    <p className="text-xs text-slate-500">
                      Role: {inv.roleName} • Status: <strong>{inv.status}</strong> • Expires{' '}
                      {new Date(inv.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  {inv.status === 'PENDING' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleResend(inv.id)}
                        className="inline-flex items-center px-2.5 py-1 rounded-md border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5 mr-1" /> Resend
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRevoke(inv.id)}
                        className="inline-flex items-center px-2.5 py-1 rounded-md border border-red-300 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" /> Revoke
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
