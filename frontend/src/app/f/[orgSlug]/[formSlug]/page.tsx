'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { AlertCircle, Loader2 } from 'lucide-react';
import {
  PublicFormRenderer,
  type FormLayoutSettings,
  type RenderSection,
} from '@/components/PublicFormRenderer';
import type { BuilderField } from '@/lib/form-registry';
import type { FormLogicRule } from '@/lib/form-logic';
import type { FormThemeTokens } from '@/lib/form-themes';

interface PublicFormPayload {
  organization: { name: string; slug: string };
  form: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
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
  };
}

export default function PublicFormPage() {
  const params = useParams<{ orgSlug: string; formSlug: string }>();
  const orgSlug = params?.orgSlug ?? '';
  const formSlug = params?.formSlug ?? '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<PublicFormPayload | null>(null);

  useEffect(() => {
    if (!orgSlug || !formSlug) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/v1/public/forms/${encodeURIComponent(orgSlug)}/${encodeURIComponent(formSlug)}`
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json?.detail || 'Form not found or not published.');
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
        />
      )}
    </main>
  );
}
