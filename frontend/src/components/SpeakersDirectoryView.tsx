'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Mic2, Plus } from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';

interface SpeakerProfile {
  id: string;
  fullName: string;
  title: string | null;
  organization: string | null;
  bio: string | null;
  websiteUrl: string | null;
  expertiseTags: string[];
  status: string;
}

export function SpeakersDirectoryView() {
  const { activeTenant, activePermissions, tenantScopeKey, tenantFetch } = useTenant();
  const [speakers, setSpeakers] = useState<SpeakerProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [organization, setOrganization] = useState('');
  const [bio, setBio] = useState('');
  const [expertiseText, setExpertiseText] = useState('');
  const [privateEmail, setPrivateEmail] = useState('');

  const canWrite = activePermissions.has('events.write');

  const loadSpeakers = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setError(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/speakers');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to load speakers.');
      setSpeakers(json.data.speakers ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load speakers.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, tenantFetch]);

  useEffect(() => {
    void loadSpeakers();
  }, [loadSpeakers, tenantScopeKey]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await tenantFetch('/api/v1/tenants/current/speakers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          title: title.trim() || null,
          organization: organization.trim() || null,
          bio: bio.trim() || null,
          expertiseTags: expertiseText
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          privateEmail: privateEmail.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to create speaker.');
      setFullName('');
      setTitle('');
      setOrganization('');
      setBio('');
      setExpertiseText('');
      setPrivateEmail('');
      await loadSpeakers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create speaker profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> Back to Events
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-slate-900">Speaker Directory</h1>
          <p className="text-sm text-slate-600 mt-1">
            Maintain reusable organization-scoped speaker profiles across all your events.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
        )}

        {canWrite && (
          <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Add Reusable Speaker Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name *"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Professional Title"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                placeholder="Company / Organization"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Speaker biography..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={expertiseText}
                onChange={(e) => setExpertiseText(e.target.value)}
                placeholder="Expertise tags (comma-separated: AI, Security, Cloud)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                type="email"
                value={privateEmail}
                onChange={(e) => setPrivateEmail(e.target.value)}
                placeholder="Private Contact Email (never shown publicly)"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create Speaker Profile
            </button>
          </form>
        )}

        {loading ? (
          <div className="py-12 flex justify-center text-slate-500 text-sm">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading speakers...
          </div>
        ) : speakers.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
            <Mic2 className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            No speaker profiles yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {speakers.map((s) => (
              <div key={s.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-2">
                <div className="font-semibold text-slate-900">{s.fullName}</div>
                <div className="text-xs text-slate-600">
                  {[s.title, s.organization].filter(Boolean).join(' · ') || 'Speaker'}
                </div>
                {s.bio && <p className="text-xs text-slate-600 line-clamp-3">{s.bio}</p>}
                {s.expertiseTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {s.expertiseTags.map((tag) => (
                      <span key={tag} className="px-2 py-0.5 rounded-full text-[11px] bg-blue-50 text-blue-700">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
