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
  passwordChangedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface ActiveSession {
  id: string;
  isCurrent: boolean;
  deviceLabel: string;
  ipPrefix: string | null;
  userAgent: string | null;
  activeTenantId: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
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
  retryAfterSeconds?: number;
  meta?: Record<string, unknown>;
}

export interface RegisterRequestParams {
  email: string;
  password: string;
  passwordConfirmation: string;
  fullName: string;
  acceptedTerms: boolean;
  turnstileToken?: string;
}

export interface RegisterOutcome {
  ok: boolean;
  requiresEmailVerification?: boolean;
  verificationEmailSent?: boolean;
  email?: string;
}

export interface VerifyEmailOutcome {
  ok: boolean;
  email?: string;
  emailVerifiedAt?: string;
  error?: AuthApiError;
}

export interface ResendVerificationOutcome {
  ok: boolean;
  message?: string;
  error?: AuthApiError;
}

export interface PasswordResetRequestOutcome {
  ok: boolean;
  message?: string;
  error?: AuthApiError;
}

export interface ResetPasswordOutcome {
  ok: boolean;
  revokedSessions?: number;
  error?: AuthApiError;
}

export interface ChangePasswordOutcome {
  ok: boolean;
  revokedOtherSessions?: number;
  error?: AuthApiError;
}

export interface ListSessionsOutcome {
  ok: boolean;
  sessions: ActiveSession[];
  error?: AuthApiError;
}

export interface MfaChallengeState {
  token: string;
  expiresIn: number;
  email: string;
}

export interface PublicMfaFactor {
  id: string;
  factorType: string;
  label: string;
  verifiedAt: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface MfaStatusData {
  mfaEnabled: boolean;
  mfaEnforcedAt: string | null;
  factors: PublicMfaFactor[];
  remainingRecoveryCodes: number;
  supportedFutureMethods: string[];
}

export interface TotpEnrollmentData {
  factorId: string;
  label: string;
  manualEntryKey: string;
  otpauthUri: string;
  qrCodeSvgDataUri: string;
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

interface RegisterEnvelope {
  data:
    | {
        requiresEmailVerification: true;
        verificationEmailSent: boolean;
        user: AuthUser;
      }
    | (AuthSessionEnvelope['data'] & {
        requiresEmailVerification: false;
        verificationEmailSent: boolean;
      });
}

interface AuthContextValue {
  status: AuthStatus;
  user: AuthUser | null;
  error: AuthApiError | null;
  isSubmitting: boolean;
  databaseConfigured: boolean | null;
  pendingVerificationEmail: string | null;
  setPendingVerificationEmail: (email: string | null) => void;
  mfaChallenge: MfaChallengeState | null;
  clearMfaChallenge: () => void;
  login: (email: string, password: string) => Promise<boolean>;
  verifyMfaLogin: (code: string, method?: 'totp' | 'recovery_code') => Promise<boolean>;
  getMfaStatus: () => Promise<{ ok: boolean; data?: MfaStatusData; error?: AuthApiError }>;
  enrollTotpMfa: (params: {
    currentPassword: string;
    label?: string;
  }) => Promise<{ ok: boolean; data?: TotpEnrollmentData; error?: AuthApiError }>;
  activateTotpMfa: (params: {
    factorId: string;
    code: string;
  }) => Promise<{
    ok: boolean;
    recoveryCodes?: string[];
    revokedOtherSessions?: number;
    error?: AuthApiError;
  }>;
  regenerateRecoveryCodes: (params: {
    currentPassword: string;
    code: string;
  }) => Promise<{
    ok: boolean;
    recoveryCodes?: string[];
    revokedOtherSessions?: number;
    error?: AuthApiError;
  }>;
  disableMfa: (params: {
    currentPassword: string;
    code: string;
  }) => Promise<{ ok: boolean; revokedOtherSessions?: number; error?: AuthApiError }>;
  register: (params: RegisterRequestParams) => Promise<RegisterOutcome>;
  verifyEmail: (token: string) => Promise<VerifyEmailOutcome>;
  resendVerificationEmail: (email: string) => Promise<ResendVerificationOutcome>;
  requestPasswordReset: (email: string) => Promise<PasswordResetRequestOutcome>;
  resetPassword: (params: {
    token: string;
    newPassword: string;
    newPasswordConfirmation: string;
  }) => Promise<ResetPasswordOutcome>;
  changePassword: (params: {
    currentPassword: string;
    newPassword: string;
    newPasswordConfirmation: string;
  }) => Promise<ChangePasswordOutcome>;
  listSessions: () => Promise<ListSessionsOutcome>;
  revokeSession: (sessionId: string) => Promise<{ ok: boolean; isCurrentSession?: boolean; error?: AuthApiError }>;
  revokeOtherSessions: () => Promise<{ ok: boolean; revokedCount?: number; error?: AuthApiError }>;
  logoutAll: () => Promise<{ ok: boolean; revokedCount?: number; error?: AuthApiError }>;
  logout: () => Promise<void>;
  clearError: () => void;
  updateAccessToken: (accessToken: string, activeTenantId: string | null) => void;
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
      retryAfterSeconds?: number;
      meta?: Record<string, unknown>;
    };
    return {
      status: response.status,
      code: body.code ?? 'AUTH_ERROR',
      errId: body.errId,
      message: body.detail ?? body.title ?? 'Authentication request failed.',
      fieldErrors: body.fieldErrors,
      retryAfterSeconds: body.retryAfterSeconds,
      meta: body.meta,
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
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [mfaChallenge, setMfaChallenge] = useState<MfaChallengeState | null>(null);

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
          if (parsed.code === 'AUTH_EMAIL_NOT_VERIFIED') {
            setPendingVerificationEmail(email.trim().toLowerCase());
          }
          if (
            parsed.code === 'AUTH_MFA_REQUIRED' &&
            typeof parsed.meta?.mfaChallengeToken === 'string'
          ) {
            setMfaChallenge({
              token: parsed.meta.mfaChallengeToken,
              expiresIn: typeof parsed.meta.expiresIn === 'number' ? parsed.meta.expiresIn : 300,
              email: email.trim().toLowerCase(),
            });
            setError(null);
            return false;
          }
          setError(parsed);
          return false;
        }
        const payload = (await response.json()) as AuthSessionEnvelope;
        setMfaChallenge(null);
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
    async (params: RegisterRequestParams): Promise<RegisterOutcome> => {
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
          return { ok: false };
        }
        const payload = (await response.json()) as RegisterEnvelope;
        if (payload.data.requiresEmailVerification) {
          const normalizedEmail = payload.data.user.email;
          setPendingVerificationEmail(normalizedEmail);
          setError(null);
          return {
            ok: true,
            requiresEmailVerification: true,
            verificationEmailSent: payload.data.verificationEmailSent,
            email: normalizedEmail,
          };
        }

