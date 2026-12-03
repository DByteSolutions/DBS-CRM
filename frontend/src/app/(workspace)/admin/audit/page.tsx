'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Filter,
  Layers,
  RefreshCw,
  RotateCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  AuditLogRecord,
  fetchAuditLogDetail,
  fetchAuditLogs,
  fetchOutboxEvents,
  fetchOutboxStats,
  getAuditExportUrl,
  OutboxEventRecord,
  OutboxStats,
  retryOutboxEvent,
} from '@/lib/auditApi';

function formatISTDate(isoString?: string | null): string {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(date) + ' IST';
  } catch {
    return isoString;
  }
}

const OUTCOME_BADGES: Record<string, { bg: string; text: string; border: string; icon: typeof CheckCircle2 }> = {
  SUCCESS: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    icon: CheckCircle2,
  },
  FAILURE: {
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    icon: XCircle,
  },
  DENIED: {
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    icon: ShieldAlert,
  },
};

const OUTBOX_STATUS_BADGES: Record<string, { bg: string; text: string; border: string }> = {
  PENDING: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-200' },
  PROCESSING: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-200' },
  COMPLETED: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  FAILED: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  DEAD_LETTER: { bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200' },
};

const MODULE_OPTIONS = [
  { value: 'all', label: 'All Modules' },
  { value: 'auth', label: 'Authentication' },
  { value: 'super_admin', label: 'Super Admin / Accounts' },
  { value: 'permissions', label: 'Roles & Permissions' },
  { value: 'settings', label: 'System Settings' },
  { value: 'hr_records', label: 'HR Records' },
  { value: 'projects', label: 'Projects' },
  { value: 'clients', label: 'Clients' },
  { value: 'deals', label: 'Sales Deals' },
  { value: 'leads', label: 'Leads' },
  { value: 'audit_logs', label: 'Audit Logs' },
  { value: 'system', label: 'System' },
];

const ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'LOGIN_SUCCEEDED', label: 'LOGIN_SUCCEEDED' },
  { value: 'LOGIN_FAILED', label: 'LOGIN_FAILED' },
  { value: 'LOGOUT', label: 'LOGOUT' },
  { value: 'ACCOUNT_PROVISIONED', label: 'ACCOUNT_PROVISIONED' },
  { value: 'ACCOUNT_ACTIVATED', label: 'ACCOUNT_ACTIVATED' },
  { value: 'ACCOUNT_SUSPENDED', label: 'ACCOUNT_SUSPENDED' },
  { value: 'ACCOUNT_REACTIVATED', label: 'ACCOUNT_REACTIVATED' },
  { value: 'ROLE_ASSIGNED', label: 'ROLE_ASSIGNED' },
  { value: 'ROLE_PERMISSIONS_UPDATED', label: 'ROLE_PERMISSIONS_UPDATED' },
  { value: 'PRIVILEGE_ESCALATION_DENIED', label: 'PRIVILEGE_ESCALATION_DENIED' },
  { value: 'MFA_VERIFIED', label: 'MFA_VERIFIED' },
  { value: 'MFA_FAILED', label: 'MFA_FAILED' },
  { value: 'SETTINGS_UPDATED', label: 'SETTINGS_UPDATED' },
  { value: 'OUTBOX_EVENT_REPLAYED', label: 'OUTBOX_EVENT_REPLAYED' },
];

