'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { ApiClientError, apiRequest, fetchCsrfToken } from '@/lib/apiClient';
import { AuthMeResponse, useAuth } from '@/context/AuthContext';
import { getDefaultLandingRoute } from '@/lib/authNavigation';

function SetupAccountContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { establishSession } = useAuth();

  // Capture the token imperatively from window.location.search at the very first
  // render, before any replaceState call can remove it.  A ref is used so that
  // React Strict-Mode's double-invocation of effects does NOT lose the value
  // that was already captured on the first run.
  const capturedTokenRef = useRef<string>('');

  const [setupToken, setSetupToken] = useState<string>('');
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
    // On the very first run: read token directly from the live URL so we get it
    // before replaceState strips it.  On the second run (Strict-Mode re-mount)
    // the ref already holds the value captured during the first run.
    if (!capturedTokenRef.current && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      capturedTokenRef.current = params.get('token')?.trim() ?? '';
    }

    // Also fall back to searchParams snapshot for environments where
    // window.location is not yet updated (e.g. SSR hydration edge cases).
    const rawToken =
      capturedTokenRef.current || searchParams.get('token')?.trim() || '';

    if (!rawToken) {
      setTokenState('invalid');
      setTokenError('No account setup token was provided.');
      return;
    }

    setSetupToken(rawToken);
    // Remove sensitive setup token from browser URL/history immediately
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '/setup-account');
    }

    const controller = new AbortController();
    (async () => {
      try {
        await fetchCsrfToken(controller.signal);
        await apiRequest<{ valid: boolean }>('/auth/setup-account/validate', {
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
              : 'Setup link is invalid, expired, or already used.'
          );
        }
      }
    })();

    return () => controller.abort();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount — token is read imperatively, not from deps

  const policyChecks = [
    { label: 'At least 10 characters', ok: newPassword.length >= 10 },
    { label: 'One uppercase & one lowercase letter', ok: /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) },
    { label: 'One number', ok: /\d/.test(newPassword) },
    { label: 'One special character', ok: /[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(newPassword) },
    { label: 'Passwords match', ok: newPassword.length > 0 && newPassword === confirmPassword },
  ];

  const allChecksPass = policyChecks.every((c) => c.ok);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!allChecksPass) {
      setSubmitError('Please satisfy all password requirements before activating.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest<
        { activated: boolean } & Partial<AuthMeResponse>
      >('/auth/setup-account', {
        method: 'POST',
        body: { token: setupToken, newPassword },
        skipUnauthorizedHook: true,
      });

      // Automatic sign-in: the activation endpoint returns the activated
      // user's own session and role data. Route to THEIR authorized
      // dashboard — never to a hardcoded admin route.
      if (data.user && data.session && data.roleAssignments && data.effectiveGrants) {
        const authData: AuthMeResponse = {
          user: data.user,
          roleAssignments: data.roleAssignments,
          effectiveGrants: data.effectiveGrants,
          session: data.session,
          mfaEnrollmentRequired: data.mfaEnrollmentRequired,
        };
        establishSession(authData);
        if (data.mfaEnrollmentRequired || data.session.assuranceLevel === 'MFA_ENROLLMENT_ONLY') {
          router.replace('/mfa-setup');
        } else {
          router.replace(
            getDefaultLandingRoute({
              primaryRole: data.user.primaryRole,
              roleAssignments: data.roleAssignments,
              effectiveGrants: data.effectiveGrants,
            })
          );
        }
        return;
      }

      // Fallback: activation succeeded but no session was issued.
      router.replace('/login?activated=1');
    } catch (err) {
      setSubmitError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to activate account. Please request a new setup link.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Activate Your Account"
      subtitle="Set your initial password to complete onboarding"
    >
      {tokenState === 'validating' && (
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-600" role="status">
          <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
          <span>Validating setup link...</span>
        </div>
      )}

      {tokenState === 'invalid' && (
        <div className="space-y-4 text-center" role="alert">
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 text-left">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{tokenError}</span>
          </div>
          <Link
            href="/login"
            className="inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Return to Sign In
          </Link>
        </div>
      )}

      {tokenState === 'valid' && (
        <form onSubmit={handleActivate} className="space-y-4">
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
            <label htmlFor="setup-password" className="block text-xs font-semibold text-navy-900 mb-1.5">
              New Password
            </label>
            <div className="relative">
              <input
                id="setup-password"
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
            <label htmlFor="setup-confirm" className="block text-xs font-semibold text-navy-900 mb-1.5">
              Confirm Password
            </label>
            <input
              id="setup-confirm"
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
                <span>Activating...</span>
              </>
            ) : (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Activate Account</span>
              </>
            )}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}

export default function SetupAccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-navy-950 flex items-center justify-center text-white text-sm">
          Loading account setup...
        </div>
      }
    >
      <SetupAccountContent />
    </Suspense>
  );
}
