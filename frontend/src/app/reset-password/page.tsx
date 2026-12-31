'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const { resetPassword } = useAuth();
  const token = searchParams.get('token')?.trim() ?? '';

  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const [tokenInvalidOrExpired, setTokenInvalidOrExpired] = useState(false);

  const lengthValid = newPassword.length >= 12 && newPassword.length <= 128;
  const matches =
    newPasswordConfirmation.length > 0 && newPassword === newPasswordConfirmation;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!token || isSubmitting) return;

    setErrorMessage(null);
    setFieldErrors([]);

    if (newPassword.length < 12) {
      setErrorMessage('New password must be at least 12 characters long.');
      return;
    }
    if (newPassword !== newPasswordConfirmation) {
      setErrorMessage('Password confirmation does not match.');
      return;
    }

    setIsSubmitting(true);
    const result = await resetPassword({
      token,
      newPassword,
      newPasswordConfirmation,
    });
    setIsSubmitting(false);

    if (result.ok) {
      setResetDone(true);
      return;
    }

    const code = result.error?.code;
    if (
      code === 'AUTH_RESET_TOKEN_INVALID' ||
      code === 'AUTH_RESET_TOKEN_EXPIRED' ||
      code === 'AUTH_RESET_TOKEN_USED'
    ) {
      setTokenInvalidOrExpired(true);
    }

    setErrorMessage(result.error?.message ?? 'Unable to reset password.');
    if (result.error?.fieldErrors?.length) {
      setFieldErrors(result.error.fieldErrors.map((f) => f.message));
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
          {!token ? (
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-5 text-red-600">
                <XCircle className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">Missing reset token</h1>
              <p className="mt-2 text-sm text-slate-600">
                This password reset link is incomplete. Request a new link to reset your password.
              </p>
              <Link
                href="/forgot-password"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                Request a new reset link
              </Link>
            </div>
          ) : resetDone ? (
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-5 text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-slate-900">Password updated</h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Your password has been reset and all prior active sessions have been signed out for
                security. Sign in with your new password.
              </p>
              <Link
                href="/login"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700"
              >
                <span>Continue to sign in</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto mb-5 text-blue-600">
                <KeyRound className="w-6 h-6" />
              </div>

              <h1 className="text-center text-xl font-bold tracking-tight text-slate-900">
                Choose a new password
              </h1>
              <p className="mt-2 text-center text-sm text-slate-600">
                Resetting your password will sign out all active sessions on other devices.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                    <div>
                      <p className="font-semibold">{errorMessage}</p>
                      {fieldErrors.length > 0 && (
                        <ul className="mt-1 list-disc list-inside space-y-0.5 text-red-700">
                          {fieldErrors.map((msg, idx) => (
                            <li key={idx}>{msg}</li>
                          ))}
                        </ul>
                      )}
                      {tokenInvalidOrExpired && (
                        <Link
                          href="/forgot-password"
                          className="mt-2 inline-block font-semibold text-blue-700 underline underline-offset-2"
                        >
                          Request a new password reset link
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="reset-new-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    New password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-new-password"
                      name="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 12 characters"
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
                  <p
                    className={`mt-1.5 text-[11px] ${
                      lengthValid ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    Use 12–128 characters. Must differ from your previous password.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="reset-confirm-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Confirm new password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reset-confirm-password"
                      name="newPasswordConfirmation"
                      type={showConfirm ? 'text' : 'password'}
                      required
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      value={newPasswordConfirmation}
                      onChange={(e) => setNewPasswordConfirmation(e.target.value)}
                      placeholder="Re-enter your new password"
                      className="w-full pl-9 pr-10 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {newPasswordConfirmation.length > 0 && (
                    <p
                      className={`mt-1.5 text-[11px] font-medium ${
                        matches ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {matches ? 'Passwords match.' : 'Passwords do not match.'}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
                >
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Reset password</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
