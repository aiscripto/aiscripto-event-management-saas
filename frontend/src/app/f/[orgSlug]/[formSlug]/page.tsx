'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Loader2, Lock } from 'lucide-react';
import {
  PublicFormRenderer,
  type FormLayoutSettings,
  type RenderSection,
} from '@/components/PublicFormRenderer';
import type { BuilderField } from '@/lib/form-registry';
import type { FormLogicRule } from '@/lib/form-logic';
import type { FormThemeTokens } from '@/lib/form-themes';

interface PublicFormPayload {
  requiresPassword: boolean;
  organization: { name: string; slug: string };
  form: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    accessMode: string;
    submissionOpen: boolean;
    closedReason: string | null;
    settingsJson: FormLayoutSettings;
  };
  version: {
    id: string;
    versionNumber: number;
    schemaJson: {
      sections?: RenderSection[];
      fields?: BuilderField[];
      logicRules?: FormLogicRule[];
      settings?: FormLayoutSettings;
      theme?: FormThemeTokens;
    };
  } | null;
}

export default function PublicFormPage() {
  const params = useParams<{ orgSlug: string; formSlug: string }>();
  const orgSlug = params?.orgSlug ?? '';
  const formSlug = params?.formSlug ?? '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<PublicFormPayload | null>(null);
  const [password, setPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [formAccessToken, setFormAccessToken] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!orgSlug || !formSlug) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/public/forms/${encodeURIComponent(orgSlug)}/${encodeURIComponent(formSlug)}`,
          { credentials: 'include' }
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json?.detail || 'Form not found or access restricted.');
        if (!cancelled) setPayload(json.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load form.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orgSlug, formSlug]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch(
        `/api/v1/public/forms/${encodeURIComponent(orgSlug)}/${encodeURIComponent(formSlug)}/verify-password`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Incorrect password.');
      setFormAccessToken(json.data.formAccessToken);
      setPayload((prev) =>
        prev
          ? {
              ...prev,
              requiresPassword: false,
              version: json.data.version,
            }
          : prev
      );
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Failed to unlock form.');
    } finally {
      setUnlocking(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:py-12">
      {loading ? (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading form...
        </div>
      ) : error || !payload ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-rose-200 bg-white p-8 text-center space-y-3">
          <AlertCircle className="mx-auto w-8 h-8 text-rose-600" />
          <h1 className="text-lg font-semibold text-slate-900">Form Unavailable</h1>
          <p className="text-sm text-slate-600">{error || 'This form could not be found.'}</p>
          <Link href="/discover" className="inline-block text-xs font-medium text-blue-600 hover:underline">
            Explore Published Events
          </Link>
        </div>
      ) : payload.requiresPassword ? (
        <form
          onSubmit={handleUnlock}
          className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-4"
        >
          <div className="flex items-center gap-2 text-blue-600">
            <Lock className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase tracking-wide">
              {payload.organization.name}
            </span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">{payload.form.title}</h1>
          <p className="text-xs text-slate-600">
            This form is password-protected. Enter the access password to continue.
          </p>
          {unlockError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {unlockError}
            </div>
          )}
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter form password"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={unlocking}
            className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {unlocking ? 'Verifying...' : 'Unlock Form'}
          </button>
        </form>
      ) : !payload.form.submissionOpen || !payload.version ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
          <AlertCircle className="mx-auto w-8 h-8 text-amber-600" />
          <h1 className="text-lg font-semibold text-slate-900">{payload.form.title}</h1>
          <p className="text-sm text-slate-600">
            {payload.form.closedReason || 'This form is currently closed for submissions.'}
          </p>
        </div>
      ) : (
        <PublicFormRenderer
          title={payload.form.title}
          description={payload.form.description}
          organizationName={payload.organization.name}
          sections={payload.version.schemaJson.sections ?? []}
          fields={payload.version.schemaJson.fields ?? []}
          logicRules={payload.version.schemaJson.logicRules ?? []}
          settings={{
            ...(payload.form.settingsJson ?? {}),
            ...(payload.version.schemaJson.settings ?? {}),
          }}
          theme={payload.version.schemaJson.theme}
          onSubmitLive={async (answers) => {
            const emailVal = Object.values(answers).find(
              (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
            );
            const res = await fetch(
              `/api/v1/public/forms/${encodeURIComponent(orgSlug)}/${encodeURIComponent(formSlug)}/submit`,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                  answers,
                  ...(typeof emailVal === 'string' ? { respondentEmail: emailVal } : {}),
                  ...(formAccessToken ? { formAccessToken } : {}),
                }),
              }
            );
            const json = await res.json();
            if (!res.ok) {
              throw new Error(json?.detail || json?.errors?.[0]?.message || 'Submission failed.');
            }
            return json.data;
          }}
        />
      )}
    </main>
  );
}
