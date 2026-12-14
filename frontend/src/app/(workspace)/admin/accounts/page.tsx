'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PaginationMeta,
  UserRole,
} from '@dream-byte/shared';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Pagination } from '@/components/ui/Pagination';
import {
  fetchAdminAccounts,
  fetchAdminAccountsSummary,
  fetchAdminAccountDetail,
  fetchEmployeeDirectory,
  provisionEmployeeCrmAccount,
  updateAdminAccountStatus,
  revokeAdminAccountSessions,
  resendAdminAccountInvite,
  resetAdminAccountPassword,
  updateAdminAccountRole,
  deleteAdminAccount,
  AdminAccountRecord,
  AdminAccountsSummary,
  AccountActivityRecord,
  EmployeeDirectoryRecord,
} from '@/lib/accountsApi';
import { fetchRolesDirectory, assignBackendRole, BackendRoleRecord } from '@/lib/rolesApi';
import { AccountsTabs } from '@/components/modules/accounts/AccountsTabs';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  Ban,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  KeyRound,
  Mail,
  MoreHorizontal,
  Search,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

export default function AdminAccountsPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<AdminAccountRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta | null>(null);
  const [summary, setSummary] = useState<AdminAccountsSummary | null>(null);
  const [requestSummary, setRequestSummary] = useState<{ pending: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkRoleModalOpen, setBulkRoleModalOpen] = useState(false);
  const [bulkStatusModalOpen, setBulkStatusModalOpen] = useState(false);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkRoleId, setBulkRoleId] = useState('');
  const [bulkStatus, setBulkStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'>('SUSPENDED');
  const [roles, setRoles] = useState<BackendRoleRecord[]>([]);

  const [detailAccount, setDetailAccount] = useState<AdminAccountRecord | null>(null);
  const [activityHistory, setActivityHistory] = useState<AccountActivityRecord[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'roles' | 'activity'>('overview');
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<AdminAccountRecord | null>(null);
  const [newStatus, setNewStatus] = useState<'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'UNLOCKED'>('ACTIVE');
  const [statusReason, setStatusReason] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [provisionModalOpen, setProvisionModalOpen] = useState(false);
  const [eligibleEmployees, setEligibleEmployees] = useState<EmployeeDirectoryRecord[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [provisionRole, setProvisionRole] = useState<'EMPLOYEE' | 'HR' | 'FINANCE' | 'PROJECT_MANAGER' | 'SALES_MANAGER'>('EMPLOYEE');
  const [provisioning, setProvisioning] = useState(false);
  const [provisionResult, setProvisionResult] = useState<{
    email: string;
    expiresAt: string;
    deliveryMessage: string;
    setupToken?: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, sumRes] = await Promise.all([
        fetchAdminAccounts({
          page,
          limit,
          search: searchQuery || undefined,
          status: statusFilter !== 'ALL' ? (statusFilter as AdminAccountRecord['status']) : undefined,
          department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
          roleCode: roleFilter !== 'ALL' ? roleFilter : undefined,
        }),
        fetchAdminAccountsSummary(),
      ]);
      setAccounts(Array.isArray(accRes.items) ? accRes.items : []);
      setPagination(accRes.pagination ?? null);
      setSummary(sumRes);
      setSelectedIds(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load accounts.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, searchQuery, statusFilter, departmentFilter, roleFilter]);

  const loadMeta = useCallback(async () => {
    try {
      const [roleList, empPage, reqSummary] = await Promise.all([
        fetchRolesDirectory(),
        fetchEmployeeDirectory({ limit: 100, hasAccount: 'false' }),
        import('@/lib/accessRequestsApi').then((m) => m.fetchAccessRequestSummary()).catch(() => null),
      ]);
      setRoles(roleList);
      setEligibleEmployees(empPage.items);
      if (reqSummary) setRequestSummary({ pending: reqSummary.pending });
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const allVisibleSelected = accounts.length > 0 && accounts.every((a) => selectedIds.has(a.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(accounts.map((a) => a.id)));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedAccounts = accounts.filter((a) => selectedIds.has(a.id));

  const openDetail = async (account: AdminAccountRecord) => {
    setDetailAccount(account);
    setDetailLoading(true);
    setActivityHistory([]);
    setDetailTab('overview');
    try {
      const detail = await fetchAdminAccountDetail(account.id);
      setDetailAccount(detail.account);
      setActivityHistory(detail.activityHistory);
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to load account details.' });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleStatusChange = async () => {
    if (!statusTarget || !statusReason.trim()) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      const res = await updateAdminAccountStatus({
        accountId: statusTarget.id,
        status: newStatus,
        reason: statusReason.trim(),
      });
      setActionMessage({ type: 'success', text: `Account ${res.account.status.toLowerCase()}. ${res.revokedSessionCount} session(s) revoked.` });
      setStatusModalOpen(false);
      setStatusTarget(null);
      setStatusReason('');
      await loadData();
      if (detailAccount?.id === statusTarget.id) {
        const detail = await fetchAdminAccountDetail(statusTarget.id);
        setDetailAccount(detail.account);
        setActivityHistory(detail.activityHistory);
      }
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to update account status.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRevokeSessions = async (account: AdminAccountRecord) => {
    setActionBusy(true);
    try {
      const res = await revokeAdminAccountSessions({ accountId: account.id, reason: 'Administrative session revocation' });
      setActionMessage({ type: 'success', text: `Revoked ${res.revokedCount} active session(s).` });
      await loadData();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to revoke sessions.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleResendInvite = async (account: AdminAccountRecord) => {
    setActionBusy(true);
    try {
      const res = await resendAdminAccountInvite(account.id);
      setActionMessage({
        type: 'success',
        text: `Invitation token regenerated (expires ${new Date(res.expiresAt).toLocaleString()}). Email delivery is not configured — share the setup link via a secure channel.`,
      });
      await loadData();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to resend invitation.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleResetPassword = async (account: AdminAccountRecord) => {
    setActionBusy(true);
    try {
      const res = await resetAdminAccountPassword(account.id);
      setActionMessage({
        type: 'success',
        text: res.deliveryConfigured
          ? `Password reset email sent to ${account.email} (expires ${new Date(res.expiresAt).toLocaleString()}).`
          : `Password reset token generated (expires ${new Date(res.expiresAt).toLocaleString()}). Email delivery is not configured — share the setup link via a secure channel.`,
      });
      await loadData();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to reset password.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleEditUser = async (account: AdminAccountRecord) => {
    // For now, this will open the role assignment modal
    // In a real implementation, this would open an edit modal
    setActionMessage({
      type: 'success',
      text: 'Edit user functionality - use Roles & Permissions to modify access.',
    });
  };

  const handleProvision = async () => {
    if (!selectedEmployeeId) return;
    setProvisioning(true);
    setProvisionResult(null);
    try {
      const res = await provisionEmployeeCrmAccount({
        employeeId: selectedEmployeeId,
        primaryRole: provisionRole as 'EMPLOYEE' | 'HR' | 'FINANCE' | 'PROJECT_MANAGER' | 'SALES_MANAGER',
      });
      setProvisionResult({
        email: res.account.email,
        expiresAt: res.invitationDelivery.expiresAt ?? '',
        deliveryMessage: res.invitationDelivery.message,
        setupToken: res.invitationDelivery.setupToken,
      });
      setSelectedEmployeeId('');
      setProvisionRole('EMPLOYEE');
      await loadData();
      await loadMeta();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to provision account.' });
    } finally {
      setProvisioning(false);
    }
  };

  const handleBulkAssignRole = async () => {
    if (!bulkRoleId || selectedAccounts.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        selectedAccounts.map((a) =>
          a.employee
            ? assignBackendRole({ employeeId: a.employee.id, roleId: bulkRoleId, isPrimary: true })
            : Promise.reject(new Error('No linked employee'))
        )
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      setActionMessage({
        type: failed > 0 ? 'error' : 'success',
        text: `Role assigned to ${results.length - failed} account(s)${failed > 0 ? `, ${failed} failed` : ''}.`,
      });
      setBulkRoleModalOpen(false);
      setBulkRoleId('');
      setSelectedIds(new Set());
      await loadData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkStatus = async () => {
    if (!bulkReason.trim() || selectedAccounts.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        selectedAccounts.map((a) =>
          updateAdminAccountStatus({ accountId: a.id, status: bulkStatus, reason: bulkReason.trim() })
        )
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      setActionMessage({
        type: failed > 0 ? 'error' : 'success',
        text: `Status updated for ${results.length - failed} account(s)${failed > 0 ? `, ${failed} failed` : ''}.`,
      });
      setBulkStatusModalOpen(false);
      setBulkReason('');
      setSelectedIds(new Set());
      await loadData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkResendInvite = async () => {
    const invited = selectedAccounts.filter((a) => a.status === 'INVITED');
    if (invited.length === 0) return;
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(invited.map((a) => resendAdminAccountInvite(a.id)));
      const failed = results.filter((r) => r.status === 'rejected').length;
      setActionMessage({
        type: failed > 0 ? 'error' : 'success',
        text: `Invitation resent for ${invited.length - failed} account(s)${failed > 0 ? `, ${failed} failed` : ''}.`,
      });
      setSelectedIds(new Set());
      await loadData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    const reason = window.prompt('Enter reason for deleting selected accounts:');
    if (!reason || !reason.trim()) return;
    
    setBulkBusy(true);
    try {
      const results = await Promise.allSettled(
        selectedAccounts.map((a) => deleteAdminAccount({ accountId: a.id, reason: reason.trim() }))
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      setActionMessage({
        type: failed > 0 ? 'error' : 'success',
        text: `Deleted ${results.length - failed} account(s)${failed > 0 ? `, ${failed} failed` : ''}.`,
      });
      setSelectedIds(new Set());
      await loadData();
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExport = () => {
    const rows = [
      ['Name', 'Email', 'Employee ID', 'Role', 'Department', 'Status', 'Last Login'],
      ...selectedAccounts.map((a) => [
        a.employee?.fullName ?? '',
        a.email,
        a.employee?.employeeCode ?? '',
        a.primaryRole,
        a.employee?.department ?? '',
        a.status,
        a.lastLoginAt ? new Date(a.lastLoginAt).toLocaleString() : 'Never',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crm-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
          </span>
        );
      case 'INVITED':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Invited
          </span>
        );
      case 'SUSPENDED':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Suspended
          </span>
        );
      case 'DEACTIVATED':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-400">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" /> Deactivated
          </span>
        );
      default:
        return <Badge variant="default">{status}</Badge>;
    }
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateTime = (iso: string | null) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const departmentsList = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach((a) => a.employee?.department && set.add(a.employee.department));
    return Array.from(set).sort();
  }, [accounts]);

  const roleOptions = useMemo(() => roles.filter((r) => r.status === 'Active'), [roles]);

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
                CRM User Accounts
              </h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                Manage CRM access for your team. Create, update, assign roles, and control user permissions.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="md" onClick={() => router.push('/admin/accounts/create')}>
              <UserPlus className="h-4 w-4" />
              Create User
            </Button>
          </div>
        </div>

        {/* Tabs */}
        <AccountsTabs
          tabs={[
            { href: '/admin/accounts', label: 'Users', count: summary?.total },
            { href: '/admin/accounts/roles', label: 'Roles & Permissions' },
            { href: '/admin/accounts/requests', label: 'Access Requests', count: requestSummary?.pending },
            { href: '/admin/accounts/deactivated', label: 'Deactivated', count: summary?.deactivated },
          ]}
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <button
            onClick={() => {
              setStatusFilter('ALL');
              setDepartmentFilter('ALL');
              setRoleFilter('ALL');
              setSearchInput('');
              setSearchQuery('');
              setPage(1);
            }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-blue-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Total Users</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.total ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => {
              setStatusFilter('ACTIVE');
              setPage(1);
            }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-emerald-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
              <UserCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Active Users</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.active ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => {
              setStatusFilter('INVITED');
              setPage(1);
            }}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-amber-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-amber-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Pending Invites</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.invited ?? '—'}</p>
            </div>
          </button>
          <button
            onClick={() => router.push('/admin/accounts/deactivated')}
            className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-rose-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-rose-700"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
              <Ban className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Deactivated</p>
              <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{summary?.deactivated ?? '—'}</p>
            </div>
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by name, email, or employee ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Role: All Roles</option>
            {roleOptions.map((r) => (
              <option key={r.code} value={r.code}>{r.name}</option>
            ))}
          </select>
          <select
            value={departmentFilter}
            onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Department: All</option>
            {departmentsList.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Status: All</option>
            <option value="ACTIVE">Active</option>
            <option value="INVITED">Invited</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="DEACTIVATED">Deactivated</option>
          </select>
        </div>

        {/* Bulk actions - Only show when items are selected */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedIds.size > 0}
                onChange={toggleSelectAll}
                className="h-4 w-4 rounded border-slate-300 dark:border-slate-600"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {selectedIds.size} selected
              </span>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setBulkRoleModalOpen(true)} disabled={selectedIds.size === 0 || bulkBusy}>
                <KeyRound className="h-3.5 w-3.5" /> Assign Role
              </Button>
              <Button size="sm" variant="outline" onClick={() => setBulkStatusModalOpen(true)} disabled={selectedIds.size === 0 || bulkBusy}>
                <ShieldAlert className="h-3.5 w-3.5" /> Change Status
              </Button>
              <Button size="sm" variant="outline" onClick={() => void handleBulkResendInvite()} disabled={selectedIds.size === 0 || bulkBusy}>
                <Mail className="h-3.5 w-3.5" /> Resend Invite
              </Button>
              <Button size="sm" variant="outline" onClick={() => { setBulkStatus('DEACTIVATED'); setBulkStatusModalOpen(true); }} disabled={selectedIds.size === 0 || bulkBusy}>
                <Ban className="h-3.5 w-3.5" /> Deactivate
              </Button>
              <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30" onClick={handleBulkDelete} disabled={selectedIds.size === 0 || bulkBusy}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
              <div className="mx-1 h-5 w-px bg-slate-200 dark:bg-slate-700" />
              <Button size="sm" variant="outline" onClick={handleExport} disabled={selectedIds.size === 0 || bulkBusy}>
                <Download className="h-3.5 w-3.5" /> Export
              </Button>
            </div>
          </div>
        )}

        {actionMessage && (
          <div className={cn(
            'flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm',
            actionMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
          )}>
            {actionMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {actionMessage.text}
            <button onClick={() => setActionMessage(null)} className="ml-auto"><X className="h-4 w-4" /></button>
          </div>
        )}

        {/* Table + Details Panel */}
        <div className={cn('flex gap-6', detailAccount && 'lg:flex-row')}>
          {/* Table */}
          <div className={cn('overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900', detailAccount && 'lg:w-2/3 flex-1')}>
            {loading ? (
              <div className="space-y-3 p-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
            ) : error ? (
              <EmptyState
                icon={AlertTriangle}
                title="Failed to load accounts"
                description={error}
                action={{ label: 'Retry', onClick: () => void loadData() }}
              />
            ) : accounts.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No accounts found"
                description="Try adjusting your search or filters, or create a new CRM user."
                action={{ label: 'Create User', onClick: () => router.push('/admin/accounts/create') }}
              />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-600"
                      />
                    </TableHead>
                    <TableHead>Name ↓</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Account Status</TableHead>
                    <TableHead>Last Login ↓</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => (
                    <TableRow
                      key={account.id}
                      className={cn(
                        'cursor-pointer',
                        selectedIds.has(account.id) && 'bg-brand-50/50 dark:bg-brand-950/20',
                        detailAccount?.id === account.id && 'bg-sky-50/50 dark:bg-sky-950/20'
                      )}
                      onClick={() => void openDetail(account)}
                    >
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(account.id)}
                          onChange={() => { toggleSelect(account.id); openDetail(account); }}
                          className="h-4 w-4 rounded border-slate-300 dark:border-slate-600"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar name={account.employee?.fullName ?? account.email} size="sm" />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">
                              {account.employee?.fullName ?? 'Unlinked Account'}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">{account.email}</TableCell>
                      <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400">
                        {account.employee?.employeeCode ?? '—'}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
                          {account.primaryRole}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                        {account.employee?.department ?? '—'}
                      </TableCell>
                      <TableCell>{getStatusBadge(account.status)}</TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                        {account.lastLoginAt ? formatDate(account.lastLoginAt) : 'Never'}
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <div className="relative">
                          <button
                            data-action-dropdown-trigger
                            aria-expanded={openMenuId === account.id}
                            aria-label="More actions"
                            onClick={() => setOpenMenuId(openMenuId === account.id ? null : account.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <MoreHorizontal className="h-4 w-4 text-slate-500" />
                          </button>
                          {openMenuId === account.id && (
                            <ActionDropdownPanel
                              onDismiss={() => setOpenMenuId(null)}
                              className="w-48 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                            >
                              <button
                                onClick={() => { void openDetail(account); setOpenMenuId(null); }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                <Eye className="h-4 w-4" /> View Details
                              </button>
                              {account.status === 'INVITED' && (
                                <button
                                  onClick={() => { void handleResendInvite(account); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <Mail className="h-4 w-4" /> Resend Invite
                                </button>
                              )}
                              {account.activeSessionCount > 0 && (
                                <button
                                  onClick={() => { void handleRevokeSessions(account); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <ShieldAlert className="h-4 w-4" /> Revoke Sessions
                                </button>
                              )}
                              <button
                                onClick={() => {
                                  setStatusTarget(account);
                                  setNewStatus(account.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE');
                                  setStatusModalOpen(true);
                                  setOpenMenuId(null);
                                }}
                                className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                              >
                                {account.status === 'DEACTIVATED' ? 'Reactivate' : account.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                              </button>
                            </ActionDropdownPanel>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            )}
            {pagination && pagination.totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.totalCount}
                  pageSize={limit}
                  pageSizeOptions={PAGE_SIZE_OPTIONS}
                  onPageChange={setPage}
                  onPageSizeChange={(size) => { setLimit(size); setPage(1); }}
                />
              </div>
            )}
          </div>

          {/* Details Panel (Inline Right Side) */}
          {detailAccount && (
            <div className="w-full lg:w-1/3 xl:w-2/5 shrink-0 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between px-6 pt-5">
                <div className="flex items-center gap-3">
                  <Avatar name={detailAccount.employee?.fullName ?? detailAccount.email} size="lg" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                        {detailAccount.employee?.fullName ?? 'Unlinked Account'}
                      </h2>
                      {getStatusBadge(detailAccount.status)}
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{detailAccount.email}</p>
                  </div>
                </div>
                <button
                  onClick={() => setDetailAccount(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="px-6 pt-4">
                <div className="flex gap-2">
                  {(['overview', 'roles', 'activity'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDetailTab(t)}
                      className={cn(
                        'rounded-full px-4 py-1.5 text-sm font-medium transition-all',
                        detailTab === t
                          ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white'
                          : 'border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                      )}
                    >
                      {t === 'overview' ? 'Overview' : t === 'roles' ? 'Roles & Access' : 'Activity'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                {detailTab === 'overview' && (
                  <>
                    <div className="space-y-1">
                      {[
                        { label: 'Employee ID', value: detailAccount.employee?.employeeCode ?? '—', mono: true, icon: <Mail className="h-4 w-4" /> },
                        { label: 'Role', value: detailAccount.primaryRole, roleBadge: true, icon: <UserCheck className="h-4 w-4" /> },
                        { label: 'Department', value: detailAccount.employee?.department ?? '—', icon: <Building2 className="h-4 w-4" /> },
                        { label: 'Joined On', value: formatDate(detailAccount.createdAt), icon: <Calendar className="h-4 w-4" /> },
                        { label: 'Last Login', value: formatDateTime(detailAccount.lastLoginAt), icon: <Clock className="h-4 w-4" /> },
                      ].map((field) => (
                        <div key={field.label} className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
                          <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                            <span className="text-slate-400">{field.icon}</span>
                            {field.label}
                          </span>
                          {field.roleBadge ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-400">
                              {field.value}
                            </span>
                          ) : (
                            <span className={cn('text-sm font-medium text-slate-900 dark:text-slate-100', field.mono && 'font-mono text-xs')}>{field.value}</span>
                          )}
                        </div>
                      ))}
                      <div className="flex items-center justify-between py-2.5 border-b border-slate-100 dark:border-slate-800">
                        <span className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                          <CheckCircle2 className="h-4 w-4 text-slate-400" />
                          Account Status
                        </span>
                        {getStatusBadge(detailAccount.status)}
                      </div>
                    </div>

                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                      <p className="text-sm font-bold text-slate-900 dark:text-slate-100">Permissions Summary</p>
                      <div className="mt-2 flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <div>
                          <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                            {detailAccount.primaryRole === 'SUPER_ADMIN' ? 'Full system access' : 'Role-based access'}
                          </p>
                          <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
                            {detailAccount.primaryRole === 'SUPER_ADMIN'
                              ? 'Access to all CRM modules, data, and settings.'
                              : `Access based on assigned ${detailAccount.primaryRole} role. Use Roles & Permissions to view detailed module access.`}
                          </p>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {detailTab === 'roles' && (
                  <div className="space-y-4">
                    <div>
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Assigned Roles</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {detailAccount.roleCodes.length > 0
                          ? detailAccount.roleCodes.map((code) => <Badge key={code} variant="default">{code}</Badge>)
                          : <span className="text-sm text-slate-400">None</span>}
                      </div>
                    </div>
                    <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                      <div className="flex items-center gap-2">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Permissions Summary</span>
                      </div>
                      <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">
                        Access based on assigned roles. Use Roles & Permissions to view detailed module access.
                      </p>
                    </div>
                  </div>
                )}

                {detailTab === 'activity' && (
                  <div>
                    {detailLoading ? (
                      <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
                    ) : activityHistory.length > 0 ? (
                      <div className="space-y-2">
                        {activityHistory.slice(0, 15).map((log) => (
                          <div key={log.id} className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/50">
                            <Clock className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                            <div>
                              <p className="font-medium text-slate-700 dark:text-slate-300">{log.action.replace(/_/g, ' ')}</p>
                              <p className="text-slate-500 dark:text-slate-400">{formatDateTime(log.timestamp)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-sm text-slate-500 dark:text-slate-400">No recent activity.</p>}
                  </div>
                )}
              </div>

              <div className="flex gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
                <Button
                  variant="outline"
                  className="flex-1"
                  size="md"
                  onClick={() => void handleEditUser(detailAccount)}
                  disabled={actionBusy}
                >
                  <FileText className="h-4 w-4" /> Edit User
                </Button>
                <Button
                  className="flex-1"
                  size="md"
                  variant="primary"
                  onClick={() => void handleResetPassword(detailAccount)}
                  disabled={actionBusy}
                >
                  <KeyRound className="h-4 w-4" /> Reset Password
                </Button>
              </div>
            </div>
          )}
        </div>

      {/* Status Change Modal */}
      <Modal isOpen={statusModalOpen} onClose={() => { setStatusModalOpen(false); setStatusTarget(null); }} title="Change Account Status" maxWidth="md">
        {statusTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Update status for <strong>{statusTarget.employee?.fullName ?? statusTarget.email}</strong>
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">New Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as typeof newStatus)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="DEACTIVATED">Deactivated</option>
                {statusTarget.isLocked && <option value="UNLOCKED">Unlock Account</option>}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
              <Input
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                placeholder="Administrative reason for this change..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setStatusModalOpen(false); setStatusTarget(null); }}>Cancel</Button>
              <Button onClick={() => void handleStatusChange()} disabled={actionBusy || statusReason.trim().length < 5}>
                {actionBusy ? 'Updating...' : 'Update Status'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Bulk Assign Role Modal */}
      <Modal isOpen={bulkRoleModalOpen} onClose={() => setBulkRoleModalOpen(false)} title="Assign Role" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Assign a role to {selectedIds.size} selected account(s).
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Role</label>
            <select
              value={bulkRoleId}
              onChange={(e) => setBulkRoleId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">Select a role...</option>
              {roleOptions.map((r) => (
                <option key={r.id} value={r.id}>{r.name} ({r.code})</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkRoleModalOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleBulkAssignRole()} disabled={bulkBusy || !bulkRoleId}>
              {bulkBusy ? 'Assigning...' : 'Assign Role'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk Status Modal */}
      <Modal isOpen={bulkStatusModalOpen} onClose={() => setBulkStatusModalOpen(false)} title="Change Status" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Update status for {selectedIds.size} selected account(s).
          </p>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">New Status</label>
            <select
              value={bulkStatus}
              onChange={(e) => setBulkStatus(e.target.value as typeof bulkStatus)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="DEACTIVATED">Deactivated</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
            <Input value={bulkReason} onChange={(e) => setBulkReason(e.target.value)} placeholder="Reason for bulk status change..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBulkStatusModalOpen(false)}>Cancel</Button>
            <Button onClick={() => void handleBulkStatus()} disabled={bulkBusy || bulkReason.trim().length < 5}>
              {bulkBusy ? 'Updating...' : 'Update Status'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Provision Modal */}
      <Modal isOpen={provisionModalOpen} onClose={() => { setProvisionModalOpen(false); setProvisionResult(null); }} title="Provision CRM Account" maxWidth="lg">
        {provisionResult ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-5 w-5" />
                <span className="font-semibold">Account Provisioned</span>
              </div>
              <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-400">{provisionResult.deliveryMessage}</p>
            </div>
            <div className="space-y-2 text-sm">
              <p><span className="text-slate-500 dark:text-slate-400">Email:</span> <strong>{provisionResult.email}</strong></p>
              <p><span className="text-slate-500 dark:text-slate-400">Expires:</span> {provisionResult.expiresAt ? formatDateTime(provisionResult.expiresAt) : '—'}</p>
              {provisionResult.setupToken && (
                <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30">
                  <p className="text-xs font-medium text-amber-800 dark:text-amber-300">Secure Setup Token (single-use, shown once):</p>
                  <code className="mt-1 block break-all text-xs text-amber-900 dark:text-amber-200">{provisionResult.setupToken}</code>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={() => { setProvisionModalOpen(false); setProvisionResult(null); }}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Eligible Employee</label>
              <select
                value={selectedEmployeeId}
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Select an employee without a CRM account...</option>
                {eligibleEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode}) — {emp.department}
                  </option>
                ))}
              </select>
              {eligibleEmployees.length === 0 && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">No eligible employees without CRM accounts.</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Initial Role</label>
              <select
                value={provisionRole}
                onChange={(e) => setProvisionRole(e.target.value as 'EMPLOYEE' | 'HR' | 'FINANCE' | 'PROJECT_MANAGER' | 'SALES_MANAGER')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="HR">HR</option>
                <option value="FINANCE">Finance</option>
                <option value="PROJECT_MANAGER">Project Manager</option>
                <option value="SALES_MANAGER">Sales Manager</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setProvisionModalOpen(false)}>Cancel</Button>
              <Button onClick={() => void handleProvision()} disabled={provisioning || !selectedEmployeeId}>
                {provisioning ? 'Provisioning...' : 'Provision Account'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      </div>
    </PageContainer>
  );
}
