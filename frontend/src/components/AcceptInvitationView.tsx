'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, Building2, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useTenant } from '@/tenancy/TenantContext';

interface InvitationPreview {
  invitationId: string;
  organizationName: string;
  roleName: string;
  maskedEmail: string;
  status: string;
  expired: boolean;
  organizationActive: boolean;
}

export function AcceptInvitationView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { status: authStatus, authFetch } = useAuth();
  const { refreshTenants } = useTenant();

  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token.');
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/v1/invitations/preview?token=${encodeURIComponent(token)}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { detail?: string };
          setError(err.detail ?? 'Invitation link is invalid or expired.');
          return;
        }
        const json = (await res.json()) as { data?: { invitation?: InvitationPreview } };
        setPreview(json.data?.invitation ?? null);
      })
      .catch(() => setError('Unable to validate invitation link.'))
      .finally(() => setLoading(false));
  }, [token]);

  const handleAction = async (action: 'accept' | 'decline') => {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/v1/invitations/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'X-Requested-With': 'EventFlow-Web',
        },
        body: JSON.stringify({ token }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        setError(err.detail ?? `Unable to ${action} invitation.`);
        return;
      }
      if (action === 'accept') {
        await refreshTenants();
        setSuccess('Invitation accepted! Redirecting to your organizations...');
        setTimeout(() => router.push('/organizations'), 900);
      } else {
        setSuccess('Invitation declined.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-blue-600 text-white">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Organization Invitation</h1>
            <p className="text-xs text-slate-500">EventFlow OS Workspace Onboarding</p>
          </div>
        </div>

        {loading && (
          <div className="py-6 flex items-center justify-center text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin mr-2" /> Validating invitation...
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-700">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {!loading && preview && !success && (
          <>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm space-y-1">
              <p className="font-semibold text-slate-900">{preview.organizationName}</p>
              <p className="text-slate-600">
                Role: <strong>{preview.roleName}</strong>
              </p>
              <p className="text-xs text-slate-500">Invited recipient: {preview.maskedEmail}</p>
              <p className="text-xs text-slate-500">Status: {preview.status}</p>
            </div>

            {preview.status !== 'PENDING' || preview.expired || !preview.organizationActive ? (
              <p className="text-sm text-amber-700">
                This invitation cannot be accepted ({preview.expired ? 'Expired' : preview.status}).
              </p>
            ) : authStatus !== 'authenticated' ? (
              <div className="space-y-2.5 pt-2">
                <p className="text-xs text-slate-600">
                  Sign in or register with the invited email address to accept this invitation.
                </p>
                <div className="flex gap-2">
                  <Link
                    href="/login"
                    className="flex-1 text-center px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    className="flex-1 text-center px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
                  >
                    Register
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction('decline')}
                  className="flex-1 px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Decline
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction('accept')}
                  className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-60"
                >
                  {busy ? 'Processing...' : 'Accept Invitation'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
