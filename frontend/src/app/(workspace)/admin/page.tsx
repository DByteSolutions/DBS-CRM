'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Crown,
  Calendar,
  Download,
  ChevronDown,
  ChevronRight,
  Users,
  UserCheck,
  Briefcase,
  FolderKanban,
  UserPlus,
  Building2,
  ShieldCheck,
  Settings,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Activity,
  Info,
  RefreshCw,
} from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useAuth } from '@/context/AuthContext';
import { useDismissable } from '@/hooks/useDismissable';
import { ExportFormat, exportTabularData } from '@/lib/exportUtils';
import {
  AdminRangeOption,
  SuperAdminDashboardResponse,
  fetchSuperAdminOverview,
  formatInrCompactFromPaise,
} from '@/lib/adminDashboardApi';

const RANGE_LABELS: Record<AdminRangeOption, string> = {
  today: 'Today',
  '7d': 'Last 7 Days',
  '30d': 'Last 30 Days',
  this_month: 'This Month',
  '90d': 'Last 90 Days',
  custom: 'Custom Date Range',
};

const FUNNEL_COLORS = [
  'bg-[#2F6BFF]',
  'bg-[#5A78F8]',
  'bg-[#7D8CF8]',
  'bg-[#9FA5F9]',
  'bg-[#B8B6FA]',
];

const FUNNEL_WIDTHS = ['100%', '84%', '68%', '54%', '42%'];

