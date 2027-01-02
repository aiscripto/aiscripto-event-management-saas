'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Eye,
  GitBranch,
  GripVertical,
  History,
  Loader2,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useTenant } from '@/tenancy/TenantContext';
import {
  FORM_FIELD_CATEGORIES,
  FORM_FIELD_REGISTRY,
  getRegistryItem,
  type BuilderField,
  type BuilderFieldOption,
  type BuilderFieldValidation,
} from '@/lib/form-registry';
import { FormFieldPreview } from '@/components/FormFieldPreview';
import { FormFieldConfigPanel } from '@/components/FormFieldConfigPanel';
import { FormThemeEditorPanel } from '@/components/FormThemeEditorPanel';
import { FormRuleEditorPanel } from '@/components/FormRuleEditorPanel';
import { useRouter } from 'next/navigation';
import {
  FormSettingsPanel,
  type ExtendedFormSettings,
  type FormAccessRuleState,
} from '@/components/FormSettingsPanel';
import {
  FormVersionsPanel,
  type FormVersionSummary,
} from '@/components/FormVersionsPanel';
import type { FormLogicRule } from '@/lib/form-logic';
import {
  DEFAULT_THEME_TOKENS,
  type FormThemeRecord,
  type FormThemeTokens,
} from '@/lib/form-themes';
import {
  PublicFormRenderer,
  type FormLayoutSettings,
  type RenderSection,
} from '@/components/PublicFormRenderer';

interface BuilderSection {
  sectionKey: string;
  parentSectionKey: string | null;
  title: string;
  description?: string | null;
  sectionType: 'PAGE' | 'SECTION';
  pageIndex: number;
  sortOrder: number;
  layout?: RenderSection['layout'];
}

interface BuilderSnapshot {
  title: string;
  description: string;
  formKind: string;
  visibility: string;
  themeId: string | null;
  submissionLimit: number | null;
  closesAt: string | null;
  settings: FormLayoutSettings & ExtendedFormSettings & { inlineTheme?: FormThemeTokens };
  sections: BuilderSection[];
  fields: BuilderField[];
}

type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error' | 'conflict';

const MAX_HISTORY = 40;

