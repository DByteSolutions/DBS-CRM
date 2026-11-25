'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { ApiClientError, apiRequest } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';
import { getDefaultLandingRoute } from '@/lib/authNavigation';

interface EnrollmentData {
  secretBase32: string;
  otpauthUri: string;
  backupCodes: string[];
}

export default function MfaSetupPage() {
  const router = useRouter();
  const { refreshSession, logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [enrollment, setEnrollment] = useState<EnrollmentData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verified, setVerified] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        // Do NOT call fetchCsrfToken() here — the login response already set the
        // session-bound dbs_csrf cookie.  Calling fetchCsrfToken() would generate
        // a new anonymous token and overwrite the cookie, causing a CSRF mismatch
        // because the authenticated session's csrfTokenHash would no longer match.
        // resolveCsrfTokenForMutation() inside apiRequest reads the cookie directly.
        const data = await apiRequest<EnrollmentData>('/auth/mfa/enroll', {
          method: 'POST',
          signal: controller.signal,
          skipUnauthorizedHook: true,
        });
        if (!controller.signal.aborted) {
          setEnrollment(data);
          try {
            const url = await QRCode.toDataURL(data.otpauthUri, {
              width: 192,
              margin: 2,
              errorCorrectionLevel: 'M',
            });
            if (!controller.signal.aborted) {
              setQrDataUrl(url);
            }
          } catch {
            // Manual key remains available if QR generation fails
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err instanceof ApiClientError && err.status === 401) {
            router.replace('/login?reason=expired');
            return;
          }
          setError(
            err instanceof ApiClientError
              ? err.message
              : 'Unable to initialize MFA enrollment.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [router]);

  const handleCopyKey = async () => {
    if (!enrollment) return;
    await navigator.clipboard.writeText(enrollment.secretBase32);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleCopyCodes = async () => {
    if (!enrollment) return;
    await navigator.clipboard.writeText(enrollment.backupCodes.join('\n'));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  const handleDownloadCodes = () => {
    if (!enrollment) return;
    const blob = new Blob(
      [
        'Dream Byte Solutions CRM — Single-Use MFA Recovery Codes\n',
        'Store these securely. Each code can only be used once.\n\n',
        enrollment.backupCodes.join('\n'),
        '\n',
      ],
      { type: 'text/plain;charset=utf-8' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dreambyte-crm-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const normalized = totpCode.trim();
    if (!/^\d{6}$/.test(normalized)) {
      setError('Please enter a valid 6-digit authenticator code.');
      return;
    }

    setVerifying(true);
    try {
      await apiRequest<{ mfaEnabled: boolean; assuranceLevel: string }>(
        '/auth/mfa/verify-enrollment',
        {
          method: 'POST',
          body: { totpCode: normalized },
          skipUnauthorizedHook: true,
        }
      );
      setVerified(true);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Authenticator code verification failed.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleContinue = async () => {
    const me = await refreshSession();
    if (me) {
      const dest = getDefaultLandingRoute({
        primaryRole: me.user.primaryRole,
        roleAssignments: me.roleAssignments,
        effectiveGrants: me.effectiveGrants,
      });
      router.replace(dest);
    } else {
      router.replace('/login');
    }
  };

  return (
    <AuthLayout
      title="Set Up Two-Factor Authentication"
      subtitle="Privileged CRM accounts require authenticator verification"
    >
      {loading && (
        <div
          className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600"
          role="status"
        >
          <Loader2 className="w-4 h-4 text-indigo-600 animate-spin" />
          <span>Generating encrypted MFA secret...</span>
        </div>
      )}

      {!loading && error && !enrollment && (
        <div className="space-y-4">
          <div
            className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
            className="w-full py-2 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 hover:bg-slate-50"
          >
            Return to Sign In
          </button>
        </div>
      )}

      {!loading && enrollment && !verified && (
        <form onSubmit={handleVerify} className="space-y-4">
          {error && (
            <div
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2"
              role="alert"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <p className="text-xs font-semibold text-navy-900">
              1. Scan this QR code with Google Authenticator or Microsoft Authenticator:
            </p>
            {qrDataUrl && (
              <div className="flex justify-center py-1">
                <img
                  src={qrDataUrl}
                  alt="Two-factor authentication QR code"
                  className="w-44 h-44 rounded-lg border border-slate-200 bg-white p-1.5 shadow-sm"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-slate-600">
                Can&apos;t scan? Enter this setup key manually:
              </p>
              <div className="flex items-center justify-between gap-2 bg-white border border-slate-300 rounded-lg px-3 py-2">
                <code className="text-xs font-mono text-indigo-700 break-all select-all">
                  {enrollment.secretBase32}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyKey()}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-slate-600 hover:bg-slate-100 flex-shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="mfa-verify-code"
              className="block text-xs font-semibold text-navy-900 mb-1.5"
            >
              2. Enter the 6-digit code from your authenticator app
            </label>
            <input
              id="mfa-verify-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="123456"
              className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest rounded-lg border border-slate-300 text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {verifying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verifying...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Verify &amp; Enable MFA</span>
              </>
            )}
          </button>
        </form>
      )}

      {!loading && enrollment && verified && (
        <div className="space-y-4">
          <div
            className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              Two-factor authentication is now enabled. Save these 8 single-use recovery
              codes — they will not be shown again.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-navy-900">
            {enrollment.backupCodes.map((code) => (
              <div
                key={code}
                className="px-2.5 py-1.5 rounded bg-white border border-slate-200 text-center"
              >
                {code}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void handleCopyCodes()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 hover:bg-slate-50"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedCodes ? 'Copied!' : 'Copy Codes'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCodes}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-navy-900 hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .txt</span>
            </button>
          </div>

          <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={savedConfirmed}
              onChange={(e) => setSavedConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>I have securely saved my single-use recovery codes.</span>
          </label>

          <button
            type="button"
            disabled={!savedConfirmed}
            onClick={() => void handleContinue()}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <KeyRound className="w-4 h-4" />
            <span>Continue to CRM</span>
          </button>
        </div>
      )}
    </AuthLayout>
  );
}
