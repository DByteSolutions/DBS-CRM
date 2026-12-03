'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import {
  EmployeeAdminProfile,
  fetchEmployeeAdminProfile,
  resetEmployeePasswordAdmin,
  resolveAvatarSrc,
} from '@/lib/employeeAdminApi';

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[!@#$%^&*()_+\-=[\]{}|;:,.<>?]/.test(pw)) score += 1;
  if (score <= 2) return { score, label: 'Weak', color: 'bg-[#DC526A]' };
  if (score <= 4) return { score, label: 'Moderate', color: 'bg-[#D97706]' };
  return { score, label: 'Strong', color: 'bg-[#0CA58A]' };
}

export default function ResetEmployeePasswordPage() {
  const params = useParams();
  const router = useRouter();
  const employeeId = String(params?.id || '');

  const [profile, setProfile] = useState<EmployeeAdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [mode, setMode] = useState<'temporary_password' | 'reset_link'>('temporary_password');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [forceChangeOnNextLogin, setForceChangeOnNextLogin] = useState(true);
  const [notifyEmployee, setNotifyEmployee] = useState(true);
  const [revokeActiveSessions, setRevokeActiveSessions] = useState(true);

  const loadProfile = useCallback(async () => {
    if (!employeeId) return;
    try {
      setLoading(true);
      const data = await fetchEmployeeAdminProfile(employeeId);
      setProfile(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load employee details.');
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const strength = evaluatePasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (mode === 'temporary_password') {
      if (newPassword.length < 10) {
        setError('Password must be at least 10 characters long.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    try {
      setSubmitting(true);
      const res = await resetEmployeePasswordAdmin(employeeId, {
        mode,
        temporaryPassword: mode === 'temporary_password' ? newPassword : undefined,
        forceChangeOnNextLogin,
        notifyEmployee,
        revokeActiveSessions,
      });
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(
        mode === 'temporary_password'
          ? `Password updated for ${res.email}. Revoked ${res.revokedSessionCount} active session(s).`
          : `Password reset token issued for ${res.email} (expires ${new Date(
              res.expiresAt || ''
            ).toLocaleString()}). Revoked ${res.revokedSessionCount} active session(s).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !profile) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-64 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { employee, account } = profile;
  const avatarSrc = resolveAvatarSrc(employee.avatarUrl);

  return (
    <PageContainer>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 text-xs text-[#64718A] mb-1.5">
              <Link href="/admin/employees" className="hover:text-[#3546F3]">
                Employee Management
              </Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="font-semibold text-[#202844]">Reset Password</span>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href={`/admin/employees/${employee.id}`}
                className="w-9 h-9 rounded-xl border border-[#DCE3FA] bg-white flex items-center justify-center text-[#202844] hover:bg-[#F7F8FF]"
              >
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <div className="w-10 h-10 rounded-xl bg-[#EAF0FF] text-[#3546F3] flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-[#202844]">Reset Employee Password</h1>
                <p className="text-xs text-[#64718A]">
                  Set a new password or issue a secure reset token for the selected employee.
                </p>
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FFEAF0] border border-[#FBCFE8] text-xs text-[#DC526A] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}
        {successMsg && (
          <div className="p-3 rounded-xl bg-[#E5F8F3] border border-[#B6EDE1] text-xs text-[#0CA58A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" /> {successMsg}
          </div>
        )}

        {!account && (
          <div className="p-4 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] text-xs text-[#92400E] flex items-center justify-between gap-3">
            <span>
              This employee does not have a CRM login account yet. Provision an account first
              before resetting their password.
            </span>
            <Link
              href={`/admin/accounts?employeeId=${employee.id}`}
              className="px-3 py-1.5 rounded-xl bg-[#D97706] text-white font-semibold shrink-0"
            >
              Provision Account →
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left Form */}
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-2 bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-5"
          >
            {/* Employee Details */}
            <div className="p-4 rounded-2xl bg-[#F7F9FF] border border-[#E6E9F5] flex items-center gap-4">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={employee.fullName}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#E6E9F5]"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#3546F3] to-[#0CA58A] text-white flex items-center justify-center text-lg font-bold">
                  {employee.initials}
                </div>
              )}
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#202844]">{employee.fullName}</span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E5F8F3] text-[#0CA58A]">
                    {employee.employmentStatus}
                  </span>
                </div>
                <p className="text-[#64718A]">
                  {employee.employeeCode} · {employee.designation}
                </p>
                <div className="flex flex-wrap gap-4 text-[#64718A]">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#3546F3]" /> {employee.workEmail}
                  </span>
                  {employee.workPhone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#0CA58A]" /> {employee.workPhone}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Reset Mode */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('temporary_password')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  mode === 'temporary_password'
                    ? 'bg-[#3546F3] text-white'
                    : 'bg-[#F7F8FF] text-[#202844] border border-[#DCE3FA]'
                }`}
              >
                Set New Password
              </button>
              <button
                type="button"
                onClick={() => setMode('reset_link')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  mode === 'reset_link'
                    ? 'bg-[#3546F3] text-white'
                    : 'bg-[#F7F8FF] text-[#202844] border border-[#DCE3FA]'
                }`}
              >
                Issue Secure Reset Token
              </button>
            </div>

            {mode === 'temporary_password' && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                  <Lock className="w-4 h-4 text-[#3546F3]" />
                  <h3 className="text-sm font-bold text-[#202844]">Set New Password</h3>
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showNew ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter strong password (min 10 chars)"
                      className="w-full px-3 py-2.5 pr-10 rounded-xl border border-[#DCE3FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      className="absolute right-3 top-2.5 text-[#64718A] cursor-pointer"
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="mt-2 space-y-1">
                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map((idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 rounded-full ${
                            strength.score >= idx ? strength.color : 'bg-[#E6E9F5]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-[#64718A]">
                      Password Strength:{' '}
                      <span className="font-semibold text-[#202844]">{strength.label}</span>
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Confirm Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full px-3 py-2.5 pr-10 rounded-xl border border-[#DCE3FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3 top-2.5 text-[#64718A] cursor-pointer"
                    >
                      {showConfirm ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3 pt-2 text-xs">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={forceChangeOnNextLogin}
                  onChange={(e) => setForceChangeOnNextLogin(e.target.checked)}
                  className="mt-0.5 rounded border-[#DCE3FA]"
                />
                <span>
                  <span className="block font-semibold text-[#202844]">
                    Force password change on next login
                  </span>
                  <span className="text-[11px] text-[#64718A]">
                    The employee will be required to create a new password after logging in.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEmployee}
                  onChange={(e) => setNotifyEmployee(e.target.checked)}
                  className="mt-0.5 rounded border-[#DCE3FA]"
                />
                <span>
                  <span className="block font-semibold text-[#202844]">
                    Send reset notification to employee
                  </span>
                  <span className="text-[11px] text-[#64718A]">
                    Email an alert with password reset confirmation and login instructions.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={revokeActiveSessions}
                  onChange={(e) => setRevokeActiveSessions(e.target.checked)}
                  className="mt-0.5 rounded border-[#DCE3FA]"
                />
                <span>
                  <span className="block font-semibold text-[#202844]">
                    Revoke all active login sessions ({account?.activeSessionCount ?? 0} active)
                  </span>
                  <span className="text-[11px] text-[#64718A]">
                    Immediately logs the employee out of all existing devices.
                  </span>
                </span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.push(`/admin/employees/${employee.id}`)}
                className="px-4 py-2 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !account}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />{' '}
                {submitting ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>

          {/* Right Column */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <ShieldCheck className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">Password Guidelines</h3>
              </div>
              {[
                'At least 10 characters long',
                'Include uppercase (A - Z)',
                'Include lowercase (a - z)',
                'Include a number (0 - 9)',
                'Include a special character (e.g., !@#$%^&*)',
              ].map((rule) => (
                <div key={rule} className="flex items-center gap-2 text-[#202844]">
                  <CheckCircle2 className="w-4 h-4 text-[#0CA58A] shrink-0" />
                  <span>{rule}</span>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Info className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">What Happens Next?</h3>
              </div>
              <p className="text-[#64718A] leading-relaxed">
                1. Employee&apos;s password hash is updated immediately using Argon2id.
              </p>
              <p className="text-[#64718A] leading-relaxed">
                2. Active sessions are revoked and an audit event is recorded.
              </p>
              <p className="text-[#64718A] leading-relaxed">
                3. The employee can log in using the new credentials.
              </p>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
