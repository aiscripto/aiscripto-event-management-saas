'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';

const RESEND_COOLDOWN_SECONDS = 60;

function VerifyEmailPendingContent() {
  const searchParams = useSearchParams();
  const { pendingVerificationEmail, resendVerificationEmail } = useAuth();
  const queryEmail = searchParams.get('email') ?? '';
  const initialEmail = queryEmail || pendingVerificationEmail || '';
  const initialSendFailed = searchParams.get('sent') === '0';

  const [email, setEmail] = useState(initialEmail);
  const [cooldown, setCooldown] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleResend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || isSending || cooldown > 0) return;

    setIsSending(true);
    setStatusMessage(null);
    setErrorMessage(null);

    const result = await resendVerificationEmail(email.trim());
    setIsSending(false);

    if (result.ok) {
      setStatusMessage(
        result.message ??
          'If an unverified account exists for this email address, a new verification email has been sent.'
      );
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } else {
      setErrorMessage(
        result.error?.message ?? 'Unable to send verification email right now. Please try again.'
      );
      if (result.error?.retryAfterSeconds) {
        setCooldown(Math.min(result.error.retryAfterSeconds, 300));
      }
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
          <div className="w-12 h-12 rounded-full bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto mb-5 text-blue-600">
            <Mail className="w-6 h-6" />
          </div>

          <h1 className="text-center text-xl font-bold tracking-tight text-slate-900">
            Check your email to verify your account
          </h1>

          <p className="mt-2.5 text-center text-sm text-slate-600 leading-relaxed">
            {initialEmail ? (
              <>
                We sent a single-use verification link to{' '}
                <span className="font-semibold text-slate-900">{initialEmail}</span>. Open the link
                to activate sign-in.
              </>
            ) : (
              'Enter your email address below to request a new single-use verification link.'
            )}
          </p>

          {initialSendFailed && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
              <span>
                Your account was created, but we could not confirm immediate email delivery. Use the
                button below to resend your verification email.
              </span>
            </div>
          )}

          <div className="mt-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>Verification links expire after 24 hours and can only be used once.</span>
            </div>
            <p className="pl-5 text-slate-500">
              Do not see it? Check your spam or junk folder, or resend a fresh link below.
            </p>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="mt-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs leading-relaxed flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleResend(e)} className="mt-6 space-y-3">
            <div>
              <label
                htmlFor="resend-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Account email address
              </label>
              <input
                id="resend-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="w-full px-3 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={isSending || cooldown > 0 || !email.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>
                {cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : 'Resend verification email'}
              </span>
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-blue-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VerifyEmailPendingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        </div>
      }
    >
      <VerifyEmailPendingContent />
    </Suspense>
  );
}
