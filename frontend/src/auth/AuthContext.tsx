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

export interface AuthMembership {
  membershipId: string;
  tenantId: string;
  organizationId: string;
  roleCode: string;
  status: string;
}

export interface AuthUser {
  id: string;
  email: string;
  emailVerified: boolean;
  emailVerifiedAt: string | null;
  status: 'ACTIVE' | 'LOCKED' | 'SUSPENDED' | 'DELETED';
  isPlatformAdmin: boolean;
  mfaEnabled: boolean;
  profile: {
    fullName: string;
    displayName: string | null;
    jobTitle: string | null;
    locale: string;
    timezone: string;
  };
  activeTenantId: string | null;
  memberships: AuthMembership[];
  lastLoginAt: string | null;
  createdAt: string;
}

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export interface AuthFieldError {
  field: string;
  rule: string;
  message: string;
}

export interface AuthApiError {
  status: number;
  code: string;
  errId?: string;
  message: string;
  fieldErrors?: AuthFieldError[];
}

interface AuthSessionEnvelope {
  data: {
    accessToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
    activeTenantId: string | null;
    requiresMfa: boolean;
    user: AuthUser;
  };
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  error: AuthApiError | null;
  isSubmitting: boolean;
  databaseConfigured: boolean | null;
  login: (email: string, password: string) => Promise<boolean>;
  register: (params: { email: string; password: string; fullName: string }) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const CSRF_HEADER = { 'X-Requested-With': 'EventFlow-Web' };

async function parseProblemError(response: Response): Promise<AuthApiError> {
  try {
    const body = (await response.json()) as {
      code?: string;
      errId?: string;
      detail?: string;
      title?: string;
      fieldErrors?: AuthFieldError[];
    };
    return {
      status: response.status,
      code: body.code ?? 'AUTH_ERROR',
      errId: body.errId,
      message: body.detail ?? body.title ?? 'Authentication request failed.',
      fieldErrors: body.fieldErrors,
    };
  } catch {
    return {
      status: response.status,
      code: 'AUTH_ERROR',
      message:
        response.status === 503
          ? 'Authentication database is currently unavailable.'
          : 'Unable to process authentication request. Please try again.',
    };
  }
}

/**
 * React authentication provider keeping the short-lived EdDSA access token strictly
 * in JS memory (never localStorage or sessionStorage). Refresh relies on the
 * server-issued HttpOnly; Secure; SameSite=None; Partitioned cookie.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<AuthApiError | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [databaseConfigured, setDatabaseConfigured] = useState<boolean | null>(null);

  // Held strictly in memory — never persisted to Web Storage.
  const accessTokenRef = useRef<string | null>(null);

  const clearSessionState = useCallback(() => {
    accessTokenRef.current = null;
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const applySession = useCallback((envelope: AuthSessionEnvelope) => {
    accessTokenRef.current = envelope.data.accessToken;
    setUser(envelope.data.user);
    setStatus('authenticated');
    setError(null);
  }, []);

  const attemptRefresh = useCallback(async (): Promise<boolean> => {
    try {
      const response = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...CSRF_HEADER,
          Accept: 'application/json',
        },
      });
      if (!response.ok) {
        clearSessionState();
        return false;
      }
      const payload = (await response.json()) as AuthSessionEnvelope;
      applySession(payload);
      return true;
    } catch {
      clearSessionState();
      return false;
    }
  }, [applySession, clearSessionState]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const probeRes = await fetch('/api/v1/auth/session', {
          method: 'GET',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
          },
        });
        if (!active) return;

        if (!probeRes.ok) {
          clearSessionState();
          return;
        }

        const probePayload = (await probeRes.json()) as {
          data?: { hasSessionCookie?: boolean; databaseConfigured?: boolean };
        };
        const isDbConfigured = Boolean(probePayload.data?.databaseConfigured);
        const hasSessionCookie = Boolean(probePayload.data?.hasSessionCookie);
        setDatabaseConfigured(isDbConfigured);

        if (!isDbConfigured || !hasSessionCookie) {
          clearSessionState();
          return;
        }

        const response = await fetch('/api/v1/auth/refresh', {
          method: 'POST',
          credentials: 'include',
          headers: {
            ...CSRF_HEADER,
            Accept: 'application/json',
          },
        });
        if (!active) return;
        if (!response.ok) {
          clearSessionState();
          return;
        }
        const payload = (await response.json()) as AuthSessionEnvelope;
        applySession(payload);
      } catch {
        if (active) clearSessionState();
      }
    })();
    return () => {
      active = false;
    };
  }, [applySession, clearSessionState]);

  const login = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const response = await fetch('/api/v1/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify({ email, password }),
        });
        if (!response.ok) {
          const parsed = await parseProblemError(response);
          setError(parsed);
          return false;
        }
        const payload = (await response.json()) as AuthSessionEnvelope;
        applySession(payload);
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          window.history.pushState({}, '', '/');
        }
        return true;
      } catch {
        setError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the authentication server. Check your connection and retry.',
        });
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (params: { email: string; password: string; fullName: string }): Promise<boolean> => {
      setIsSubmitting(true);
      setError(null);
      try {
        const response = await fetch('/api/v1/auth/register', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          const parsed = await parseProblemError(response);
          setError(parsed);
          return false;
        }
        const payload = (await response.json()) as AuthSessionEnvelope;
        applySession(payload);
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          window.history.pushState({}, '', '/');
        }
        return true;
      } catch {
        setError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the authentication server. Check your connection and retry.',
        });
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [applySession]
  );

  const logout = useCallback(async (): Promise<void> => {
    const token = accessTokenRef.current;
    try {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...CSRF_HEADER,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch {
      // Always clear local in-memory state even if network request fails
    } finally {
      clearSessionState();
      setError(null);
      window.history.pushState({}, '', '/login');
    }
  }, [clearSessionState]);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      if (accessTokenRef.current) {
        headers.set('Authorization', `Bearer ${accessTokenRef.current}`);
      }

      let response = await fetch(input, {
        ...init,
        credentials: 'include',
        headers,
      });

      if (response.status === 401) {
        const refreshed = await attemptRefresh();
        if (refreshed && accessTokenRef.current) {
          headers.set('Authorization', `Bearer ${accessTokenRef.current}`);
          response = await fetch(input, {
            ...init,
            credentials: 'include',
            headers,
          });
        }
      }

      return response;
    },
    [attemptRefresh]
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      isSubmitting,
      databaseConfigured,
      login,
      register,
      logout,
      clearError,
      authFetch,
    }),
    [status, user, error, isSubmitting, databaseConfigured, login, register, logout, clearError, authFetch]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }
  return ctx;
}
