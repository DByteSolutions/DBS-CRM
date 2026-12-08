'use client';

import { ActionDropdownPanel } from '@/components/ui/ActionDropdown';
import React, { useCallback, useEffect, useState } from 'react';
import {
  FileText,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  MoreHorizontal,
  Eye,
  History,
  X,
  ChevronDown,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/Table';
import { Avatar } from '@/components/ui/Avatar';
import { Pagination } from '@/components/ui/Pagination';
import { Skeleton } from '@/components/ui/Skeleton';
import { EmptyState } from '@/components/shared/EmptyState';
import { Textarea } from '@/components/ui/Textarea';
import { cn } from '@/lib/utils';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { exportTabularData } from '@/lib/exportUtils';
import type { ExportFormat } from '@/lib/exportUtils';
import {
  listEmployeeRequests,
  getEmployeeRequestSummary,
  approveEmployeeRequest,
  rejectEmployeeRequest,
  getRequestHistory,
  EmployeeRequest,
  EmployeeRequestStatus,
  EmployeeRequestType,
  RequestHistoryEntry,
} from '@/lib/employeeRequestsApi';

type TabType = 'all' | 'pending-approval' | 'mine';

const REQUEST_TYPE_LABELS: Record<EmployeeRequestType, string> = {
  WFH: 'Work From Home',
  WFO: 'Work From Office',
  FIELD_WORK: 'Field Work / Client Visit',
  HYBRID_CHANGE: 'Hybrid Schedule',
  HALF_DAY: 'Half Day',
  LEAVE: 'Leave Application',
  SHORT_LEAVE: 'Short Leave / Early Departure',
  LATE_ARRIVAL: 'Late Arrival Permission',
  ATTENDANCE_REGULARIZATION: 'Attendance Regularization',
  COMP_OFF: 'Compensatory Off',
  OPTIONAL_HOLIDAY: 'Optional Holiday',
  WORK_ON_OFF_DAY: 'Work on Holiday / Weekly Off',
  OTHER: 'Other HR Request',
};

const STATUS_COLORS: Record<EmployeeRequestStatus, string> = {
  Pending: 'bg-amber-100 text-amber-800 border-amber-300',
  Approved: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  Rejected: 'bg-rose-100 text-rose-800 border-rose-300',
  Cancelled: 'bg-slate-100 text-slate-600 border-slate-300',
  MoreInfoRequired: 'bg-blue-100 text-blue-800 border-blue-300',
};

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<EmployeeRequest[]>([]);
  const [summary, setSummary] = useState<{ total: number; pending: number; approved: number; rejected: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<TabType>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [requestTypeFilter, setRequestTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<{ page: number; limit: number; totalCount: number; totalPages: number } | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<EmployeeRequest | null>(null);
  const [requestHistory, setRequestHistory] = useState<RequestHistoryEntry[]>([]);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [approveModalOpen, setApproveModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [actionNotes, setActionNotes] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [reqRes, sumRes] = await Promise.all([
        listEmployeeRequests({
          page,
          limit: 20,
          view: activeTab,
          search: searchQuery || undefined,
          requestType: requestTypeFilter !== 'ALL' ? (requestTypeFilter as EmployeeRequestType) : undefined,
          status: statusFilter !== 'ALL' ? (statusFilter as EmployeeRequestStatus) : undefined,
        }),
        getEmployeeRequestSummary(activeTab),
      ]);
      setRequests(reqRes.items ?? []);
      setPagination(reqRes.pagination ?? null);
      setSummary(sumRes ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests.');
    } finally {
      setLoading(false);
    }
  }, [page, activeTab, searchQuery, requestTypeFilter, statusFilter]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const t = setTimeout(() => { setSearchQuery(searchInput.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleSelectRequest = async (req: EmployeeRequest) => {
    setSelectedRequest(req);
    try {
      const history = await getRequestHistory(req.id);
      setRequestHistory(history);
    } catch {
      setRequestHistory([]);
    }
  };

  const handleApprove = async () => {
    if (!selectedRequest) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await approveEmployeeRequest(selectedRequest.id, actionNotes);
      setActionMessage({ type: 'success', text: 'Request approved.' });
      setApproveModalOpen(false);
      setActionNotes('');
      await load();
      const history = await getRequestHistory(selectedRequest.id);
      setRequestHistory(history);
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to approve.' });
    } finally {
      setActionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    setActionBusy(true);
    setActionMessage(null);
    try {
      await rejectEmployeeRequest(selectedRequest.id, actionNotes);
      setActionMessage({ type: 'success', text: 'Request rejected.' });
      setRejectModalOpen(false);
      setActionNotes('');
      await load();
      const history = await getRequestHistory(selectedRequest.id);
      setRequestHistory(history);
    } catch (err) {
      setActionMessage({ type: 'error', text: err instanceof Error ? err.message : 'Failed to reject.' });
    } finally {
      setActionBusy(false);
    }
  };

  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  const fmtTime = (iso: string) =>
    new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  const handleExport = async (format: ExportFormat) => {
    try {
      const allData = await listEmployeeRequests({
        page: 1,
        limit: 1000,
        view: activeTab,
        requestType: requestTypeFilter !== 'ALL' ? (requestTypeFilter as EmployeeRequestType) : undefined,
        status: statusFilter !== 'ALL' ? (statusFilter as EmployeeRequestStatus) : undefined,
      });

      const headers = [
        'Request ID', 'Employee', 'Employee Code', 'Department',
        'Designation', 'Request Type', 'Start Date', 'End Date',
        'Submitted On', 'Status', 'Approver', 'Reason', 'Resolution Notes',
      ];

      const rows = (allData.items ?? []).map((r) => [
        r.requestId,
        r.employeeName,
        r.employeeCode,
        r.employeeDepartment,
        r.employeeDesignation,
        REQUEST_TYPE_LABELS[r.requestType] ?? r.requestType,
        r.startDate,
        r.endDate,
        fmt(r.submittedAt),
        r.status,
        r.assignedApproverName ?? '—',
        r.reason,
        r.resolutionNotes ?? '—',
      ]);

      exportTabularData({
        filenamePrefix: 'employee-requests',
        title: 'Employee Requests & Approvals',
        headers,
        rows,
        format,
      });
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-sm shadow-indigo-500/30">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[22px] font-bold text-[#202844] leading-tight dark:text-slate-100">
                Employee Requests
              </h1>
              <p className="mt-0.5 text-sm text-[#64718A] dark:text-slate-400">
                All leave, attendance, and work arrangement requests across the organisation.
              </p>
            </div>
          </div>
          <ExportDropdown onExport={handleExport} />
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total', value: summary?.total, icon: <FileText className="h-6 w-6" />, color: 'blue', tab: 'all' as TabType },
            { label: 'Pending', value: summary?.pending, icon: <Clock className="h-6 w-6" />, color: 'amber', tab: 'pending-approval' as TabType },
            { label: 'Approved', value: summary?.approved, icon: <CheckCircle2 className="h-6 w-6" />, color: 'emerald', status: 'Approved' },
            { label: 'Rejected', value: summary?.rejected, icon: <XCircle className="h-6 w-6" />, color: 'rose', status: 'Rejected' },
          ].map((kpi) => (
            <button
              key={kpi.label}
              onClick={() => {
                if ('tab' in kpi && kpi.tab) { setActiveTab(kpi.tab); setStatusFilter('ALL'); }
                if ('status' in kpi && kpi.status) { setStatusFilter(kpi.status); }
                setPage(1);
              }}
              className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
                kpi.color === 'blue' && 'bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400',
                kpi.color === 'amber' && 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
                kpi.color === 'emerald' && 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
                kpi.color === 'rose' && 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
              )}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                <p className="mt-0.5 text-2xl font-bold text-slate-900 dark:text-slate-100">{kpi.value ?? '—'}</p>
              </div>
            </button>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
          {([
            { key: 'all' as TabType, label: 'All Requests' },
            { key: 'pending-approval' as TabType, label: 'Pending Approval' },
            { key: 'mine' as TabType, label: 'My Requests' },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setPage(1); }}
              className={cn(
                'flex-1 rounded-lg px-4 py-2 text-sm font-medium transition-all',
                activeTab === tab.key
                  ? 'bg-white text-blue-600 shadow-sm dark:bg-slate-700 dark:text-blue-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search by employee name, request ID or reason..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <select
            value={requestTypeFilter}
            onChange={(e) => { setRequestTypeFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Type: All</option>
            {Object.entries(REQUEST_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="ALL">Status: All</option>
            <option value="Pending">Pending</option>
            <option value="Approved">Approved</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
            <option value="MoreInfoRequired">More Info Required</option>
          </select>
        </div>

        {actionMessage && (
          <div className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm',
            actionMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300'
          )}>
            {actionMessage.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {actionMessage.text}
          </div>
        )}

        {/* Table + Detail Panel */}
        <div className="flex gap-6">
          <div className="flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="overflow-x-auto">
              {loading ? (
                <div className="space-y-3 p-6">
                  {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : error ? (
                <div className="p-8 text-center">
                  <AlertTriangle className="mx-auto mb-2 h-8 w-8 text-rose-400" />
                  <p className="text-sm text-rose-600">{error}</p>
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>Retry</Button>
                </div>
              ) : requests.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No requests found"
                  description="No employee requests match your current filters."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-32">Request ID</TableHead>
                      <TableHead>Employee</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Dates</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Approver</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {requests.map((req) => (
                      <TableRow
                        key={req.id}
                        onClick={() => void handleSelectRequest(req)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          selectedRequest?.id === req.id
                            ? 'bg-indigo-50/50 dark:bg-indigo-950/20'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        )}
                      >
                        <TableCell className="font-mono text-xs text-slate-600 dark:text-slate-400">
                          {req.requestId}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Avatar name={req.employeeName} size="sm" />
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{req.employeeName}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{req.employeeCode} · {req.employeeDepartment}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-slate-700 dark:text-slate-300">
                          {REQUEST_TYPE_LABELS[req.requestType]}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                          {fmt(req.startDate)}{req.startDate !== req.endDate ? ` – ${fmt(req.endDate)}` : ''}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                          {fmt(req.submittedAt)}
                        </TableCell>
                        <TableCell className="text-sm text-slate-600 dark:text-slate-400">
                          {req.assignedApproverName ?? '—'}
                        </TableCell>
                        <TableCell>
                          <Badge variant="default" className={STATUS_COLORS[req.status]}>
                            {req.status}
                          </Badge>
                        </TableCell>
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <div className="relative">
                            <button
                              data-action-dropdown-trigger
                              aria-expanded={openMenuId === req.id}
                              aria-label="More actions"
                              onClick={() => setOpenMenuId(openMenuId === req.id ? null : req.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <MoreHorizontal className="h-4 w-4 text-slate-500" />
                            </button>
                            {openMenuId === req.id && (
                              <ActionDropdownPanel
                                onDismiss={() => setOpenMenuId(null)}
                                className="w-44 rounded-xl border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-800"
                              >
                                <button
                                  onClick={() => { void handleSelectRequest(req); setOpenMenuId(null); }}
                                  className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700"
                                >
                                  <Eye className="h-4 w-4" /> View Details
                                </button>
                                {req.status === 'Pending' && (
                                  <>
                                    <button
                                      onClick={() => { setSelectedRequest(req); setApproveModalOpen(true); setOpenMenuId(null); }}
                                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                                    >
                                      <CheckCircle2 className="h-4 w-4" /> Approve
                                    </button>
                                    <button
                                      onClick={() => { setSelectedRequest(req); setRejectModalOpen(true); setOpenMenuId(null); }}
                                      className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
                                    >
                                      <XCircle className="h-4 w-4" /> Reject
                                    </button>
                                  </>
                                )}
                              </ActionDropdownPanel>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
            {pagination && pagination.totalPages > 1 && (
              <div className="border-t border-slate-200 px-4 py-3 dark:border-slate-800">
                <Pagination
                  currentPage={pagination.page}
                  totalPages={pagination.totalPages}
                  totalItems={pagination.totalCount}
                  pageSize={pagination.limit}
                  onPageChange={setPage}
                />
              </div>
            )}
          </div>

          {/* Detail Panel */}
          {selectedRequest && (
            <div className="hidden w-96 shrink-0 rounded-2xl border border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {REQUEST_TYPE_LABELS[selectedRequest.requestType]}
                  </h3>
                  <p className="font-mono text-xs text-slate-500">{selectedRequest.requestId}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="default" className={STATUS_COLORS[selectedRequest.status]}>
                    {selectedRequest.status}
                  </Badge>
                  <button onClick={() => setSelectedRequest(null)} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 px-5 py-4">
                <div className="flex items-center gap-3">
                  <Avatar name={selectedRequest.employeeName} size="md" />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{selectedRequest.employeeName}</p>
                    <p className="text-xs text-slate-500">{selectedRequest.employeeCode} · {selectedRequest.employeeDepartment}</p>
                    <p className="text-xs text-slate-400">{selectedRequest.employeeDesignation}</p>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-50 p-3 space-y-2 dark:bg-slate-800/50">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Dates</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {fmt(selectedRequest.startDate)}
                      {selectedRequest.startDate !== selectedRequest.endDate ? ` – ${fmt(selectedRequest.endDate)}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Submitted</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{fmtTime(selectedRequest.submittedAt)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Approver</span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">{selectedRequest.assignedApproverName ?? '—'}</span>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Reason</p>
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                    {selectedRequest.reason}
                  </p>
                </div>

                {selectedRequest.resolutionNotes && (
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Resolution Notes</p>
                    <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
                      {selectedRequest.resolutionNotes}
                    </p>
                  </div>
                )}

                {/* Approval History */}
                {requestHistory.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">History</p>
                    <div className="space-y-2">
                      {requestHistory.map((entry) => (
                        <div key={entry.id} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{entry.action}</span>
                            <span className="text-[10px] text-slate-400">{fmtTime(entry.timestamp)}</span>
                          </div>
                          <p className="text-xs text-slate-500">by {entry.actorName}</p>
                          {entry.comment && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 italic">"{entry.comment}"</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {selectedRequest.status === 'Pending' && (
                <div className="flex gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800">
                  <Button
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                    size="md"
                    disabled={actionBusy}
                    onClick={() => setApproveModalOpen(true)}
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve
                  </Button>
                  <Button
                    variant="danger"
                    className="flex-1"
                    size="md"
                    disabled={actionBusy}
                    onClick={() => setRejectModalOpen(true)}
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Approve Modal */}
      <Modal isOpen={approveModalOpen} onClose={() => { setApproveModalOpen(false); setActionNotes(''); }} title="Approve Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Approving request <span className="font-mono font-semibold">{selectedRequest?.requestId}</span> for <strong>{selectedRequest?.employeeName}</strong>.
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Notes (optional)</label>
            <Textarea
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              rows={3}
              placeholder="Add approval notes..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setApproveModalOpen(false); setActionNotes(''); }}>Cancel</Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              disabled={actionBusy}
              onClick={() => void handleApprove()}
            >
              {actionBusy ? 'Approving…' : 'Confirm Approval'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={rejectModalOpen} onClose={() => { setRejectModalOpen(false); setActionNotes(''); }} title="Reject Request" maxWidth="md">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Rejecting request <span className="font-mono font-semibold">{selectedRequest?.requestId}</span> for <strong>{selectedRequest?.employeeName}</strong>.
          </p>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Reason <span className="text-rose-500">*</span></label>
            <Textarea
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              rows={3}
              placeholder="Reason for rejection (required)..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setRejectModalOpen(false); setActionNotes(''); }}>Cancel</Button>
            <Button
              variant="danger"
              disabled={actionBusy || actionNotes.trim().length < 3}
              onClick={() => void handleReject()}
            >
              {actionBusy ? 'Rejecting…' : 'Confirm Rejection'}
            </Button>
          </div>
        </div>
      </Modal>
    </PageContainer>
  );
}