export function VisualFormBuilderView({ formId }: { readonly formId: string }) {
  const router = useRouter();
  const { activeTenant, tenantFetch } = useTenant();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusBadge, setStatusBadge] = useState<string>('DRAFT');
  const [formSlug, setFormSlug] = useState<string>('');
  const [lockVersion, setLockVersion] = useState<number>(1);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [themeMode, setThemeMode] = useState(false);
  const [logicMode, setLogicMode] = useState(false);
  const [settingsMode, setSettingsMode] = useState(false);
  const [versionsMode, setVersionsMode] = useState(false);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [hasEventId, setHasEventId] = useState(false);
  const [accessRule, setAccessRule] = useState<FormAccessRuleState>({
    accessMode: 'PUBLIC',
    allowedDomains: [],
    requireEmailVerification: false,
    maxSubmissionsPerEmail: null,
  });
  const [logicRules, setLogicRules] = useState<FormLogicRule[]>([]);
  const [logicSaving, setLogicSaving] = useState(false);
  const [logicError, setLogicError] = useState<string | null>(null);
  const [logicWarnings, setLogicWarnings] = useState<string[]>([]);
  const [themes, setThemes] = useState<FormThemeRecord[]>([]);

  const [draft, setDraft] = useState<BuilderSnapshot>({
    title: '',
    description: '',
    formKind: 'CLASSIC',
    visibility: 'PUBLIC',
    themeId: null,
    submissionLimit: null,
    closesAt: null,
    settings: {},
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
        description?: string | null;
        sectionType: 'PAGE' | 'SECTION';
        pageIndex: number;
        sortOrder: number;
        layout?: RenderSection['layout'];
      }>;
      const secKeyById = new Map(rawSections.map((s) => [s.id, s.sectionKey]));

      const sections: BuilderSection[] = rawSections.map((s) => ({
        sectionKey: s.sectionKey,
        parentSectionKey: s.parentSectionId ? secKeyById.get(s.parentSectionId) ?? null : null,
        title: s.title,
        description: s.description ?? null,
        sectionType: s.sectionType,
        pageIndex: s.pageIndex,
        sortOrder: s.sortOrder,
        layout: s.layout ?? {},
      }));

      if (sections.length === 0) {
        sections.push({
          sectionKey: 'page-1',
          parentSectionKey: null,
          title: 'Page 1',
          description: null,
          sectionType: 'PAGE',
          pageIndex: 0,
          sortOrder: 0,
          layout: {},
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
        validation?: BuilderFieldValidation | null;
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
        validation: f.validation ?? {},
        sortOrder: f.sortOrder,
      }));

      const initial: BuilderSnapshot = {
        title: form.title,
        description: form.description ?? '',
        formKind: form.formKind,
        visibility: form.visibility,
        themeId: form.themeId ?? null,
        submissionLimit: form.submissionLimit ?? null,
        closesAt: form.closesAt ?? null,
        settings: (form.settingsJson ?? {}) as FormLayoutSettings &
          ExtendedFormSettings & { inlineTheme?: FormThemeTokens },
        sections,
        fields,
      };
      setDraft(initial);
      setActiveVersionId(form.activeVersionId ?? null);
      setHasEventId(Boolean(form.eventId));
      if (json.data.accessRule) {
        setAccessRule({
          accessMode: json.data.accessRule.accessMode,
          hasPassword: json.data.accessRule.hasPassword,
          allowedDomains: json.data.accessRule.allowedDomains ?? [],
          requireEmailVerification: Boolean(json.data.accessRule.requireEmailVerification),
          maxSubmissionsPerEmail: json.data.accessRule.maxSubmissionsPerEmail ?? null,
        });
      }
      setLogicRules(
        ((json.data.logicRules ?? []) as FormLogicRule[]).map((r) => ({
          ruleKey: r.ruleKey,
          ...(r.ruleType !== undefined ? { ruleType: r.ruleType } : {}),
          conditionAst: r.conditionAst,
          action: r.action,
          priority: r.priority ?? 0,
          isEnabled: r.isEnabled ?? true,
        }))
      );
      setFormSlug(form.slug ?? '');
      setLockVersion(Number(form.lockVersion ?? 1));

      const themesRes = await tenantFetch('/api/v1/tenants/current/forms/themes').catch(() => null);
      if (themesRes && themesRes.ok) {
        const tJson = await themesRes.json().catch(() => ({}));
        setThemes((tJson.data?.themes ?? []) as FormThemeRecord[]);
      }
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
            themeId: snapshotToSave.themeId,
            submissionLimit: snapshotToSave.submissionLimit,
            closesAt: snapshotToSave.closesAt,
            settings: snapshotToSave.settings,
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
      validation: {},
      sortOrder: draft.fields.length,
    };

    commitChange((prev) => ({
      ...prev,
      fields: [...prev.fields, newField],
    }));
    setSelectedFieldKey(newKey);
    setSelectedSectionKey(null);
  }

  function movePage(pageKey: string, dir: -1 | 1) {
    commitChange((prev) => {
      const orderedPages = prev.sections
        .filter((s) => s.sectionType === 'PAGE')
        .sort((a, b) => a.pageIndex - b.pageIndex);
      const idx = orderedPages.findIndex((p) => p.sectionKey === pageKey);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= orderedPages.length) return prev;
      const swapped = [...orderedPages];
      const [item] = swapped.splice(idx, 1);
      swapped.splice(target, 0, item!);
      const newIndexByKey = new Map(swapped.map((p, i) => [p.sectionKey, i]));
      const nextSections = prev.sections.map((s) => {
        if (s.sectionType === 'PAGE') {
          const pIdx = newIndexByKey.get(s.sectionKey) ?? s.pageIndex;
          return { ...s, pageIndex: pIdx, sortOrder: pIdx };
        }
        const parentIdx = s.parentSectionKey ? newIndexByKey.get(s.parentSectionKey) : undefined;
        return parentIdx !== undefined ? { ...s, pageIndex: parentIdx } : s;
      });
      return { ...prev, sections: nextSections };
    });
    setActivePageIndex((i) => Math.max(0, Math.min(pages.length - 1, i + dir)));
  }

  function duplicatePage(pageKey: string) {
    commitChange((prev) => {
      const srcPage = prev.sections.find((s) => s.sectionKey === pageKey);
      if (!srcPage) return prev;
      const existingSecKeys = prev.sections.map((s) => s.sectionKey);
      const newPageKey = generateUniqueKey('page', existingSecKeys);
      const nextPageIdx = prev.sections.filter((s) => s.sectionType === 'PAGE').length;
      const newPage: BuilderSection = {
        ...srcPage,
        sectionKey: newPageKey,
        title: `${srcPage.title} (Copy)`,
        pageIndex: nextPageIdx,
        sortOrder: prev.sections.length,
      };
      const childSections = prev.sections.filter(
        (s) => s.sectionType === 'SECTION' && s.parentSectionKey === pageKey
      );
      const secMap = new Map<string, string>([[pageKey, newPageKey]]);
      const clonedSections: BuilderSection[] = [newPage];
      for (const cs of childSections) {
        const ck = generateUniqueKey('section', [...existingSecKeys, ...clonedSections.map((x) => x.sectionKey)]);
        secMap.set(cs.sectionKey, ck);
        clonedSections.push({
          ...cs,
          sectionKey: ck,
          parentSectionKey: newPageKey,
          pageIndex: nextPageIdx,
          sortOrder: prev.sections.length + clonedSections.length,
        });
      }
      const existingFldKeys = prev.fields.map((f) => f.fieldKey);
      const clonedFields: BuilderField[] = [];
      for (const fld of prev.fields) {
        if (fld.sectionKey && secMap.has(fld.sectionKey)) {
          const fk = generateUniqueKey(fld.fieldType.toLowerCase(), [
            ...existingFldKeys,
            ...clonedFields.map((x) => x.fieldKey),
          ]);
          clonedFields.push({
            ...fld,
            fieldKey: fk,
            sectionKey: secMap.get(fld.sectionKey) ?? newPageKey,
            sortOrder: prev.fields.length + clonedFields.length,
          });
        }
      }
      return {
        ...prev,
        sections: [...prev.sections, ...clonedSections],
        fields: [...prev.fields, ...clonedFields],
      };
    });
  }

  function deletePage(pageKey: string) {
    if (pages.length <= 1) return;
    commitChange((prev) => {
      const removedChildKeys = new Set(
        prev.sections
          .filter((s) => s.sectionType === 'SECTION' && s.parentSectionKey === pageKey)
          .map((s) => s.sectionKey)
      );
      removedChildKeys.add(pageKey);
      const remainingPages = prev.sections
        .filter((s) => s.sectionType === 'PAGE' && s.sectionKey !== pageKey)
        .sort((a, b) => a.pageIndex - b.pageIndex);
      const idxMap = new Map(remainingPages.map((p, i) => [p.sectionKey, i]));
      const nextSections = prev.sections
        .filter((s) => !removedChildKeys.has(s.sectionKey))
        .map((s) => {
          if (s.sectionType === 'PAGE') {
            return { ...s, pageIndex: idxMap.get(s.sectionKey) ?? 0 };
          }
          return {
            ...s,
            pageIndex: s.parentSectionKey ? idxMap.get(s.parentSectionKey) ?? s.pageIndex : s.pageIndex,
          };
        });
      return {
        ...prev,
        sections: nextSections,
        fields: prev.fields.filter((f) => !f.sectionKey || !removedChildKeys.has(f.sectionKey)),
      };
    });
    setActivePageIndex((idx) => Math.max(0, idx - 1));
    setSelectedSectionKey(null);
    setSelectedFieldKey(null);
  }

  function moveSection(sectionKey: string, dir: -1 | 1) {
    commitChange((prev) => {
      const sec = prev.sections.find((s) => s.sectionKey === sectionKey);
      if (!sec || sec.sectionType !== 'SECTION') return prev;
      const siblings = prev.sections
        .filter((s) => s.sectionType === 'SECTION' && s.parentSectionKey === sec.parentSectionKey)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = siblings.findIndex((s) => s.sectionKey === sectionKey);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= siblings.length) return prev;
      const swapped = [...siblings];
      const [item] = swapped.splice(idx, 1);
      swapped.splice(target, 0, item!);
      const orderByKey = new Map(swapped.map((s, i) => [s.sectionKey, i + 1]));
      return {
        ...prev,
        sections: prev.sections.map((s) =>
          orderByKey.has(s.sectionKey) ? { ...s, sortOrder: orderByKey.get(s.sectionKey)! } : s
        ),
      };
    });
  }

  function duplicateSection(sectionKey: string) {
    commitChange((prev) => {
      const src = prev.sections.find((s) => s.sectionKey === sectionKey);
      if (!src || src.sectionType !== 'SECTION') return prev;
      const newSecKey = generateUniqueKey(
        'section',
        prev.sections.map((s) => s.sectionKey)
      );
      const clonedSec: BuilderSection = {
        ...src,
        sectionKey: newSecKey,
        title: `${src.title} (Copy)`,
        sortOrder: prev.sections.length,
      };
      const existingFldKeys = prev.fields.map((f) => f.fieldKey);
      const clonedFields: BuilderField[] = [];
      for (const fld of prev.fields) {
        if (fld.sectionKey === sectionKey) {
          const fk = generateUniqueKey(fld.fieldType.toLowerCase(), [
            ...existingFldKeys,
            ...clonedFields.map((x) => x.fieldKey),
          ]);
          clonedFields.push({
            ...fld,
            fieldKey: fk,
            sectionKey: newSecKey,
            sortOrder: prev.fields.length + clonedFields.length,
          });
        }
      }
      return {
        ...prev,
        sections: [...prev.sections, clonedSec],
        fields: [...prev.fields, ...clonedFields],
      };
    });
  }

  function deleteSection(sectionKey: string) {
    commitChange((prev) => {
      const sec = prev.sections.find((s) => s.sectionKey === sectionKey);
      if (!sec || sec.sectionType !== 'SECTION') return prev;
      const fallbackPageKey = sec.parentSectionKey ?? pages[0]?.sectionKey ?? 'page-1';
      return {
        ...prev,
        sections: prev.sections.filter((s) => s.sectionKey !== sectionKey),
        fields: prev.fields.map((f) =>
          f.sectionKey === sectionKey ? { ...f, sectionKey: fallbackPageKey } : f
        ),
      };
    });
    if (selectedSectionKey === sectionKey) setSelectedSectionKey(null);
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
            onClick={() => {
              setVersionsMode((v) => !v);
              setSettingsMode(false);
              setLogicMode(false);
              setThemeMode(false);
              setSelectedFieldKey(null);
              setSelectedSectionKey(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              versionsMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="w-3.5 h-3.5" /> Versions
          </button>

          <button
            type="button"
            onClick={() => {
              setSettingsMode((s) => !s);
              setVersionsMode(false);
              setLogicMode(false);
              setThemeMode(false);
              setSelectedFieldKey(null);
              setSelectedSectionKey(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              settingsMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" /> Settings
          </button>

          <button
            type="button"
            onClick={() => {
              setLogicMode((l) => !l);
              setThemeMode(false);
              setSettingsMode(false);
              setSelectedFieldKey(null);
              setSelectedSectionKey(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              logicMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" /> Logic ({logicRules.length})
          </button>

          <button
            type="button"
            onClick={() => {
              setThemeMode((t) => !t);
              setLogicMode(false);
              setSelectedFieldKey(null);
              setSelectedSectionKey(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              themeMode
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Theme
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

          {statusBadge === 'PUBLISHED' && activeTenant && formSlug && (
            <Link
              href={`/f/${activeTenant.organizationSlug}/${formSlug}`}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Public View
            </Link>
          )}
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
        <PublicFormRenderer
          title={draft.title}
          description={draft.description}
          organizationName={activeTenant?.organizationName}
          sections={draft.sections}
          fields={draft.fields}
          logicRules={logicRules}
          settings={draft.settings}
          theme={
            draft.settings.inlineTheme ??
            themes.find((t) => t.id === draft.themeId)?.tokens ??
            DEFAULT_THEME_TOKENS
          }
          isPreview
        />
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
                <div className="ml-auto flex items-center gap-1">
                  <button
                    type="button"
                    title="Move page left"
                    disabled={activePageIndex === 0}
                    onClick={() => movePage(currentPage.sectionKey, -1)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Move page right"
                    disabled={activePageIndex >= pages.length - 1}
                    onClick={() => movePage(currentPage.sectionKey, 1)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate page"
                    onClick={() => duplicatePage(currentPage.sectionKey)}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      title="Delete page"
                      onClick={() => deletePage(currentPage.sectionKey)}
                      className="rounded border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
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
                            description: null,
                            sectionType: 'SECTION',
                            pageIndex: currentPage.pageIndex,
                            sortOrder: prev.sections.length,
                            layout: {},
                          },
                        ],
                      }));
                      setSelectedSectionKey(secKey);
                      setSelectedFieldKey(null);
                    }}
                    className="ml-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Section
                  </button>
                </div>
              )}
            </div>

            {/* Sections & Drop Zones */}
            {currentSections.map((sec) => {
              const secFields = draft.fields.filter((f) => f.sectionKey === sec.sectionKey);
              const isCollapsed = Boolean(collapsedSections[sec.sectionKey]);
              const cols =
                sec.layout?.columns ?? (draft.settings.layoutMode === 'TWO_COLUMN' ? 2 : 1);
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
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setCollapsedSections((prev) => ({
                            ...prev,
                            [sec.sectionKey]: !prev[sec.sectionKey],
                          }));
                        }}
                        aria-label={isCollapsed ? `Expand ${sec.title}` : `Collapse ${sec.title}`}
                        className="rounded p-0.5 text-slate-500 hover:bg-slate-100"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-slate-800 block truncate">
                          {sec.title}
                        </span>
                        {sec.description && (
                          <span className="text-[11px] text-slate-500 block truncate">
                            {sec.description}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {cols === 2 ? '2-col' : '1-col'} · {sec.sectionType}
                      </span>
                      {sec.sectionType === 'SECTION' && (
                        <>
                          <button
                            type="button"
                            title="Move section up"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSection(sec.sectionKey, -1);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Move section down"
                            onClick={(e) => {
                              e.stopPropagation();
                              moveSection(sec.sectionKey, 1);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Duplicate section"
                            onClick={(e) => {
                              e.stopPropagation();
                              duplicateSection(sec.sectionKey);
                            }}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="Delete section (moves fields to page)"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSection(sec.sectionKey);
                            }}
                            className="rounded p-1 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isCollapsed ? (
                    <div className="text-xs text-slate-400 italic py-1">
                      Section collapsed ({secFields.length} field{secFields.length === 1 ? '' : 's'})
                    </div>
                  ) : secFields.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center text-xs text-slate-500">
                      Drag fields here or click a field from the left library to add it to this section.
                    </div>
                  ) : (
                    <div
                      className={
                        cols === 2 ? 'grid grid-cols-1 md:grid-cols-2 gap-2' : 'space-y-2'
                      }
                    >
                      {secFields.map((fld) => {
                        const isSelected = selectedFieldKey === fld.fieldKey;
                        const width = fld.validation?.width ?? 'full';
                        const spanClass =
                          cols === 2 && (width === 'half' || width === 'third')
                            ? 'md:col-span-1'
                            : cols === 2
                              ? 'md:col-span-2'
                              : '';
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
                            className={`${spanClass} flex items-center justify-between gap-2 rounded-lg border p-3 cursor-pointer transition ${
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
          <aside className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-4 lg:sticky lg:top-20 max-h-[calc(100vh-8rem)] overflow-y-auto">
            {versionsMode && !selectedField && !selectedSection ? (
              <FormVersionsPanel
                formId={formId}
                activeVersionId={activeVersionId}
                loadVersions={async () => {
                  const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/versions`);
                  const json = await res.json();
                  return (json.data?.versions ?? []) as FormVersionSummary[];
                }}
                onRestoreVersion={async (versionId) => {
                  const res = await tenantFetch(
                    `/api/v1/tenants/current/forms/${formId}/versions/${versionId}/restore`,
                    { method: 'POST' }
                  );
                  if (!res.ok) throw new Error('Failed to restore version.');
                  await loadForm();
                }}
                onCompareVersions={async (fromId, toId) => {
                  const res = await tenantFetch(
                    `/api/v1/tenants/current/forms/${formId}/versions/compare?from=${fromId}&to=${toId}`
                  );
                  const json = await res.json();
                  return json.data.diff;
                }}
                onSaveAsTemplate={async (name, category) => {
                  const res = await tenantFetch(
                    `/api/v1/tenants/current/forms/${formId}/save-as-template`,
                    {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ name, category }),
                    }
                  );
                  if (!res.ok) throw new Error('Failed to save template.');
                }}
                onDuplicateForm={async () => {
                  const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/duplicate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({}),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error('Failed to duplicate form.');
                  router.push(`/forms/${json.data.form.id}/builder`);
                }}
                onClose={() => setVersionsMode(false)}
              />
            ) : settingsMode && !selectedField && !selectedSection ? (
              <FormSettingsPanel
                slug={formSlug}
                status={statusBadge}
                submissionLimit={draft.submissionLimit}
                closesAt={draft.closesAt}
                settings={draft.settings}
                accessRule={accessRule}
                hasEventId={hasEventId}
                onChangeMeta={(patch) => commitChange((prev) => ({ ...prev, ...patch }))}
                onChangeSettings={(patch) =>
                  commitChange((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
                }
                onSaveAccessRule={async (nextAccess) => {
                  const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/access-rules`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      accessMode: nextAccess.accessMode,
                      ...(nextAccess.password ? { password: nextAccess.password } : {}),
                      allowedDomains: nextAccess.allowedDomains,
                      requireEmailVerification: nextAccess.requireEmailVerification,
                      maxSubmissionsPerEmail: nextAccess.maxSubmissionsPerEmail,
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.detail || 'Failed to save access rule.');
                  setAccessRule({
                    ...nextAccess,
                    password: '',
                    hasPassword: Boolean(json.data.accessRule.hasPassword),
                  });
                }}
                onClose={() => setSettingsMode(false)}
              />
            ) : logicMode && !selectedField && !selectedSection ? (
              <FormRuleEditorPanel
                rules={logicRules}
                fields={draft.fields}
                sections={draft.sections}
                onChangeRules={setLogicRules}
                saving={logicSaving}
                saveError={logicError}
                warnings={logicWarnings}
                onSaveRules={async () => {
                  setLogicSaving(true);
                  setLogicError(null);
                  try {
                    if (saveStatus === 'dirty') {
                      await saveDraftNow(draft, lockVersion);
                    }
                    const sanitizedRules = logicRules.map((r, idx) => ({
                      ruleKey: r.ruleKey,
                      ...(r.ruleType !== undefined ? { ruleType: r.ruleType } : {}),
                      conditionAst: r.conditionAst,
                      action: {
                        type: r.action.type,
                        ...(r.action.targetFieldKey !== undefined ? { targetFieldKey: r.action.targetFieldKey } : {}),
                        ...(r.action.targetSectionKey !== undefined ? { targetSectionKey: r.action.targetSectionKey } : {}),
                        ...(r.action.targetPageKey !== undefined ? { targetPageKey: r.action.targetPageKey } : {}),
                        ...(r.action.contentText !== undefined ? { contentText: r.action.contentText } : {}),
                      },
                      priority: r.priority ?? idx,
                      isEnabled: r.isEnabled ?? true,
                    }));
                    const res = await tenantFetch(`/api/v1/tenants/current/forms/${formId}/logic`, {
                      method: 'PUT',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ rules: sanitizedRules }),
                    });
                    const json = await res.json();
                    if (!res.ok) {
                      const rawErrors = Array.isArray(json?.fieldErrors)
                        ? json.fieldErrors
                        : Array.isArray(json?.errors)
                          ? json.errors
                          : [];
                      const errMsgs = rawErrors
                        .map((e: { message?: string }) => e.message)
                        .filter(Boolean)
                        .join(' ');
                      throw new Error(errMsgs || json?.detail || 'Failed to save rules.');
                    }
                    setLogicWarnings((json.data?.warnings ?? []) as string[]);
                    setLockVersion(Number(json.data.bundle.form.lockVersion));
                    if (Array.isArray(json.data?.bundle?.logicRules)) {
                      setLogicRules(
                        (json.data.bundle.logicRules as FormLogicRule[]).map((r) => ({
                          ruleKey: r.ruleKey,
                          ...(r.ruleType !== undefined ? { ruleType: r.ruleType } : {}),
                          conditionAst: r.conditionAst,
                          action: r.action,
                          priority: r.priority ?? 0,
                          isEnabled: r.isEnabled ?? true,
                        }))
                      );
                    }
                  } catch (err) {
                    setLogicError(err instanceof Error ? err.message : 'Failed to save rules.');
                  } finally {
                    setLogicSaving(false);
                  }
                }}
                onClose={() => setLogicMode(false)}
              />
            ) : themeMode && !selectedField && !selectedSection ? (
              <FormThemeEditorPanel
                themes={themes}
                activeThemeId={draft.themeId}
                tokens={
                  draft.settings.inlineTheme ??
                  themes.find((t) => t.id === draft.themeId)?.tokens ??
                  DEFAULT_THEME_TOKENS
                }
                onChangeTokens={(nextTokens) =>
                  commitChange((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, inlineTheme: nextTokens },
                  }))
                }
                onSelectTheme={(t) =>
                  commitChange((prev) => ({
                    ...prev,
                    themeId: t.isSystemPreset ? null : t.id,
                    settings: { ...prev.settings, inlineTheme: t.tokens },
                  }))
                }
                onSaveCustomTheme={async (name) => {
                  const tokens =
                    draft.settings.inlineTheme ??
                    themes.find((t) => t.id === draft.themeId)?.tokens ??
                    DEFAULT_THEME_TOKENS;
                  const res = await tenantFetch('/api/v1/tenants/current/forms/themes', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, tokens }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.detail || 'Failed to save theme.');
                  const created = json.data.theme as FormThemeRecord;
                  setThemes((prev) => [created, ...prev]);
                  commitChange((prev) => ({
                    ...prev,
                    themeId: created.id,
                    settings: { ...prev.settings, inlineTheme: created.tokens },
                  }));
                }}
                onRenameTheme={async (themeId, name) => {
                  const res = await tenantFetch(`/api/v1/tenants/current/forms/themes/${themeId}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.detail || 'Failed to rename theme.');
                  const updated = json.data.theme as FormThemeRecord;
                  setThemes((prev) => prev.map((t) => (t.id === themeId ? updated : t)));
                }}
                onDuplicateTheme={async (themeId) => {
                  const res = await tenantFetch(
                    `/api/v1/tenants/current/forms/themes/${themeId}/duplicate`,
                    { method: 'POST' }
                  );
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.detail || 'Failed to duplicate theme.');
                  const dup = json.data.theme as FormThemeRecord;
                  setThemes((prev) => [dup, ...prev]);
                }}
                onDeleteTheme={async (themeId) => {
                  const res = await tenantFetch(`/api/v1/tenants/current/forms/themes/${themeId}`, {
                    method: 'DELETE',
                  });
                  if (!res.ok) throw new Error('Failed to delete theme.');
                  setThemes((prev) => prev.filter((t) => t.id !== themeId));
                  if (draft.themeId === themeId) {
                    commitChange((prev) => ({ ...prev, themeId: null }));
                  }
                }}
                onUploadAsset={async (file) => {
                  const base64Data = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result ?? ''));
                    reader.onerror = () => reject(new Error('Failed to read file.'));
                    reader.readAsDataURL(file);
                  });
                  const res = await tenantFetch('/api/v1/tenants/current/forms/themes/assets', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      fileName: file.name,
                      mimeType: file.type,
                      base64Data,
                    }),
                  });
                  const json = await res.json();
                  if (!res.ok) throw new Error(json?.detail || 'Upload failed.');
                  return String(json.data.asset.url);
                }}
                onClose={() => setThemeMode(false)}
              />
            ) : selectedField ? (
              <FormFieldConfigPanel
                field={selectedField}
                sections={draft.sections}
                onUpdate={(patch) => {
                  const prevKey = selectedField.fieldKey;
                  const nextKey = patch.fieldKey ?? prevKey;
                  commitChange((prev) => ({
                    ...prev,
                    fields: prev.fields.map((f) =>
                      f.fieldKey === prevKey ? { ...f, ...patch } : f
                    ),
                  }));
                  if (patch.fieldKey && patch.fieldKey !== prevKey) {
                    setSelectedFieldKey(nextKey);
                  }
                }}
                onDone={() => setSelectedFieldKey(null)}
              />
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
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={selectedSection.description ?? ''}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.sectionKey === selectedSection.sectionKey
                            ? { ...s, description: e.target.value || null }
                            : s
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Columns</label>
                  <select
                    value={selectedSection.layout?.columns ? String(selectedSection.layout.columns) : 'inherit'}
                    onChange={(e) => {
                      const val = e.target.value === 'inherit' ? undefined : (Number(e.target.value) as 1 | 2);
                      commitChange((prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.sectionKey === selectedSection.sectionKey
                            ? { ...s, layout: { ...(s.layout ?? {}), columns: val } }
                            : s
                        ),
                      }));
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  >
                    <option value="inherit">Inherit Form Layout</option>
                    <option value="1">1 Column</option>
                    <option value="2">2 Columns</option>
                  </select>
                </div>
                {selectedSection.sectionType === 'SECTION' && (
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedSection.layout?.collapsible)}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.sectionKey === selectedSection.sectionKey
                              ? { ...s, layout: { ...(s.layout ?? {}), collapsible: e.target.checked } }
                              : s
                          ),
                        }))
                      }
                      className="rounded border-slate-300"
                    />
                    Collapsible in public view
                  </label>
                )}
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedSection.layout?.showDivider)}
                    onChange={(e) =>
                      commitChange((prev) => ({
                        ...prev,
                        sections: prev.sections.map((s) =>
                          s.sectionKey === selectedSection.sectionKey
                            ? { ...s, layout: { ...(s.layout ?? {}), showDivider: e.target.checked } }
                            : s
                        ),
                      }))
                    }
                    className="rounded border-slate-300"
                  />
                  Show visual separator
                </label>
                {selectedSection.sectionType === 'PAGE' && pages.length > 1 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Next Page Target
                    </label>
                    <select
                      value={selectedSection.layout?.nextPageKey ?? ''}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.sectionKey === selectedSection.sectionKey
                              ? {
                                  ...s,
                                  layout: { ...(s.layout ?? {}), nextPageKey: e.target.value || null },
                                }
                              : s
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">Sequential (Next Page)</option>
                      {pages
                        .filter((p) => p.sectionKey !== selectedSection.sectionKey)
                        .map((p) => (
                          <option key={p.sectionKey} value={p.sectionKey}>
                            Jump to: {p.title}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  Form & Layout Settings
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
                <div className="border-t border-slate-100 pt-3 space-y-3">
                  <div className="text-xs font-semibold text-slate-800">Layout & Navigation</div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Default Layout</label>
                    <select
                      value={draft.settings.layoutMode ?? 'SINGLE_COLUMN'}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            layoutMode: e.target.value as 'SINGLE_COLUMN' | 'TWO_COLUMN',
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="SINGLE_COLUMN">Single Column</option>
                      <option value="TWO_COLUMN">Two Columns (Responsive)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Section Spacing</label>
                    <select
                      value={draft.settings.sectionSpacing ?? 'NORMAL'}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            sectionSpacing: e.target.value as 'COMPACT' | 'NORMAL' | 'RELAXED',
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="COMPACT">Compact</option>
                      <option value="NORMAL">Normal</option>
                      <option value="RELAXED">Relaxed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Progress Indicator</label>
                    <select
                      value={draft.settings.progressStyle ?? 'BAR'}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            progressStyle: e.target.value as 'BAR' | 'STEPS',
                          },
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="BAR">Progress Bar</option>
                      <option value="STEPS">Step Indicators</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={draft.settings.showPageNumbers !== false}
                      onChange={(e) =>
                        commitChange((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, showPageNumbers: e.target.checked },
                        }))
                      }
                      className="rounded border-slate-300"
                    />
                    Show page numbers
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">Prev Label</label>
                      <input
                        type="text"
                        value={draft.settings.prevButtonLabel ?? ''}
                        placeholder="Previous"
                        onChange={(e) =>
                          commitChange((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, prevButtonLabel: e.target.value || undefined },
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">Next Label</label>
                      <input
                        type="text"
                        value={draft.settings.nextButtonLabel ?? ''}
                        placeholder="Next"
                        onChange={(e) =>
                          commitChange((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, nextButtonLabel: e.target.value || undefined },
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 px-2 py-1 text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
