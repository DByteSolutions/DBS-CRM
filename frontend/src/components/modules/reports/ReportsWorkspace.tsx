'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useDismissable } from '@/hooks/useDismissable';
import {
  BarChart3,
  Plus,
  Calendar,
  Filter,
  LayoutGrid,
  List,
  Pin,
  Bookmark,
  Download,
  MoreVertical,
  Search,
  Users,
  Target,
  Trophy,
  IndianRupee,
  FolderKanban,
  AlertTriangle,
  TrendingUp,
  PhoneCall,
  Building2,
  Briefcase,
  CheckSquare,
  SlidersHorizontal,
  LayoutDashboard,
  ChevronRight,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { ExportDropdown } from '@/components/ui/ExportDropdown';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  ReportsFilterState,
  ReportsOverviewData,
  ReportLibraryItem,
  ReportDashboardItem,
  fetchReportsOverview,
  fetchReportsLibrary,
  togglePinReport,
  deleteCustomReport,
  downloadReportCsv,
  fetchDashboards,
  createDashboard,
  deleteDashboard,
  formatInrCompact,
} from '@/lib/reportsApi';
import { ReportsChartsGrid } from './ReportsChartsGrid';
import { CreateReportModal, ScheduleReportModal } from './ReportsModals';

const REPORT_CATEGORIES: Array<{ label: string; icon: React.ReactNode }> = [
  { label: 'Lead Insights', icon: <Target className="w-4 h-4" /> },
  { label: 'Sales & Revenue', icon: <TrendingUp className="w-4 h-4" /> },
  { label: 'Activities & Calls', icon: <PhoneCall className="w-4 h-4" /> },
  { label: 'Client Reports', icon: <Building2 className="w-4 h-4" /> },
  { label: 'Project Performance', icon: <Briefcase className="w-4 h-4" /> },
  { label: 'Team Productivity', icon: <Users className="w-4 h-4" /> },
  { label: 'Task Reports', icon: <CheckSquare className="w-4 h-4" /> },
  { label: 'Custom Reports', icon: <SlidersHorizontal className="w-4 h-4" /> },
];

const CATEGORY_BADGE: Record<string, string> = {
  'Lead Insights': 'bg-blue-50 text-blue-700 border-blue-200',
  'Sales & Revenue': 'bg-purple-50 text-purple-700 border-purple-200',
  'Activities & Calls': 'bg-cyan-50 text-cyan-700 border-cyan-200',
  'Client Reports': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Project Performance': 'bg-sky-50 text-sky-700 border-sky-200',
  'Team Productivity': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Task Reports': 'bg-amber-50 text-amber-700 border-amber-200',
  'Custom Reports': 'bg-slate-100 text-slate-700 border-slate-200',
};

