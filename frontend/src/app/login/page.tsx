'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Eye, EyeOff, Loader2, AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/apiClient';
import { getDefaultLandingRoute, sanitizeReturnUrl } from '@/lib/authNavigation';

function LoginFormContent() {
  const { user, roleAssignments, effectiveGrants, isLoading, isAuthenticated, login } =
    useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const returnUrlParam = searchParams.get('returnUrl');
  const reasonParam = searchParams.get('reason');
  const activatedParam = searchParams.get('activated');
  const resetParam = searchParams.get('reset');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});

  useEffect(() => {
    if (isLoading || !isAuthenticated || !user || !effectiveGrants) {
      return;
    }

    const safeReturn = sanitizeReturnUrl(returnUrlParam);
    const destination =
      safeReturn ??
      getDefaultLandingRoute({
        primaryRole: user.primaryRole,
        roleAssignments,
        effectiveGrants,
      });
    router.replace(destination);
  }, [
    isLoading,
    isAuthenticated,
    user,
    roleAssignments,
    effectiveGrants,
    returnUrlParam,
    router,
  ]);

  const validateInputs = (): boolean => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Work email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid work email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!validateInputs()) {
      return;
    }

    setSubmitting(true);
    try {
      const trimmedMfa = totpCode.trim();
      const isSixDigitTotp = /^\d{6}$/.test(trimmedMfa);
      const authData = await login({
        email,
        password,
        rememberMe,
        ...(mfaRequired && trimmedMfa
          ? isSixDigitTotp
            ? { totpCode: trimmedMfa }
            : { backupCode: trimmedMfa }
          : {}),
      });
      if (
        authData.mfaEnrollmentRequired ||
        authData.session.assuranceLevel === 'MFA_ENROLLMENT_ONLY'
      ) {
        router.replace('/mfa-setup');
        return;
      }
      const safeReturn = sanitizeReturnUrl(returnUrlParam);
      const destination =
        safeReturn ??
        getDefaultLandingRoute({
          primaryRole: authData.user.primaryRole,
          roleAssignments: authData.roleAssignments,
          effectiveGrants: authData.effectiveGrants,
        });
      router.replace(destination);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'MFA_REQUIRED') {
          setMfaRequired(true);
          setErrorMessage(
            err.message ||
              'Enter your 6-digit authenticator code or recovery backup code to complete sign-in.'
          );
        } else if (err.code === 'ACCOUNT_LOCKED') {
          setErrorMessage(
            'Account temporarily locked due to repeated failed login attempts. Please wait 15 minutes or contact your administrator.'
          );
        } else if (err.code === 'RATE_LIMIT_EXCEEDED') {
          setErrorMessage(
            'Too many login attempts from your network. Please wait before trying again.'
          );
        } else {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to CRM"
      subtitle="Use your provisioned Dream Byte Solutions work account"
    >
      <div className="space-y-5">
        {reasonParam === 'expired' && !errorMessage && (
          <div
            className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs"
            role="status"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>Your session expired or was signed out. Please sign in again.</span>
          </div>
        )}

        {activatedParam === '1' && !errorMessage && (
          <div
            className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>Your account has been activated. Sign in with your new password.</span>
          </div>
        )}

        {resetParam === '1' && !errorMessage && (
          <div
            className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>Your password has been reset. Sign in with your new password.</span>
          </div>
        )}

        {errorMessage && (
          <div
            className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
            role="alert"
            aria-live="assertive"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-navy-900 mb-1.5"
            >
              Work Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
              placeholder="name@dreambytesolutions.com"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
            {fieldErrors.email && (
              <p id="login-email-error" className="mt-1 text-xs text-rose-600">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-navy-900"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 focus:outline-none focus:underline"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password ? 'login-password-error' : undefined
                }
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 pr-10 text-sm rounded-lg border border-slate-300 text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p id="login-password-error" className="mt-1 text-xs text-rose-600">
                {fieldErrors.password}
              </p>
            )}
          </div>

          {mfaRequired && (
            <div>
              <label
                htmlFor="login-mfa"
                className="block text-xs font-semibold text-navy-900 mb-1.5"
              >
                Authenticator Code (6 digits) or Backup Code
              </label>
              <input
                id="login-mfa"
                name="totpCode"
                type="text"
                autoComplete="one-time-code"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456 or A1B2C-3D4E5"
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-indigo-300 bg-indigo-50/30 text-navy-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          )}

          <div className="flex items-center justify-between">
            <label
              htmlFor="login-remember"
              className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none"
            >
              <input
                id="login-remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Keep me signed in (standard roles only)</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>Sign In</span>
              </>
            )}
          </button>
        </form>

        <p className="text-[11px] text-center text-slate-500 pt-2 border-t border-slate-100">
          Accounts are provisioned by Dream Byte Solutions administrators. Public
          self-registration is disabled.
        </p>
      </div>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-navy-950 flex items-center justify-center text-white text-sm">
          Loading sign-in...
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
