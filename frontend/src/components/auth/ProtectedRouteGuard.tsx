'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert, ArrowLeft, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  canAccessRoute,
  getDefaultLandingRoute,
  sanitizeReturnUrl,
} from '@/lib/authNavigation';

export function ProtectedRouteGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    user,
    roleAssignments,
    effectiveGrants,
    isLoading,
    isAuthenticated,
    mfaEnrollmentRequired,
    sessionExpired,
    logout,
  } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (isLoading || isAuthenticated) {
      return;
    }

    if (mfaEnrollmentRequired) {
      router.replace('/mfa-setup');
      return;
    }

    const safeReturn = sanitizeReturnUrl(pathname);
    const params = new URLSearchParams();
    if (safeReturn) {
      params.set('returnUrl', safeReturn);
    }
    if (sessionExpired) {
      params.set('reason', 'expired');
    }
    const qs = params.toString();
    router.replace(qs ? `/login?${qs}` : '/login');
  }, [isLoading, isAuthenticated, mfaEnrollmentRequired, sessionExpired, pathname, router]);

  // Gracefully redirect unauthorized direct route navigation to the role's permitted workspace
  useEffect(() => {
    if (isLoading || !isAuthenticated || !effectiveGrants || !user) {
      return;
    }
    if (!canAccessRoute(pathname, effectiveGrants, user.primaryRole)) {
      const landingRoute = getDefaultLandingRoute({
        primaryRole: user.primaryRole,
        roleAssignments,
        effectiveGrants,
      });
      router.replace(landingRoute);
    }
  }, [
    isLoading,
    isAuthenticated,
    effectiveGrants,
    user,
    roleAssignments,
    pathname,
    router,
  ]);

  if (isLoading) {
    return (
      <div
        className="min-h-screen bg-surface-light flex flex-col items-center justify-center p-6"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-3 text-navy-900 bg-white border border-surface-border rounded-xl px-5 py-4 shadow-sm">
          <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
          <span className="text-sm font-medium">Verifying authenticated session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user || !effectiveGrants) {
    return (
      <div
        className="min-h-screen bg-surface-light flex flex-col items-center justify-center p-6"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-3 text-slate-600 text-sm">
          <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
          <span>Redirecting to sign in...</span>
        </div>
      </div>
    );
  }

  if (!canAccessRoute(pathname, effectiveGrants, user.primaryRole)) {
    const landingRoute = getDefaultLandingRoute({
      primaryRole: user.primaryRole,
      roleAssignments,
      effectiveGrants,
    });

    return (
      <div className="min-h-screen bg-surface-light flex items-center justify-center p-6">
        <div
          className="max-w-md w-full bg-white border border-surface-border rounded-2xl p-6 shadow-sm text-center space-y-4"
          role="alert"
        >
          <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6 text-rose-600" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-navy-900">Access Restricted</h1>
            <p className="text-sm text-slate-600">
              Your active role permissions do not authorize access to{' '}
              <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                {pathname}
              </span>
              .
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
            {landingRoute !== pathname ? (
              <Link
                href={landingRoute}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Return to Permitted Workspace
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => router.back()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Go Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void logout().then(() => router.replace('/login'));
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