function formatIstDateTime(iso?: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export function ReportsWorkspace() {
  // Draft & applied filters
  const [draftFilters, setDraftFilters] = useState<ReportsFilterState>({
    datePreset: 'last_30_days',
    teamId: '',
    ownerId: '',
    reportType: 'All Reports',
    granularity: 'daily',
  });
  const [appliedFilters, setAppliedFilters] = useState<ReportsFilterState>({
    datePreset: 'last_30_days',
    teamId: '',
    ownerId: '',
    reportType: 'All Reports',
    granularity: 'daily',
  });

  // Left navigation
  const [activeNav, setActiveNav] = useState<'overview' | 'dashboards' | 'pinned' | string>('overview');

  // Data state
  const [overview, setOverview] = useState<ReportsOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Reports Library state
  const [libraryTab, setLibraryTab] = useState<'all' | 'saved' | 'pinned'>('all');
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryView, setLibraryView] = useState<'list' | 'grid'>('list');
  const [reports, setReports] = useState<ReportLibraryItem[]>([]);
  const [counts, setCounts] = useState({ all: 0, saved: 0, pinned: 0 });
  const [libraryLoading, setLibraryLoading] = useState(true);

  // Dashboards
  const [dashboards, setDashboards] = useState<ReportDashboardItem[]>([]);
  const [newDashName, setNewDashName] = useState('');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [scheduleDefaultReportId, setScheduleDefaultReportId] = useState<string | undefined>(undefined);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const activeReportMenuRef = useRef<HTMLDivElement>(null);
  const closeReportMenu = useCallback(() => setOpenMenuId(null), []);
  useDismissable(Boolean(openMenuId), closeReportMenu, activeReportMenuRef);
  const libraryRef = React.useRef<HTMLElement>(null);

  const loadOverview = useCallback(async (filters: ReportsFilterState) => {
    try {
      setOverviewLoading(true);
      setOverviewError(null);
      const data = await fetchReportsOverview(filters);
      setOverview(data);
    } catch (err: any) {
      setOverviewError(err?.message || 'Unable to load analytics overview.');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadLibrary = useCallback(async () => {
    try {
      setLibraryLoading(true);
      const categoryFilter = REPORT_CATEGORIES.some((c) => c.label === activeNav)
        ? activeNav
        : appliedFilters.reportType && appliedFilters.reportType !== 'All Reports'
        ? appliedFilters.reportType
        : undefined;

      const tabFilter = activeNav === 'pinned' ? 'pinned' : libraryTab;
      const res = await fetchReportsLibrary({
        category: categoryFilter,
        search: librarySearch.trim() || undefined,
        tab: tabFilter,
      });
      setReports(res.reports || []);
      setCounts(res.counts || { all: 0, saved: 0, pinned: 0 });
    } catch {
      // Keep previous list on transient error
    } finally {
      setLibraryLoading(false);
    }
  }, [activeNav, appliedFilters.reportType, librarySearch, libraryTab]);

  const loadDashboards = useCallback(async () => {
    try {
      const res = await fetchDashboards();
      setDashboards(res.dashboards || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadOverview(appliedFilters);
  }, [appliedFilters, loadOverview]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    if (activeNav === 'dashboards') loadDashboards();
  }, [activeNav, loadDashboards]);

  const handleApplyFilters = () => {
    setAppliedFilters({ ...draftFilters });
  };

  const handleExportOverview = (format: ExportFormat) => {
    if (!overview) return;
    const rows = [
      { Metric: 'Total Leads', Value: overview.kpis.totalLeads.value, Period: `${overview.period.startStr} to ${overview.period.endStr}` },
      { Metric: 'Qualified Leads', Value: overview.kpis.qualifiedLeads.value, Period: `${overview.period.startStr} to ${overview.period.endStr}` },
      { Metric: 'Won Deals', Value: overview.kpis.wonDeals.value, Period: `${overview.period.startStr} to ${overview.period.endStr}` },
      { Metric: 'Revenue (Won Deal Value)', Value: formatInrCompact(overview.kpis.revenue.valuePaise), Period: `${overview.period.startStr} to ${overview.period.endStr}` },
      { Metric: 'Active Projects', Value: overview.kpis.activeProjects.value, Period: 'Current Snapshot' },
      { Metric: 'Overdue Tasks', Value: overview.kpis.overdueTasks.value, Period: 'Current Snapshot' },
    ];
    exportTabularData({
      filenamePrefix: `reports-overview-${overview.period.startStr}`,
      title: 'Dream Byte Solutions CRM — Reports & Analytics Overview',
      format,
      headers: ['Metric', 'Value', 'Period'],
      rows: rows.map((r) => [r.Metric, r.Value, r.Period]),
    });
  };

  const handleTogglePin = async (report: ReportLibraryItem) => {
    try {
      await togglePinReport(report._id, !report.isPinned);
      await loadLibrary();
    } catch (err: any) {
      alert(err?.message || 'Unable to update pin state.');
    }
  };

  const handleDownloadCsv = async (reportId: string) => {
    try {
      await downloadReportCsv(reportId, appliedFilters);
    } catch (err: any) {
      alert(err?.message || 'Unable to download report.');
    }
  };

  const handleDeleteCustom = async (reportId: string) => {
    setOpenMenuId(null);
    await deleteCustomReport(reportId).catch(() => {});
    loadLibrary();
  };

  const handleCreateDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDashName.trim()) return;
    await createDashboard({ name: newDashName.trim() }).catch(() => {});
    setNewDashName('');
    loadDashboards();
  };

  const renderDeltaBadge = (delta: number | null) => {
    if (delta === null) {
      return <span className="text-[10px] font-medium text-slate-400 shrink-0">—</span>;
    }
    const positive = delta >= 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold shrink-0 ${
          positive ? 'text-emerald-600' : 'text-rose-600'
        }`}
      >
        {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        {positive ? '+' : ''}
        {delta}%
      </span>
    );
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-blue-600 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Reports &amp; Analytics
            </h1>
            <p className="text-xs text-slate-500">
              Understand performance across leads, sales, projects and teams.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Report</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setScheduleDefaultReportId(undefined);
              setIsScheduleOpen(true);
            }}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span>Schedule Report</span>
          </button>

          <ExportDropdown onExport={handleExportOverview} disabled={!overview} label="Export" />
        </div>
      </div>

      {/* Global Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
          <span className="text-slate-400 font-medium">Date Range</span>
          <Calendar className="w-3.5 h-3.5 text-slate-500" />
          <select
            value={draftFilters.datePreset}
            onChange={(e) => setDraftFilters((f) => ({ ...f, datePreset: e.target.value }))}
            className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="today">Today</option>
            <option value="yesterday">Yesterday</option>
            <option value="last_7_days">Last 7 Days</option>
            <option value="last_30_days">Last 30 Days</option>
            <option value="this_month">This Month</option>
            <option value="last_month">Last Month</option>
            <option value="this_quarter">This Quarter</option>
            <option value="this_year">This Year</option>
            <option value="custom">Custom Range</option>
          </select>
        </div>

        {draftFilters.datePreset === 'custom' && (
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              value={draftFilters.startDate || ''}
              onChange={(e) => setDraftFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={draftFilters.endDate || ''}
              onChange={(e) => setDraftFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
        )}

        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
          <span className="text-slate-400 font-medium">Team</span>
          <Users className="w-3.5 h-3.5 text-slate-500" />
          <select
            value={draftFilters.teamId || ''}
            onChange={(e) => setDraftFilters((f) => ({ ...f, teamId: e.target.value }))}
            className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="">All Teams</option>
            {(overview?.filterMeta.teams || []).map((t) => (
              <option key={t._id} value={t._id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
          <span className="text-slate-400 font-medium">Owner</span>
          <select
            value={draftFilters.ownerId || ''}
            onChange={(e) => setDraftFilters((f) => ({ ...f, ownerId: e.target.value }))}
            className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="">All Owners</option>
            {(overview?.filterMeta.owners || []).map((o) => (
              <option key={o._id} value={o._id}>
                {o.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs">
          <span className="text-slate-400 font-medium">Report Type</span>
          <select
            value={draftFilters.reportType || 'All Reports'}
            onChange={(e) => setDraftFilters((f) => ({ ...f, reportType: e.target.value }))}
            className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
          >
            <option value="All Reports">All Reports</option>
            {REPORT_CATEGORIES.map((c) => (
              <option key={c.label} value={c.label}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {(draftFilters.datePreset !== 'last_30_days' ||
          draftFilters.teamId ||
          draftFilters.ownerId ||
          (draftFilters.reportType && draftFilters.reportType !== 'All Reports')) && (
          <button
            type="button"
            onClick={() => {
              const reset: ReportsFilterState = {
                datePreset: 'last_30_days',
                teamId: '',
                ownerId: '',
                reportType: 'All Reports',
                granularity: 'daily',
              };
              setDraftFilters(reset);
              setAppliedFilters(reset);
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 text-xs font-semibold cursor-pointer"
          >
            Reset
          </button>
        )}

        <button
          type="button"
          onClick={handleApplyFilters}
          className="ml-auto px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <Filter className="w-3.5 h-3.5" />
          <span>Apply Filters</span>
        </button>
      </div>

      {/* Main Analytics Workspace: Left Nav + Right Content */}
      <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4 items-start">
        {/* Left Panel — Report Navigation */}
        <aside className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-2xs space-y-3">
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => setActiveNav('overview')}
              className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                activeNav === 'overview'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveNav('dashboards')}
              className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 cursor-pointer transition-colors ${
                activeNav === 'dashboards'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>My Dashboards</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveNav('pinned');
                setLibraryTab('pinned');
                libraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }}
              className={`w-full px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                activeNav === 'pinned'
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Pin className="w-4 h-4" />
                <span>Pinned Reports ({counts.pinned})</span>
              </span>
              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="px-3 pb-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Report Categories
            </div>
            <div className="space-y-0.5">
              {REPORT_CATEGORIES.map((cat) => {
                const active = activeNav === cat.label;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => {
                      setActiveNav(cat.label);
                      setLibraryTab('all');
                      libraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }}
                    className={`w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-blue-50 text-blue-600 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={active ? 'text-blue-600' : 'text-slate-400'}>{cat.icon}</span>
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Right Analytics Content */}
        <div className="space-y-4 min-w-0">
          {overviewError && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 flex items-center justify-between">
              <span>{overviewError}</span>
              <button
                type="button"
                onClick={() => loadOverview(appliedFilters)}
                className="px-3 py-1 rounded-lg bg-white border border-rose-200 font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {activeNav === 'dashboards' ? (
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">My Dashboards</h2>
                  <p className="text-xs text-slate-500">
                    Organize your frequently monitored CRM report widgets.
                  </p>
                </div>
                <form onSubmit={handleCreateDashboard} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newDashName}
                    onChange={(e) => setNewDashName(e.target.value)}
                    placeholder="New dashboard name..."
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs outline-none focus:border-blue-400"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    + Create Dashboard
                  </button>
                </form>
              </div>

              {dashboards.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  No custom dashboards yet. Create one above to pin your favorite report widgets.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dashboards.map((dash) => (
                    <div
                      key={dash._id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold text-slate-900">{dash.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {dash.widgets.length} widgets
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteDashboard(dash._id).then(loadDashboards)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-500 cursor-pointer"
                          title="Delete Dashboard"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {dash.widgets.map((w) => (
                          <Link
                            key={w.widgetId}
                            href={`/reports/${w.reportId}`}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 hover:border-blue-300 flex items-center justify-between text-xs font-semibold text-slate-800"
                          >
                            <span>{w.title}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Six Clickable KPI Cards */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {/* 1. Total Leads */}
                <Link
                  href="/leads"
                  className="bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Total Leads
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-lg font-bold text-slate-900 tabular-nums">
                          {overviewLoading ? '—' : overview?.kpis.totalLeads.value ?? 0}
                        </span>
                        {overview && renderDeltaBadge(overview.kpis.totalLeads.deltaPct)}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">vs. previous period</div>
                </Link>

                {/* 2. Qualified Leads */}
                <Link
                  href="/leads"
                  className="bg-white border border-slate-200 hover:border-purple-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Target className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Qualified Leads
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-lg font-bold text-slate-900 tabular-nums">
                          {overviewLoading ? '—' : overview?.kpis.qualifiedLeads.value ?? 0}
                        </span>
                        {overview && renderDeltaBadge(overview.kpis.qualifiedLeads.deltaPct)}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">vs. previous period</div>
                </Link>

                {/* 3. Won Deals */}
                <Link
                  href="/deals"
                  className="bg-white border border-slate-200 hover:border-emerald-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Won Deals
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-lg font-bold text-slate-900 tabular-nums">
                          {overviewLoading ? '—' : overview?.kpis.wonDeals.value ?? 0}
                        </span>
                        {overview && renderDeltaBadge(overview.kpis.wonDeals.deltaPct)}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">vs. previous period</div>
                </Link>

                {/* 4. Revenue (Won Deal Value) */}
                <Link
                  href="/reports/sys-sales-team-performance"
                  className="bg-white border border-slate-200 hover:border-sky-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                      <IndianRupee className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Revenue
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-lg font-bold text-slate-900 tabular-nums truncate">
                          {overviewLoading
                            ? '—'
                            : formatInrCompact(overview?.kpis.revenue.valuePaise ?? 0)}
                        </span>
                        {overview && renderDeltaBadge(overview.kpis.revenue.deltaPct)}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">
                    {overview?.kpis.revenue.metricLabel || 'Won Deal Value'}
                  </div>
                </Link>

                {/* 5. Active Projects */}
                <Link
                  href="/projects"
                  className="bg-white border border-slate-200 hover:border-indigo-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <FolderKanban className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Active Projects
                      </div>
                      <div className="text-lg font-bold text-slate-900 tabular-nums">
                        {overviewLoading ? '—' : overview?.kpis.activeProjects.value ?? 0}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">Currently in progress</div>
                </Link>

                {/* 6. Overdue Tasks */}
                <Link
                  href="/tasks"
                  className="bg-white border border-slate-200 hover:border-rose-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        Overdue Tasks
                      </div>
                      <div className="text-lg font-bold text-rose-600 tabular-nums">
                        {overviewLoading ? '—' : overview?.kpis.overdueTasks.value ?? 0}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">Require immediate action</div>
                </Link>
              </div>

              {/* Four Analytics Charts */}
              <ReportsChartsGrid
                data={overview}
                loading={overviewLoading}
                granularity={appliedFilters.granularity || 'daily'}
                onGranularityChange={(g) =>
                  setAppliedFilters((prev) => ({ ...prev, granularity: g }))
                }
              />
            </>
          )}
        </div>
      </div>

      {/* Full-Width Reports Library */}
      <section ref={libraryRef} className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-sm font-bold text-slate-900">Reports Library</h2>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={librarySearch}
                onChange={(e) => setLibrarySearch(e.target.value)}
                placeholder="Search reports..."
                className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs w-56 outline-none focus:border-blue-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setLibraryTab('all');
                  if (activeNav === 'pinned') setActiveNav('overview');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  libraryTab === 'all' && activeNav !== 'pinned'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                All ({counts.all})
              </button>
              <button
                type="button"
                onClick={() => setLibraryTab('saved')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  libraryTab === 'saved'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Saved ({counts.saved})
              </button>
              <button
                type="button"
                onClick={() => setLibraryTab('pinned')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  libraryTab === 'pinned' || activeNav === 'pinned'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Pinned ({counts.pinned})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setLibraryView('grid')}
              className={`p-1.5 rounded-md cursor-pointer ${
                libraryView === 'grid' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500'
              }`}
              title="Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLibraryView('list')}
              className={`p-1.5 rounded-md cursor-pointer ${
                libraryView === 'list' ? 'bg-white text-blue-600 shadow-2xs' : 'text-slate-500'
              }`}
              title="List View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {libraryLoading && reports.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            {libraryTab === 'pinned'
              ? 'Pin your frequently used reports for quick access.'
              : 'No reports are available in this category.'}
          </div>
        ) : libraryView === 'grid' ? (
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {reports.map((r) => (
              <div
                key={r._id}
                className="p-4 rounded-xl border border-slate-200 hover:border-blue-300 bg-white flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                        CATEGORY_BADGE[r.category] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {r.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTogglePin(r)}
                      className="text-slate-400 hover:text-blue-600 cursor-pointer"
                      title={r.isPinned ? 'Unpin' : 'Pin'}
                    >
                      <Pin className={`w-3.5 h-3.5 ${r.isPinned ? 'text-blue-600 fill-blue-600' : ''}`} />
                    </button>
                  </div>
                  <Link
                    href={`/reports/${r._id}`}
                    className="block text-sm font-bold text-slate-900 hover:text-blue-600"
                  >
                    {r.name}
                  </Link>
                  <p className="text-xs text-slate-500 line-clamp-2">{r.description}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                  <span>{formatIstDateTime(r.updatedAt)}</span>
                  <button
                    type="button"
                    onClick={() => handleDownloadCsv(r._id)}
                    className="text-blue-600 font-semibold hover:underline cursor-pointer"
                  >
                    Export CSV
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Report Name</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-4">Last Updated</th>
                  <th className="py-2.5 px-4 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reports.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <Pin
                          className={`w-3.5 h-3.5 shrink-0 ${
                            r.isPinned ? 'text-blue-600 fill-blue-600' : 'text-slate-300'
                          }`}
                        />
                        <Link
                          href={`/reports/${r._id}`}
                          className="hover:text-blue-600 hover:underline truncate"
                        >
                          {r.name}
                        </Link>
                      </div>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span
                        className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                          CATEGORY_BADGE[r.category] || 'bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {r.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-md truncate">
                      {r.description}
                    </td>
                    <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatIstDateTime(r.updatedAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1 relative">
                        <button
                          type="button"
                          onClick={() => handleTogglePin(r)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                          title={r.isPinned ? 'Unpin Report' : 'Pin Report'}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${
                              r.isPinned ? 'text-blue-600 fill-blue-600' : ''
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadCsv(r._id)}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                          title="Export CSV"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <div
                          ref={openMenuId === r._id ? activeReportMenuRef : undefined}
                          className="relative inline-block"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenMenuId(openMenuId === r._id ? null : r._id)
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                            title="More Actions"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {openMenuId === r._id && (
                            <div className="absolute right-0 top-8 w-40 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-30 text-left">
                            <Link
                              href={`/reports/${r._id}`}
                              onClick={() => setOpenMenuId(null)}
                              className="block px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50"
                            >
                              Open Report
                            </Link>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setScheduleDefaultReportId(r._id);
                                setIsScheduleOpen(true);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Schedule Report
                            </button>
                            {!r.isSystem && (
                              <button
                                type="button"
                                onClick={() => handleDeleteCustom(r._id)}
                                className="w-full text-left px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                Delete Report
                              </button>
                            )}
                            </div>
                        )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <CreateReportModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={loadLibrary}
      />

      <ScheduleReportModal
        open={isScheduleOpen}
        reports={reports}
        defaultReportId={scheduleDefaultReportId}
        onClose={() => setIsScheduleOpen(false)}
      />
    </div>
  );
}
