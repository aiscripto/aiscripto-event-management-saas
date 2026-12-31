'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useAuth, type AuthApiError } from '@/auth/AuthContext';

type VerificationState =
  | { status: 'verifying' }
  | { status: 'success'; email: string; emailVerifiedAt: string }
  | {
      status: 'failure';
      reason: 'missing' | 'invalid' | 'expired' | 'already_used' | 'already_verified' | 'suspended' | 'error';
      message: string;
      alreadyVerified: boolean;
    };

function classifyFailure(error?: AuthApiError): VerificationState {
  const code = error?.code ?? 'AUTH_ERROR';
  const metaReason = typeof error?.meta?.reason === 'string' ? error.meta.reason : undefined;
  const alreadyVerified = error?.meta?.alreadyVerified === true;

  if (code === 'AUTH_VERIFICATION_TOKEN_EXPIRED' || metaReason === 'expired') {
    return {
      status: 'failure',
      reason: 'expired',
      message:
        error?.message ??
        'This verification link has expired. Request a new verification email below.',
      alreadyVerified: false,
    };
  }

  if (code === 'AUTH_VERIFICATION_TOKEN_USED' || metaReason === 'already_used' || metaReason === 'already_verified') {
    return {
      status: 'failure',
      reason: alreadyVerified ? 'already_verified' : 'already_used',
      message:
        error?.message ??
        (alreadyVerified
          ? 'Your email address is already verified. You can sign in now.'
          : 'This verification link has already been used or superseded.'),
      alreadyVerified,
    };
  }

  if (code === 'TENANT_SUSPENDED') {
    return {
      status: 'failure',
      reason: 'suspended',
      message:
        error?.message ??
        'This account is currently suspended or deactivated. Contact your administrator.',
      alreadyVerified: false,
    };
  }

  if (code === 'AUTH_VERIFICATION_TOKEN_INVALID' || metaReason === 'invalid') {
    return {
      status: 'failure',
      reason: 'invalid',
      message:
        error?.message ??
        'This verification link is invalid or malformed. Request a new verification email below.',
      alreadyVerified: false,
    };
  }

  return {
    status: 'failure',
    reason: 'error',
    message: error?.message ?? 'Unable to verify your email address right now. Please try again.',
    alreadyVerified: false,
  };
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { verifyEmail, resendVerificationEmail } = useAuth();
  const token = searchParams.get('token')?.trim() ?? '';

  const [state, setState] = useState<VerificationState>(
    token
      ? { status: 'verifying' }
      : {
          status: 'failure',
          reason: 'missing',
          message: 'No verification token was found in this link.',
          alreadyVerified: false,
        }
  );

  // Guard against React StrictMode double-mount so a single-use token is never consumed twice
  const attemptedTokenRef = useRef<string | null>(null);

  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    if (attemptedTokenRef.current === token) return;
    attemptedTokenRef.current = token;

    let active = true;
    void (async () => {
      const outcome = await verifyEmail(token);
      if (!active) return;

      if (outcome.ok && outcome.email && outcome.emailVerifiedAt) {
        setState({
          status: 'success',
          email: outcome.email,
          emailVerifiedAt: outcome.emailVerifiedAt,
        });
      } else {
        setState(classifyFailure(outcome.error));
      }
    })();

    return () => {
      active = false;
    };
  }, [token, verifyEmail]);

  const handleResend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resendEmail.trim() || isResending) return;
    setIsResending(true);
    setResendSuccess(null);
    setResendError(null);

    const outcome = await resendVerificationEmail(resendEmail.trim());
    setIsResending(false);

    if (outcome.ok) {
      setResendSuccess(
        outcome.message ??
          'If an unverified account exists for this email address, a new verification email has been sent.'
      );
    } else {
      setResendError(outcome.error?.message ?? 'Unable to resend verification email.');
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
          {state.status === 'verifying' && (
            <div className="py-6 text-center space-y-3" role="status">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto" />
              <h1 className="text-lg font-bold text-slate-900">Verifying your email address</h1>
              <p className="text-sm text-slate-600">
                Validating your single-use verification link...
              </p>
            </div>
          )}

          {state.status === 'success' && (
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center mx-auto mb-5 text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Email verified successfully
              </h1>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                Your email address{' '}
                <span className="font-semibold text-slate-900">{state.email}</span> is now
                confirmed. You can sign in to access your workspace.
              </p>
              <Link
                href="/login"
                className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
              >
                <span>Continue to sign in</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}

          {state.status === 'failure' && (
            <div>
              <div
                className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-5 border ${
                  state.alreadyVerified
                    ? 'bg-blue-50 border-blue-200 text-blue-600'
                    : state.reason === 'expired'
                      ? 'bg-amber-50 border-amber-200 text-amber-600'
                      : 'bg-red-50 border-red-200 text-red-600'
                }`}
              >
                {state.alreadyVerified ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : state.reason === 'expired' ? (
                  <Clock className="w-6 h-6" />
                ) : (
                  <XCircle className="w-6 h-6" />
                )}
              </div>

              <h1 className="text-center text-xl font-bold tracking-tight text-slate-900">
                {state.alreadyVerified
                  ? 'Email already verified'
                  : state.reason === 'expired'
                    ? 'Verification link expired'
                    : state.reason === 'suspended'
                      ? 'Account unavailable'
                      : 'Verification failed'}
              </h1>

              <p role="alert" className="mt-2.5 text-center text-sm text-slate-600 leading-relaxed">
                {state.message}
              </p>

              {state.alreadyVerified ? (
                <Link
                  href="/login"
                  className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <span>Sign in to your account</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              ) : (
                <>
                  {state.reason !== 'suspended' && (
                    <form onSubmit={(e) => void handleResend(e)} className="mt-6 space-y-3">
                      <div>
                        <label
                          htmlFor="verify-resend-email"
                          className="block text-xs font-medium text-slate-700 mb-1.5"
                        >
                          Request a fresh verification link
                        </label>
                        <input
                          id="verify-resend-email"
                          name="email"
                          type="email"
                          required
                          autoComplete="email"
                          value={resendEmail}
                          onChange={(e) => setResendEmail(e.target.value)}
                          placeholder="name@company.com"
                          className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                        />
                      </div>

                      {resendSuccess && (
                        <div
                          role="status"
                          className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
                          <span>{resendSuccess}</span>
                        </div>
                      )}

                      {resendError && (
                        <div
                          role="alert"
                          className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2"
                        >
                          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                          <span>{resendError}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isResending || !resendEmail.trim()}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {isResending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Resend verification email</span>
                      </button>
                    </form>
                  )}

                  <div className="mt-5 pt-4 border-t border-slate-100 text-center">
                    <Link
                      href="/login"
                      className="text-xs font-semibold text-slate-700 hover:text-blue-600 transition-colors"
                    >
                      Return to sign in
                    </Link>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
