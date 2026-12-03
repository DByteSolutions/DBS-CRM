'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Crown,
  KeyRound,
  LogIn,
  Monitor,
  RefreshCw,
  Shield,
  ShieldAlert,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { AdminProfileShell } from '@/components/modules/admin-profile/AdminProfileShell';
import {
  AdminProfileOverview,
  AdminSecurityOverview,
  fetchAdminActivityLogs,
  fetchAdminLoginHistory,
  fetchAdminProfileOverview,
  fetchAdminSecurityOverview,
  revokeAllOtherAdminSessions,
  revokeAdminSession,
} from '@/lib/adminProfileApi';

export default function AdminActivityAndSessionsPage() {
  const [overview, setOverview] = useState<AdminProfileOverview | null>(null);
  const [security, setSecurity] = useState<AdminSecurityOverview | null>(null);
  const [loginHistory, setLoginHistory] = useState<{
    items: Array<{
      id: string;
      timestamp: string;
      ipAddress: string;
      device: string;
      browser: string;
      result: 'Success' | 'Failed';
    }>;
    total: number;
    page: number;
    totalLogins30d: number;
  } | null>(null);
  const [activities, setActivities] = useState<{
    items: Array<{
      id: string;
      action: string;
      target: string;
      reason: string;
      timestamp: string;
      status: string;
    }>;
    total: number;
    page: number;
  } | null>(null);

  const [loginPage, setLoginPage] = useState(1);
  const [loginResultFilter, setLoginResultFilter] = useState<'ALL' | 'ALLOWED' | 'DENIED'>('ALL');
  const [activityPage, setActivityPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [ov, sec, lh, act] = await Promise.all([
        fetchAdminProfileOverview(),
        fetchAdminSecurityOverview(),
        fetchAdminLoginHistory({ page: loginPage, limit: 5, result: loginResultFilter, days: 30 }),
        fetchAdminActivityLogs({ page: activityPage, limit: 5 }),
      ]);
      setOverview(ov);
      setSecurity(sec);
      setLoginHistory(lh);
      setActivities(act);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity & sessions.');
    } finally {
      setLoading(false);
    }
  }, [loginPage, loginResultFilter, activityPage]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleRevoke = async (sessionId: string) => {
    try {
      setError(null);
      await revokeAdminSession(sessionId);
      setSuccessMsg('Session revoked.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke session.');
    }
  };

  const handleRevokeOthers = async () => {
    try {
      setError(null);
      const res = await revokeAllOtherAdminSessions();
      setSuccessMsg(`Revoked ${res.revokedCount} other active session(s).`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke other sessions.');
    }
  };

  if (loading || !overview || !security || !loginHistory || !activities) {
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
        activeTab="activity"
        title="Admin Profile — Activity & Sessions"
        subtitle="View your login activity, manage active sessions, and monitor administrative actions."
        overview={overview}
        onOverviewChange={setOverview}
        rightBadgeMode="access"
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

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-5">
          {/* Left 3 Columns */}
          <div className="xl:col-span-3 space-y-4">
            {/* Active Sessions */}
            <div
              id="sessions"
              className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#F1F3FA]">
                <div className="flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-[#3546F3]" />
                  <div>
                    <h3 className="text-sm font-bold text-[#202844]">Active Sessions</h3>
                    <p className="text-[11px] text-[#64718A]">
                      Devices where your account is currently signed in.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCE3FA] text-xs font-semibold text-[#202844] hover:bg-[#F7F8FF] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh
                  </button>
                  <button
                    type="button"
                    onClick={handleRevokeOthers}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#FBCFE8] bg-[#FFF1F2] text-xs font-semibold text-[#DC526A] hover:bg-[#FFE4E6] cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Revoke All Other Sessions
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F1F3FA] text-[#64718A]">
                      <th className="py-2 pr-3">Device</th>
                      <th className="py-2 px-3">Browser</th>
                      <th className="py-2 px-3">IP Address</th>
                      <th className="py-2 px-3">Last Active</th>
                      <th className="py-2 px-3">Session</th>
                      <th className="py-2 pl-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3FA]">
                    {security.activeSessions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3 font-semibold text-[#202844]">{s.device}</td>
                        <td className="py-2.5 px-3 text-[#202844]">{s.browser}</td>
                        <td className="py-2.5 px-3 text-[#64718A]">{s.ipAddress}</td>
                        <td className="py-2.5 px-3 text-[#64718A]">
                          {s.lastActivityAt
                            ? new Date(s.lastActivityAt).toLocaleString()
                            : 'Active'}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              s.isCurrent
                                ? 'bg-[#E5F8F3] text-[#0CA58A]'
                                : 'bg-[#EEF2FF] text-[#3546F3]'
                            }`}
                          >
                            {s.isCurrent ? 'Current Session' : 'Other Session'}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          {s.isCurrent ? (
                            <span className="text-[#64718A]">—</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRevoke(s.id)}
                              className="px-2.5 py-1 rounded-lg border border-[#DCE3FA] text-[#202844] hover:bg-[#FFEAF0] hover:text-[#DC526A] font-semibold cursor-pointer"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Login History & Administrative Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div
                id="login-history"
                className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F3FA]">
                  <div className="flex items-center gap-2">
                    <LogIn className="w-4 h-4 text-[#3546F3]" />
                    <h3 className="text-sm font-bold text-[#202844]">Login History</h3>
                  </div>
                  <select
                    value={loginResultFilter}
                    onChange={(e) => {
                      setLoginResultFilter(e.target.value as 'ALL' | 'ALLOWED' | 'DENIED');
                      setLoginPage(1);
                    }}
                    className="px-2 py-1 rounded-lg border border-[#DCE3FA] bg-white text-[11px]"
                  >
                    <option value="ALL">All Results</option>
                    <option value="ALLOWED">Success</option>
                    <option value="DENIED">Failed</option>
                  </select>
                </div>

                {loginHistory.items.length === 0 ? (
                  <p className="text-center text-[#64718A] py-6">No login events recorded.</p>
                ) : (
                  <div className="divide-y divide-[#F1F3FA]">
                    {loginHistory.items.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#202844]">
                            {item.ipAddress} · {item.device}
                          </p>
                          <p className="text-[11px] text-[#64718A]">
                            {new Date(item.timestamp).toLocaleString()}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            item.result === 'Success'
                              ? 'bg-[#E5F8F3] text-[#0CA58A]'
                              : 'bg-[#FFEAF0] text-[#DC526A]'
                          }`}
                        >
                          ● {item.result}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 text-[11px] text-[#64718A]">
                  <span>Total: {loginHistory.total}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={loginPage <= 1}
                      onClick={() => setLoginPage((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 rounded border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={loginPage * 5 >= loginHistory.total}
                      onClick={() => setLoginPage((p) => p + 1)}
                      className="px-2 py-1 rounded border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>

              <div
                id="admin-activity"
                className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1F3FA]">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#3546F3]" />
                    <h3 className="text-sm font-bold text-[#202844]">Administrative Activity</h3>
                  </div>
                  <Link
                    href="/admin/audit"
                    className="text-[11px] font-semibold text-[#3546F3] hover:underline"
                  >
                    View All →
                  </Link>
                </div>

                {activities.items.length === 0 ? (
                  <p className="text-center text-[#64718A] py-6">
                    No administrative actions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F3FA]">
                    {activities.items.map((item) => (
                      <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#202844]">{item.action}</p>
                          <p className="text-[11px] text-[#64718A]">
                            {item.reason || item.target} ·{' '}
                            {new Date(item.timestamp).toLocaleString()}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-[#E5F8F3] text-[#0CA58A] text-[10px] font-semibold">
                          ● {item.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 text-[11px] text-[#64718A]">
                  <span>Total: {activities.total}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      disabled={activityPage <= 1}
                      onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                      className="px-2 py-1 rounded border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={activityPage * 5 >= activities.total}
                      onClick={() => setActivityPage((p) => p + 1)}
                      className="px-2 py-1 rounded border border-[#DCE3FA] disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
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
                <span className="text-[#64718A]">Access Level</span>
                <span className="text-[#0CA58A] font-semibold">{summary.accessLevel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Member Since</span>
                <span className="font-semibold text-[#202844]">{profile.joinDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Active Sessions</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {security.activeSessions.length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64718A]">Total Logins (30d)</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#3546F3] font-semibold">
                  {loginHistory.totalLogins30d}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E6E9F5] p-5 shadow-xs space-y-2 text-xs">
              <h3 className="text-sm font-bold text-[#202844] pb-2 border-b border-[#F1F3FA]">
                Security & Access
              </h3>
              <Link
                href="/admin/profile/security#password"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5 text-[#3546F3]" /> Change Password
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </Link>
              <Link
                href="/admin/profile/security#mfa"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span className="inline-flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#0CA58A]" /> Two-Factor Authentication
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </Link>
              <a
                href="#sessions"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>Manage Active Sessions</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </a>
              <a
                href="#login-history"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>View Login History</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </a>
              <a
                href="#admin-activity"
                className="flex items-center justify-between py-2 px-2 rounded-xl hover:bg-[#F7F8FF] text-[#202844] font-medium"
              >
                <span>View Administrative Activity</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#64718A]" />
              </a>
            </div>
          </div>
        </div>
      </AdminProfileShell>
    </PageContainer>
  );
}
