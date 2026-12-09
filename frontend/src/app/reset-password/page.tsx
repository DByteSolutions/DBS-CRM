'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { ApiClientError, apiRequest, fetchCsrfToken } from '@/lib/apiClient';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const capturedTokenRef = useRef<string>('');

  const [resetToken, setResetToken] = useState<string>('');
  const [tokenState, setTokenState] = useState<'validating' | 'valid' | 'invalid'>(
    'validating'
  );
  const [tokenError, setTokenError] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!capturedTokenRef.current && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      capturedTokenRef.current = params.get('token')?.trim() ?? '';
    }

    const rawToken =
      capturedTokenRef.current || searchParams.get('token')?.trim() || '';

    if (!rawToken) {
      setTokenState('invalid');
      setTokenError('No password reset token was provided.');
      return;
    }

    setResetToken(rawToken);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/reset-password');
    }

    const controller = new AbortController();
    (async () => {
      try {
        await fetchCsrfToken(controller.signal);
        await apiRequest<{ valid: boolean }>('/auth/reset-password/validate', {
          method: 'POST',
          body: { token: rawToken },
          signal: controller.signal,
          skipUnauthorizedHook: true,
        });
        if (!controller.signal.aborted) {
          setTokenState('valid');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setTokenState('invalid');
          setTokenError(
            err instanceof ApiClientError
              ? err.message
              : 'Reset link is invalid, expired, or already used.'
          );
        }
      }
    })();

    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const policyChecks = [
    { label: 'At least 10 characters', ok: newPassword.length >= 10 },
    { label: 'One uppercase & one lowercase letter', ok: /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) },
    { label: 'One number', ok: /\d/.test(newPassword) },
    { label: 'One special character', ok: /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(newPassword) },
    { label: 'Passwords match', ok: newPassword.length > 0 && newPassword === confirmPassword },
  ];

  const allChecksPass = policyChecks.every((c) => c.ok);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!allChecksPass) {
      setSubmitError('Please satisfy all password requirements before resetting.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest<{ reset: boolean }>('/auth/reset-password', {
        method: 'POST',
        body: { token: resetToken, newPassword },
        skipUnauthorizedHook: true,
      });
      router.replace('/login?reset=1');
    } catch (err) {
      setSubmitError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to reset password. Please request a new reset link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset Your Password"
      subtitle="Set your new password to regain access"
    >
      {tokenState === 'validating' && (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600" role="status">
          <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
          <span>Validating reset link...</span>
        </div>
      )}

      {tokenState === 'invalid' && (
        <div className="space-y-4 text-center" role="alert">
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{tokenError}</span>
          </div>
          <Link
            href="/forgot-password"
            className="inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Request a new reset link
          </Link>
        </div>
      )}

      {tokenState === 'valid' && (
        <form onSubmit={handleReset} className="space-y-4">
          {submitError && (
            <div
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label htmlFor="reset-password" className="block text-xs font-semibold text-navy-900 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                id="reset-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="reset-confirm" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Confirm Password
            </label>
            <input
              id="reset-confirm"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <ul className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3">
            {policyChecks.map((check) => (
              <li
                key={check.label}
                className={`flex items-center gap-2 text-xs ${
                  check.ok ? 'text-emerald-700 font-medium' : 'text-slate-500'
                }`}
              >
                <CheckCircle2
                  className={`w-3.5 h-3.5 ${
                    check.ok ? 'text-emerald-600' : 'text-slate-300'
                  }`}
                />
                <span>{check.label}</span>
              </li>
            ))}
          </ul>

          <button
            type="submit"
            disabled={submitting || !allChecksPass}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Resetting...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Reset Password</span>
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-navy-950 flex items-center justify-center text-white text-sm">
          Loading password reset...
        </div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