        applySession({ data: payload.data });
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          window.history.pushState({}, '', '/');
        }
        return {
          ok: true,
          requiresEmailVerification: false,
          verificationEmailSent: payload.data.verificationEmailSent,
          email: payload.data.user.email,
        };
      } catch {
        setError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the authentication server. Check your connection and retry.',
        });
        return { ok: false };
      } finally {
        setIsSubmitting(false);
      }
    },
    [applySession]
  );

  const verifyEmail = useCallback(async (token: string): Promise<VerifyEmailOutcome> => {
    try {
      const response = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...CSRF_HEADER,
        },
        body: JSON.stringify({ token }),
      });
      if (!response.ok) {
        const parsed = await parseProblemError(response);
        return { ok: false, error: parsed };
      }
      const payload = (await response.json()) as {
        data: { verified: boolean; email: string; emailVerifiedAt: string };
      };
      setPendingVerificationEmail(null);
      return {
        ok: true,
        email: payload.data.email,
        emailVerifiedAt: payload.data.emailVerifiedAt,
      };
    } catch {
      return {
        ok: false,
        error: {
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the verification server. Check your connection and try again.',
        },
      };
    }
  }, []);

  const resendVerificationEmail = useCallback(
    async (email: string): Promise<ResendVerificationOutcome> => {
      try {
        const response = await fetch('/api/v1/auth/verify-email/resend', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify({ email }),
        });
        if (!response.ok) {
          const parsed = await parseProblemError(response);
          return { ok: false, error: parsed };
        }
        const payload = (await response.json()) as {
          data: { accepted: boolean; message: string };
        };
        return {
          ok: true,
          message: payload.data.message,
        };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to reach the server. Check your connection and retry.',
          },
        };
      }
    },
    []
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<PasswordResetRequestOutcome> => {
      try {
        const response = await fetch('/api/v1/auth/password/forgot', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify({ email }),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: { message: string } };
        return { ok: true, message: payload.data.message };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to reach the server. Check your connection and retry.',
          },
        };
      }
    },
    []
  );

  const resetPassword = useCallback(
    async (params: {
      token: string;
      newPassword: string;
      newPasswordConfirmation: string;
    }): Promise<ResetPasswordOutcome> => {
      try {
        const response = await fetch('/api/v1/auth/password/reset', {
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
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: { revokedSessions: number } };
        clearSessionState();
        return { ok: true, revokedSessions: payload.data.revokedSessions };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to reach the server. Check your connection and retry.',
          },
        };
      }
    },
    [clearSessionState]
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

  const changePassword = useCallback(
    async (params: {
      currentPassword: string;
      newPassword: string;
      newPasswordConfirmation: string;
    }): Promise<ChangePasswordOutcome> => {
      try {
        const response = await authFetch('/api/v1/auth/password/change', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: { revokedOtherSessions: number } };
        setUser((prev) => (prev ? { ...prev, passwordChangedAt: new Date().toISOString() } : prev));
        return { ok: true, revokedOtherSessions: payload.data.revokedOtherSessions };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to reach the server. Check your connection and retry.',
          },
        };
      }
    },
    [authFetch]
  );

  const listSessions = useCallback(async (): Promise<ListSessionsOutcome> => {
    try {
      const response = await authFetch('/api/v1/auth/sessions', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        return { ok: false, sessions: [], error: await parseProblemError(response) };
      }
      const payload = (await response.json()) as { data: { sessions: ActiveSession[] } };
      return { ok: true, sessions: payload.data.sessions };
    } catch {
      return {
        ok: false,
        sessions: [],
        error: {
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to load active sessions.',
        },
      };
    }
  }, [authFetch]);

  const revokeSession = useCallback(
    async (
      sessionId: string
    ): Promise<{ ok: boolean; isCurrentSession?: boolean; error?: AuthApiError }> => {
      try {
        const response = await authFetch(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, {
          method: 'DELETE',
          headers: { Accept: 'application/json', ...CSRF_HEADER },
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: { isCurrentSession: boolean } };
        if (payload.data.isCurrentSession) {
          clearSessionState();
          window.history.pushState({}, '', '/login');
        }
        return { ok: true, isCurrentSession: payload.data.isCurrentSession };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to revoke session.',
          },
        };
      }
    },
    [authFetch, clearSessionState]
  );

  const revokeOtherSessions = useCallback(async (): Promise<{
    ok: boolean;
    revokedCount?: number;
    error?: AuthApiError;
  }> => {
    try {
      const response = await authFetch('/api/v1/auth/sessions/revoke-others', {
        method: 'POST',
        headers: { Accept: 'application/json', ...CSRF_HEADER },
      });
      if (!response.ok) {
        return { ok: false, error: await parseProblemError(response) };
      }
      const payload = (await response.json()) as { data: { revokedCount: number } };
      return { ok: true, revokedCount: payload.data.revokedCount };
    } catch {
      return {
        ok: false,
        error: {
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to revoke other sessions.',
        },
      };
    }
  }, [authFetch]);

  const logoutAll = useCallback(async (): Promise<{
    ok: boolean;
    revokedCount?: number;
    error?: AuthApiError;
  }> => {
    try {
      const response = await authFetch('/api/v1/auth/logout-all', {
        method: 'POST',
        headers: { Accept: 'application/json', ...CSRF_HEADER },
      });
      if (!response.ok) {
        return { ok: false, error: await parseProblemError(response) };
      }
      const payload = (await response.json()) as { data: { revokedCount: number } };
      clearSessionState();
      window.history.pushState({}, '', '/login');
      return { ok: true, revokedCount: payload.data.revokedCount };
    } catch {
      return {
        ok: false,
        error: {
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to sign out of all devices.',
        },
      };
    }
  }, [authFetch, clearSessionState]);

  const clearMfaChallenge = useCallback(() => {
    setMfaChallenge(null);
    setError(null);
  }, []);

  const verifyMfaLogin = useCallback(
    async (code: string, method: 'totp' | 'recovery_code' = 'totp'): Promise<boolean> => {
      if (!mfaChallenge) return false;
      setIsSubmitting(true);
      setError(null);
      try {
        const response = await fetch('/api/v1/auth/mfa/verify', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify({
            mfaChallengeToken: mfaChallenge.token,
            code: code.trim(),
            method,
          }),
        });
        if (!response.ok) {
          const parsed = await parseProblemError(response);
          if (parsed.code === 'AUTH_MFA_CHALLENGE_EXPIRED') {
            setMfaChallenge(null);
          }
          setError(parsed);
          return false;
        }
        const payload = (await response.json()) as AuthSessionEnvelope;
        setMfaChallenge(null);
        applySession(payload);
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          window.history.pushState({}, '', '/');
        }
        return true;
      } catch {
        setError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Unable to reach the authentication server.',
        });
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [applySession, mfaChallenge]
  );

  const getMfaStatus = useCallback(async () => {
    try {
      const response = await authFetch('/api/v1/auth/mfa/status', {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        return { ok: false, error: await parseProblemError(response) };
      }
      const payload = (await response.json()) as { data: MfaStatusData };
      return { ok: true, data: payload.data };
    } catch {
      return {
        ok: false,
        error: { status: 0, code: 'NETWORK_ERROR', message: 'Unable to load MFA status.' },
      };
    }
  }, [authFetch]);

  const enrollTotpMfa = useCallback(
    async (params: { currentPassword: string; label?: string }) => {
      try {
        const response = await authFetch('/api/v1/auth/mfa/totp/enroll', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: TotpEnrollmentData };
        return { ok: true, data: payload.data };
      } catch {
        return {
          ok: false,
          error: { status: 0, code: 'NETWORK_ERROR', message: 'Unable to start MFA enrollment.' },
        };
      }
    },
    [authFetch]
  );

  const activateTotpMfa = useCallback(
    async (params: { factorId: string; code: string }) => {
      try {
        const response = await authFetch('/api/v1/auth/mfa/totp/activate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as {
          data: { recoveryCodes: string[]; revokedOtherSessions: number };
        };
        setUser((prev) => (prev ? { ...prev, mfaEnabled: true } : prev));
        return {
          ok: true,
          recoveryCodes: payload.data.recoveryCodes,
          revokedOtherSessions: payload.data.revokedOtherSessions,
        };
      } catch {
        return {
          ok: false,
          error: { status: 0, code: 'NETWORK_ERROR', message: 'Unable to activate MFA.' },
        };
      }
    },
    [authFetch]
  );

  const regenerateRecoveryCodes = useCallback(
    async (params: { currentPassword: string; code: string }) => {
      try {
        const response = await authFetch('/api/v1/auth/mfa/recovery-codes/regenerate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as {
          data: { recoveryCodes: string[]; revokedOtherSessions: number };
        };
        return {
          ok: true,
          recoveryCodes: payload.data.recoveryCodes,
          revokedOtherSessions: payload.data.revokedOtherSessions,
        };
      } catch {
        return {
          ok: false,
          error: {
            status: 0,
            code: 'NETWORK_ERROR',
            message: 'Unable to regenerate recovery codes.',
          },
        };
      }
    },
    [authFetch]
  );

  const disableMfa = useCallback(
    async (params: { currentPassword: string; code: string }) => {
      try {
        const response = await authFetch('/api/v1/auth/mfa/disable', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            ...CSRF_HEADER,
          },
          body: JSON.stringify(params),
        });
        if (!response.ok) {
          return { ok: false, error: await parseProblemError(response) };
        }
        const payload = (await response.json()) as { data: { revokedOtherSessions: number } };
        setUser((prev) => (prev ? { ...prev, mfaEnabled: false } : prev));
        return { ok: true, revokedOtherSessions: payload.data.revokedOtherSessions };
      } catch {
        return {
          ok: false,
          error: { status: 0, code: 'NETWORK_ERROR', message: 'Unable to disable MFA.' },
        };
      }
    },
    [authFetch]
  );

  const clearError = useCallback(() => setError(null), []);

  const updateAccessToken = useCallback((accessToken: string, activeTenantId: string | null) => {
    accessTokenRef.current = accessToken;
    setUser((prev) => (prev ? { ...prev, activeTenantId } : prev));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      error,
      isSubmitting,
      databaseConfigured,
      pendingVerificationEmail,
      setPendingVerificationEmail,
      mfaChallenge,
      clearMfaChallenge,
      login,
      verifyMfaLogin,
      getMfaStatus,
      enrollTotpMfa,
      activateTotpMfa,
      regenerateRecoveryCodes,
      disableMfa,
      register,
      verifyEmail,
      resendVerificationEmail,
      requestPasswordReset,
      resetPassword,
      changePassword,
      listSessions,
      revokeSession,
      revokeOtherSessions,
      logoutAll,
      logout,
      clearError,
      updateAccessToken,
      authFetch,
    }),
    [
      status,
      user,
      error,
      isSubmitting,
      databaseConfigured,
      pendingVerificationEmail,
      mfaChallenge,
      clearMfaChallenge,
      login,
      verifyMfaLogin,
      getMfaStatus,
      enrollTotpMfa,
      activateTotpMfa,
      regenerateRecoveryCodes,
      disableMfa,
      register,
      verifyEmail,
      resendVerificationEmail,
      requestPasswordReset,
      resetPassword,
      changePassword,
      listSessions,
      revokeSession,
      revokeOtherSessions,
      logoutAll,
      logout,
      clearError,
      updateAccessToken,
      authFetch,
    ]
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
