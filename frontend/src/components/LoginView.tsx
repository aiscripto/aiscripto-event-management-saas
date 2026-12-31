'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

type AuthMode = 'login' | 'register';

function getPathMode(fallback: AuthMode): AuthMode {
  if (typeof window === 'undefined') return fallback;
  return window.location.pathname === '/register' ? 'register' : fallback;
}

export function LoginView({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const router = useRouter();
  const {
    login,
    verifyMfaLogin,
    mfaChallenge,
    clearMfaChallenge,
    register,
    resendVerificationEmail,
    error,
    isSubmitting,
    databaseConfigured,
    clearError,
  } = useAuth();
  const isDbMissing = databaseConfigured === false;
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaMethod, setMfaMethod] = useState<'totp' | 'recovery_code'>('totp');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [resendState, setResendState] = useState<{
    sending: boolean;
    message: string | null;
    error: string | null;
  }>({ sending: false, message: null, error: null });

  useEffect(() => {
    setMode(getPathMode(initialMode));
    const onPopState = () => {
      setMode(getPathMode(initialMode));
      clearError();
      setClientError(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [clearError, initialMode]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    clearError();
    setClientError(null);
    setResendState({ sending: false, message: null, error: null });
    window.history.pushState({}, '', nextMode === 'register' ? '/register' : '/login');
  };

  const isEmailNotVerifiedError = error?.code === 'AUTH_EMAIL_NOT_VERIFIED';
  const passwordMeetsLength = password.length >= 12 && password.length <= 128;
  const passwordsMatch =
    passwordConfirmation.length > 0 && password === passwordConfirmation;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isDbMissing) return;
    setClientError(null);
    setResendState({ sending: false, message: null, error: null });

    if (mode === 'login') {
      await login(email, password);
      return;
    }

    if (password.length < 12) {
      setClientError('Password must be at least 12 characters long.');
      return;
    }
    if (password !== passwordConfirmation) {
      setClientError('Password confirmation does not match.');
      return;
    }
    if (!acceptedTerms) {
      setClientError('You must accept the Terms of Service and Privacy Policy to continue.');
      return;
    }

    const result = await register({
      fullName: fullName.trim(),
      email: email.trim(),
      password,
      passwordConfirmation,
      acceptedTerms,
    });

    if (result.ok && result.requiresEmailVerification) {
      const targetEmail = result.email ?? email.trim().toLowerCase();
      const sentParam = result.verificationEmailSent === false ? '&sent=0' : '';
      router.push(`/verify-email/pending?email=${encodeURIComponent(targetEmail)}${sentParam}`);
    }
  };

  const handleInlineResend = async () => {
    if (!email.trim() || resendState.sending) return;
    setResendState({ sending: true, message: null, error: null });
    const outcome = await resendVerificationEmail(email.trim());
    if (outcome.ok) {
      setResendState({
        sending: false,
        message:
          outcome.message ??
          'If an unverified account exists for this email address, a new verification email has been sent.',
        error: null,
      });
    } else {
      setResendState({
        sending: false,
        message: null,
        error: outcome.error?.message ?? 'Unable to resend verification email right now.',
      });
    }
  };

  if (mfaChallenge) {
    const handleMfaSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!mfaCode.trim() || isSubmitting) return;
      const ok = await verifyMfaLogin(mfaCode.trim(), mfaMethod);
      if (ok) {
        setMfaCode('');
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md">
          <div className="flex items-center justify-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span
              className="text-xl font-bold tracking-tight text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              EventFlow OS
            </span>
          </div>

          <div className="bg-white py-8 px-6 sm:px-8 border border-slate-200 rounded-xl shadow-xs">
            <h1 className="text-center text-xl font-bold tracking-tight text-slate-900">
              Two-factor authentication
            </h1>
            <p className="mt-2 text-center text-sm text-slate-600">
              {mfaMethod === 'totp'
                ? `Enter the 6-digit code from your authenticator app for ${mfaChallenge.email}.`
                : `Enter one of your single-use backup recovery codes for ${mfaChallenge.email}.`}
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <span>{error.message}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleMfaSubmit(e)} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="mfa-verify-code"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  {mfaMethod === 'totp' ? '6-digit authenticator code' : 'Backup recovery code'}
                </label>
                <input
                  id="mfa-verify-code"
                  name="code"
                  type="text"
                  inputMode={mfaMethod === 'totp' ? 'numeric' : 'text'}
                  autoComplete="one-time-code"
                  required
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder={mfaMethod === 'totp' ? '123456' : 'XXXX-XXXX'}
                  className="w-full px-3 py-2.5 text-sm font-mono tracking-widest text-center text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !mfaCode.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Verify and sign in</span>
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMfaMethod((prev) => (prev === 'totp' ? 'recovery_code' : 'totp'));
                  setMfaCode('');
                  clearError();
                }}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
              >
                {mfaMethod === 'totp'
                  ? 'Use a backup recovery code instead'
                  : 'Use authenticator app code instead'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMfaCode('');
                  clearMfaChallenge();
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel and sign in with another account
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <span
            className="text-xl font-bold tracking-tight text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            EventFlow OS
          </span>
        </div>

        <h1 className="text-center text-2xl font-bold tracking-tight text-slate-900">
          {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
        </h1>
        <p className="mt-2 text-center text-sm text-slate-600">
          {mode === 'login'
            ? 'Enterprise event operations, forms, and workflow automation.'
            : 'Start managing events, forms, and team workflows securely.'}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 sm:px-8 border border-slate-200 rounded-xl shadow-xs">
          {/* Mode Toggle */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="grid grid-cols-2 p-1 mb-6 bg-slate-100 rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create account
            </button>
          </div>

          {isDbMissing && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold">PostgreSQL database not connected yet</p>
                  <p className="mt-1 text-amber-800">
                    Configure <code className="font-mono">DATABASE_URL</code>, apply the database
                    migrations, and restart the backend before signing in or creating an account.
                  </p>
                </div>
              </div>
            </div>
          )}

          {isEmailNotVerifiedError && (
            <div
              role="alert"
              className="mb-5 p-4 rounded-lg bg-amber-50 border border-amber-200 text-amber-950"
            >
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                <div className="text-xs leading-relaxed flex-1">
                  <p className="font-semibold">Email verification required</p>
                  <p className="mt-1 text-amber-900">
                    Please verify your email address before signing in. Check your inbox for the
                    verification link or request a new one below.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void handleInlineResend()}
                      disabled={resendState.sending}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                    >
                      {resendState.sending ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      Resend verification email
                    </button>
                    <Link
                      href={`/verify-email/pending?email=${encodeURIComponent(email.trim())}`}
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2"
                    >
                      Open verification status
                    </Link>
                  </div>
                  {resendState.message && (
                    <p role="status" className="mt-2 text-emerald-700 font-medium">
                      {resendState.message}
                    </p>
                  )}
                  {resendState.error && (
                    <p role="alert" className="mt-2 text-red-700 font-medium">
                      {resendState.error}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {(clientError || (error && !isEmailNotVerifiedError)) && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold">{clientError ?? error?.message}</p>
                  {!clientError && error?.fieldErrors && error.fieldErrors.length > 0 && (
                    <ul className="mt-1.5 list-disc list-inside space-y-0.5 text-red-700">
                      {error.fieldErrors.map((fe, idx) => (
                        <li key={`${fe.field}-${fe.rule}-${idx}`}>{fe.message}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Full name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-full-name"
                    name="fullName"
                    type="text"
                    required
                    minLength={2}
                    maxLength={160}
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maya Chen"
                    className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Work email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full pl-9 pr-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                {mode === 'login' && (
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 12 : 1}
                  maxLength={128}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  aria-describedby={mode === 'register' ? 'password-policy-hint' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'At least 12 characters' : 'Enter your password'}
                  className="w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {mode === 'register' && (
                <div id="password-policy-hint" className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      passwordMeetsLength ? 'text-emerald-600' : 'text-slate-300'
                    }`}
                  />
                  <span className={passwordMeetsLength ? 'text-emerald-700' : 'text-slate-500'}>
                    12–128 characters. Avoid common words, sequences, or your email name.
                  </span>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-password-confirm"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password-confirm"
                      name="passwordConfirmation"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      aria-invalid={
                        passwordConfirmation.length > 0 && !passwordsMatch ? true : undefined
                      }
                      value={passwordConfirmation}
                      onChange={(e) => setPasswordConfirmation(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Hide confirmation password' : 'Show confirmation password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {passwordConfirmation.length > 0 && (
                    <p
                      className={`mt-1.5 text-[11px] font-medium ${
                        passwordsMatch ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {passwordsMatch ? 'Passwords match.' : 'Passwords do not match.'}
                    </p>
                  )}
                </div>

                <div className="pt-1">
                  <label className="flex items-start gap-2.5 cursor-pointer select-none">
                    <input
                      id="auth-accept-terms"
                      name="acceptedTerms"
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs leading-relaxed text-slate-600">
                      I agree to the{' '}
                      <span className="font-medium text-slate-900">Terms of Service</span> and{' '}
                      <span className="font-medium text-slate-900">Privacy Policy</span>.
                    </span>
                  </label>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isDbMissing}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-5 pt-4 border-t border-slate-100 text-center">
              <Link
                href="/verify-email/pending"
                className="text-xs font-medium text-slate-600 hover:text-blue-600 transition-colors"
              >
                Need to resend your email verification link?
              </Link>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Sessions are secured with short-lived in-memory tokens and encrypted HttpOnly cookies.
        </p>
      </div>
    </div>
  );
}
