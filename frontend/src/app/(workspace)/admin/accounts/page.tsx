'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  UserPlus,
  Search,
  ShieldAlert,
  RefreshCw,
  Lock,
  Unlock,
  Ban,
  CheckCircle2,
  ShieldOff,
  Clock,
  AlertCircle,
  X,
} from 'lucide-react';
import {
  AccountActivityRecord,
  AdminAccountRecord,
  EmployeeDirectoryRecord,
  fetchAdminAccountDetail,
  fetchAdminAccounts,
  fetchEmployeeDirectory,
  provisionEmployeeCrmAccount,
  revokeAdminAccountSessions,
  updateAdminAccountStatus,
} from '@/lib/accountsApi';
import {
  AccountEffectivePermissionsResponse,
  fetchAccountEffectivePermissions,
} from '@/lib/rolesApi';

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  INVITED: 'bg-amber-50 text-amber-700 border-amber-200',
  SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200',
  DEACTIVATED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function AdminAccountsPage() {
  const [accounts, setAccounts] = useState<AdminAccountRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);

  // Provision modal state
  const [showProvision, setShowProvision] = useState(false);
  const [eligibleEmployees, setEligibleEmployees] = useState<EmployeeDirectoryRecord[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [provisionRole, setProvisionRole] = useState<
    'EMPLOYEE' | 'SALES_MANAGER' | 'PROJECT_MANAGER' | 'HR' | 'FINANCE'
  >('EMPLOYEE');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionResult, setProvisionResult] = useState<{
    accountEmail: string;
    activationLink: string;
    expiresAt: string;
  } | null>(null);

  // Detail & action modal state
  const [selectedAccount, setSelectedAccount] = useState<AdminAccountRecord | null>(null);
  const [activityHistory, setActivityHistory] = useState<AccountActivityRecord[]>([]);
  const [effectivePerms, setEffectivePerms] =
    useState<AccountEffectivePermissionsResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionReason, setActionReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAccounts({
        page,
        limit: 20,
        search: search.trim() || undefined,
        status: (statusFilter || undefined) as
          | 'INVITED'
          | 'ACTIVE'
          | 'SUSPENDED'
          | 'DEACTIVATED'
          | undefined,
      });
      setAccounts(res.items);
      setTotalCount(res.pagination.totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const searchParams = useSearchParams();
  const preselectEmpId = searchParams.get('employeeId');

  const openProvisionModal = useCallback(async (preferredEmployeeId?: string | null) => {
    setShowProvision(true);
    setError(null);
    try {
      const res = await fetchEmployeeDirectory({ hasAccount: 'false', limit: 50 });
      const activeEligible = res.items.filter(
        (e) => e.employmentStatus !== 'Exited' && e.employmentStatus !== 'Inactive'
      );
      setEligibleEmployees(activeEligible);
      if (preferredEmployeeId && activeEligible.some((e) => e.id === preferredEmployeeId)) {
        setSelectedEmployeeId(preferredEmployeeId);
      } else {
        setSelectedEmployeeId(activeEligible[0]?.id ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load eligible employees.');
    }
  }, []);

  useEffect(() => {
    if (preselectEmpId) {
      void openProvisionModal(preselectEmpId);
    }
  }, [preselectEmpId, openProvisionModal]);

  const handleProvisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployeeId) return;
    setProvisioning(true);
    setError(null);
    try {
      const res = await provisionEmployeeCrmAccount({
        employeeId: selectedEmployeeId,
        primaryRole: provisionRole,
      });
      if (res.invitationDelivery.setupToken) {
        const link = `${window.location.origin}/setup-account?token=${encodeURIComponent(
          res.invitationDelivery.setupToken
        )}`;
        setProvisionResult({
          accountEmail: res.account.email,
          activationLink: link,
          expiresAt: res.invitationDelivery.expiresAt || '48 hours',
        });
      } else {
        setNotice(res.invitationDelivery.message);
        setShowProvision(false);
      }
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Provisioning failed.');
    } finally {
      setProvisioning(false);
    }
  };

  const openAccountDetail = async (accountId: string) => {
    setDetailLoading(true);
    setActionReason('');
    setError(null);
    try {
      const [res, permsRes] = await Promise.all([
        fetchAdminAccountDetail(accountId),
        fetchAccountEffectivePermissions(accountId).catch(() => null),
      ]);
      setSelectedAccount(res.account);
      setActivityHistory(res.activityHistory);
      setEffectivePerms(permsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load account detail.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async (
    nextStatus: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'UNLOCKED'
  ) => {
    if (!selectedAccount) return;
    if (actionReason.trim().length < 5) {
      setError('Please provide an administrative reason (at least 5 characters).');
      return;
    }
    setActionBusy(true);
    setError(null);
    try {
      const res = await updateAdminAccountStatus({
        accountId: selectedAccount.id,
        status: nextStatus,
        reason: actionReason.trim(),
      });
      setSelectedAccount(res.account);
      setNotice(
        `Account updated to ${res.account.status}. Revoked ${res.revokedSessionCount} active session(s).`
      );
      setActionReason('');
      await openAccountDetail(selectedAccount.id);
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevokeSessions = async () => {
    if (!selectedAccount) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await revokeAdminAccountSessions({
        accountId: selectedAccount.id,
        reason: actionReason.trim() || 'Administrative session revocation',
      });
      setNotice(`Revoked ${res.revokedCount} active session(s).`);
      await openAccountDetail(selectedAccount.id);
      await loadAccounts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy-900">CRM User Accounts</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Provision employee CRM login access, manage lifecycle states, and revoke active sessions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openProvisionModal()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          <span>Provision Account</span>
        </button>
      </div>

      {notice && (
        <div
          className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-center justify-between gap-3"
          role="status"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
            className="text-indigo-500 hover:text-indigo-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {error && (
        <div
          className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="bg-white border border-surface-border rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by email, employee name, or code..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by account status"
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-navy-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="INVITED">Pending Activation (INVITED)</option>
            <option value="ACTIVE">Active</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>

          <button
            type="button"
            onClick={() => void loadAccounts()}
            className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
            aria-label="Refresh accounts"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block bg-white border border-surface-border rounded-xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 border-b border-surface-border text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="py-3 px-4 font-semibold">Employee</th>
              <th className="py-3 px-4 font-semibold">Login Email</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold">Roles</th>
              <th className="py-3 px-4 font-semibold">Sessions</th>
              <th className="py-3 px-4 font-semibold">Last Login</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  Loading CRM accounts...
                </td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No CRM accounts found matching the selected filters.
                </td>
              </tr>
            ) : (
              accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-navy-900">
                      {acc.employee?.fullName ?? 'Unlinked Account'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {acc.employee?.employeeCode} • {acc.employee?.department}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-700">
                    {acc.email}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                        STATUS_BADGE[acc.status] ?? 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {acc.isLocked && <Lock className="w-3 h-3" />}
                      {acc.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="text-[11px] font-medium text-indigo-700">
                      {acc.primaryRole}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{acc.activeSessionCount}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {acc.lastLoginAt ? new Date(acc.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void openAccountDetail(acc.id)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-navy-900 font-medium text-[11px]"
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List */}
      <div className="md:hidden space-y-3">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="bg-white border border-surface-border rounded-xl p-4 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-navy-900">
                  {acc.employee?.fullName ?? 'Unlinked Account'}
                </div>
                <div className="text-[11px] text-slate-500">{acc.email}</div>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${
                  STATUS_BADGE[acc.status] ?? 'bg-slate-100 text-slate-600'
                }`}
              >
                {acc.status}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
              <span>{acc.primaryRole}</span>
              <button
                type="button"
                onClick={() => void openAccountDetail(acc.id)}
                className="text-indigo-600 font-semibold"
              >
                Manage
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs text-slate-500">Showing {accounts.length} of {totalCount} account(s)</div>

      {/* Provision Account Modal */}
      {showProvision && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-900">Provision Employee Account</h3>
              <button
                type="button"
                onClick={() => setShowProvision(false)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleProvisionSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">
                  Eligible Canonical Employee
                </label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {eligibleEmployees.length === 0 ? (
                    <option value="">No unprovisioned active employees found</option>
                  ) : (
                    eligibleEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode}) — {emp.department}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy-900 mb-1">
                  Initial Account Role
                </label>
                <select
                  value={provisionRole}
                  onChange={(e) =>
                    setProvisionRole(
                      e.target.value as
                        | 'EMPLOYEE'
                        | 'SALES_MANAGER'
                        | 'PROJECT_MANAGER'
                        | 'HR'
                        | 'FINANCE'
                    )
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="EMPLOYEE">EMPLOYEE</option>
                  <option value="SALES_MANAGER">SALES_MANAGER</option>
                  <option value="PROJECT_MANAGER">PROJECT_MANAGER</option>
                  <option value="HR">HR</option>
                  <option value="FINANCE">FINANCE</option>
                </select>
              </div>

              {provisionResult ? (
                <div className="space-y-4 py-2">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                    <div className="flex items-center gap-2 font-bold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>Account Provisioned Successfully</span>
                    </div>
                    <p className="text-[11px] text-emerald-800">
                      An activation token has been generated for <strong>{provisionResult.accountEmail}</strong>.
                      Deliver this link privately to the employee to set their password.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-semibold text-slate-700">
                      One-Time Activation Link (Expires in 48 hours)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={provisionResult.activationLink}
                        className="flex-1 px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg select-all"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(provisionResult.activationLink);
                          setNotice('Activation link copied to clipboard.');
                        }}
                        className="px-3 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg border border-indigo-200"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setProvisionResult(null);
                        setShowProvision(false);
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                    Outbound invitation email delivery is not configured yet. Provisioning
                    creates an INVITED account with a hashed 48h setup token without auto-creating
                    a password.
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowProvision(false)}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={provisioning || !selectedEmployeeId}
                      className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg disabled:opacity-50"
                    >
                      {provisioning ? 'Provisioning...' : 'Provision Account'}
                    </button>
                  </div>
                </>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Account Detail & Security Modal */}
      {selectedAccount && (
        <div className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-navy-900 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-indigo-600" />
                  <span>{selectedAccount.employee?.fullName ?? selectedAccount.email}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedAccount.email} • {selectedAccount.primaryRole} • Status:{' '}
                  <strong>{selectedAccount.status}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAccount(null)}
                aria-label="Close detail"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-6 text-center text-xs text-slate-500">Loading details...</div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 uppercase font-semibold">Sessions</div>
                    <div className="font-bold text-navy-900 mt-0.5">{selectedAccount.activeSessionCount}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 uppercase font-semibold">Failed Logins</div>
                    <div className="font-bold text-navy-900 mt-0.5">{selectedAccount.failedLoginAttempts}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 uppercase font-semibold">MFA Enabled</div>
                    <div className="font-bold text-navy-900 mt-0.5">{selectedAccount.mfaEnabled ? 'Yes' : 'No'}</div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 uppercase font-semibold">Created</div>
                    <div className="font-bold text-navy-900 mt-0.5">
                      {new Date(selectedAccount.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>

                {/* Lifecycle Actions */}
                <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                  <label className="block text-xs font-semibold text-navy-900">
                    Administrative Action Reason (required for audit trail)
                  </label>
                  <input
                    type="text"
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="e.g., Employee offboarding, security review, or unlock verified"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />

                  <div className="flex flex-wrap gap-2 pt-1">
                    {selectedAccount.status === 'ACTIVE' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleStatusChange('SUSPENDED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Suspend</span>
                      </button>
                    )}

                    {(selectedAccount.status === 'SUSPENDED' ||
                      selectedAccount.status === 'DEACTIVATED') && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleStatusChange('ACTIVE')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Reactivate</span>
                      </button>
                    )}

                    {selectedAccount.status !== 'DEACTIVATED' && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleStatusChange('DEACTIVATED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>Deactivate</span>
                      </button>
                    )}

                    {(selectedAccount.isLocked || selectedAccount.failedLoginAttempts > 0) && (
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleStatusChange('UNLOCKED')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlock Account</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => void handleRevokeSessions()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-navy-900 text-xs font-semibold disabled:opacity-50"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>Revoke All Sessions</span>
                    </button>
                  </div>
                </div>

                {/* Effective Permissions Summary */}
                {effectivePerms && (
                  <div className="p-3 rounded-xl border border-indigo-100 bg-indigo-50/50 space-y-1.5 text-xs">
                    <div className="font-bold text-navy-900">
                      Effective Access Summary ({effectivePerms.assignedRoles.length} active role(s))
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {effectivePerms.assignedRoles.map((r) => (
                        <span
                          key={r.roleId}
                          className="px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 text-[11px] font-medium"
                        >
                          {r.name}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Authorized Modules:{' '}
                      <strong>
                        {Object.keys(effectivePerms.effectiveGrants.modules).length}
                      </strong>{' '}
                      • Sensitive Grants:{' '}
                      <strong>
                        {effectivePerms.effectiveGrants.sensitiveGrants.length}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Audit Activity History */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Recent Security Activity</span>
                  </h4>
                  {activityHistory.length === 0 ? (
                    <p className="text-xs text-slate-500">No security audit events recorded yet.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
                      {activityHistory.map((item) => (
                        <li key={item.id} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                          <div>
                            <span className="font-semibold text-navy-900">{item.action}</span>
                            <span className="text-slate-500 ml-2 text-[11px]">
                              ({item.actorRole})
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono">
                            {new Date(item.timestamp).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