const PROJECT_DONUT_COLORS: Record<string, string> = {
  'On Track': '#16A36A',
  'At Risk': '#E8A23D',
  Delayed: '#EF4444',
  Completed: '#CBD5E1',
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

export default function AdminDashboardPage() {
  const { user, effectiveGrants } = useAuth();
  const isAuthorized =
    user?.primaryRole === 'SUPER_ADMIN' ||
    Boolean(effectiveGrants?.sensitiveGrants?.includes('admin:view_dashboard'));

  const [range, setRange] = useState<AdminRangeOption>('30d');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [trendMetric, setTrendMetric] = useState<'won_deals' | 'open_pipeline'>('won_deals');
  const [data, setData] = useState<SuperAdminDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [showRangeMenu, setShowRangeMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  const rangeRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const closeRange = useCallback(() => setShowRangeMenu(false), []);
  const closeExport = useCallback(() => setShowExportMenu(false), []);
  useDismissable(showRangeMenu, closeRange, rangeRef);
  useDismissable(showExportMenu, closeExport, exportRef);

  const loadDashboard = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    if (range === 'custom' && (!customFrom || !customTo)) return;
    try {
      setLoading(true);
      setError(null);
      const res = await fetchSuperAdminOverview({
        range,
        from: range === 'custom' ? customFrom : undefined,
        to: range === 'custom' ? customTo : undefined,
        trendMetric,
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load Super Admin Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, range, customFrom, customTo, trendMetric]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleExport = async (format: ExportFormat) => {
    setShowExportMenu(false);
    if (!data) return;
    try {
      setError(null);
      await exportTabularData({
        format,
        filenamePrefix: `dream-byte-super-admin-${data.dateRange.startIso}-to-${data.dateRange.endIso}`,
        title: `Super Admin Dashboard Summary (${RANGE_LABELS[range]})`,
        headers: ['Section', 'Metric', 'Value', 'Details'],
        rows: [
          ['KPI', 'Total Leads', data.kpis.totalLeads.value, `${data.kpis.totalLeads.inPeriod} in period`],
          ['KPI', 'Total Customers', data.kpis.totalCustomers.value, `${data.kpis.totalCustomers.inPeriod} in period`],
          ['KPI', 'Open Deals Pipeline', formatInrCompactFromPaise(data.kpis.openDeals.valuePaise), `${data.kpis.openDeals.count} open deals`],
          ['KPI', 'Active Projects', data.kpis.activeProjects.value, `${data.kpis.activeProjects.inPeriod} in period`],
          ['KPI', 'Total Employees', data.kpis.totalEmployees.value, `${data.kpis.totalEmployees.newJoinees} new joinees`],
          ...data.salesFunnel.map((f) => ['Sales Funnel', f.stage, f.count, `${f.percentage}%`]),
          ...data.projectStatus.breakdown.map((p) => ['Project Status', p.label, p.count, `${p.percentage}%`]),
          ['System Health', 'Overall', data.systemHealth.overall, data.systemHealth.checkedAt],
        ],
      });
      setBanner(`Exported Super Admin Dashboard summary (${format.toUpperCase()}).`);
    } catch (err: any) {
      setError(err?.message || 'Unable to export dashboard summary.');
    }
  };

  if (!isAuthorized) {
    return (
      <PageContainer>
        <div className="crm-glass-card rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-[#DC526A] mx-auto" />
          <h1 className="text-base font-bold text-[#202844]">Super Admin Access Restricted</h1>
          <p className="text-xs text-[#64718A]">
            Only authorized Super Administrators can view the organization-wide Super Admin Dashboard.
          </p>
        </div>
      </PageContainer>
    );
  }

  const modules = effectiveGrants?.modules || {};
  const quickActions = [
    {
      label: 'Create Lead',
      href: '/leads',
      icon: UserPlus,
      visible: Boolean(modules.leads?.actions?.includes('create')),
    },
    {
      label: 'Create Customer',
      href: '/clients',
      icon: Building2,
      visible: Boolean(modules.clients?.actions?.includes('create')),
    },
    {
      label: 'Create Project',
      href: '/projects',
      icon: FolderKanban,
      visible: Boolean(modules.projects?.actions?.includes('create')),
    },
    {
      label: 'Add Employee',
      href: '/admin/employees',
      icon: Users,
      visible: Boolean(modules.hr_records?.actions?.includes('create') || modules.teams?.actions?.includes('create')),
    },
    {
      label: 'Manage Users & Roles',
      href: '/admin/accounts',
      icon: ShieldCheck,
      visible: Boolean(modules.super_admin?.actions?.includes('view') || modules.permissions?.actions?.includes('view')),
    },
    {
      label: 'System Settings',
      href: '/admin/settings',
      icon: Settings,
      visible: Boolean(modules.settings?.actions?.includes('view')),
    },
  ].filter((a) => a.visible);

  // Deal Trend SVG Geometry
  const trendPoints = data?.dealValueTrend.points || [];
  const maxTrendVal = Math.max(1, ...trendPoints.map((p) => p.valuePaise));
  const svgWidth = 460;
  const svgHeight = 160;
  const padX = 24;
  const padY = 18;
  const coords = trendPoints.map((pt, i) => {
    const x =
      trendPoints.length === 1
        ? svgWidth / 2
        : padX + (i / (trendPoints.length - 1)) * (svgWidth - padX * 2);
    const y = svgHeight - padY - (pt.valuePaise / maxTrendVal) * (svgHeight - padY * 2);
    return { x, y, ...pt };
  });
  const linePath =
    coords.length > 1
      ? coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ')
      : '';
  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${svgHeight - padY} L ${coords[0].x} ${svgHeight - padY} Z`
      : '';

  // Project Donut SVG Segments
  const totalProj = data?.projectStatus.totalProjects || 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  // Team performance bar scale
  const teamMax = Math.max(1, ...(data?.teamPerformance || []).map((t) => t.wonValuePaise));

  return (
    <PageContainer>
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F2EDFF] border border-[#E2D9FF] text-[#8556F6] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-bold text-[#202844] leading-tight">
                Super Admin Dashboard
              </h1>
              <p className="text-xs text-[#64718A] mt-0.5">
                Complete overview of CRM, sales, projects, team and system performance.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div ref={rangeRef} className="relative">
              <button
                type="button"
                onClick={() => setShowRangeMenu((p) => !p)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>{RANGE_LABELS[range]}</span>
                <ChevronDown className="w-3 h-3 text-[#7C879B]" />
              </button>
              {showRangeMenu && (
                <div className="absolute right-0 mt-1.5 w-60 bg-white rounded-2xl shadow-xl border border-[#E6E9F5] p-2 z-40 text-xs space-y-1">
                  {(['today', '7d', '30d', 'this_month', '90d', 'custom'] as AdminRangeOption[]).map(
                    (opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          if (opt === 'custom') {
                            if (!customFrom && data?.dateRange.startIso) setCustomFrom(data.dateRange.startIso);
                            if (!customTo && data?.dateRange.endIso) setCustomTo(data.dateRange.endIso);
                          }
                          setRange(opt);
                          if (opt !== 'custom') setShowRangeMenu(false);
                        }}
                        className={`w-full text-left px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                          range === opt
                            ? 'bg-[#EAF0FF] text-[#4655F5] font-semibold'
                            : 'hover:bg-[#F7F8FF] text-[#202844]'
                        }`}
                      >
                        {RANGE_LABELS[opt]}
                      </button>
                    )
                  )}
                  {range === 'custom' && (
                    <div className="pt-2 border-t border-[#E6E9F5] space-y-2 px-1">
                      <input
                        type="date"
                        value={customFrom}
                        onChange={(e) => setCustomFrom(e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5]"
                      />
                      <input
                        type="date"
                        value={customTo}
                        onChange={(e) => setCustomTo(e.target.value)}
                        className="w-full px-2 py-1 rounded-lg border border-[#E6E9F5]"
                      />
                      <button
                        type="button"
                        disabled={!customFrom || !customTo}
                        onClick={() => {
                          setShowRangeMenu(false);
                          loadDashboard();
                        }}
                        className="w-full py-1.5 rounded-lg bg-[#2F6BFF] text-white font-semibold disabled:opacity-45 cursor-pointer"
                      >
                        Apply Range
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div ref={exportRef} className="relative">
              <button
                type="button"
                disabled={!data}
                onClick={() => setShowExportMenu((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6E9F5] hover:bg-[#F7F8FF] text-xs font-semibold text-[#202844] shadow-2xs disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#4655F5]" />
                <span>Export</span>
                <ChevronDown className="w-3 h-3 text-[#7C879B]" />
              </button>
              {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-[#E6E9F5] py-1.5 z-40 text-xs">
                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('excel')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export Excel (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="w-full text-left px-3.5 py-1.5 hover:bg-[#F7F8FF] text-[#202844] font-medium cursor-pointer"
                  >
                    Export PDF Summary
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {banner && (
          <div className="p-3 rounded-2xl bg-[#EAF0FF] border border-[#D5E0FF] text-xs text-[#202844] flex items-center justify-between">
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-[#4655F5] font-semibold hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-[#FFEAF0] border border-[#FCD5DF] text-xs text-[#DC526A] flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Row 1: Five KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[
            {
              label: 'Total Leads',
              value: loading && !data ? '—' : String(data?.kpis.totalLeads.value ?? 0),
              delta: data?.kpis.totalLeads.deltaPct ?? null,
              sub: `${data?.kpis.totalLeads.inPeriod ?? 0} in selected period`,
              icon: Users,
              iconBg: 'bg-[#F2EDFF] text-[#8556F6]',
              href: '/leads',
            },
            {
              label: 'Total Customers',
              value: loading && !data ? '—' : String(data?.kpis.totalCustomers.value ?? 0),
              delta: data?.kpis.totalCustomers.deltaPct ?? null,
              sub: `${data?.kpis.totalCustomers.inPeriod ?? 0} added in period`,
              icon: UserCheck,
              iconBg: 'bg-[#E5F8F3] text-[#0CA58A]',
              href: '/clients',
            },
            {
              label: 'Open Deals',
              value:
                loading && !data
                  ? '—'
                  : formatInrCompactFromPaise(data?.kpis.openDeals.valuePaise ?? 0),
              delta: data?.kpis.openDeals.deltaPct ?? null,
              sub: `${data?.kpis.openDeals.count ?? 0} open opportunities`,
              icon: Briefcase,
              iconBg: 'bg-[#FFF4E0] text-[#E8A23D]',
              href: '/deals',
            },
            {
              label: 'Active Projects',
              value: loading && !data ? '—' : String(data?.kpis.activeProjects.value ?? 0),
              delta: data?.kpis.activeProjects.deltaPct ?? null,
              sub: `${data?.kpis.activeProjects.inPeriod ?? 0} started in period`,
              icon: FolderKanban,
              iconBg: 'bg-[#EAF0FF] text-[#4655F5]',
              href: '/projects',
            },
            {
              label: 'Total Employees',
              value: loading && !data ? '—' : String(data?.kpis.totalEmployees.value ?? 0),
              delta: null,
              sub: `${data?.kpis.totalEmployees.newJoinees ?? 0} new joinees in period`,
              icon: Users,
              iconBg: 'bg-[#FFEAF0] text-[#DC526A]',
              href: '/admin/employees',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="crm-glass-card rounded-2xl p-4 hover:border-[#D9DEF0] transition-colors flex flex-col justify-between"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#64718A]">{card.label}</p>
                    <p className="text-xl font-bold text-[#202844] truncate">{card.value}</p>
                  </div>
                </div>
                <div className="mt-2.5 text-[11px] flex items-center gap-1.5">
                  {card.delta !== null ? (
                    <>
                      <span
                        className={`font-semibold ${
                          card.delta >= 0 ? 'text-[#0CA58A]' : 'text-[#DC526A]'
                        }`}
                      >
                        {card.delta >= 0 ? `+${card.delta}%` : `${card.delta}%`}
                      </span>
                      <span className="text-[#7C879B]">vs. previous period</span>
                    </>
                  ) : (
                    <span className="text-[#7C879B]">{card.sub}</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>

        {/* Row 2: Sales Funnel (4) + Deal Value Trend (5) + Quick Actions (3) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Sales Funnel */}
          <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#202844]">Sales Funnel</h2>
                <span title="Lead and pipeline stage counts for the selected period">
                  <Info className="w-3.5 h-3.5 text-[#7C879B]" />
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] font-medium text-[#64718A]">
                {RANGE_LABELS[range]}
              </span>
            </div>

            <div className="grid grid-cols-12 gap-3 items-center flex-1">
              <div className="col-span-6 space-y-1.5 flex flex-col items-center">
                {(data?.salesFunnel || []).map((st, idx) => (
                  <Link
                    key={st.stage}
                    href={st.href}
                    style={{ width: FUNNEL_WIDTHS[idx] || '42%' }}
                    className={`py-1.5 rounded-md text-center text-xs font-bold text-white shadow-2xs transition-opacity hover:opacity-90 ${
                      FUNNEL_COLORS[idx] || 'bg-[#2F6BFF]'
                    }`}
                  >
                    {st.count}
                  </Link>
                ))}
              </div>
              <div className="col-span-6 space-y-2 text-xs">
                {(data?.salesFunnel || []).map((st, idx) => (
                  <Link
                    key={st.stage}
                    href={st.href}
                    className="flex items-center justify-between gap-2 hover:text-[#4655F5]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#64718A] truncate">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          FUNNEL_COLORS[idx] || 'bg-[#2F6BFF]'
                        }`}
                      />
                      <span className="truncate">
                        {st.stage} ({st.percentage}%)
                      </span>
                    </span>
                    <span className="font-bold text-[#202844] shrink-0">{st.count}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Deal Value Trend */}
          <div className="xl:col-span-5 crm-glass-card rounded-2xl p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#202844]">Deal Value Trend</h2>
                <span title="Historical deal values grouped by creation date (Asia/Kolkata)">
                  <Info className="w-3.5 h-3.5 text-[#7C879B]" />
                </span>
              </div>
              <select
                value={trendMetric}
                onChange={(e) => setTrendMetric(e.target.value as any)}
                className="px-2.5 py-1 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5] text-[11px] font-semibold text-[#202844]"
              >
                <option value="won_deals">Revenue (Won Deals)</option>
                <option value="open_pipeline">Open Pipeline</option>
              </select>
            </div>

            {trendPoints.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-8 text-xs text-[#64718A] bg-[#F8F9FF] rounded-xl border border-[#E6E9F5]">
                No deal records found in the selected date range.
              </div>
            ) : trendPoints.length === 1 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-xs bg-[#F8F9FF] rounded-xl border border-[#E6E9F5] space-y-1">
                <div className="font-bold text-[#202844] text-base">
                  {formatInrCompactFromPaise(trendPoints[0].valuePaise)}
                </div>
                <div className="text-[#64718A]">
                  {trendPoints[0].date} · {trendPoints[0].count} deal(s) recorded
                </div>
              </div>
            ) : (
              <div className="relative">
                <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-44 overflow-visible">
                  <defs>
                    <linearGradient id="dealTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2F6BFF" stopOpacity="0.22" />
                      <stop offset="100%" stopColor="#2F6BFF" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  <path d={areaPath} fill="url(#dealTrendFill)" />
                  <path d={linePath} fill="none" stroke="#2F6BFF" strokeWidth="2.5" />
                  {coords.map((c, idx) => (
                    <circle
                      key={c.date}
                      cx={c.x}
                      cy={c.y}
                      r={hoveredTrendIdx === idx ? 5 : 3.5}
                      fill="#FFFFFF"
                      stroke="#2F6BFF"
                      strokeWidth="2"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredTrendIdx(idx)}
                      onMouseLeave={() => setHoveredTrendIdx(null)}
                    />
                  ))}
                </svg>
                {hoveredTrendIdx !== null && coords[hoveredTrendIdx] && (
                  <div className="mt-1 text-[11px] text-[#202844] flex justify-between px-1">
                    <span className="font-semibold">{coords[hoveredTrendIdx].date}</span>
                    <span className="font-bold text-[#4655F5]">
                      {formatInrCompactFromPaise(coords[hoveredTrendIdx].valuePaise)} (
                      {coords[hoveredTrendIdx].count} deals)
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Actions */}
          <div className="xl:col-span-3 crm-glass-card rounded-2xl p-4 space-y-2">
            <h2 className="text-sm font-bold text-[#202844]">Quick Actions</h2>
            <div className="space-y-1.5">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.label}
                    href={act.href}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FF] hover:bg-[#EAF0FF]/60 border border-[#E6E9F5] flex items-center justify-between text-xs font-semibold text-[#202844] transition-colors"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#4655F5]" />
                      <span>{act.label}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Row 3: Team Performance (5) + Project Status (4) + Employee Overview (3) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Team Performance */}
          <div className="xl:col-span-5 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-[#202844]">Team Performance</h2>
                <span title="Won Deal Value attributed to deal owners in selected period">
                  <Info className="w-3.5 h-3.5 text-[#7C879B]" />
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5] text-[10px] font-semibold text-[#64718A]">
                {RANGE_LABELS[range]}
              </span>
            </div>

            {(data?.teamPerformance || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64718A] bg-[#F8F9FF] rounded-xl border border-[#E6E9F5]">
                No won deals attributed to team members in this period.
              </div>
            ) : (
              <div className="space-y-2.5">
                {(data?.teamPerformance || []).map((member) => {
                  const pct = Math.max(8, Math.round((member.wonValuePaise / teamMax) * 100));
                  return (
                    <div key={member.ownerId || member.ownerName} className="grid grid-cols-12 items-center gap-2 text-xs">
                      <div className="col-span-5 flex items-center gap-2 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-[#EAF0FF] text-[#4655F5] text-[10px] font-bold flex items-center justify-center shrink-0">
                          {member.initials}
                        </span>
                        <span className="font-semibold text-[#202844] truncate">
                          {member.ownerName}
                        </span>
                      </div>
                      <div className="col-span-4 h-2.5 rounded-full bg-[#EEF1FA] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2F6BFF] to-[#7E9BFF]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="col-span-3 text-right font-bold text-[#202844]">
                        {formatInrCompactFromPaise(member.wonValuePaise)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Project Status Donut */}
          <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202844]">Project Status</h2>
              <Link href="/projects" className="text-[11px] font-semibold text-[#4655F5] hover:underline">
                View All →
              </Link>
            </div>

            <div className="grid grid-cols-12 items-center gap-3">
              <div className="col-span-5 flex justify-center">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg viewBox="0 0 110 110" className="w-28 h-28 -rotate-90">
                    <circle
                      cx="55"
                      cy="55"
                      r={radius}
                      fill="none"
                      stroke="#EEF1FA"
                      strokeWidth="12"
                    />
                    {totalProj > 0 &&
                      (data?.projectStatus.breakdown || []).map((seg) => {
                        const segLen = (seg.count / totalProj) * circumference;
                        const dashOffset = -runningOffset;
                        runningOffset += segLen;
                        return (
                          <circle
                            key={seg.label}
                            cx="55"
                            cy="55"
                            r={radius}
                            fill="none"
                            stroke={PROJECT_DONUT_COLORS[seg.label] || '#4655F5'}
                            strokeWidth="12"
                            strokeDasharray={`${segLen} ${circumference}`}
                            strokeDashoffset={dashOffset}
                          />
                        );
                      })}
                  </svg>
                  <div className="absolute text-center">
                    <div className="text-lg font-bold text-[#202844] leading-none">{totalProj}</div>
                    <div className="text-[10px] text-[#64718A]">Projects</div>
                  </div>
                </div>
              </div>

              <div className="col-span-7 space-y-2 text-xs">
                {(data?.projectStatus.breakdown || []).map((seg) => (
                  <Link
                    key={seg.label}
                    href="/projects"
                    className="flex items-center justify-between hover:text-[#4655F5]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#64718A]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: PROJECT_DONUT_COLORS[seg.label] || '#4655F5' }}
                      />
                      <span>{seg.label}</span>
                    </span>
                    <span className="font-bold text-[#202844]">
                      {seg.count}{' '}
                      <span className="font-normal text-[#7C879B]">({seg.percentage}%)</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          </div>

          {/* Employee Overview */}
          <div className="xl:col-span-3 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202844]">Employee Overview</h2>
              <Link href="/admin/employees" className="text-[#64718A] hover:text-[#4655F5]">
                <ChevronRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Active Employees</span>
                <span className="font-bold text-[#202844]">
                  {data?.employeeOverview.activeEmployees ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">On Leave</span>
                <span className="font-bold text-[#202844]">
                  {data?.employeeOverview.onLeave ?? 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">Attendance (Today)</span>
                <span className="font-bold text-[#202844]">
                  {data?.employeeOverview.attendanceTodayPct !== null &&
                  data?.employeeOverview.attendanceTodayPct !== undefined
                    ? `${data.employeeOverview.attendanceTodayPct}%`
                    : 'Not marked'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64718A]">New Joinees ({RANGE_LABELS[range]})</span>
                <span className="font-bold text-[#202844]">
                  {data?.employeeOverview.newJoinees ?? 0}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Row 4: Recent Activities (4) + Upcoming Tasks (4) + System Health (4) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
          {/* Recent Activities */}
          <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202844]">Recent Activities</h2>
              <Link href="/admin/audit" className="text-[11px] font-semibold text-[#4655F5] hover:underline">
                View All →
              </Link>
            </div>
            {(data?.recentActivities || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-[#64718A]">
                No recent CRM audit activities recorded.
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {(data?.recentActivities || []).map((a) => (
                  <Link
                    key={a.id}
                    href="/admin/audit"
                    className="flex items-center justify-between gap-2 hover:bg-[#F8F9FF] p-1.5 rounded-lg -mx-1.5"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Activity className="w-3.5 h-3.5 text-[#4655F5] shrink-0" />
                      <span className="text-[#202844] font-medium truncate">{a.title}</span>
                    </span>
                    <span className="text-[10px] text-[#7C879B] shrink-0">
                      {formatRelativeTime(a.createdAt)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Tasks */}
          <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202844]">Upcoming Tasks</h2>
              <Link href="/tasks" className="text-[11px] font-semibold text-[#4655F5] hover:underline">
                View All →
              </Link>
            </div>
            {(data?.upcomingTasks || []).length === 0 ? (
              <div className="py-6 text-center text-xs text-[#64718A]">
                No pending or upcoming tasks.
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                {(data?.upcomingTasks || []).map((t) => (
                  <Link
                    key={t.id}
                    href={`/tasks/${t.id}`}
                    className="flex items-center justify-between gap-2 hover:bg-[#F8F9FF] p-1.5 rounded-lg -mx-1.5"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Clock
                        className={`w-3.5 h-3.5 shrink-0 ${
                          t.isOverdue ? 'text-[#DC526A]' : 'text-[#4655F5]'
                        }`}
                      />
                      <span className="text-[#202844] font-medium truncate">{t.title}</span>
                    </span>
                    <span
                      className={`text-[10px] shrink-0 ${
                        t.isOverdue ? 'text-[#DC526A] font-semibold' : 'text-[#7C879B]'
                      }`}
                    >
                      {t.dueDate || 'No due date'}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* System Health */}
          <div className="xl:col-span-4 crm-glass-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#202844]">System Health</h2>
              <button
                type="button"
                disabled={loading}
                onClick={loadDashboard}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4655F5] hover:underline disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
            </div>

            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                data?.systemHealth.overall === 'All Systems Operational'
                  ? 'bg-[#E5F8F3] border-[#C9F0E3] text-[#0CA58A]'
                  : 'bg-[#FFF4E0] border-[#FDE2B8] text-[#D98218]'
              }`}
            >
              {data?.systemHealth.overall === 'All Systems Operational' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-bold text-[#202844]">
                  {data?.systemHealth.overall || 'Checking System Health...'}
                </div>
                <div className="text-[11px] text-[#64718A] mt-0.5">
                  Live backend, MongoDB replica set, and private storage readiness.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              {(data?.systemHealth.components || []).map((c) => {
                const ok = c.status === 'Operational';
                const bad = c.status === 'Unavailable';
                return (
                  <div
                    key={c.name}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#F8F9FF] border border-[#E6E9F5]"
                  >
                    <span className="font-medium text-[#202844]">{c.name}</span>
                    {ok ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0CA58A]" />
                    ) : bad ? (
                      <XCircle className="w-3.5 h-3.5 text-[#DC526A]" />
                    ) : (
                      <span className="text-[10px] font-semibold text-[#D98218]">{c.status}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
