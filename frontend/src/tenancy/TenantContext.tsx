'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/auth/AuthContext';

export type TenantStatus =
  | 'PROVISIONING'
  | 'TRIAL'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'ARCHIVED'
  | 'PENDING_DELETION'
  | 'PURGED';

export interface TenantMembershipSummary {
  membershipId: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantStatus: TenantStatus;
  organizationId: string;
  organizationSlug: string;
  organizationName: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  membershipStatus: string;
  joinedAt: string;
}

export interface TenantWorkspace {
  id: string;
  tenantId: string;
  organizationId: string;
  slug: string;
  name: string;
  status: 'ACTIVE' | 'ARCHIVED';
  currencyCode: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTenantPayload {
  name: string;
  slug?: string;
  organizationType?: string;
  industry?: string;
  organizationSize?: string;
  description?: string;
  websiteUrl?: string;
  contactEmail?: string;
  contactPhone?: string;
  defaultCurrency?: string;
}

export interface SlugAvailability {
  normalizedSlug: string;
  valid: boolean;
  available: boolean;
  reason?: 'INVALID_FORMAT_OR_RESERVED' | 'ALREADY_TAKEN';
}

export interface WorkspaceSummaryData {
  tenant: { id: string; slug: string; name: string; status: TenantStatus };
  organization: {
    id: string;
    name: string;
    slug: string;
    industry: string | null;
    logoUrl: string | null;
  };
  membership: {
    id: string;
    roleCode: string;
    roleName: string;
    permissions: string[];
  };
  metrics: {
    activeWorkspaces: number;
    activeMembers: number;
    activeTeams: number;
    pendingInvitations: number;
    customRoles: number;
    recentActivity: Array<{
      id: string;
      action: string;
      targetType: string;
      occurredAt: string;
    }>;
  };
  effectiveFeatures: Record<string, boolean>;
}

interface TenantContextValue {
  tenants: TenantMembershipSummary[];
  activeTenant: TenantMembershipSummary | null;
  workspaces: TenantWorkspace[];
  activeWorkspace: TenantWorkspace | null;
  workspaceSummary: WorkspaceSummaryData | null;
  activePermissions: ReadonlySet<string>;
  /** Changes atomically on every tenant switch to force React remount and prevent stale tenant UI flashes. */
  tenantScopeKey: string;
  loading: boolean;
  switching: boolean;
  error: string | null;
  refreshTenants: () => Promise<void>;
  refreshWorkspaceSummary: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<boolean>;
  selectWorkspace: (workspaceId: string) => void;
  checkSlugAvailability: (slug: string) => Promise<SlugAvailability | null>;
  createTenant: (params: CreateTenantPayload) => Promise<{ ok: boolean; tenantId?: string; error?: string }>;
  archiveCurrentOrganization: (reason?: string) => Promise<{ ok: boolean; error?: string }>;
  restoreOrganization: (tenantId: string, reason?: string) => Promise<{ ok: boolean; error?: string }>;
  tenantFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const TenantContext = createContext<TenantContextValue | null>(null);
const CSRF_HEADER = { 'X-Requested-With': 'EventFlow-Web' };

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const { status, user, authFetch, updateAccessToken } = useAuth();
  const [tenants, setTenants] = useState<TenantMembershipSummary[]>([]);
  const [activeTenantId, setActiveTenantId] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<TenantWorkspace[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [workspaceSummary, setWorkspaceSummary] = useState<WorkspaceSummaryData | null>(null);
  const [switchEpoch, setSwitchEpoch] = useState(0);
  const switchSeqRef = useRef(0);
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeTenant = useMemo(
    () => tenants.find((t) => t.tenantId === activeTenantId) ?? null,
    [tenants, activeTenantId]
  );

  const activeWorkspace = useMemo(
    () => workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0] ?? null,
    [workspaces, activeWorkspaceId]
  );

  const activePermissions = useMemo<ReadonlySet<string>>(
    () => new Set(workspaceSummary?.membership.permissions ?? []),
    [workspaceSummary]
  );

