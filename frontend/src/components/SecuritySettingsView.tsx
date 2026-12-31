'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Globe,
  KeyRound,
  Laptop,
  Loader2,
  LogOut,
  RefreshCw,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  useAuth,
  type ActiveSession,
  type MfaStatusData,
  type TotpEnrollmentData,
} from '@/auth/AuthContext';

function formatTimestamp(iso: string | null): string {
  if (!iso) return 'Unknown';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function SecuritySettingsView() {
  const {
    user,
    listSessions,
    revokeSession,
    revokeOtherSessions,
    logoutAll,
    changePassword,
    getMfaStatus,
    enrollTotpMfa,
    activateTotpMfa,
    regenerateRecoveryCodes,
    disableMfa,
  } = useAuth();

  const [mfaStatus, setMfaStatus] = useState<MfaStatusData | null>(null);
  const [mfaLoading, setMfaLoading] = useState(true);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [mfaNotice, setMfaNotice] = useState<string | null>(null);
  const [enrollment, setEnrollment] = useState<TotpEnrollmentData | null>(null);
  const [freshRecoveryCodes, setFreshRecoveryCodes] = useState<string[] | null>(null);
  const [mfaAction, setMfaAction] = useState<'idle' | 'enroll' | 'regenerate' | 'disable'>('idle');
  const [mfaPassword, setMfaPassword] = useState('');
  const [mfaCodeInput, setMfaCodeInput] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);

  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = useState(false);
  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<string[]>([]);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    setSessionsError(null);
    const result = await listSessions();
    setLoadingSessions(false);
    if (result.ok) {
      setSessions(result.sessions);
    } else {
      setSessionsError(result.error?.message ?? 'Unable to load active sessions.');
    }
  }, [listSessions]);

  const loadMfa = useCallback(async () => {
    setMfaLoading(true);
    const result = await getMfaStatus();
    setMfaLoading(false);
    if (result.ok && result.data) {
      setMfaStatus(result.data);
    } else {
      setMfaError(result.error?.message ?? 'Unable to load MFA status.');
    }
  }, [getMfaStatus]);

  useEffect(() => {
    void loadSessions();
    void loadMfa();
  }, [loadSessions, loadMfa]);

  const handleStartEnroll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMfaBusy(true);
    setMfaError(null);
    setMfaNotice(null);
    const res = await enrollTotpMfa({ currentPassword: mfaPassword });
    setMfaBusy(false);
    if (res.ok && res.data) {
      setEnrollment(res.data);
      setMfaPassword('');
      setMfaCodeInput('');
    } else {
      setMfaError(res.error?.message ?? 'Unable to start MFA enrollment.');
    }
  };

  const handleActivateEnroll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!enrollment) return;
    setMfaBusy(true);
    setMfaError(null);
    const res = await activateTotpMfa({ factorId: enrollment.factorId, code: mfaCodeInput });
    setMfaBusy(false);
    if (res.ok && res.recoveryCodes) {
      setEnrollment(null);
      setMfaAction('idle');
      setMfaCodeInput('');
      setFreshRecoveryCodes(res.recoveryCodes);
      setMfaNotice(
        'Multi-factor authentication is now enabled. Save your backup recovery codes below — they will not be shown again.'
      );
      void loadMfa();
      void loadSessions();
    } else {
      setMfaError(res.error?.message ?? 'Invalid authenticator code.');
    }
  };

  const handleRegenerateCodes = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMfaBusy(true);
    setMfaError(null);
    setMfaNotice(null);
    const res = await regenerateRecoveryCodes({
      currentPassword: mfaPassword,
      code: mfaCodeInput,
    });
    setMfaBusy(false);
    if (res.ok && res.recoveryCodes) {
      setMfaAction('idle');
      setMfaPassword('');
      setMfaCodeInput('');
      setFreshRecoveryCodes(res.recoveryCodes);
      setMfaNotice(
        'New recovery codes generated. Previous codes have been invalidated. Store these codes securely.'
      );
      void loadMfa();
      void loadSessions();
    } else {
      setMfaError(res.error?.message ?? 'Unable to regenerate recovery codes.');
    }
  };

  const handleDisableMfa = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMfaBusy(true);
    setMfaError(null);
    setMfaNotice(null);
    const res = await disableMfa({ currentPassword: mfaPassword, code: mfaCodeInput });
    setMfaBusy(false);
    if (res.ok) {
      setMfaAction('idle');
      setMfaPassword('');
      setMfaCodeInput('');
      setFreshRecoveryCodes(null);
      setMfaNotice('Multi-factor authentication has been disabled.');
      void loadMfa();
      void loadSessions();
    } else {
      setMfaError(res.error?.message ?? 'Unable to disable MFA.');
    }
  };

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setBusySessionId(sessionId);
    setSessionNotice(null);
    setSessionsError(null);
    const res = await revokeSession(sessionId);
    setBusySessionId(null);
    if (res.ok) {
      if (!res.isCurrentSession) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        setSessionNotice('Session revoked successfully.');
      }
    } else {
      setSessionsError(res.error?.message ?? 'Unable to revoke session.');
    }
  };

  const handleRevokeOthers = async () => {
    setRevokingOthers(true);
    setSessionNotice(null);
    setSessionsError(null);
    const res = await revokeOtherSessions();
    setRevokingOthers(false);
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      setSessionNotice(
        res.revokedCount
          ? `Signed out ${res.revokedCount} other active ${res.revokedCount === 1 ? 'session' : 'sessions'}.`
          : 'No other active sessions to revoke.'
      );
    } else {
      setSessionsError(res.error?.message ?? 'Unable to revoke other sessions.');
    }
  };

  const handleLogoutAll = async () => {
    setLoggingOutAll(true);
    const res = await logoutAll();
    if (!res.ok) {
      setLoggingOutAll(false);
      setSessionsError(res.error?.message ?? 'Unable to sign out of all devices.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordSuccess(null);
    setPasswordError(null);
    setPasswordFieldErrors([]);

    if (newPassword.length < 12) {
      setPasswordError('New password must be at least 12 characters long.');
      return;
    }
    if (newPassword !== newPasswordConfirmation) {
      setPasswordError('New password confirmation does not match.');
      return;
    }

    setChangingPassword(true);
    const res = await changePassword({
      currentPassword,
      newPassword,
      newPasswordConfirmation,
    });
    setChangingPassword(false);

    if (res.ok) {
      setCurrentPassword('');
      setNewPassword('');
      setNewPasswordConfirmation('');
      setPasswordSuccess(
        res.revokedOtherSessions && res.revokedOtherSessions > 0
          ? `Password updated and ${res.revokedOtherSessions} other active session(s) signed out.`
          : 'Password updated successfully.'
      );
      void loadSessions();
    } else {
      setPasswordError(res.error?.message ?? 'Unable to update password.');
      if (res.error?.fieldErrors?.length) {
        setPasswordFieldErrors(res.error.fieldErrors.map((fe) => fe.message));
      }
    }
  };

  const otherSessionCount = sessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Account Security & Active Sessions
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review signed-in devices, revoke sessions remotely, and manage your password policy.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 bg-white border border-slate-200 px-3 py-2 rounded-lg">
          <Shield className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            {user?.emailVerified ? 'Verified email' : 'Verification pending'} · Password updated{' '}
            <span className="font-medium text-slate-900">
              {formatTimestamp(user?.passwordChangedAt ?? null)}
            </span>
          </span>
        </div>
      </div>

      {/* Multi-Factor Authentication (TOTP & Recovery Codes) Section */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-blue-600 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Multi-Factor Authentication (Authenticator App)
                </h2>
                {!mfaLoading && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-full border ${
                      mfaStatus?.mfaEnabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {mfaStatus?.mfaEnabled ? 'Enabled' : 'Not enabled'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Protect your account with RFC 6238 TOTP codes and single-use backup recovery codes.
              </p>
            </div>
          </div>

          {!mfaLoading && !enrollment && (
            <div className="flex flex-wrap items-center gap-2">
              {!mfaStatus?.mfaEnabled ? (
                <button
                  type="button"
                  onClick={() => {
                    setMfaAction('enroll');
                    setMfaError(null);
                    setMfaNotice(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Enable MFA
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaAction('regenerate');
                      setMfaError(null);
                      setMfaNotice(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Regenerate recovery codes
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaAction('disable');
                      setMfaError(null);
                      setMfaNotice(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                  >
                    <ShieldOff className="w-3.5 h-3.5" />
                    Disable MFA
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="p-6 space-y-4">
          {mfaNotice && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
              <span>{mfaNotice}</span>
            </div>
          )}

          {mfaError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{mfaError}</span>
            </div>
          )}

          {freshRecoveryCodes && (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-amber-950">
                  Save these one-time recovery codes in a secure password manager
                </p>
                <button
                  type="button"
                  onClick={() => copyToClipboard(freshRecoveryCodes.join('\n'))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-md hover:bg-amber-100 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Copy all
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {freshRecoveryCodes.map((code) => (
                  <code
                    key={code}
                    className="px-2 py-1.5 text-center text-xs font-mono font-semibold text-slate-900 bg-white border border-amber-200 rounded"
                  >
                    {code}
                  </code>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setFreshRecoveryCodes(null)}
                className="text-xs font-semibold text-amber-900 underline underline-offset-2 cursor-pointer"
              >
                I have stored these codes securely
              </button>
            </div>
          )}

          {mfaStatus?.mfaEnabled && mfaAction === 'idle' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">Enrolled Authenticator</p>
                <p className="mt-1 text-slate-600">
                  {mfaStatus.factors[0]?.label ?? 'Authenticator App'} · Last used{' '}
                  {formatTimestamp(mfaStatus.factors[0]?.lastUsedAt ?? null)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">Backup Recovery Codes</p>
                <p className="mt-1 text-slate-600">
                  <span className="font-semibold text-slate-900">
                    {mfaStatus.remainingRecoveryCodes}
                  </span>{' '}
                  unused code(s) remaining
                </p>
              </div>
            </div>
          )}

          {/* Step 1 of Enrollment: Password re-auth */}
          {mfaAction === 'enroll' && !enrollment && (
            <form onSubmit={(e) => void handleStartEnroll(e)} className="space-y-3 max-w-md">
              <p className="text-xs text-slate-600">
                Re-enter your current password to generate a new authenticator setup QR code.
              </p>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={mfaBusy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                >
                  {mfaBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Continue to QR setup
                </button>
                <button
                  type="button"
                  onClick={() => setMfaAction('idle')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Step 2 of Enrollment: Scan QR + Verify TOTP */}
          {enrollment && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 flex flex-col items-center text-center space-y-3">
                <img
                  src={enrollment.qrCodeSvgDataUri}
                  alt="Scan this QR code with your authenticator app"
                  className="w-44 h-44 rounded-lg border border-slate-200 bg-white p-2"
                />
                <div className="w-full">
                  <p className="text-[11px] text-slate-500">Manual setup key</p>
                  <div className="mt-1 flex items-center justify-center gap-2">
                    <code className="px-2 py-1 text-xs font-mono font-semibold text-slate-900 bg-white border border-slate-200 rounded break-all">
                      {enrollment.manualEntryKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(enrollment.manualEntryKey)}
                      aria-label="Copy manual key"
                      className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <form onSubmit={(e) => void handleActivateEnroll(e)} className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Scan the QR code with Google Authenticator, 1Password, Authy, or Microsoft
                  Authenticator, then enter the 6-digit code to activate MFA.
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={mfaCodeInput}
                  onChange={(e) => setMfaCodeInput(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full px-3 py-2 text-sm font-mono tracking-widest text-slate-900 bg-white border border-slate-300 rounded-lg"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={mfaBusy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 cursor-pointer"
                  >
                    {mfaBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Verify & activate MFA
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEnrollment(null);
                      setMfaAction('idle');
                    }}
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Regenerate or Disable MFA (re-auth + code required) */}
          {(mfaAction === 'regenerate' || mfaAction === 'disable') && (
            <form
              onSubmit={(e) =>
                void (mfaAction === 'regenerate'
                  ? handleRegenerateCodes(e)
                  : handleDisableMfa(e))
              }
              className="space-y-3 max-w-md"
            >
              <p className="text-xs text-slate-600">
                {mfaAction === 'regenerate'
                  ? 'Confirm your password and a 6-digit authenticator code to replace all backup recovery codes.'
                  : 'Confirm your password and an authenticator or recovery code to disable MFA.'}
              </p>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={mfaPassword}
                onChange={(e) => setMfaPassword(e.target.value)}
                placeholder="Current password"
                className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                value={mfaCodeInput}
                onChange={(e) => setMfaCodeInput(e.target.value)}
                placeholder={
                  mfaAction === 'regenerate'
                    ? '6-digit authenticator code'
                    : '6-digit code or recovery code'
                }
                className="w-full px-3 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={mfaBusy}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${
                    mfaAction === 'disable'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {mfaBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {mfaAction === 'regenerate' ? 'Regenerate codes' : 'Confirm disable MFA'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMfaAction('idle');
                    setMfaPassword('');
                    setMfaCodeInput('');
                  }}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Active Sessions Section */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Active Sessions & Devices</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tokens are stored strictly as cryptographic hashes and never displayed.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadSessions()}
              disabled={loadingSessions}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleRevokeOthers()}
              disabled={revokingOthers || otherSessionCount === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {revokingOthers && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Revoke other sessions ({otherSessionCount})
            </button>
            <button
              type="button"
              onClick={() => void handleLogoutAll()}
              disabled={loggingOutAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 cursor-pointer"
            >
              {loggingOutAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              Sign out all devices
            </button>
          </div>
        </div>

        <div className="p-6 space-y-3">
          {sessionNotice && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {sessionsError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{sessionsError}</span>
            </div>
          )}

          {loadingSessions ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              Loading active sessions...
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No active sessions found.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                      <Laptop className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {session.deviceLabel}
                        </p>
                        {session.isCurrent && (
                          <span className="px-2 py-0.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full">
                            Current session
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        {session.ipPrefix && (
                          <span className="inline-flex items-center gap-1">
                            <Globe className="w-3.5 h-3.5" />
                            {session.ipPrefix}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Last active: {formatTimestamp(session.lastSeenAt)}
                        </span>
                        <span>Expires: {formatTimestamp(session.expiresAt)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleRevokeSession(session.id)}
                    disabled={busySessionId === session.id}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    {busySessionId === session.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                    <span>{session.isCurrent ? 'Sign out' : 'Revoke'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Password Management Section */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <KeyRound className="w-4 h-4 text-blue-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">Change Password</h2>
            <p className="text-xs text-slate-500">
              Updating your password revokes all other active sessions and sends a security notice.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleChangePassword(e)} className="p-6 space-y-4 max-w-lg">
          {passwordSuccess && (
            <div
              role="status"
              className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs"
            >
              <p className="font-semibold">{passwordError}</p>
              {passwordFieldErrors.length > 0 && (
                <ul className="mt-1 list-disc list-inside space-y-0.5 text-red-700">
                  {passwordFieldErrors.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="sec-current-password"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Current password
            </label>
            <input
              id="sec-current-password"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="sec-new-password"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              New password
            </label>
            <input
              id="sec-new-password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 12 characters"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="sec-confirm-password"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Confirm new password
            </label>
            <input
              id="sec-confirm-password"
              type="password"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              value={newPasswordConfirmation}
              onChange={(e) => setNewPasswordConfirmation(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={changingPassword}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
          >
            {changingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Update password</span>
          </button>
        </form>
      </section>
    </div>
  );
}
