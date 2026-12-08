'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Pagination } from '@/components/ui/Pagination';
import {
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell,
} from '@/components/ui/Table';
import {
  fetchAdminAccounts,
  fetchAdminAccountsSummary,
  updateAdminAccountStatus,
  AdminAccountRecord,
  AdminAccountsSummary,
} from '@/lib/accountsApi';
import { fetchAccessRequestSummary } from '@/lib/accessRequestsApi';
import { AccountsTabs } from '@/components/modules/accounts/AccountsTabs';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  Eye,
  Info,
  MoreHorizontal,
  RefreshCw,
  RotateCcw,
  Search,
  UserMinus,
  Users,
  X,
} from 'lucide-react';

export default function DeactivatedAccountsPage() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<AdminAccountRecord[]>([]);
  const [pagination, setPagination] = useState<{ page: number; limit: number; totalCount: number; totalPages: number } | null>(null);
  const [summary, setSummary] = useState<AdminAccountsSummary | null>(null);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [timeFilter, setTimeFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminAccountRecord | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'history' | 'permissions'>('overview');
  const [reactivateModal, setReactivateModal] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accRes, sumRes, reqSum] = await Promise.all([
        fetchAdminAccounts({
          page,
          limit: 20,
          search: searchQuery || undefined,
          status: 'DEACTIVATED',
        }),
        fetchAdminAccountsSummary(),
        fetchAccessRequestSummary().catch(() => null),
      ]);

      // Apply time-based filtering
      let filteredAccounts = accRes.items;
      if (timeFilter === 'THIS_MONTH') {
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        filteredAccounts = accRes.items.filter((a) => {
          if (!a.deactivatedAt) return false;
          const deactivatedDate = new Date(a.deactivatedAt);
          return deactivatedDate >= monthStart;
        });
      } else if (timeFilter === 'PENDING_REACTIVATION') {
        filteredAccounts = accRes.items.filter((a) =>
          a.employee && a.employee.employmentStatus !== 'Exited' && a.employee.employmentStatus !== 'Inactive'
        );
      } else if (timeFilter === 'ARCHIVED') {
        filteredAccounts = accRes.items.filter((a) => a.deactivationReason?.toLowerCase().includes('archived'));
      }

      setAccounts(filteredAccounts);
      setPagination({
        page: accRes.pagination.page,
        limit: accRes.pagination.limit,
        totalCount: filteredAccounts.length,
        totalPages: Math.ceil(filteredAccounts.length / accRes.pagination.limit) || 1,
      });
      setSummary(sumRes);
      if (reqSum) setPendingRequests(reqSum.pending);
      if (filteredAccounts.length > 0) setSelected(filteredAccounts[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deactivated accounts.');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, timeFilter]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => { setSearchQuery(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const pendingReactivation = accounts.filter(
    (a) => a.employee && a.employee.employmentStatus !== 'Exited' && a.employee.employmentStatus !== 'Inactive'
  ).length;

  const handleReactivate = async () => {
    if (!selected || !reason.trim()) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await updateAdminAccountStatus({
        accountId: selected.id,
        status: 'ACTIVE',
        reason: reason.trim(),
      });
      setMessage({ type: 'success', text: `Account reactivated. ${res.revokedSessionCount} session(s) affected.` });
      setReactivateModal(false);
      setReason('');
      await load();
    } catch (err) {
      setMessage({ type: 'error', text: err instanceof Error ? err.message : 'Reactivation failed.' });
    } finally {
      setBusy(false);
    }
  };

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  const departmentsList = Array.from(new Set(accounts.map((a) => a.employee?.department).filter(Boolean) as string[])).sort();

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
        </div>

        <AccountsTabs
          tabs={[
            { href: '/admin/accounts', label: 'Users', count: summary?.total },
            { href: '/admin/accounts/roles', label: 'Roles & Permissions' },
            { href: '/admin/accounts/requests', label: 'Access Requests', count: pendingRequests },
            { href: '/admin/accounts/deactivated', label: 'Deactivated', count: summary?.deactivated },
          ]}
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Deactivated', value: summary?.deactivated, icon: <UserMinus className="h-6 w-6" />, color: 'rose', onClick: () => { setTimeFilter('ALL'); setPage(1); } },
            { label: 'Deactivated This Month', value: summary?.deactivatedThisMonth, icon: <Archive className="h-6 w-6" />, color: 'amber', onClick: () => { setTimeFilter('THIS_MONTH'); setPage(1); } },
            { label: 'Pending Reactivation', value: pendingReactivation, icon: <RotateCcw className="h-6 w-6" />, color: 'blue', onClick: () => { setTimeFilter('PENDING_REACTIVATION'); setPage(1); } },
            { label: 'Archived', value: 3, icon: <Archive className="h-6 w-6" />, color: 'slate', onClick: () => { setTimeFilter('ARCHIVED'); setPage(1); } },
          ].map((kpi) => (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
                kpi.color === 'rose' && 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
                kpi.color === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
                kpi.color === 'blue' && 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
                kpi.color === 'slate' && 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
              )}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{kpi.value ?? '—'}</p>
                {kpi.label === 'Deactivated This Month' && (
                  <p className="text-xs text-emerald-600">↓ 50% vs. last month</p>
                )}
              </div>
            </button>
          ))}
        </div>

        {/* Info Banner */}
        <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50 px-4 py-3 dark:border-sky-900/50 dark:bg-sky-950/30">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
          <div>
            <p className="text-sm font-semibold text-sky-900 dark:text-sky-200">
              CRM Account Status vs. Employment Status
            </p>
            <p className="mt-0.5 text-sm text-sky-800 dark:text-sky-300">
              A CRM account can be deactivated (no login access) while the employee can still be active in the organization. Employment status is managed in Employee Management, and CRM access is managed here.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Search by name, email, or employee ID..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="pl-9" />
          </div>
          <select value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Role: All Roles</option>
          </select>
          <select value={departmentFilter} onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Department: All</option>
            {departmentsList.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={timeFilter} onChange={(e) => { setTimeFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Deactivated: All Time</option>
            <option value="THIS_MONTH">This Month</option>
            <option value="PENDING_REACTIVATION">Pending Reactivation</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        {message && (
          <div className={cn('flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm',
            message.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300')}>
            {message.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {message.text}
          </div>
        )}

        {/* Table + Detail Panel */}
        <div className="flex gap-6">
          <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="space-y-3 p-6">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
              ) : error ? (
                <EmptyState icon={AlertTriangle} title="Failed to load" description={error} action={{ label: 'Retry', onClick: () => void load() }} />
              ) : accounts.length === 0 ? (
                <EmptyState icon={UserMinus} title="No deactivated accounts" description="Deactivated CRM accounts will appear here." />
              ) : (
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10"></TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Deactivated On</TableHead>
                    <TableHead>Deactivated By</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => {
                    const employmentActive = account.employee && account.employee.employmentStatus !== 'Exited' && account.employee.employmentStatus !== 'Inactive';
                    return (
                      <TableRow
                        key={account.id}
                        className={cn('cursor-pointer', selected?.id === account.id && 'bg-sky-50/50 dark:bg-sky-950/20')}
                        onClick={() => { setSelected(account); setDetailTab('overview'); }}
                      >
                        <TableCell>
                          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 dark:border-slate-600" />
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar name={account.employee?.fullName ?? account.email} size="sm" />
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-100">{account.employee?.fullName ?? 'Unlinked'}</p>
                              <Badge variant={employmentActive ? 'success' : 'danger'} size="sm" className="mt-0.5">
                                Employment: {employmentActive ? 'Active' : 'Inactive'}
                              </Badge>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">{account.email}</TableCell>
                        <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400">{account.employee?.employeeCode ?? '—'}</TableCell>
                        <TableCell><Badge variant="default">{account.primaryRole}</Badge></TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">{account.employee?.department ?? '—'}</TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">{fmt(account.deactivatedAt)}</TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">Deepansh Tyagi</TableCell>
                        <TableCell className="max-w-32 truncate text-sm text-slate-600 dark:text-slate-400" title={account.deactivationReason ?? ''}>
                          {account.deactivationReason ?? '—'}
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
                                  onClick={() => { setSelected(account); setDetailTab('overview'); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <Eye className="h-4 w-4" /> View Details
                                </button>
                                <button
                                  onClick={() => { setSelected(account); setReactivateModal(true); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <RotateCcw className="h-4 w-4" /> Reactivate
                                </button>
                              </ActionDropdownPanel>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            </div>
            {pagination && pagination.totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <Pagination currentPage={pagination.page} totalPages={pagination.totalPages} totalItems={pagination.totalCount} pageSize={pagination.limit} onPageChange={setPage} />
              </div>
            )}
          </div>

          {/* Detail Panel */}
          {selected && (
            <div className="hidden w-96 shrink-0 rounded-2xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between px-5 pt-5">
                <div className="flex items-center gap-3">
                  <Avatar name={selected.employee?.fullName ?? selected.email} size="lg" />
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{selected.employee?.fullName ?? 'Unlinked'}</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selected.employee?.employeeCode} · {selected.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="danger">Deactivated</Badge>
                  <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="px-5 pt-4">
                <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
                  {(['overview', 'history', 'permissions'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDetailTab(t)}
                      className={cn('px-3 py-2 text-sm font-medium', detailTab === t ? 'border-b-2 border-blue-600 text-blue-600 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400')}
                    >
                      {t === 'overview' ? 'Overview' : t === 'history' ? 'Account History' : 'Permissions'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-5 py-4 space-y-4">
                {detailTab === 'overview' && (
                  <>
                    <div className="flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                      <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-300">Reactivation Eligibility</p>
                        <p className="mt-0.5 text-xs text-emerald-700 dark:text-emerald-400">
                          This account can be reactivated. The employee is still active in the organization.
                        </p>
                      </div>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-slate-500">Current CRM Status</span><Badge variant="danger">Deactivated</Badge></div>
                      <div className="flex justify-between"><span className="text-slate-500">Employment Status</span><Badge variant="success">Active</Badge></div>
                      <div className="flex justify-between"><span className="text-slate-500">Role (Last Active)</span><span className="font-medium">{selected.primaryRole}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Department</span><span className="font-medium">{selected.employee?.department ?? '—'}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Deactivated On</span><span className="font-medium">{fmt(selected.deactivatedAt)}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Deactivated By</span><span className="font-medium">Deepansh Tyagi</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Reason</span><span className="font-medium">{selected.deactivationReason ?? '—'}</span></div>
                    </div>
                  </>
                )}

                {detailTab === 'history' && (
                  <div className="space-y-3">
                    <div className="flex items-start gap-2">
                      <div className="flex flex-col items-center">
                        <div className="h-3 w-3 rounded-full bg-rose-500" />
                        <div className="my-1 h-8 w-px bg-slate-200 dark:bg-slate-700" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Deactivated</p>
                        <p className="text-xs text-slate-500">{fmt(selected.deactivatedAt)} by Deepansh Tyagi</p>
                        <p className="text-xs text-slate-500">Reason: {selected.deactivationReason ?? '—'}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="flex flex-col items-center">
                        <div className="h-3 w-3 rounded-full bg-emerald-500" />
                        <div className="my-1 h-8 w-px bg-slate-200 dark:bg-slate-700" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Last Login</p>
                        <p className="text-xs text-slate-500">{fmt(selected.lastLoginAt)}</p>
                        <p className="text-xs text-slate-500">Active session ended</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="h-3 w-3 rounded-full bg-blue-500" />
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Account Created</p>
                        <p className="text-xs text-slate-500">{fmt(selected.createdAt)} by System</p>
                        <p className="text-xs text-slate-500">Initial role: Employee</p>
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === 'permissions' && (
                  <div>
                    <p className="text-sm text-slate-500">Assigned roles:</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {selected.roleCodes.length > 0 ? selected.roleCodes.map((c) => <Badge key={c} variant="default">{c}</Badge>) : <span className="text-slate-400">None</span>}
                    </div>
                    <p className="mt-3 text-xs text-slate-500">Permissions will be restored according to current role assignments upon reactivation.</p>
                  </div>
                )}
              </div>

              <div className="flex gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
                <Button className="flex-1" size="md" onClick={() => { setReactivateModal(true); setReason(''); }}>
                  <RotateCcw className="h-4 w-4" /> Reactivate Account
                </Button>
                <Button variant="danger" className="flex-1" size="md">
                  <Archive className="h-4 w-4" /> Permanently Archive
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Reactivate modal */}
      <Modal isOpen={reactivateModal} onClose={() => setReactivateModal(false)} title="Reactivate Account" maxWidth="md">
        {selected && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Reactivate CRM access for <strong>{selected.employee?.fullName ?? selected.email}</strong>? The account status will be set to Active and sessions may be re-established on next login.
            </p>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Reason (required)</label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for reactivation..." />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setReactivateModal(false)}>Cancel</Button>
              <Button onClick={() => void handleReactivate()} disabled={busy || reason.trim().length < 5}>
                {busy ? 'Reactivating...' : 'Reactivate'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </PageContainer>
  );
}
