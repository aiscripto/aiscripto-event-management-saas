'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from '@/auth/AuthContext';

export type TenantStatus =
  | 'PROVISIONING'
  | 'TRIAL'
  | 'ACTIVE'
  | 'SUSPENDED'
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

interface TenantContextValue {
  tenants: TenantMembershipSummary[];
  activeTenant: TenantMembershipSummary | null;
  workspaces: TenantWorkspace[];
  activeWorkspace: TenantWorkspace | null;
  /** Changes atomically on every tenant switch to force React remount and prevent stale tenant UI flashes. */
  tenantScopeKey: string;
  loading: boolean;
  switching: boolean;
  error: string | null;
  refreshTenants: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<boolean>;
  selectWorkspace: (workspaceId: string) => void;
  createTenant: (params: {
    name: string;
    slug?: string;
    defaultCurrency?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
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
  const [switchEpoch, setSwitchEpoch] = useState(0);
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

  const loadWorkspacesForTenant = useCallback(
    async (tenant: TenantMembershipSummary | null) => {
      if (!tenant || (tenant.tenantStatus !== 'ACTIVE' && tenant.tenantStatus !== 'TRIAL')) {
        setWorkspaces([]);
        setActiveWorkspaceId(null);
        return;
      }
      try {
        const res = await authFetch('/api/v1/tenants/current/workspaces', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'X-Tenant-Id': tenant.tenantId,
          },
        });
        if (!res.ok) {
          setWorkspaces([]);
          setActiveWorkspaceId(null);
          return;
        }
        const payload = (await res.json()) as { data?: { workspaces?: TenantWorkspace[] } };
        const list = payload.data?.workspaces ?? [];
        setWorkspaces(list);
        setActiveWorkspaceId((prev) =>
          prev && list.some((w) => w.id === prev) ? prev : (list[0]?.id ?? null)
        );
      } catch {
        setWorkspaces([]);
        setActiveWorkspaceId(null);
      }
    },
    [authFetch]
  );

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
      setSwitching(true);
      setError(null);
      // Immediately clear previous tenant's workspace list so stale data never flashes
      setWorkspaces([]);
      setActiveWorkspaceId(null);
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
        updateAccessToken(payload.data.accessToken, payload.data.activeTenantId);
        setActiveTenantId(payload.data.activeTenantId);
        setSwitchEpoch((prev) => prev + 1);
        const target = tenants.find((t) => t.tenantId === payload.data.activeTenantId) ?? null;
        await loadWorkspacesForTenant(target);
        return true;
      } catch {
        setError('Unable to reach the server to switch organization.');
        return false;
      } finally {
        setSwitching(false);
      }
    },
    [authFetch, updateAccessToken, tenants, loadWorkspacesForTenant, refreshTenants]
  );

  const createTenant = useCallback(
    async (params: {
      name: string;
      slug?: string;
      defaultCurrency?: string;
    }): Promise<{ ok: boolean; error?: string }> => {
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
        return { ok: true };
      } catch {
        const message = 'Unable to reach the server to create organization.';
        setError(message);
        return { ok: false, error: message };
      }
    },
    [authFetch, refreshTenants, switchTenant]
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
      tenantScopeKey,
      loading,
      switching,
      error,
      refreshTenants,
      switchTenant,
      selectWorkspace,
      createTenant,
      tenantFetch,
    }),
    [
      tenants,
      activeTenant,
      workspaces,
      activeWorkspace,
      tenantScopeKey,
      loading,
      switching,
      error,
      refreshTenants,
      switchTenant,
      selectWorkspace,
      createTenant,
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
