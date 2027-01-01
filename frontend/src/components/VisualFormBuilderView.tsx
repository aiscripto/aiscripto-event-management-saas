'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Eye,
  GripVertical,
  Loader2,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';
import {
  FORM_FIELD_CATEGORIES,
  FORM_FIELD_REGISTRY,
  getRegistryItem,
} from '@/lib/form-registry';

interface BuilderSection {
  sectionKey: string;
  parentSectionKey: string | null;
  title: string;
  sectionType: 'PAGE' | 'SECTION';
  pageIndex: number;
  sortOrder: number;
}

interface BuilderFieldOption {
  value: string;
  label: string;
}

interface BuilderField {
  fieldKey: string;
  sectionKey: string | null;
  fieldType: string;
  label: string;
  isRequired: boolean;
  isHiddenDefault: boolean;
  piiClassification: 'NONE' | 'LOW' | 'PII' | 'SENSITIVE_PII';
  isIndexedForBi: boolean;
  options: BuilderFieldOption[] | null;
  sortOrder: number;
}

interface BuilderSnapshot {
  title: string;
  description: string;
  formKind: string;
  visibility: string;
  sections: BuilderSection[];
  fields: BuilderField[];
}

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'conflict';

const MAX_HISTORY = 40;

export function VisualFormBuilderView({ formId }: { readonly formId: string }) {
  const { activeTenant, tenantFetch } = useTenant();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusBadge, setStatusBadge] = useState<string>('DRAFT');
  const [lockVersion, setLockVersion] = useState<number>(1);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);

  const [draft, setDraft] = useState<BuilderSnapshot>({
    title: '',
    description: '',
    formKind: 'CLASSIC',
    visibility: 'PUBLIC',
    sections: [],
    fields: [],
  });

  const [historyPast, setHistoryPast] = useState<BuilderSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<BuilderSnapshot[]>([]);

  const [paletteQuery, setPaletteQuery] = useState('');
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedFieldKey, setSelectedFieldKey] = useState<string | null>(null);
  const [selectedSectionKey, setSelectedSectionKey] = useState<string | null>(null);

  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedJsonRef = useRef<string>('');

  const loadForm = useCallback(async () => {
    if (!activeTenant) return;
    setLoading(true);
    setLoadError(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.detail || 'Failed to load form.');

      const form = json.data.form;
      const rawSections = (json.data.sections ?? []) as Array<{
        id: string;
        sectionKey: string;
        parentSectionId: string | null;
        title: string;
        sectionType: 'PAGE' | 'SECTION';
        pageIndex: number;
        sortOrder: number;
      }>;
      const secKeyById = new Map(rawSections.map((s) => [s.id, s.sectionKey]));

      const sections: BuilderSection[] = rawSections.map((s) => ({
        sectionKey: s.sectionKey,
        parentSectionKey: s.parentSectionId ? secKeyById.get(s.parentSectionId) ?? null : null,
        title: s.title,
        sectionType: s.sectionType,
        pageIndex: s.pageIndex,
        sortOrder: s.sortOrder,
      }));

      if (sections.length === 0) {
        sections.push({
          sectionKey: 'page-1',
          parentSectionKey: null,
          title: 'Page 1',
          sectionType: 'PAGE',
          pageIndex: 0,
          sortOrder: 0,
        });
      }

      const rawFields = (json.data.fields ?? []) as Array<{
        fieldKey: string;
        sectionId: string | null;
        fieldType: string;
        label: string;
        isRequired: boolean;
        isHiddenDefault: boolean;
        piiClassification: 'NONE' | 'LOW' | 'PII' | 'SENSITIVE_PII';
        isIndexedForBi: boolean;
        options: BuilderFieldOption[] | null;
        sortOrder: number;
      }>;

      const fields: BuilderField[] = rawFields.map((f) => ({
        fieldKey: f.fieldKey,
        sectionKey: f.sectionId ? secKeyById.get(f.sectionId) ?? 'page-1' : 'page-1',
        fieldType: f.fieldType,
        label: f.label,
        isRequired: f.isRequired,
        isHiddenDefault: f.isHiddenDefault,
        piiClassification: f.piiClassification,
        isIndexedForBi: f.isIndexedForBi,
        options: Array.isArray(f.options) ? f.options : null,
        sortOrder: f.sortOrder,
      }));

      const initial: BuilderSnapshot = {
        title: form.title,
        description: form.description ?? '',
        formKind: form.formKind,
        visibility: form.visibility,
        sections,
        fields,
      };
      setDraft(initial);
      setLockVersion(Number(form.lockVersion ?? 1));
      setStatusBadge(form.status);
      setHistoryPast([]);
      setHistoryFuture([]);
      lastSavedJsonRef.current = JSON.stringify(initial);
      setSaveStatus('saved');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load form.');
    } finally {
      setLoading(false);
    }
  }, [activeTenant, formId, tenantFetch]);

  useEffect(() => {
    void loadForm();
  }, [loadForm]);

  const commitChange = useCallback((updater: (prev: BuilderSnapshot) => BuilderSnapshot) => {
    setDraft((prev) => {
      const next = updater(prev);
      setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), prev]);
      setHistoryFuture([]);
      setSaveStatus('dirty');
      return next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setHistoryPast((past) => {
      if (past.length === 0) return past;
      const previous = past[past.length - 1]!;
      setDraft((curr) => {
        setHistoryFuture((future) => [curr, ...future.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      setSaveStatus('dirty');
      return past.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setHistoryFuture((future) => {
      if (future.length === 0) return future;
      const next = future[0]!;
      setDraft((curr) => {
        setHistoryPast((past) => [...past.slice(-(MAX_HISTORY - 1)), curr]);
        return next;
      });
      setSaveStatus('dirty');
      return future.slice(1);
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (
          document.activeElement?.tagName === 'INPUT' ||
          document.activeElement?.tagName === 'TEXTAREA'
        ) {
          return;
        }
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const saveDraftNow = useCallback(
    async (snapshotToSave: BuilderSnapshot, currentLock: number) => {
      if (!activeTenant) return;
      setSaveStatus('saving');
      setSaveError(null);
      try {
        const metaRes = await tenantFetch(`/api/v1/tenants/current/forms/${formId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: snapshotToSave.title.trim() || 'Untitled Form',
            description: snapshotToSave.description.trim() || null,
            formKind: snapshotToSave.formKind,
            visibility: snapshotToSave.visibility,
            lockVersion: currentLock,
          }),
        });
        const metaJson = await metaRes.json().catch(() => ({}));
        if (metaRes.status === 409) {
          setSaveStatus('conflict');
          setSaveError('Form was updated elsewhere. Reload to get latest changes.');
          return;
        }
        if (!metaRes.ok) throw new Error(metaJson?.detail || 'Failed to save form metadata.');

        const nextLock = Number(metaJson.data.form.lockVersion);
        const draftRes = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/draft`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lockVersion: nextLock,
            sections: snapshotToSave.sections,
            fields: snapshotToSave.fields.map((f, idx) => ({
              ...f,
              sortOrder: idx,
            })),
          }),
        });
        const draftJson = await draftRes.json().catch(() => ({}));
        if (draftRes.status === 409) {
          setSaveStatus('conflict');
          setSaveError('Form draft conflicted with another edit. Reload to sync.');
          return;
        }
        if (!draftRes.ok) throw new Error(draftJson?.detail || 'Failed to save form structure.');

        setLockVersion(Number(draftJson.data.form.lockVersion));
        lastSavedJsonRef.current = JSON.stringify(snapshotToSave);
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setSaveError(err instanceof Error ? err.message : 'Save failed.');
      }
    },
    [activeTenant, formId, tenantFetch]
  );

  // Debounced autosave
  useEffect(() => {
    if (loading || saveStatus !== 'dirty') return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void saveDraftNow(draft, lockVersion);
    }, 1200);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [draft, lockVersion, loading, saveStatus, saveDraftNow]);

  async function handlePublish() {
    if (saveStatus === 'dirty') {
      await saveDraftNow(draft, lockVersion);
    }
    setPublishing(true);
    setSaveError(null);
    setPublishNotice(null);
    try {
      const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ changeSummary: 'Published from visual builder' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.detail || 'Publish failed.');
      setStatusBadge(json.data.form.status);
      setLockVersion(Number(json.data.form.lockVersion));
      setPublishNotice(`Published version v${json.data.version.versionNumber}.`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  }

  const pages = useMemo(
    () => draft.sections.filter((s) => s.sectionType === 'PAGE').sort((a, b) => a.pageIndex - b.pageIndex),
    [draft.sections]
  );
  const currentPage = pages[activePageIndex] ?? pages[0];
  const currentSections = useMemo(() => {
    if (!currentPage) return [];
    const children = draft.sections.filter(
      (s) => s.sectionType === 'SECTION' && s.parentSectionKey === currentPage.sectionKey
    );
    return [currentPage, ...children];
  }, [draft.sections, currentPage]);

  function generateUniqueKey(prefix: string, existing: readonly string[]): string {
    const clean = prefix.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_|_$/g, '') || 'field';
    let idx = 1;
    while (existing.includes(`${clean}_${idx}`)) idx += 1;
    return `${clean}_${idx}`;
  }

  function addFieldToSection(fieldType: string, targetSectionKey: string | null) {
    const reg = getRegistryItem(fieldType);
    if (!reg) return;
    if (fieldType === 'PAGE_BREAK') {
      const nextIdx = pages.length;
      const newPageKey = `page-${nextIdx + 1}`;
      commitChange((prev) => ({
        ...prev,
        sections: [
          ...prev.sections,
          {
            sectionKey: newPageKey,
            parentSectionKey: null,
            title: `Page ${nextIdx + 1}`,
            sectionType: 'PAGE',
            pageIndex: nextIdx,
            sortOrder: prev.sections.length,
          },
        ],
      }));
      setActivePageIndex(nextIdx);
      return;
    }

    const newKey = generateUniqueKey(
      fieldType.toLowerCase(),
      draft.fields.map((f) => f.fieldKey)
    );
    const newField: BuilderField = {
      fieldKey: newKey,
      sectionKey: targetSectionKey ?? currentPage?.sectionKey ?? 'page-1',
      fieldType,
      label: reg.label,
      isRequired: false,
      isHiddenDefault: fieldType === 'HIDDEN',
      piiClassification: fieldType === 'EMAIL' || fieldType === 'PHONE' ? 'PII' : 'NONE',
      isIndexedForBi: false,
      options: reg.supportsOptions
        ? [
            { value: 'option_1', label: 'Option 1' },
            { value: 'option_2', label: 'Option 2' },
          ]
        : null,
      sortOrder: draft.fields.length,
    };

    commitChange((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
    setSelectedFieldKey(newKey);
    setSelectedSectionKey(null);
  }

  function moveField(fieldKey: string, direction: -1 | 1) {
    commitChange((prev) => {
      const idx = prev.fields.findIndex((f) => f.fieldKey === fieldKey);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= prev.fields.length) return prev;
      const next = [...prev.fields];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item!);
      return { ...prev, fields: next };
    });
  }

  function duplicateField(fieldKey: string) {
    const src = draft.fields.find((f) => f.fieldKey === fieldKey);
    if (!src) return;
    const copyKey = generateUniqueKey(
      src.fieldKey,
      draft.fields.map((f) => f.fieldKey)
    );
    commitChange((prev) => {
      const idx = prev.fields.findIndex((f) => f.fieldKey === fieldKey);
      const copy: BuilderField = {
        ...src,
        fieldKey: copyKey,
        label: `${src.label} (Copy)`,
        options: src.options ? src.options.map((o) => ({ ...o })) : null,
      };
      const next = [...prev.fields];
      next.splice(idx + 1, 0, copy);
      return { ...prev, fields: next };
    });
    setSelectedFieldKey(copyKey);
  }

  function deleteField(fieldKey: string) {
    commitChange((prev) => ({
      ...prev,
      fields: prev.fields.filter((f) => f.fieldKey !== fieldKey),
    }));
    if (selectedFieldKey === fieldKey) setSelectedFieldKey(null);
  }

  function handleDropOnSection(e: React.DragEvent, targetSectionKey: string) {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-aiscripto-builder');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as
        | { source: 'palette'; fieldType: string }
        | { source: 'canvas'; fieldKey: string };
      if (payload.source === 'palette') {
        addFieldToSection(payload.fieldType, targetSectionKey);
      } else if (payload.source === 'canvas') {
        commitChange((prev) => ({
          ...prev,
          fields: prev.fields.map((f) =>
            f.fieldKey === payload.fieldKey ? { ...f, sectionKey: targetSectionKey } : f
          ),
        }));
      }
    } catch {
      // Ignore invalid drag payload
    }
  }

  function handleDropOnField(e: React.DragEvent, targetFieldKey: string, targetSectionKey: string) {
    e.preventDefault();
    e.stopPropagation();
    const raw = e.dataTransfer.getData('application/x-aiscripto-builder');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as
        | { source: 'palette'; fieldType: string }
        | { source: 'canvas'; fieldKey: string };
      if (payload.source === 'palette') {
        addFieldToSection(payload.fieldType, targetSectionKey);
      } else if (payload.source === 'canvas' && payload.fieldKey !== targetFieldKey) {
        commitChange((prev) => {
          const fromIdx = prev.fields.findIndex((f) => f.fieldKey === payload.fieldKey);
          const toIdx = prev.fields.findIndex((f) => f.fieldKey === targetFieldKey);
          if (fromIdx < 0 || toIdx < 0) return prev;
          const next = [...prev.fields];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, { ...moved!, sectionKey: targetSectionKey });
          return { ...prev, fields: next };
        });
      }
    } catch {
      // Ignore invalid drag payload
    }
  }

  const selectedField = draft.fields.find((f) => f.fieldKey === selectedFieldKey) ?? null;
  const selectedSection = draft.sections.find((s) => s.sectionKey === selectedSectionKey) ?? null;

  const filteredRegistry = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    if (!q) return FORM_FIELD_REGISTRY;
    return FORM_FIELD_REGISTRY.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.fieldType.toLowerCase().includes(q)
    );
  }, [paletteQuery]);

  if (loading) {
    return (
      <div className="py-20 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading visual form builder...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {loadError}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/forms"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Forms
          </Link>
          <span className="text-slate-300">|</span>
          <input
            type="text"
            aria-label="Form title"
            value={draft.title}
            onChange={(e) => commitChange((prev) => ({ ...prev, title: e.target.value }))}
            className="font-semibold text-slate-900 text-sm border border-transparent hover:border-slate-200 focus:border-blue-500 rounded-md px-2 py-1 focus:outline-none min-w-[200px]"
          />
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
            {statusBadge} · v{lockVersion}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500 mr-1">
            {saveStatus === 'saving' && 'Saving...'}
            {saveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
            {saveStatus === 'dirty' && 'Unsaved changes'}
            {saveStatus === 'error' && (
              <button
                type="button"
                onClick={() => void saveDraftNow(draft, lockVersion)}
                className="inline-flex items-center gap-1 text-rose-600 underline"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retry Save
              </button>
            )}
          </span>

          <button
            type="button"
            disabled={historyPast.length === 0}
            onClick={handleUndo}
            title="Undo"
            aria-label="Undo"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={historyFuture.length === 0}
            onClick={handleRedo}
            title="Redo"
            aria-label="Redo"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              previewMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" /> {previewMode ? 'Back to Editor' : 'Preview'}
          </button>

          <button
            type="button"
            disabled={saveStatus === 'saving'}
            onClick={() => void saveDraftNow(draft, lockVersion)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Save className="w-3.5 h-3.5" /> Save
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" /> {publishing ? 'Publishing...' : 'Publish'}
          </button>
        </div>
      </div>

      {saveError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {saveError}
          </span>
          <button
            type="button"
            onClick={() => (saveStatus === 'conflict' ? void loadForm() : void saveDraftNow(draft, lockVersion))}
            className="font-semibold underline"
          >
            {saveStatus === 'conflict' ? 'Reload Latest' : 'Retry'}
          </button>
        </div>
      )}

      {publishNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {publishNotice}
        </div>
      )}

      {previewMode ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm max-w-3xl mx-auto space-y-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{draft.title}</h2>
            {draft.description && <p className="mt-1 text-sm text-slate-600">{draft.description}</p>}
          </div>
          {draft.fields.length === 0 ? (
            <p className="text-sm text-slate-500">No fields added yet.</p>
          ) : (
            <div className="space-y-4">
              {draft.fields.map((f) => (
                <div key={f.fieldKey} className="space-y-1">
                  <label className="block text-sm font-medium text-slate-800">
                    {f.label} {f.isRequired && <span className="text-rose-600">*</span>}
                  </label>
                  {f.fieldType === 'LONG_TEXT' ? (
                    <textarea disabled rows={3} className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm" />
                  ) : f.fieldType === 'DROPDOWN' || f.fieldType === 'SEARCHABLE_DROPDOWN' ? (
                    <select disabled className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2 text-sm">
                      {(f.options ?? []).map((o) => (
                        <option key={o.value}>{o.label}</option>
                      ))}
                    </select>
                  ) : f.fieldType === 'DIVIDER' ? (
                    <hr className="border-slate-200 my-2" />
                  ) : (
                    <input
                      disabled
                      type="text"
                      placeholder={`[${f.fieldType}]`}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Three-Area Workspace */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
          {/* Left: Field Library */}
          <aside className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 lg:sticky lg:top-20 max-h-[calc(100vh-8rem)] overflow-y-auto">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="search"
                aria-label="Search field library"
                value={paletteQuery}
                onChange={(e) => setPaletteQuery(e.target.value)}
                placeholder="Search fields..."
                className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-xs"
              />
            </div>

            {FORM_FIELD_CATEGORIES.map((cat) => {
              const items = filteredRegistry.filter((i) => i.category === cat.key);
              if (items.length === 0) return null;
              return (
                <div key={cat.key} className="space-y-1.5">
                  <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {cat.label}
                  </h2>
                  <div className="grid grid-cols-1 gap-1.5">
                    {items.map((item) => (
                      <button
                        key={item.fieldType}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData(
                            'application/x-aiscripto-builder',
                            JSON.stringify({ source: 'palette', fieldType: item.fieldType })
                          );
                        }}
                        onClick={() => addFieldToSection(item.fieldType, currentPage?.sectionKey ?? 'page-1')}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:border-blue-400 hover:bg-blue-50/40 cursor-grab active:cursor-grabbing"
                      >
                        <div>
                          <div className="font-medium text-slate-800">{item.label}</div>
                          <div className="text-[11px] text-slate-500">{item.description}</div>
                        </div>
                        <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Center: Editable Form Canvas */}
          <section className="lg:col-span-6 space-y-4">
            {/* Page Tabs */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
              {pages.map((pg, idx) => (
                <button
                  key={pg.sectionKey}
                  type="button"
                  onClick={() => {
                    setActivePageIndex(idx);
                    setSelectedSectionKey(pg.sectionKey);
                    setSelectedFieldKey(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    idx === activePageIndex
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {pg.title || `Page ${idx + 1}`}
                </button>
              ))}
              <button
                type="button"
                onClick={() => addFieldToSection('PAGE_BREAK', null)}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:border-blue-400 hover:text-blue-600"
              >
                <Plus className="w-3.5 h-3.5" /> Add Page
              </button>
              {currentPage && (
                <button
                  type="button"
                  onClick={() => {
                    const secKey = generateUniqueKey(
                      'section',
                      draft.sections.map((s) => s.sectionKey)
                    );
                    commitChange((prev) => ({
                      ...prev,
                      sections: [
                        ...prev.sections,
                        {
                          sectionKey: secKey,
                          parentSectionKey: currentPage.sectionKey,
                          title: 'New Section',
                          sectionType: 'SECTION',
                          pageIndex: currentPage.pageIndex,
                          sortOrder: prev.sections.length,
                        },
                      ],
                    }));
                    setSelectedSectionKey(secKey);
                    setSelectedFieldKey(null);
                  }}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Section
                </button>
              )}
            </div>

            {/* Sections & Drop Zones */}
            {currentSections.map((sec) => {
              const secFields = draft.fields.filter((f) => f.sectionKey === sec.sectionKey);
              return (
                <div
                  key={sec.sectionKey}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDropOnSection(e, sec.sectionKey)}
                  onClick={() => {
                    setSelectedSectionKey(sec.sectionKey);
                    setSelectedFieldKey(null);
                  }}
                  className={`rounded-xl border bg-white p-5 shadow-sm space-y-3 transition ${
                    selectedSectionKey === sec.sectionKey && !selectedFieldKey
                      ? 'border-blue-500 ring-2 ring-blue-500/15'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-sm font-semibold text-slate-800">{sec.title}</span>
                    <span className="text-[11px] text-slate-400">{sec.sectionType}</span>
                  </div>

                  {secFields.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
                      Drag fields here or click a field from the left library to add it to this section.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {secFields.map((fld) => {
                        const isSelected = selectedFieldKey === fld.fieldKey;
                        return (
                          <div
                            key={fld.fieldKey}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              e.dataTransfer.setData(
                                'application/x-aiscripto-builder',
                                JSON.stringify({ source: 'canvas', fieldKey: fld.fieldKey })
                              );
                            }}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => handleDropOnField(e, fld.fieldKey, sec.sectionKey)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedFieldKey(fld.fieldKey);
                              setSelectedSectionKey(null);
                            }}
                            className={`flex items-center justify-between gap-2 rounded-lg border p-3 cursor-pointer transition ${
                              isSelected
                                ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/15'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <GripVertical className="w-4 h-4 text-slate-400 shrink-0 cursor-grab" />
                              <div className="min-w-0">
                                <div className="text-sm font-medium text-slate-900 truncate">
                                  {fld.label}{' '}
                                  {fld.isRequired && <span className="text-rose-600">*</span>}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {fld.fieldType} · <span className="font-mono">{fld.fieldKey}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                aria-label={`Move ${fld.label} up`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveField(fld.fieldKey, -1);
                                }}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Move ${fld.label} down`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveField(fld.fieldKey, 1);
                                }}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Duplicate ${fld.label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  duplicateField(fld.fieldKey);
                                }}
                                className="rounded p-1 text-slate-500 hover:bg-slate-100"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Delete ${fld.label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteField(fld.fieldKey);
                                }}
                                className="rounded p-1 text-rose-600 hover:bg-rose-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          {/* Right: Configuration Panel */}
          <aside className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 lg:sticky lg:top-20">
            {selectedField ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h2 className="text-sm font-semibold text-slate-900">Field Settings</h2>
                  <button
                    type="button"
                    onClick={() => setSelectedFieldKey(null)}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Done
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Label</label>
                  <input
                    type="text"
                    value={selectedField.label}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        fields: prev.fields.map((f) =>
                          f.fieldKey === selectedField.fieldKey ? { ...f, label: e.target.value } : f
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Section / Page</label>
                  <select
                    value={selectedField.sectionKey ?? ''}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        fields: prev.fields.map((f) =>
                          f.fieldKey === selectedField.fieldKey
                            ? { ...f, sectionKey: e.target.value || null }
                            : f
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    {draft.sections.map((s) => (
                      <option key={s.sectionKey} value={s.sectionKey}>
                        {s.title} ({s.sectionType})
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedField.isRequired}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        fields: prev.fields.map((f) =>
                          f.fieldKey === selectedField.fieldKey
                            ? { ...f, isRequired: e.target.checked }
                            : f
                        ),
                      }))
                    }
                    className="rounded border-slate-300"
                  />
                  Required field
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={selectedField.isHiddenDefault}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        fields: prev.fields.map((f) =>
                          f.fieldKey === selectedField.fieldKey
                            ? { ...f, isHiddenDefault: e.target.checked }
                            : f
                        ),
                      }))
                    }
                    className="rounded border-slate-300"
                  />
                  Hidden by default
                </label>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">PII Classification</label>
                  <select
                    value={selectedField.piiClassification}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        fields: prev.fields.map((f) =>
                          f.fieldKey === selectedField.fieldKey
                            ? {
                                ...f,
                                piiClassification: e.target.value as BuilderField['piiClassification'],
                              }
                            : f
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="NONE">None</option>
                    <option value="LOW">Low</option>
                    <option value="PII">PII</option>
                    <option value="SENSITIVE_PII">Sensitive PII</option>
                  </select>
                </div>

                {selectedField.options && (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">Options</span>
                      <button
                        type="button"
                        onClick={() =>
                          commitChange((prev) => ({
                            ...prev,
                            fields: prev.fields.map((f) =>
                              f.fieldKey === selectedField.fieldKey
                                ? {
                                    ...f,
                                    options: [
                                      ...(f.options ?? []),
                                      {
                                        value: `option_${(f.options?.length ?? 0) + 1}`,
                                        label: `Option ${(f.options?.length ?? 0) + 1}`,
                                      },
                                    ],
                                  }
                                : f
                            ),
                          }))
                        }
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        + Add Option
                      </button>
                    </div>
                    {selectedField.options.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={opt.label}
                          onChange={(e) =>
                            commitChange((prev) => ({
                              ...prev,
                              fields: prev.fields.map((f) =>
                                f.fieldKey === selectedField.fieldKey
                                  ? {
                                      ...f,
                                      options: (f.options ?? []).map((o, i) =>
                                        i === idx ? { ...o, label: e.target.value } : o
                                      ),
                                    }
                                  : f
                              ),
                            }))
                          }
                          className="flex-1 rounded-md border border-slate-300 px-2 py-1 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            commitChange((prev) => ({
                              ...prev,
                              fields: prev.fields.map((f) =>
                                f.fieldKey === selectedField.fieldKey
                                  ? {
                                      ...f,
                                      options: (f.options ?? []).filter((_, i) => i !== idx),
                                    }
                                  : f
                              ),
                            }))
                          }
                          className="text-rose-600 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : selectedSection ? (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  Section / Page Settings
                </h2>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
                  <input
                    type="text"
                    value={selectedSection.title}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.sectionKey === selectedSection.sectionKey
                            ? { ...s, title: e.target.value }
                            : s
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  Form Settings
                </h2>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={draft.description}
                    onChange={(e) => commitChange((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Form Kind</label>
                  <select
                    value={draft.formKind}
                    onChange={(e) => commitChange((prev) => ({ ...prev, formKind: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="CLASSIC">Classic Form</option>
                    <option value="CARD">Card Form</option>
                    <option value="REGISTRATION">Registration</option>
                    <option value="SURVEY">Survey</option>
                    <option value="APPLICATION">Application</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Visibility</label>
                  <select
                    value={draft.visibility}
                    onChange={(e) => commitChange((prev) => ({ ...prev, visibility: e.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="UNLISTED">Unlisted</option>
                    <option value="PRIVATE">Private</option>
                  </select>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
