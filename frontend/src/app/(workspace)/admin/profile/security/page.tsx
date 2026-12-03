'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  Phone,
  Shield,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { AdminProfileShell } from '@/components/modules/admin-profile/AdminProfileShell';
import {
  AdminProfileOverview,
  AdminSecurityOverview,
  changeAdminPassword,
  disableAdminMfa,
  enrollAdminMfa,
  fetchAdminProfileOverview,
  fetchAdminSecurityOverview,
  revokeAdminSession,
  updateAdminSecurityPreferences,
  verifyAdminMfa,
} from '@/lib/adminProfileApi';

export default function AdminSecurityPage() {
  const [overview, setOverview] = useState<AdminProfileOverview | null>(null);
  const [security, setSecurity] = useState<AdminSecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState({ cur: false, nw: false, cf: false });
  const [pwBusy, setPwBusy] = useState(false);

  // MFA enrollment/disable state
  const [enrollData, setEnrollData] = useState<{
    secretBase32: string;
    otpauthUri: string;
  } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const [disablePw, setDisablePw] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisableForm, setShowDisableForm] = useState(false);

  // Login security & recovery
  const [notifyNewLogins, setNotifyNewLogins] = useState(true);
  const [requireMfaAllLogins, setRequireMfaAllLogins] = useState(true);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ov, sec] = await Promise.all([
        fetchAdminProfileOverview(),
        fetchAdminSecurityOverview(),
      ]);
      setOverview(ov);
      setSecurity(sec);
      setNotifyNewLogins(sec.securityPreferences.notifyNewLogins);
      setRequireMfaAllLogins(sec.securityPreferences.requireMfaAllLogins);
      setRecoveryEmail(sec.recoveryOptions.recoveryEmail);
      setRecoveryPhone(sec.recoveryOptions.recoveryPhone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load security overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation password do not match.');
      return;
    }
    try {
      setPwBusy(true);
      const res = await changeAdminPassword({
        currentPassword,
        newPassword,
        confirmPassword,
        revokeOtherSessions: true,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccessMsg(
        `Password updated successfully. Revoked ${res.revokedOtherCount} other active session(s).`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setPwBusy(false);
    }
  };

  const handleStartEnroll = async () => {
    try {
      setError(null);
      const data = await enrollAdminMfa();
      setEnrollData(data);
      setBackupCodes(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start MFA enrollment.');
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      const res = await verifyAdminMfa(mfaCode.trim());
      setEnrollData(null);
      setMfaCode('');
      setBackupCodes(res.backupCodes);
      setSuccessMsg('Two-factor authentication is now enabled. Save your recovery codes.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid authenticator code.');
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setError(null);
      await disableAdminMfa({ currentPassword: disablePw, code: disableCode.trim() });
      setShowDisableForm(false);
      setDisablePw('');
      setDisableCode('');
      setSuccessMsg('Two-factor authentication has been disabled.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disable 2FA.');
    }
  };

  const handleSaveSecurityPrefs = async () => {
    try {
      setSavingPrefs(true);
      setError(null);
      setSuccessMsg(null);
      const updated = await updateAdminSecurityPreferences({
        notifyNewLogins,
        requireMfaAllLogins,
        recoveryEmail:
          recoveryEmail !== security?.recoveryOptions.recoveryEmail ? recoveryEmail : undefined,
        recoveryPhone:
          recoveryPhone !== security?.recoveryOptions.recoveryPhone ? recoveryPhone : undefined,
        currentPasswordForRecovery: recoveryPassword || undefined,
      });
      setSecurity(updated);
      setRecoveryPassword('');
      setSuccessMsg('Security preferences and recovery options saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save security preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      setError(null);
      await revokeAdminSession(sessionId);
      setSuccessMsg('Session revoked successfully.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke session.');
    }
  };

  if (loading || !overview || !security) {
    return (
      <PageContainer>
        <div className="p-8 bg-white rounded-2xl border border-[#E6E9F5] animate-pulse space-y-4">
          <div className="h-6 w-48 bg-[#EDF1FA] rounded" />
          <div className="h-72 bg-[#F5F7FD] rounded-xl" />
        </div>
      </PageContainer>
    );
  }

  const { profile, summary } = overview;

  return (
    <PageContainer>
      <AdminProfileShell
        activeTab="security"
        title="Admin Profile — Security"
        subtitle="Manage your account security, password, two-factor authentication, and active sessions."
        overview={overview}
        onOverviewChange={setOverview}
        rightBadgeMode="status"
      >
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

        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left 2 Columns */}
          <div className="xl:col-span-2 space-y-4">
            {/* Change Password */}
            <form
              onSubmit={handlePasswordChange}
              id="password"
              className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F3FA]">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Change Password</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Update your account password to keep it secure.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> Password meets policy
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Current Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPw.cur ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3 py-2 pr-9 rounded-xl border border-[#DCE3FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => ({ ...s, cur: !s.cur }))}
                      className="absolute right-2.5 top-2 text-[#64718A] cursor-pointer"
                    >
                      {showPw.cur ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPw.nw ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 pr-9 rounded-xl border border-[#DCE3FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => ({ ...s, nw: !s.nw }))}
                      className="absolute right-2.5 top-2 text-[#64718A] cursor-pointer"
                    >
                      {showPw.nw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Confirm New Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPw.cf ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 pr-9 rounded-xl border border-[#DCE3FA]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((s) => ({ ...s, cf: !s.cf }))}
                      className="absolute right-2.5 top-2 text-[#64718A] cursor-pointer"
                    >
                      {showPw.cf ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={pwBusy}
                  className="px-4 py-2 rounded-xl bg-[#3546F3] text-white text-xs font-semibold hover:opacity-95 disabled:opacity-60 cursor-pointer"
                >
                  {pwBusy ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>

            {/* Two-Factor Authentication */}
            <div
              id="mfa"
              className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#F1F3FA]">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">
                      Two-Factor Authentication (2FA)
                    </h3>
                    <p className="text-[11px] text-[#64718A]">{security.mfa.policyMessage}</p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                    security.mfa.enabled
                      ? 'bg-[#E5F8F3] text-[#0CA58A]'
                      : 'bg-[#FEF3C7] text-[#D97706]'
                  }`}
                >
                  {security.mfa.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-[#F2FBF8] border border-[#C6EFE3] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <p className="font-bold text-[#202844]">
                    {security.mfa.enabled
                      ? '2FA is enabled'
                      : '2FA is not currently configured'}
                  </p>
                  <p className="text-[11px] text-[#64718A]">
                    {security.mfa.enabled
                      ? 'Your account is protected with two-factor authentication using an authenticator app.'
                      : 'Protect your administrator account with an authenticator app.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!security.mfa.enabled ? (
                    <button
                      type="button"
                      onClick={handleStartEnroll}
                      className="px-3.5 py-2 rounded-xl bg-[#3546F3] text-white text-xs font-semibold cursor-pointer"
                    >
                      Enable 2FA
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleStartEnroll}
                        className="px-3 py-1.5 rounded-xl border border-[#DCE3FA] bg-white text-xs font-semibold text-[#202844] cursor-pointer"
                      >
                        Rotate Authenticator Key
                      </button>
                      {!security.mfa.mandatory && (
                        <button
                          type="button"
                          onClick={() => setShowDisableForm((v) => !v)}
                          className="px-3 py-1.5 rounded-xl border border-[#FBCFE8] bg-white text-xs font-semibold text-[#DC526A] cursor-pointer"
                        >
                          Disable 2FA
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {enrollData && (
                <form
                  onSubmit={handleVerifyEnroll}
                  className="p-4 rounded-xl bg-[#F7F9FF] border border-[#DCE3FA] space-y-3 text-xs"
                >
                  <p className="font-bold text-[#202844]">
                    Add this setup key to Google Authenticator / 1Password / Authy:
                  </p>
                  <code className="block p-2.5 rounded-lg bg-white border border-[#DCE3FA] font-mono text-xs select-all">
                    {enrollData.secretBase32}
                  </code>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      placeholder="Enter 6-digit code"
                      className="px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#0CA58A] text-white font-semibold cursor-pointer"
                    >
                      Verify & Activate 2FA
                    </button>
                  </div>
                </form>
              )}

              {backupCodes && (
                <div className="p-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] space-y-2 text-xs">
                  <p className="font-bold text-[#92400E]">
                    One-time Recovery Codes (store safely — shown once):
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                    {backupCodes.map((c) => (
                      <span key={c} className="px-2 py-1 rounded bg-white text-[#202844]">
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {showDisableForm && !security.mfa.mandatory && (
                <form
                  onSubmit={handleDisableMfa}
                  className="p-4 rounded-xl bg-[#FFF1F2] border border-[#FBCFE8] flex flex-wrap items-center gap-2 text-xs"
                >
                  <input
                    type="password"
                    required
                    value={disablePw}
                    onChange={(e) => setDisablePw(e.target.value)}
                    placeholder="Current password"
                    className="px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                  />
                  <input
                    type="text"
                    required
                    value={disableCode}
                    onChange={(e) => setDisableCode(e.target.value)}
                    placeholder="6-digit 2FA code"
                    className="px-3 py-2 rounded-xl border border-[#DCE3FA] bg-white"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#E11D48] text-white font-semibold cursor-pointer"
                  >
                    Confirm Disable
                  </button>
                </form>
              )}
            </div>

            {/* Login Security */}
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#F1F3FA]">
                <Shield className="w-4 h-4 text-[#3546F3]" />
                <div>
                  <h3 className="text-sm font-bold text-[#202844]">Login Security</h3>
                  <p className="text-[11px] text-[#64718A]">
                    Control login behavior and secure your account access.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <label className="flex items-start gap-3 p-3 rounded-xl bg-[#F8FAFF] border border-[#E6E9F5] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyNewLogins}
                    onChange={(e) => setNotifyNewLogins(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-bold text-[#202844]">Notify me of new logins</span>
                    <span className="text-[11px] text-[#64718A]">
                      Alert when your account is accessed from a new device or session.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-3 p-3 rounded-xl bg-[#F8FAFF] border border-[#E6E9F5] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={security.mfa.mandatory}
                    checked={requireMfaAllLogins}
                    onChange={(e) => setRequireMfaAllLogins(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    <span className="block font-bold text-[#202844]">Require 2FA for all logins</span>
                    <span className="text-[11px] text-[#64718A]">
                      {security.mfa.mandatory
                        ? 'Enforced by organization policy for your role.'
                        : 'Enforce two-factor authentication for every sign-in.'}
                    </span>
                  </span>
                </label>
              </div>
            </div>

            {/* Active Sessions & Recovery Options */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#F1F3FA]">
                  <h3 className="text-sm font-bold text-[#202844]">Active Sessions</h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[11px] font-semibold">
                    {security.activeSessions.length} Active
                  </span>
                </div>
                <div className="divide-y divide-[#F1F3FA] text-xs">
                  {security.activeSessions.slice(0, 4).map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#202844]">
                          {s.device} · {s.browser}
                        </p>
                        <p className="text-[11px] text-[#64718A]">
                          {s.ipAddress} ·{' '}
                          {s.lastActivityAt ? new Date(s.lastActivityAt).toLocaleString() : 'Active'}
                        </p>
                      </div>
                      {s.isCurrent ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[10px] font-semibold">
                          Current Session
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s.id)}
                          className="px-2.5 py-1 rounded-lg border border-[#FBCFE8] text-[#DC526A] text-[11px] font-semibold hover:bg-[#FFEAF0] cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <Link
                  href="/admin/profile/activity"
                  className="block text-xs font-semibold text-[#3546F3] hover:underline"
                >
                  View all sessions & login history →
                </Link>
              </div>

              <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
                <h3 className="text-sm font-bold text-[#202844] pb-2 border-b border-[#F1F3FA]">
                  Recovery Options
                </h3>
                <div>
                  <label className="flex items-center gap-1.5 font-semibold text-[#202844] mb-1">
                    <Mail className="w-3.5 h-3.5 text-[#3546F3]" /> Recovery Email
                  </label>
                  <input
                    type="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="recovery@dreambyte.com"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="flex items-center gap-1.5 font-semibold text-[#202844] mb-1">
                    <Phone className="w-3.5 h-3.5 text-[#0CA58A]" /> Recovery Phone
                  </label>
                  <input
                    type="text"
                    value={recoveryPhone}
                    onChange={(e) => setRecoveryPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#202844] mb-1">
                    Current Password (required if changing recovery email/phone)
                  </label>
                  <input
                    type="password"
                    value={recoveryPassword}
                    onChange={(e) => setRecoveryPassword(e.target.value)}
                    placeholder="Enter current password to confirm"
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE3FA]"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={savingPrefs}
                    onClick={handleSaveSecurityPrefs}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#3546F3] to-[#0CA58A] text-white font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingPrefs ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Administrator Summary + Security Status + Quick Actions */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Crown className="w-4 h-4 text-[#D97706]" />
                <h3 className="text-sm font-bold text-[#202844]">Administrator Summary</h3>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Role</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {summary.role}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Account Status</span>
                <span className="text-[#0CA58A] font-semibold">● {profile.accountStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Member Since</span>
                <span className="font-semibold text-[#202844]">{profile.joinDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Last Login</span>
                <span className="font-semibold text-[#202844]">
                  {profile.lastLoginAt
                    ? new Date(profile.lastLoginAt).toLocaleDateString()
                    : 'Current'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Current Device</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#202844]">
                  <Monitor className="w-3.5 h-3.5" />
                  {security.activeSessions.find((s) => s.isCurrent)?.browser || 'Browser'}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <ShieldCheck className="w-4 h-4 text-[#0CA58A]" />
                <h3 className="text-sm font-bold text-[#202844]">Security Status</h3>
              </div>
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full border-4 border-[#0CA58A] flex flex-col items-center justify-center shrink-0">
                  <span className="text-sm font-bold text-[#202844]">
                    {security.securityStatus.scorePercent}%
                  </span>
                  <span className="text-[9px] text-[#64718A]">Signals</span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        security.securityStatus.strongPassword
                          ? 'text-[#0CA58A]'
                          : 'text-[#DC526A]'
                      }`}
                    />
                    <span>Password policy active</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        security.securityStatus.mfaConfigured ? 'text-[#0CA58A]' : 'text-[#D97706]'
                      }`}
                    />
                    <span>
                      2FA {security.securityStatus.mfaConfigured ? 'enabled' : 'not configured'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        security.securityStatus.recoveryConfigured
                          ? 'text-[#0CA58A]'
                          : 'text-[#D97706]'
                      }`}
                    />
                    <span>
                      Recovery{' '}
                      {security.securityStatus.recoveryConfigured ? 'configured' : 'not set'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${
                        security.securityStatus.noUnusualActivity
                          ? 'text-[#0CA58A]'
                          : 'text-[#DC526A]'
                      }`}
                    />
                    <span>
                      {security.securityStatus.recentFailedLogins} failed login(s) (7d)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-2 text-xs">
              <div className="flex items-center gap-2 pb-2 border-b border-[#F1F3FA]">
                <Zap className="w-4 h-4 text-[#3546F3]" />
                <h3 className="text-sm font-bold text-[#202844]">Quick Actions</h3>
              </div>
              <a
                href="#password"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>Change Password</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </a>
              <a
                href="#mfa"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>Manage Two-Factor Authentication</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </a>
              <Link
                href="/admin/profile/activity"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>View Active Sessions</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </Link>
            </div>
          </div>
        </div>
      </AdminProfileShell>
    </PageContainer>
  );
}