export default function AdminAuditPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'audit' | 'outbox'>('audit');

  // --- Audit Logs State ---
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditLoading, setAuditLoading] = useState(true);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [auditPage, setAuditPage] = useState(1);
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | 'SUCCESS' | 'FAILURE' | 'DENIED'>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Selected Audit Log for Modal
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogRecord | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // --- Outbox Events State ---
  const [outboxEvents, setOutboxEvents] = useState<OutboxEventRecord[]>([]);
  const [outboxStats, setOutboxStats] = useState<OutboxStats | null>(null);
  const [outboxTotal, setOutboxTotal] = useState(0);
  const [outboxTotalPages, setOutboxTotalPages] = useState(1);
  const [outboxPage, setOutboxPage] = useState(1);
  const [outboxStatusFilter, setOutboxStatusFilter] = useState('all');
  const [outboxLoading, setOutboxLoading] = useState(false);
  const [outboxError, setOutboxError] = useState<string | null>(null);
  const [selectedOutboxEvent, setSelectedOutboxEvent] = useState<OutboxEventRecord | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Fetch Audit Logs
  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await fetchAuditLogs({
        page: auditPage,
        limit: 20,
        search: search.trim() || undefined,
        module: moduleFilter !== 'all' ? moduleFilter : undefined,
        action: actionFilter !== 'all' ? actionFilter : undefined,
        outcome: outcomeFilter !== 'all' ? outcomeFilter : undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setAuditLogs(Array.isArray(res?.items) ? res.items : []);
      setAuditTotal(res?.pagination?.totalCount ?? 0);
      setAuditTotalPages(Math.max(1, res?.pagination?.totalPages ?? 1));
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Failed to fetch audit logs.');
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage, search, moduleFilter, actionFilter, outcomeFilter, startDate, endDate]);

  // Fetch Outbox Events & Stats
  const loadOutboxData = useCallback(async () => {
    setOutboxLoading(true);
    setOutboxError(null);
    try {
      const [eventsRes, statsRes] = await Promise.all([
        fetchOutboxEvents({
          page: outboxPage,
          limit: 20,
          status: outboxStatusFilter !== 'all' ? outboxStatusFilter : undefined,
        }),
        fetchOutboxStats(),
      ]);
      setOutboxEvents(eventsRes.items);
      setOutboxTotal(eventsRes.pagination.totalCount);
      setOutboxTotalPages(eventsRes.pagination.totalPages);
      setOutboxStats(statsRes);
    } catch (err) {
      setOutboxError(err instanceof Error ? err.message : 'Failed to fetch outbox events.');
    } finally {
      setOutboxLoading(false);
    }
  }, [outboxPage, outboxStatusFilter]);

  useEffect(() => {
    if (activeTab === 'audit') {
      void loadAuditLogs();
    } else {
      void loadOutboxData();
    }
  }, [activeTab, loadAuditLogs, loadOutboxData]);

  // Inspect detail
  const handleInspectAuditLog = async (log: AuditLogRecord) => {
    setSelectedAuditLog(log);
    setDetailLoading(true);
    try {
      const detailed = await fetchAuditLogDetail(log.id);
      setSelectedAuditLog(detailed);
    } catch {
      // Keep existing log on error
    } finally {
      setDetailLoading(false);
    }
  };

  // Retry outbox event
  const handleRetryOutboxEvent = async (event: OutboxEventRecord) => {
    setRetryingId(event.eventId);
    setActionNotice(null);
    try {
      await retryOutboxEvent(event.eventId);
      setActionNotice(`Outbox event ${event.eventType} queued for immediate re-execution.`);
      await loadOutboxData();
    } catch (err) {
      setOutboxError(err instanceof Error ? err.message : 'Failed to retry event.');
    } finally {
      setRetryingId(null);
    }
  };

  // CSV Export URL
  const exportUrl = getAuditExportUrl({
    search: search.trim() || undefined,
    module: moduleFilter !== 'all' ? moduleFilter : undefined,
    action: actionFilter !== 'all' ? actionFilter : undefined,
    outcome: outcomeFilter !== 'all' ? outcomeFilter : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  if (user?.primaryRole !== 'SUPER_ADMIN') {
    return (
      <div className="p-8 max-w-4xl mx-auto">
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 flex items-start gap-4">
          <ShieldAlert className="w-6 h-6 text-rose-600 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-semibold text-rose-900">Access Restricted</h2>
            <p className="text-sm text-rose-700 mt-1">
              The Audit & Event Infrastructure control center is restricted to Super Admin administrators.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Audit Logs & Reliability Infrastructure</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Centralized security trail, operational event history, and transactional outbox queue processing.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {activeTab === 'audit' && (
            <a
              href={exportUrl}
              download="audit-logs.csv"
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg shadow-sm hover:bg-slate-50 transition-colors"
            >
              <Download className="w-4 h-4 text-slate-500" />
              Export CSV
            </a>
          )}
          <button
            onClick={() => (activeTab === 'audit' ? void loadAuditLogs() : void loadOutboxData())}
            disabled={auditLoading || outboxLoading}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg shadow-sm hover:bg-indigo-700 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${auditLoading || outboxLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Audit & Security Trail
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-600">
            {auditTotal}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('outbox')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'outbox'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          Reliable Outbox Events
          {outboxStats && outboxStats.deadLetter > 0 ? (
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-rose-100 text-rose-700 font-semibold">
              {outboxStats.deadLetter} Dead
            </span>
          ) : (
            <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-600">
              {outboxTotal}
            </span>
          )}
        </button>
      </div>

      {actionNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {actionNotice}
          </div>
          <button onClick={() => setActionNotice(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {/* Search */}
              <div className="relative md:col-span-2">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by target, request ID, actor, or metadata..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Module Filter */}
              <div>
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="w-full py-2 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
                >
                  {MODULE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Filter */}
              <div>
                <select
                  value={actionFilter}
                  onChange={(e) => setActionFilter(e.target.value)}
                  className="w-full py-2 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
                >
                  {ACTION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              {/* Outcome Filter */}
              <div>
                <select
                  value={outcomeFilter}
                  onChange={(e) =>
                    setOutcomeFilter(e.target.value as 'all' | 'SUCCESS' | 'FAILURE' | 'DENIED')
                  }
                  className="w-full py-2 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700"
                >
                  <option value="all">All Outcomes</option>
                  <option value="SUCCESS">Outcome: SUCCESS</option>
                  <option value="FAILURE">Outcome: FAILURE</option>
                  <option value="DENIED">Outcome: DENIED</option>
                </select>
              </div>

              {/* Date Filters */}
              <div>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full py-2 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-600"
                  title="Start Date"
                />
              </div>
              <div>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full py-2 px-3 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-600"
                  title="End Date"
                />
              </div>

              {/* Clear */}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSearch('');
                    setModuleFilter('all');
                    setActionFilter('all');
                    setOutcomeFilter('all');
                    setStartDate('');
                    setEndDate('');
                    setAuditPage(1);
                  }}
                  className="w-full py-2 px-3 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>

          {/* Error notice */}
          {auditError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              {auditError}
            </div>
          )}

          {/* Audit Logs Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200 tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Timestamp (IST)</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Module & Action</th>
                    <th className="px-4 py-3">Target Resource</th>
                    <th className="px-4 py-3">Request ID</th>
                    <th className="px-4 py-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLoading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                        Loading audit records...
                      </td>
                    </tr>
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <ShieldCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        No audit events match your selected criteria.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => {
                      const outcomeConfig = OUTCOME_BADGES[log.outcome] || OUTCOME_BADGES.SUCCESS;
                      const OutcomeIcon = outcomeConfig.icon;
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {formatISTDate(log.timestamp)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${outcomeConfig.bg} ${outcomeConfig.text} ${outcomeConfig.border}`}
                            >
                              <OutcomeIcon className="w-3 h-3" />
                              {log.outcome}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-900 truncate max-w-[150px]">
                              {log.actor?.name || 'System'}
                            </div>
                            <div className="text-xs text-slate-500 flex items-center gap-1.5">
                              <span className="px-1.5 py-0.2 rounded bg-slate-100 font-mono text-[10px]">
                                {log.actor?.role || 'SYSTEM'}
                              </span>
                              {log.actor?.ipAddress && (
                                <span className="font-mono text-[10px] text-slate-400">
                                  {log.actor.ipAddress}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs font-semibold text-slate-800">
                              {log.action}
                            </div>
                            <div className="text-xs text-slate-500 capitalize">{log.module}</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-xs font-medium text-slate-900 truncate max-w-[140px]">
                              {log.targetResource}
                            </div>
                            {log.targetId && (
                              <div className="font-mono text-[10px] text-slate-400 truncate max-w-[140px]">
                                ID: {log.targetId}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-slate-500 select-all">
                              {log.requestId?.slice(0, 12)}...
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              onClick={() => void handleInspectAuditLog(log)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Details
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-4 border-t border-slate-200 flex items-center justify-between text-sm text-slate-600">
              <div>
                Showing page <span className="font-semibold text-slate-900">{auditPage}</span> of{' '}
                <span className="font-semibold text-slate-900">{auditTotalPages}</span> ({auditTotal} total records)
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  disabled={auditPage <= 1 || auditLoading}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 text-xs font-medium"
                >
                  Previous
                </button>
                <button
                  onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                  disabled={auditPage >= auditTotalPages || auditLoading}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 text-xs font-medium"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OUTBOX EVENTS */}
      {activeTab === 'outbox' && (
        <div className="space-y-6">
          {/* Stats Cards */}
          {outboxStats && (
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div className="bg-white p-4 border border-slate-200 rounded-xl shadow-sm">
                <div className="text-xs font-medium text-slate-500 uppercase tracking-wider">Total</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{outboxStats.total}</div>
              </div>
              <div className="bg-white p-4 border border-sky-100 rounded-xl shadow-sm bg-sky-50/30">
                <div className="text-xs font-medium text-sky-700 uppercase tracking-wider">Pending</div>
                <div className="text-2xl font-bold text-sky-900 mt-1">{outboxStats.pending}</div>
              </div>
              <div className="bg-white p-4 border border-indigo-100 rounded-xl shadow-sm bg-indigo-50/30">
                <div className="text-xs font-medium text-indigo-700 uppercase tracking-wider">Processing</div>
                <div className="text-2xl font-bold text-indigo-900 mt-1">{outboxStats.processing}</div>
              </div>
              <div className="bg-white p-4 border border-emerald-100 rounded-xl shadow-sm bg-emerald-50/30">
                <div className="text-xs font-medium text-emerald-700 uppercase tracking-wider">Completed</div>
                <div className="text-2xl font-bold text-emerald-900 mt-1">{outboxStats.completed}</div>
              </div>
              <div className="bg-white p-4 border border-amber-100 rounded-xl shadow-sm bg-amber-50/30">
                <div className="text-xs font-medium text-amber-700 uppercase tracking-wider">Failed / Retrying</div>
                <div className="text-2xl font-bold text-amber-900 mt-1">{outboxStats.failed}</div>
              </div>
              <div className="bg-white p-4 border border-rose-100 rounded-xl shadow-sm bg-rose-50/40">
                <div className="text-xs font-medium text-rose-700 uppercase tracking-wider">Dead Letter</div>
                <div className="text-2xl font-bold text-rose-900 mt-1">{outboxStats.deadLetter}</div>
              </div>
            </div>
          )}

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 border border-slate-200 rounded-xl shadow-sm">
            <div className="flex flex-wrap items-center gap-1.5">
              {['all', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'DEAD_LETTER'].map((st) => (
                <button
                  key={st}
                  onClick={() => {
                    setOutboxStatusFilter(st);
                    setOutboxPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    outboxStatusFilter === st
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {st === 'all' ? 'All Statuses' : st}
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-500">
              Worker: <span className="font-semibold text-slate-800">In-Process Background Worker</span> (5s poll)
            </div>
          </div>

          {outboxError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              {outboxError}
            </div>
          )}

          {/* Outbox Events Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-700">
                <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500 border-b border-slate-200 tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Event Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Aggregate</th>
                    <th className="px-4 py-3">Retries</th>
                    <th className="px-4 py-3">Next Retry / Locked</th>
                    <th className="px-4 py-3">Created (IST)</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outboxLoading ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                        Loading outbox queue...
                      </td>
                    </tr>
                  ) : outboxEvents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-slate-400">
                        <Layers className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        No outbox events match your status selection.
                      </td>
                    </tr>
                  ) : (
                    outboxEvents.map((evt) => {
                      const statusStyle =
                        OUTBOX_STATUS_BADGES[evt.status] || OUTBOX_STATUS_BADGES.PENDING;
                      const canRetry = evt.status === 'DEAD_LETTER' || evt.status === 'FAILED';
                      return (
                        <tr key={evt._id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {evt.eventType}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 select-all">
                              {evt.eventId}
                            </div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                            >
                              {evt.status}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-xs font-medium text-slate-800">
                              {evt.aggregateType}
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 truncate max-w-[120px]">
                              {evt.aggregateId}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <span
                              className={
                                evt.retryCount >= evt.maxRetries
                                  ? 'font-bold text-rose-600'
                                  : 'text-slate-600'
                              }
                            >
                              {evt.retryCount} / {evt.maxRetries}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {evt.lockedBy ? (
                              <span className="text-indigo-600 font-medium">Locked by worker</span>
                            ) : evt.status === 'COMPLETED' ? (
                              <span className="text-emerald-600">Processed</span>
                            ) : (
                              formatISTDate(evt.nextRetryAt)
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                            {formatISTDate(evt.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => setSelectedOutboxEvent(evt)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors"
                              >
                                Payload
                              </button>
                              {canRetry && (
                                <button
                                  onClick={() => void handleRetryOutboxEvent(evt)}
                                  disabled={retryingId === evt.eventId}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition-colors disabled:opacity-50"
                                >
                                  <RotateCw
                                    className={`w-3 h-3 ${retryingId === evt.eventId ? 'animate-spin' : ''}`}
                                  />
                                  Replay
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Outbox Pagination */}
            <div className="p-4 border-t border-slate-200 flex items-center justify-between text-sm text-slate-600">
              <div>
                Showing page <span className="font-semibold text-slate-900">{outboxPage}</span> of{' '}
                <span className="font-semibold text-slate-900">{outboxTotalPages}</span> ({outboxTotal} total events)
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setOutboxPage((p) => Math.max(1, p - 1))}
                  disabled={outboxPage <= 1 || outboxLoading}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 text-xs font-medium"
                >
                  Previous
                </button>
                <button
                  onClick={() => setOutboxPage((p) => Math.min(outboxTotalPages, p + 1))}
                  disabled={outboxPage >= outboxTotalPages || outboxLoading}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-50 text-xs font-medium"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL: AUDIT LOG */}
      {selectedAuditLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 text-lg">Audit Record Details</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{selectedAuditLog.id}</p>
              </div>
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Timestamp (IST)</span>
                  <span className="font-medium text-slate-900 block mt-1">
                    {formatISTDate(selectedAuditLog.timestamp)}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Outcome</span>
                  <span className="font-bold text-slate-900 block mt-1">
                    {selectedAuditLog.outcome}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Action & Module</span>
                  <span className="font-semibold text-slate-900 block mt-1 font-mono">
                    {selectedAuditLog.action}
                  </span>
                  <span className="text-slate-500 block">{selectedAuditLog.module}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Actor</span>
                  <span className="font-medium text-slate-900 block mt-1">
                    {selectedAuditLog.actor?.name || 'System'}
                  </span>
                  <span className="text-slate-500 block">
                    Role: {selectedAuditLog.actor?.role || 'SYSTEM'}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                <span className="text-slate-500 block">Request ID</span>
                <span className="font-mono text-slate-800 break-all block mt-1">
                  {selectedAuditLog.requestId}
                </span>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-700 block mb-1">
                  Sanitized State Changes & Context
                </span>
                <pre className="p-3 bg-slate-900 text-emerald-400 font-mono text-xs rounded-xl overflow-x-auto max-h-60">
                  {detailLoading
                    ? 'Loading full payload...'
                    : JSON.stringify(selectedAuditLog.details || {}, null, 2)}
                </pre>
              </div>
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL MODAL: OUTBOX PAYLOAD */}
      {selectedOutboxEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-slate-900 text-lg">Outbox Event Inspection</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{selectedOutboxEvent.eventId}</p>
              </div>
              <button
                onClick={() => setSelectedOutboxEvent(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Event Type</span>
                  <span className="font-bold text-slate-900 block mt-1 font-mono">
                    {selectedOutboxEvent.eventType}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-slate-500 block">Aggregate</span>
                  <span className="font-semibold text-slate-900 block mt-1">
                    {selectedOutboxEvent.aggregateType} ({selectedOutboxEvent.aggregateId})
                  </span>
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-slate-700 block mb-1">
                  Sanitized Event Payload
                </span>
                <pre className="p-3 bg-slate-900 text-sky-400 font-mono text-xs rounded-xl overflow-x-auto max-h-52">
                  {JSON.stringify(selectedOutboxEvent.payload || {}, null, 2)}
                </pre>
              </div>

              {selectedOutboxEvent.errorHistory && selectedOutboxEvent.errorHistory.length > 0 && (
                <div>
                  <span className="text-xs font-semibold text-rose-700 block mb-1">
                    Failure History ({selectedOutboxEvent.errorHistory.length} attempts)
                  </span>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedOutboxEvent.errorHistory.map((err, idx) => (
                      <div key={idx} className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-900">
                        <div className="flex items-center justify-between font-mono text-[10px] text-rose-600 mb-1">
                          <span>Attempt #{err.attempt}</span>
                          <span>{formatISTDate(err.timestamp)}</span>
                        </div>
                        <div className="font-mono text-xs">{err.error}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedOutboxEvent(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
