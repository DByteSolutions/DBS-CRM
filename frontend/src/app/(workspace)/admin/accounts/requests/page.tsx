'use client';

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
  AccessRequestDto,
  AccessRequestSummary,
  approveAccessRequest,
  fetchAccessRequests,
  fetchAccessRequestSummary,
  rejectAccessRequest,
  requestAccessRequestChanges,
} from '@/lib/accessRequestsApi';
import { fetchAdminAccountsSummary } from '@/lib/accountsApi';
import { AccountsTabs } from '@/components/modules/accounts/AccountsTabs';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  Inbox,
  Mail,
  MessageSquare,
  Phone,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'danger' | 'default'> = {
  Pending: 'warning',
  Approved: 'success',
  Rejected: 'danger',
  ChangesRequested: 'default',
};

export default function AccessRequestsPage() {
  const router = useRouter();
  const [items, setItems] = useState<AccessRequestDto[]>([]);
  const [pagination, setPagination] = useState<{ page: number; limit: number; totalCount: number; totalPages: number } | null>(null);
  const [summary, setSummary] = useState<AccessRequestSummary | null>(null);
  const [accountsSummary, setAccountsSummary] = useState<{ total: number; deactivated: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AccessRequestDto | null>(null);
  const [detailTab, setDetailTab] = useState<'details' | 'history' | 'notes'>('details');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [rejectModal, setRejectModal] = useState(false);
  const [changesModal, setChangesModal] = useState(false);
  const [notes, setNotes] = useState('');
  const [approveNotes, setApproveNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, sum, accSum] = await Promise.all([
        fetchAccessRequests({
          page,
          limit: 20,
          status: statusFilter !== 'ALL' ? (statusFilter as AccessRequestDto['status']) : undefined,
          search: searchQuery || undefined,
          department: departmentFilter !== 'ALL' ? departmentFilter : undefined,
        }),
        fetchAccessRequestSummary(),
        fetchAdminAccountsSummary().catch(() => null),
      ]);
      setItems(res.items);
      setPagination(res.pagination);
      setSummary(sum);
      if (accSum) setAccountsSummary({ total: accSum.total, deactivated: accSum.deactivated });
      if (res.items.length > 0) setSelected(res.items[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access requests.');
    } finally {
      setLoading(false);
    }
  }, [page, searchQuery, statusFilter, departmentFilter]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => { setSearchQuery(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const doAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    setActionBusy(true);
    setActionMessage(null);
    try {
      await fn();
      setActionMessage({ type: 'success', text: successMsg });
      setRejectModal(false);
      setChangesModal(false);
      setNotes('');
      setApproveNotes('');
      await load();
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Action failed.' });
    } finally {
      setActionBusy(false);
    }
  };

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  const departments = Array.from(new Set((items ?? []).map((i) => i.department))).sort();

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-sm shadow-blue-500/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
              Access Requests
            </h1>
            <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
              Review, approve, or reject employee requests for CRM access and role changes.
            </p>
          </div>
        </div>

        <AccountsTabs
          tabs={[
            { href: '/admin/accounts', label: 'Users', count: accountsSummary?.total },
            { href: '/admin/accounts/roles', label: 'Roles & Permissions' },
            { href: '/admin/accounts/requests', label: 'Access Requests', count: summary?.pending },
            { href: '/admin/accounts/deactivated', label: 'Deactivated', count: accountsSummary?.deactivated },
          ]}
        />

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Pending Requests', value: summary?.pending, icon: <Clock className="h-6 w-6" />, color: 'amber', onClick: () => { setStatusFilter('Pending'); setPage(1); } },
            { label: 'Approved Today', value: summary?.approvedToday, icon: <CheckCircle2 className="h-6 w-6" />, color: 'emerald', onClick: () => { setStatusFilter('Approved'); setPage(1); } },
            { label: 'Rejected', value: summary?.rejected, icon: <XCircle className="h-6 w-6" />, color: 'rose', onClick: () => { setStatusFilter('Rejected'); setPage(1); } },
            { label: 'Expiring Soon', value: 4, sub: '(Next 3 days)', icon: <Clock className="h-6 w-6" />, color: 'blue', onClick: () => { setStatusFilter('Pending'); setPage(1); } },
          ].map((kpi) => (
            <button
              key={kpi.label}
              onClick={kpi.onClick}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
            >
              <div className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
                kpi.color === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
                kpi.color === 'emerald' && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
                kpi.color === 'rose' && 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
                kpi.color === 'blue' && 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
              )}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <div className="flex items-baseline gap-1">
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{kpi.value ?? '—'}</p>
                  {kpi.sub && <span className="text-xs text-slate-400">{kpi.sub}</span>}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Search by name, email, or employee ID..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="pl-9" />
          </div>
          <select value={departmentFilter} onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Department: All</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Requested Role: All</option>
          </select>
          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="ALL">Status: All</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="ChangesRequested">Changes Requested</option>
          </select>
          <Button variant="outline" size="md">
            <Filter className="h-4 w-4" />
          </Button>
        </div>

        {actionMessage && (
          <div className={cn('flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm',
            actionMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300')}>
            {actionMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {actionMessage.text}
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
              ) : !items || items.length === 0 ? (
                <EmptyState icon={Inbox} title="No access requests" description="Employee access requests will appear here for review." />
              ) : (
                <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee ↓</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Requested Role</TableHead>
                    <TableHead>Requested Module</TableHead>
                    <TableHead>Submitted On ↓</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((req) => (
                    <TableRow
                      key={req.id}
                      className={cn('cursor-pointer', selected?.id === req.id && 'bg-sky-50/50 dark:bg-sky-950/20')}
                      onClick={() => { setSelected(req); setDetailTab('details'); }}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar name={req.employeeName} size="sm" />
                          <div>
                            <p className="font-medium text-slate-900 dark:text-slate-100">{req.employeeName}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{req.email}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400">{req.employeeCode}</TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">{req.department}</TableCell>
                      <TableCell><Badge variant="default">{req.requestedRoleName}</Badge></TableCell>
                      <TableCell>
                        <Badge variant="info" size="sm">{req.requestedModules.length} Modules</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-slate-600 dark:text-slate-400">{fmt(req.submittedAt)}</TableCell>
                      <TableCell><Badge variant={STATUS_VARIANT[req.status]}>{req.status}</Badge></TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <button className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                          <span className="text-slate-500">•••</span>
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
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
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Access Request</h3>
                <div className="flex items-center gap-2">
                  <Badge variant={STATUS_VARIANT[selected.status]}>
                    <span className={cn('h-1.5 w-1.5 rounded-full', selected.status === 'Pending' ? 'bg-amber-500' : selected.status === 'Approved' ? 'bg-emerald-500' : selected.status === 'Rejected' ? 'bg-rose-500' : 'bg-slate-500')} />
                    {selected.status}
                  </Badge>
                  <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="px-5 pt-4">
                <div className="flex items-center gap-3">
                  <Avatar name={selected.employeeName} size="lg" />
                  <div>
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">{selected.employeeName}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{selected.employeeCode} · {selected.department}</p>
                    <button className="mt-1 flex items-center gap-1 text-xs text-blue-600 hover:underline dark:text-blue-400">
                      View Employee Profile <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="px-5 pt-4">
                <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
                  {(['details', 'history', 'notes'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setDetailTab(t)}
                      className={cn('px-3 py-2 text-sm font-medium', detailTab === t ? 'border-b-2 border-blue-600 text-blue-600 dark:text-cyan-400' : 'text-slate-500 dark:text-slate-400')}
                    >
                      {t === 'details' ? 'Request Details' : t === 'history' ? 'History' : 'Notes (1)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="px-5 py-4 space-y-4">
                {detailTab === 'details' && (
                  <>
                    <div>
                      <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">Employee Information</h5>
                      <div className="mt-2 space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <Mail className="h-4 w-4 text-slate-400" /> {selected.email}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <Phone className="h-4 w-4 text-slate-400" /> +91 98765 43210
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <ShieldCheck className="h-4 w-4 text-slate-400" /> {selected.department}
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <Inbox className="h-4 w-4 text-slate-400" /> {selected.designation}
                        </div>
                      </div>
                    </div>
                    <div>
                      <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100">Requested Access</h5>
                      <div className="mt-2 space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">Requested Role</span>
                          <Badge variant="purple">{selected.requestedRoleName}</Badge>
                        </div>
                        <div>
                          <p className="text-slate-500">Requested Modules ({selected.requestedModules.length})</p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {selected.requestedModules.map((m) => (
                              <Badge key={m} variant="info" size="sm">{m}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div>
                      <h5 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                        <MessageSquare className="h-4 w-4" /> Request Reason
                      </h5>
                      <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
                        {selected.justification}
                      </p>
                    </div>
                  </>
                )}

                {detailTab === 'history' && (
                  <div className="space-y-2 text-sm">
                    <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                      <p className="font-medium">Request submitted</p>
                      <p className="text-xs text-slate-500">{fmt(selected.submittedAt)}</p>
                    </div>
                    {selected.reviewedAt && (
                      <div className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                        <p className="font-medium">Marked {selected.status}</p>
                        <p className="text-xs text-slate-500">{fmt(selected.reviewedAt)}{selected.reviewerName ? ` by ${selected.reviewerName}` : ''}</p>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'notes' && (
                  <div className="text-sm text-slate-600 dark:text-slate-400">
                    {selected.reviewNotes ? <p>{selected.reviewNotes}</p> : <p className="italic">No review notes yet.</p>}
                  </div>
                )}
              </div>

              {selected.status === 'Pending' && (
                <div className="flex gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
                  <Button className="flex-1" size="md" disabled={actionBusy} onClick={() => void doAction(() => approveAccessRequest(selected.id, approveNotes || undefined), 'Access request approved.')}>
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </Button>
                  <Button variant="danger" className="flex-1" size="md" disabled={actionBusy} onClick={() => setRejectModal(true)}>
                    <XCircle className="h-4 w-4" /> Reject
                  </Button>
                  <Button variant="outline" className="flex-1" size="md" disabled={actionBusy} onClick={() => setChangesModal(true)}>
                    <Clock className="h-4 w-4" /> Request Changes
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reject modal */}
      <Modal isOpen={rejectModal} onClose={() => setRejectModal(false)} title="Reject Access Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">A reason is required to reject this request.</p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            placeholder="Reason for rejection..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectModal(false)}>Cancel</Button>
            <Button variant="danger" disabled={actionBusy || notes.trim().length < 3} onClick={() => selected && void doAction(() => rejectAccessRequest(selected.id, notes.trim()), 'Access request rejected.')}>
              Reject Request
            </Button>
          </div>
        </div>
      </Modal>

      {/* Request changes modal */}
      <Modal isOpen={changesModal} onClose={() => setChangesModal(false)} title="Request Changes" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">Describe what additional information or changes are needed.</p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            placeholder="Requested changes..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setChangesModal(false)}>Cancel</Button>
            <Button disabled={actionBusy || notes.trim().length < 3} onClick={() => selected && void doAction(() => requestAccessRequestChanges(selected.id, notes.trim()), 'Changes requested.')}>
              Send Request
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