  const loadWorkspacesForTenant = useCallback(
    async (tenant: TenantMembershipSummary | null, expectedSeq?: number) => {
      if (!tenant || (tenant.tenantStatus !== 'ACTIVE' && tenant.tenantStatus !== 'TRIAL')) {
        setWorkspaces([]);
        setActiveWorkspaceId(null);
        setWorkspaceSummary(null);
        return;
      }
      try {
        const [wsRes, summaryRes] = await Promise.all([
          authFetch('/api/v1/tenants/current/workspaces', {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              'X-Tenant-Id': tenant.tenantId,
            },
          }),
          authFetch('/api/v1/tenants/current/workspace-summary', {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              'X-Tenant-Id': tenant.tenantId,
            },
          }),
        ]);

        // Discard stale responses if another tenant switch started while in-flight
        if (expectedSeq !== undefined && expectedSeq !== switchSeqRef.current) {
          return;
        }

        if (!wsRes.ok) {
          setWorkspaces([]);
          setActiveWorkspaceId(null);
        } else {
          const payload = (await wsRes.json()) as { data?: { workspaces?: TenantWorkspace[] } };
          const list = payload.data?.workspaces ?? [];
          setWorkspaces(list);
          setActiveWorkspaceId((prev) =>
            prev && list.some((w) => w.id === prev) ? prev : (list[0]?.id ?? null)
          );
        }

        if (summaryRes.ok) {
          const sumPayload = (await summaryRes.json()) as { data?: WorkspaceSummaryData };
          setWorkspaceSummary(sumPayload.data ?? null);
        } else {
          setWorkspaceSummary(null);
        }
      } catch {
        if (expectedSeq === undefined || expectedSeq === switchSeqRef.current) {
          setWorkspaces([]);
          setActiveWorkspaceId(null);
          setWorkspaceSummary(null);
        }
      }
    },
    [authFetch]
  );

  const refreshWorkspaceSummary = useCallback(async () => {
    await loadWorkspacesForTenant(activeTenant, switchSeqRef.current);
  }, [activeTenant, loadWorkspacesForTenant]);

  const refreshTenants = useCallback(async () => {
    if (status !== 'authenticated') {
      setTenants([]);
      setActiveTenantId(null);
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/v1/tenants', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        setError('Unable to load your organizations.');
        setTenants([]);
        setActiveTenantId(null);
        return;
      }
      const payload = (await res.json()) as { data?: { tenants?: TenantMembershipSummary[] } };
      const list = payload.data?.tenants ?? [];
      setTenants(list);

      const preferred =
        list.find((t) => t.tenantId === activeTenantId) ??
        list.find((t) => t.tenantId === user?.activeTenantId) ??
        list.find((t) => t.tenantStatus === 'ACTIVE' || t.tenantStatus === 'TRIAL') ??
        list[0] ??
        null;

      setActiveTenantId(preferred?.tenantId ?? null);
      await loadWorkspacesForTenant(preferred);
    } catch {
      setError('Unable to reach the organization service.');
    } finally {
      setLoading(false);
    }
  }, [status, authFetch, activeTenantId, user?.activeTenantId, loadWorkspacesForTenant]);

  useEffect(() => {
    if (status === 'authenticated') {
      void refreshTenants();
    } else if (status === 'unauthenticated') {
      setTenants([]);
      setActiveTenantId(null);
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setError(null);
    }
    // Intentionally triggered on auth status / user id changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, user?.id]);

  const switchTenant = useCallback(
    async (tenantId: string): Promise<boolean> => {
      const seq = ++switchSeqRef.current;
      setSwitching(true);
      setError(null);
      // Immediately clear previous tenant's workspace list & summary so stale data never flashes
      setWorkspaces([]);
      setActiveWorkspaceId(null);
      setWorkspaceSummary(null);
      try {
        const res = await authFetch('/api/v1/auth/switch-tenant', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify({ tenantId }),
        });
        if (seq !== switchSeqRef.current) {
          return false;
        }
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
          setError(errBody.detail ?? 'Unable to switch organization.');
          if (res.status === 403) {
            // Membership revoked or organization suspended — resynchronize from backend
            void refreshTenants();
          }
          return false;
        }
        const payload = (await res.json()) as {
          data: { accessToken: string; activeTenantId: string };
        };
        if (seq !== switchSeqRef.current) {
          return false;
        }
        updateAccessToken(payload.data.accessToken, payload.data.activeTenantId);
        setActiveTenantId(payload.data.activeTenantId);
        setSwitchEpoch((prev) => prev + 1);
        const target = tenants.find((t) => t.tenantId === payload.data.activeTenantId) ?? null;
        await loadWorkspacesForTenant(target, seq);
        return true;
      } catch {
        if (seq === switchSeqRef.current) {
          setError('Unable to reach the server to switch organization.');
        }
        return false;
      } finally {
        if (seq === switchSeqRef.current) {
          setSwitching(false);
        }
      }
    },
    [authFetch, updateAccessToken, tenants, loadWorkspacesForTenant, refreshTenants]
  );

  const checkSlugAvailability = useCallback(
    async (slug: string): Promise<SlugAvailability | null> => {
      try {
        const res = await authFetch(
          `/api/v1/tenants/slug-availability?slug=${encodeURIComponent(slug)}`,
          { method: 'GET', headers: { Accept: 'application/json' } }
        );
        if (!res.ok) return null;
        const payload = (await res.json()) as { data?: SlugAvailability };
        return payload.data ?? null;
      } catch {
        return null;
      }
    },
    [authFetch]
  );

  const createTenant = useCallback(
    async (
      params: CreateTenantPayload
    ): Promise<{ ok: boolean; tenantId?: string; error?: string }> => {
      setError(null);
      try {
        const res = await authFetch('/api/v1/tenants', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
          const message = errBody.detail ?? 'Unable to create organization.';
          setError(message);
          return { ok: false, error: message };
        }
        const payload = (await res.json()) as { data: { tenantId: string } };
        await refreshTenants();
        await switchTenant(payload.data.tenantId);
        return { ok: true, tenantId: payload.data.tenantId };
      } catch {
        const message = 'Unable to reach the server to create organization.';
        setError(message);
        return { ok: false, error: message };
      }
    },
    [authFetch, refreshTenants, switchTenant]
  );

  const archiveCurrentOrganization = useCallback(
    async (reason?: string): Promise<{ ok: boolean; error?: string }> => {
      if (!activeTenantId) return { ok: false, error: 'No active organization selected.' };
      try {
        const res = await authFetch('/api/v1/tenants/current/archive', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Tenant-Id': activeTenantId,
            ...CSRF_HEADER,
          },
          body: JSON.stringify(reason ? { reason } : {}),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
          return { ok: false, error: errBody.detail ?? 'Unable to archive organization.' };
        }
        await refreshTenants();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to reach the server to archive organization.' };
      }
    },
    [activeTenantId, authFetch, refreshTenants]
  );

  const restoreOrganization = useCallback(
    async (tenantId: string, reason?: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await authFetch(`/api/v1/tenants/${encodeURIComponent(tenantId)}/restore`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(reason ? { reason } : {}),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { detail?: string };
          return { ok: false, error: errBody.detail ?? 'Unable to restore organization.' };
        }
        await refreshTenants();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Unable to reach the server to restore organization.' };
      }
    },
    [authFetch, refreshTenants]
  );

  const selectWorkspace = useCallback((workspaceId: string) => {
    setActiveWorkspaceId(workspaceId);
  }, []);

  const tenantFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (activeTenantId) {
        headers.set('X-Tenant-Id', activeTenantId);
      }
      if (activeWorkspaceId) {
        headers.set('X-Workspace-Id', activeWorkspaceId);
      }
      return authFetch(input, { ...init, headers });
    },
    [activeTenantId, activeWorkspaceId, authFetch]
  );

  const tenantScopeKey = `${activeTenantId ?? 'none'}:${switchEpoch}`;

  const value = useMemo<TenantContextValue>(
    () => ({
      tenants,
      activeTenant,
      workspaces,
      activeWorkspace,
      workspaceSummary,
      activePermissions,
      tenantScopeKey,
      loading,
      switching,
      error,
      refreshTenants,
      refreshWorkspaceSummary,
      switchTenant,
      selectWorkspace,
      checkSlugAvailability,
      createTenant,
      archiveCurrentOrganization,
      restoreOrganization,
      tenantFetch,
    }),
    [
      tenants,
      activeTenant,
      workspaces,
      activeWorkspace,
      workspaceSummary,
      activePermissions,
      tenantScopeKey,
      loading,
      switching,
      error,
      refreshTenants,
      refreshWorkspaceSummary,
      switchTenant,
      selectWorkspace,
      checkSlugAvailability,
      createTenant,
      archiveCurrentOrganization,
      restoreOrganization,
      tenantFetch,
    ]
  );

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant(): TenantContextValue {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error('useTenant must be used inside <TenantProvider>.');
  }
  return ctx;
}
