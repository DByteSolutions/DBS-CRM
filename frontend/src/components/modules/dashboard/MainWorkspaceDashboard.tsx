'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Rocket,
  Settings,
  Calendar as CalendarIcon,
  UserPlus,
  CheckSquare,
  Target,
  Users,
  Trophy,
  FolderKanban,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Phone,
  Mail,
  Video,
  Check,
  TrendingUp,
  Briefcase,
  Layers,
  PieChart,
  Bell,
} from 'lucide-react';
import {
  WorkspaceDashboardData,
  fetchWorkspaceDashboard,
} from '@/lib/dashboardApi';
import { completeTask } from '@/lib/tasksApi';
import { formatInrCompact } from '@/lib/reportsApi';
import { useAuth } from '@/context/AuthContext';
import { CustomizeDashboardModal } from './CustomizeDashboardModal';
import { DashboardAttendanceWidget } from '@/components/attendance/DashboardAttendanceWidget';
import { AnnouncementCard } from '@/components/notifications/AnnouncementCard';
import { OfficeAnnouncements } from '@/components/notifications/OfficeAnnouncements';

function getIstGreeting(): string {
  const hourStr = new Date().toLocaleString('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
  const hour = Number(hourStr);
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function getTodayFormatted(): string {
  return new Date().toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

function formatIstRelative(iso?: string): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  });
}

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

const PIPELINE_COLORS = ['#4655F5', '#8556F6', '#0CA58A', '#F59E0B', '#EC4899'];
const SEGMENT_COLORS = ['#4655F5', '#0CA58A', '#22D3EE', '#F59E0B', '#8556F6', '#EC4899'];

const PRIORITY_PILL: Record<string, string> = {
  High: 'bg-[#FFEAF0] text-[#DC526A] border-[#FCD5DF]',
  Urgent: 'bg-[#FFEAF0] text-[#DC526A] border-[#FCD5DF]',
  Medium: 'bg-[#FFF4E0] text-[#D98218] border-[#FDE2B8]',
  Low: 'bg-[#EAF0FF] text-[#4655F5] border-[#D5E0FF]',
};

const CALENDAR_ROW_THEMES = [
  'bg-[#F2F6FF] border-[#DCE6FF]',
  'bg-[#F6F2FF] border-[#E4DAFF]',
  'bg-[#EBFBF6] border-[#C9F0E3]',
  'bg-[#F4F5FF] border-[#E1E5FA]',
];

function MiniSparkline({ color, points }: { color: string; points: number[] }) {
  const w = 78;
  const h = 28;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;
  const coords = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = h - 4 - ((v - min) / range) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const linePath = `M ${coords.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
  const gradId = `spark-${color.replace('#', '')}`;

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible shrink-0">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DeltaBadge({ delta }: { delta: number | null | undefined }) {
  if (delta === null || delta === undefined) {
    return <span className="text-[11px] font-medium text-[#7C879B]">vs prev. period</span>;
  }
  const positive = delta >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-1.5 py-0.5 rounded-full ${
        positive ? 'bg-[#E5F8F3] text-[#0CA58A]' : 'bg-[#FFEAF0] text-[#DC526A]'
      }`}
    >
      {positive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      {positive ? '+' : ''}
      {delta}%
    </span>
  );
}

export function MainWorkspaceDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'my' | 'team'>('my');
  const [datePreset, setDatePreset] = useState('last_30_days');
  const [data, setData] = useState<WorkspaceDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const greeting = useMemo(() => getIstGreeting(), []);
  const firstName = useMemo(() => {
    const raw = user?.employee?.fullName?.trim() || 'there';
    return raw.split(/\s+/)[0];
  }, [user?.employee?.fullName]);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchWorkspaceDashboard({
        tab,
        datePreset,
        granularity: 'monthly',
      });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load workspace dashboard.');
    } finally {
      setLoading(false);
    }
  }, [tab, datePreset]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCompleteTask = async (taskId: string) => {
    try {
      setBusyTaskId(taskId);
      await completeTask(taskId);
      await loadDashboard();
    } catch {
      // handled silently, UI stays consistent
    } finally {
      setBusyTaskId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-14 rounded-2xl bg-white/70 border border-[#E6E9F5]" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white/70 border border-[#E6E9F5]" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-64 rounded-2xl bg-white/70 border border-[#E6E9F5]" />
          <div className="lg:col-span-4 h-64 rounded-2xl bg-white/70 border border-[#E6E9F5]" />
          <div className="lg:col-span-3 h-64 rounded-2xl bg-white/70 border border-[#E6E9F5]" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="crm-glass-card rounded-2xl p-6 text-center">
        <p className="text-sm font-semibold text-[#DC526A] mb-2">{error}</p>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 text-xs font-semibold text-white rounded-xl crm-active-gradient"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) return null;

  const isEnabled = (id: string) => data.enabledWidgetIds.includes(id);

  // Build Revenue Trend points (fallback to empty-safe 6 points if no won deals yet)
  const revenuePoints = data.revenueTrend ?? [];
  const maxRevenuePaise = Math.max(...revenuePoints.map((p) => p.revenuePaise), 1);

  // Build Pipeline Donut segments
  const pipelineStages = data.salesPipeline?.stages ?? [];
  const totalPipelineCount = pipelineStages.reduce((s, st) => s + st.count, 0);

  // Build Customer Segments Donut
  const customerSegs = data.customerSegments?.segments ?? [];
  const totalAccounts = data.customerSegments?.totalAccounts ?? 0;

  return (
    <div className="space-y-4">
      {/* Greeting & Controls Row */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#EAF0FF] border border-[#D9E2FF] flex items-center justify-center shadow-sm shrink-0">
            <Rocket className="w-5 h-5 text-[#4655F5]" />
          </div>
          <div>
            <h1 className="text-[20px] sm:text-[22px] font-bold tracking-tight text-[#202844] leading-tight">
              {greeting}, {firstName}!
            </h1>
            <p className="text-xs text-[#64718A] mt-0.5">
              Here&apos;s what&apos;s happening at Dream Byte Solutions today.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.canViewTeamOverview && (
            <div className="inline-flex items-center p-1 rounded-xl bg-white/85 border border-[#E6E9F5] shadow-xs">
              <button
                type="button"
                onClick={() => setTab('my')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  tab === 'my'
                    ? 'crm-active-gradient text-white shadow-xs'
                    : 'text-[#64718A] hover:text-[#202844]'
                }`}
              >
                My Workspace
              </button>
              <button
                type="button"
                onClick={() => setTab('team')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  tab === 'team'
                    ? 'crm-active-gradient text-white shadow-xs'
                    : 'text-[#64718A] hover:text-[#202844]'
                }`}
              >
                Team Overview
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-[#E6E9F5] shadow-xs text-xs font-medium text-[#202844]">
            <CalendarIcon className="w-3.5 h-3.5 text-[#4655F5]" />
            <select
              aria-label="Date range"
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              className="bg-transparent text-xs font-semibold text-[#202844] focus:outline-none cursor-pointer"
            >
              <option value="last_7_days">Last 7 Days</option>
              <option value="last_30_days">Last 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="this_quarter">This Quarter</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsCustomizeOpen(true)}
            title="Customize Dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border border-[#E6E9F5] hover:border-[#D9DEF0] text-xs font-semibold text-[#64718A] hover:text-[#202844] shadow-xs transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Customize</span>
          </button>
        </div>
      </div>

      {/* Row 1: 5 KPI Summary Cards (permission-gated) */}
      {isEnabled('kpis') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {data.kpis.totalRevenue && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F6F8FF] to-[#EEF3FF]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#64718A]">Total Revenue</p>
                    <p className="text-[19px] font-bold text-[#202844] leading-tight mt-0.5">
                      {formatInrCompact(data.kpis.totalRevenue.valuePaise)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <DeltaBadge delta={data.kpis.totalRevenue.deltaPct} />
                <MiniSparkline color="#4655F5" points={[18, 24, 21, 32, 29, 44]} />
              </div>
            </div>
          )}

          {data.kpis.activePipeline && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F9F6FF] to-[#F2EDFF]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F2EDFF] text-[#8556F6] flex items-center justify-center shrink-0">
                    <Briefcase className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#64718A]">Active Pipeline</p>
                    <p className="text-[19px] font-bold text-[#202844] leading-tight mt-0.5">
                      {formatInrCompact(data.kpis.activePipeline.valuePaise)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <DeltaBadge delta={data.kpis.activePipeline.deltaPct} />
                <MiniSparkline color="#8556F6" points={[22, 19, 28, 25, 36, 40]} />
              </div>
            </div>
          )}

          {data.kpis.totalLeads && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F3FCF9] to-[#E5F8F3]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#E5F8F3] text-[#0CA58A] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#64718A]">New Leads</p>
                    <p className="text-[19px] font-bold text-[#202844] leading-tight mt-0.5">
                      {data.kpis.totalLeads.value}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <DeltaBadge delta={data.kpis.totalLeads.deltaPct} />
                <MiniSparkline color="#0CA58A" points={[14, 20, 18, 26, 31, 39]} />
              </div>
            </div>
          )}

          {data.kpis.wonDeals && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#FFFBF3] to-[#FFF4E0]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF4E0] text-[#E8A23D] flex items-center justify-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#64718A]">Won Deals</p>
                    <p className="text-[19px] font-bold text-[#202844] leading-tight mt-0.5">
                      {data.kpis.wonDeals.value}
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <DeltaBadge delta={data.kpis.wonDeals.deltaPct} />
                <MiniSparkline color="#E8A23D" points={[10, 16, 14, 24, 22, 34]} />
              </div>
            </div>
          )}

          {data.kpis.conversionRate && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F6F5FF] to-[#ECE9FF]">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#ECE9FF] text-[#6570F6] flex items-center justify-center shrink-0">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#64718A]">Conversion Rate</p>
                    <p className="text-[19px] font-bold text-[#202844] leading-tight mt-0.5">
                      {data.kpis.conversionRate.valuePct}%
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#0CA58A] bg-[#E5F8F3] px-1.5 py-0.5 rounded-full">
                  Lead → Won
                </span>
                <MiniSparkline color="#6570F6" points={[16, 18, 22, 21, 27, 30]} />
              </div>
            </div>
          )}

          {/* Operational fallback cards when user lacks financial/deal permissions */}
          {!data.kpis.totalRevenue && data.kpis.tasksDueToday && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F6F8FF] to-[#EEF3FF]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EAF0FF] text-[#4655F5] flex items-center justify-center">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Tasks Due Today</p>
                  <p className="text-[19px] font-bold text-[#202844]">
                    {data.kpis.tasksDueToday.value}
                  </p>
                </div>
              </div>
            </div>
          )}

          {!data.kpis.activePipeline && data.kpis.activeProjects && (
            <div className="crm-glass-card rounded-2xl p-4 bg-gradient-to-br from-white via-[#F9F6FF] to-[#F2EDFF]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#F2EDFF] text-[#8556F6] flex items-center justify-center">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#64718A]">Active Projects</p>
                  <p className="text-[19px] font-bold text-[#202844]">
                    {data.kpis.activeProjects.value}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Row 2: Revenue Trend + Sales Pipeline by Stage + Lead Funnel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Revenue Trend */}
        {data.revenueTrend !== null && data.revenueTrend !== undefined && (
          <div className="lg:col-span-5 crm-glass-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h2 className="text-[15px] font-bold text-[#202844]">Revenue Trend</h2>
                <p className="text-[11px] text-[#64718A]">Monthly closed won deal revenue</p>
              </div>
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#F5F7FF] border border-[#E6E9F5] text-[#4655F5]">
                Last 6 Months
              </span>
            </div>

            {revenuePoints.length === 0 ? (
              <div className="h-44 flex items-center justify-center text-xs text-[#7C879B]">
                No closed-won revenue recorded in the last 6 months.
              </div>
            ) : (
              <div className="relative pt-3">
                <svg viewBox="0 0 360 150" className="w-full h-44 overflow-visible">
                  <defs>
                    <linearGradient id="revTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#4655F5" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#4655F5" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.5, 0.75, 1].map((f, idx) => {
                    const y = 120 - f * 96;
                    return (
                      <line
                        key={idx}
                        x1="20"
                        y1={y}
                        x2="345"
                        y2={y}
                        stroke="var(--crm-chart-grid)"
                        strokeDasharray="3 3"
                      />
                    );
                  })}
                  {(() => {
                    const pts = revenuePoints.map((p, i) => {
                      const x =
                        revenuePoints.length === 1
                          ? 180
                          : 28 + (i / (revenuePoints.length - 1)) * 308;
                      const y = 120 - (p.revenuePaise / maxRevenuePaise) * 92;
                      return { x, y, ...p };
                    });
                    const lineD = pts
                      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
                      .join(' ');
                    const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)},120 L ${pts[0].x.toFixed(1)},120 Z`;
                    const lastPt = pts[pts.length - 1];

                    return (
                      <>
                        {pts.length > 1 && <path d={areaD} fill="url(#revTrendFill)" />}
                        {pts.length > 1 && (
                          <path
                            d={lineD}
                            fill="none"
                            stroke="var(--crm-primary)"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        )}
                        {pts.map((pt) => (
                          <g key={pt.month}>
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="4"
                              fill="var(--crm-surface)"
                              stroke="var(--crm-primary)"
                              strokeWidth="2.5"
                            />
                            <text
                              x={pt.x}
                              y="138"
                              textAnchor="middle"
                              className="fill-[#7C879B] text-[9px] font-medium"
                            >
                              {formatMonthLabel(pt.month)}
                            </text>
                          </g>
                        ))}
                        {lastPt && (
                          <g transform={`translate(${Math.min(lastPt.x - 28, 286)}, ${Math.max(lastPt.y - 26, 2)})`}>
                            <rect width="62" height="19" rx="6" fill="var(--crm-primary)" />
                            <text
                              x="31"
                              y="13"
                              textAnchor="middle"
                              className="fill-white text-[9px] font-bold"
                            >
                              {formatInrCompact(lastPt.revenuePaise)}
                            </text>
                          </g>
                        )}
                      </>
                    );
                  })()}
                </svg>
              </div>
            )}
          </div>
        )}

        {/* Sales Pipeline by Stage (Donut + Legend) */}
        {data.salesPipeline && isEnabled('sales_pipeline_overview') && (
          <div className="lg:col-span-4 crm-glass-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="mb-3">
              <h2 className="text-[15px] font-bold text-[#202844]">Sales Pipeline by Stage</h2>
              <p className="text-[11px] text-[#64718A]">
                {data.permissions.financials.view
                  ? 'Deal value across pipeline stages'
                  : 'Deal distribution across pipeline stages'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* SVG Donut */}
              <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="44" fill="none" stroke="var(--crm-chart-track)" strokeWidth="14" />
                  {(() => {
                    const circumference = 2 * Math.PI * 44;
                    let offset = 0;
                    return pipelineStages.map((st, idx) => {
                      const frac = totalPipelineCount > 0 ? st.count / totalPipelineCount : 0;
                      const dash = frac * circumference;
                      const el = (
                        <circle
                          key={st.stage}
                          cx="60"
                          cy="60"
                          r="44"
                          fill="none"
                          stroke={PIPELINE_COLORS[idx % PIPELINE_COLORS.length]}
                          strokeWidth="14"
                          strokeDasharray={`${dash} ${circumference - dash}`}
                          strokeDashoffset={-offset}
                        />
                      );
                      offset += dash;
                      return el;
                    });
                  })()}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-sm font-bold text-[#202844]">
                    {data.salesPipeline.totalValuePaise !== null &&
                    data.salesPipeline.totalValuePaise !== undefined
                      ? formatInrCompact(data.salesPipeline.totalValuePaise)
                      : data.salesPipeline.totalDeals}
                  </span>
                  <span className="text-[10px] text-[#64718A]">
                    {data.salesPipeline.totalValuePaise !== null &&
                    data.salesPipeline.totalValuePaise !== undefined
                      ? 'Pipeline Value'
                      : 'Total Deals'}
                  </span>
                </div>
              </div>

              {/* Legend */}
              <div className="flex-1 w-full space-y-2">
                {pipelineStages.map((st, idx) => (
                  <div key={st.stage} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIPELINE_COLORS[idx % PIPELINE_COLORS.length] }}
                      />
                      <span className="text-[#202844] font-medium truncate">{st.stage}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-[11px]">
                      <span className="text-[#7C879B]">{st.percentage}%</span>
                      <span className="font-semibold text-[#202844]">
                        {st.valuePaise !== null && st.valuePaise !== undefined
                          ? formatInrCompact(st.valuePaise)
                          : `${st.count}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Lead Funnel */}
        {data.leadFunnel && (
          <div className="lg:col-span-3 crm-glass-card rounded-2xl p-5 flex flex-col justify-between">
            <div className="mb-3">
              <h2 className="text-[15px] font-bold text-[#202844]">Lead Funnel</h2>
              <p className="text-[11px] text-[#64718A]">Lead journey and conversion</p>
            </div>

            <div className="space-y-1.5">
              {[
                { label: 'Leads', val: data.leadFunnel.leads, width: '100%', bg: '#4655F5' },
                { label: 'Qualified', val: data.leadFunnel.qualified, width: '82%', bg: '#6E56F6' },
                {
                  label: 'Opportunities',
                  val: data.leadFunnel.opportunities,
                  width: '66%',
                  bg: '#9C56F6',
                },
                { label: 'Won', val: data.leadFunnel.won, width: '50%', bg: '#E35B88' },
              ].map((step) => (
                <div key={step.label} className="flex items-center justify-between gap-2">
                  <div
                    className="h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shadow-xs mx-auto transition-all"
                    style={{ width: step.width, backgroundColor: step.bg }}
                  >
                    {step.val} {step.label}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 p-2.5 rounded-xl bg-[#F4F5FF] border border-[#E6E9F5] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#ECE9FF] text-[#6570F6] flex items-center justify-center">
                  <Target className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-[10px] text-[#64718A] font-medium">Overall Conversion</p>
                  <p className="text-sm font-bold text-[#202844]">{data.leadFunnel.conversionPct}%</p>
                </div>
              </div>
              <Link
                href="/leads"
                className="text-[11px] font-semibold text-[#4655F5] hover:underline"
              >
                Leads →
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Row 3: Today's Attendance + Team Activity + Open Tasks + Calendar Today */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Announcement Card */}
        <div className="lg:col-span-12">
          <AnnouncementCard />
        </div>

        {/* Today's Attendance Widget */}
        <div className="lg:col-span-3">
          <DashboardAttendanceWidget />
        </div>

        {/* Office Announcements */}
        <div className="lg:col-span-3">
          <OfficeAnnouncements />
        </div>

        {/* Team Activity */}
        {data.teamActivity && (
          <div className="lg:col-span-3 crm-glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-[15px] font-bold text-[#202844]">Team Activity</h2>
                <p className="text-[11px] text-[#64718A]">Key activities by team members</p>
              </div>
              <Link
                href="/team"
                className="text-xs font-semibold text-[#4655F5] hover:text-[#3546E8]"
              >
                View All →
              </Link>
            </div>

            {data.teamActivity.length === 0 ? (
              <p className="text-xs text-[#7C879B] py-8 text-center">
                No team activity recorded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {data.teamActivity.map((member) => {
                  const initials = member.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <div
                      key={member.employeeId || member.name}
                      className="flex items-center justify-between gap-2 py-1.5 border-b border-[#F1F3FA] last:border-b-0"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#EAF0FF] text-[#4655F5] text-xs font-bold flex items-center justify-center shrink-0">
                          {initials || 'TM'}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#202844] truncate">
                            {member.name}
                          </p>
                          <p className="text-[10px] text-[#7C879B]">
                            {member.totalTasks} total task{member.totalTasks === 1 ? '' : 's'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[11px] font-medium text-[#202844]">
                        <span className="inline-flex items-center gap-1 text-[#0CA58A]">
                          <Phone className="w-3 h-3" /> {member.calls}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#8556F6]">
                          <Mail className="w-3 h-3" /> {member.emails}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#4655F5]">
                          <Video className="w-3 h-3" /> {member.meetings}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Open Tasks */}
        {data.myTasks && isEnabled('my_tasks') && (
          <div className="lg:col-span-3 crm-glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-[#4655F5]" />
                <h2 className="text-[15px] font-bold text-[#202844]">
                  Open Tasks ({data.myTasks.length})
                </h2>
              </div>
              <Link
                href="/tasks"
                className="text-xs font-semibold text-[#4655F5] hover:text-[#3546E8]"
              >
                View All →
              </Link>
            </div>

            {data.myTasks.length === 0 ? (
              <p className="text-xs text-[#7C879B] py-8 text-center">
                All caught up! No open tasks right now.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.myTasks.slice(0, 4).map((t) => (
                  <div
                    key={t._id}
                    className="flex items-start justify-between gap-2.5 py-1.5 border-b border-[#F1F3FA] last:border-b-0"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        disabled={!data.permissions.tasks.edit || busyTaskId === t._id}
                        onClick={() => handleCompleteTask(t._id)}
                        title="Mark completed"
                        className="mt-0.5 w-4 h-4 rounded border border-[#C7D0E8] hover:border-[#4655F5] flex items-center justify-center shrink-0 transition-colors disabled:opacity-50"
                      >
                        {busyTaskId === t._id && <Check className="w-3 h-3 text-[#4655F5]" />}
                      </button>
                      <div className="min-w-0">
                        <Link
                          href={`/tasks/${t._id}`}
                          className="text-xs font-semibold text-[#202844] hover:text-[#4655F5] line-clamp-1"
                        >
                          {t.title}
                        </Link>
                        <p className="text-[10px] text-[#7C879B] truncate">
                          {t.isOverdue ? 'Overdue' : `Due ${t.dueDate}`} • {t.relatedLabel}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        PRIORITY_PILL[t.priority] || PRIORITY_PILL.Low
                      }`}
                    >
                      {t.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Calendar — Today */}
        {data.todaysSchedule && isEnabled('todays_schedule') && (
          <div className="lg:col-span-3 crm-glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2 min-w-0">
                <CalendarIcon className="w-4 h-4 text-[#4655F5] shrink-0" />
                <h2 className="text-[15px] font-bold text-[#202844] truncate">
                  Calendar — Today, {getTodayFormatted()}
                </h2>
              </div>
              <Link
                href="/calendar"
                className="text-xs font-semibold text-[#4655F5] hover:text-[#3546E8] shrink-0"
              >
                View Calendar →
              </Link>
            </div>

            {data.todaysSchedule.length === 0 ? (
              <p className="text-xs text-[#7C879B] py-8 text-center">
                No meetings or events scheduled for today.
              </p>
            ) : (
              <div className="space-y-2">
                {data.todaysSchedule.slice(0, 4).map((item, idx) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className={`flex items-center justify-between gap-3 px-3 py-2 rounded-xl border transition-opacity hover:opacity-90 ${
                      CALENDAR_ROW_THEMES[idx % CALENDAR_ROW_THEMES.length]
                    }`}
                  >
                    <span className="text-[11px] font-semibold text-[#64718A] shrink-0 w-24 truncate">
                      {item.time}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#202844] truncate">{item.title}</p>
                      <p className="text-[10px] text-[#64718A] truncate">{item.type}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Row 4: Customer Segments + Recent Updates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Customer Segments */}
        {data.customerSegments && (
          <div className="lg:col-span-4 crm-glass-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <PieChart className="w-4 h-4 text-[#4655F5]" />
              <div>
                <h2 className="text-[15px] font-bold text-[#202844]">Customer Segments</h2>
                <p className="text-[11px] text-[#64718A]">Accounts by business segment</p>
              </div>
            </div>

            {customerSegs.length === 0 ? (
              <p className="text-xs text-[#7C879B] py-8 text-center">No client accounts yet.</p>
            ) : (
              <div className="flex items-center gap-4">
                <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="44" fill="none" stroke="var(--crm-chart-track)" strokeWidth="14" />
                    {(() => {
                      const circumference = 2 * Math.PI * 44;
                      let offset = 0;
                      return customerSegs.map((seg, idx) => {
                        const frac = totalAccounts > 0 ? seg.count / totalAccounts : 0;
                        const dash = frac * circumference;
                        const el = (
                          <circle
                            key={seg.segment}
                            cx="60"
                            cy="60"
                            r="44"
                            fill="none"
                            stroke={SEGMENT_COLORS[idx % SEGMENT_COLORS.length]}
                            strokeWidth="14"
                            strokeDasharray={`${dash} ${circumference - dash}`}
                            strokeDashoffset={-offset}
                          />
                        );
                        offset += dash;
                        return el;
                      });
                    })()}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-base font-bold text-[#202844]">{totalAccounts}</span>
                    <span className="text-[10px] text-[#64718A]">Accounts</span>
                  </div>
                </div>

                <div className="flex-1 space-y-1.5">
                  {customerSegs.slice(0, 5).map((seg, idx) => (
                    <div key={seg.segment} className="flex items-center justify-between text-xs gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: SEGMENT_COLORS[idx % SEGMENT_COLORS.length] }}
                        />
                        <span className="text-[#202844] font-medium truncate">{seg.segment}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#64718A] shrink-0">
                        {seg.percentage}% ({seg.count})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Recent Updates */}
        {isEnabled('recent_activity') && (
          <div
            className={`${
              data.customerSegments ? 'lg:col-span-8' : 'lg:col-span-12'
            } crm-glass-card rounded-2xl p-5`}
          >
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#4655F5]" />
                <div>
                  <h2 className="text-[15px] font-bold text-[#202844]">Recent Updates</h2>
                  <p className="text-[11px] text-[#64718A]">
                    Latest CRM activities across sales, customers, and operations
                  </p>
                </div>
              </div>
              <Link
                href="/leads"
                className="text-xs font-semibold text-[#4655F5] hover:text-[#3546E8]"
              >
                View All →
              </Link>
            </div>

            {data.recentActivity.length === 0 ? (
              <p className="text-xs text-[#7C879B] py-8 text-center">No recent updates yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.recentActivity.slice(0, 6).map((act) => {
                  const badgeStyle =
                    act.type === 'deal'
                      ? 'bg-[#E5F8F3] text-[#0CA58A]'
                      : act.type === 'lead'
                      ? 'bg-[#F2EDFF] text-[#8556F6]'
                      : 'bg-[#EAF0FF] text-[#4655F5]';
                  const iconBg =
                    act.type === 'deal'
                      ? 'bg-[#E5F8F3] text-[#0CA58A]'
                      : act.type === 'lead'
                      ? 'bg-[#F2EDFF] text-[#8556F6]'
                      : 'bg-[#EAF0FF] text-[#4655F5]';
                  const IconComp =
                    act.type === 'deal'
                      ? Trophy
                      : act.type === 'lead'
                      ? UserPlus
                      : Layers;

                  return (
                    <Link
                      key={act.id}
                      href={act.href}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#F8F9FF]/80 hover:bg-[#F1F4FF] border border-[#EDF0FA] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}
                        >
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#202844] truncate">
                            {act.title}
                          </p>
                          <p className="text-[10px] text-[#7C879B] truncate">
                            {act.subtitle} • {formatIstRelative(act.timestamp)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize ${badgeStyle}`}
                      >
                        {act.type}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Team Performance & Project Delivery (when authorized & enabled) */}
      {((data.teamPerformance && data.teamPerformance.length > 0) ||
        (data.projects && data.projects.length > 0 && isEnabled('project_delivery_overview'))) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {data.projects && isEnabled('project_delivery_overview') && (
            <div className="lg:col-span-6 crm-glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[15px] font-bold text-[#202844]">Project Delivery Overview</h2>
                <Link
                  href="/projects"
                  className="text-xs font-semibold text-[#4655F5] hover:underline"
                >
                  View Projects →
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.projects.map((p) => (
                  <Link
                    key={p._id}
                    href={`/projects/${p._id}`}
                    className="block p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5] hover:border-[#D9DEF0]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-[#202844] truncate">
                        {p.title}
                      </span>
                      <span className="text-[11px] font-semibold text-[#4655F5]">
                        {p.progressPercentage}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E6E9F5] overflow-hidden">
                      <div
                        className="h-full rounded-full crm-active-gradient"
                        style={{ width: `${Math.min(100, Math.max(0, p.progressPercentage))}%` }}
                      />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {data.teamPerformance && data.teamPerformance.length > 0 && (
            <div className="lg:col-span-6 crm-glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#4655F5]" />
                  <h2 className="text-[15px] font-bold text-[#202844]">Top Team Performance</h2>
                </div>
              </div>
              <div className="space-y-2.5">
                {data.teamPerformance.map((m) => (
                  <div
                    key={m.employeeId || m.name}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F8F9FF] border border-[#E6E9F5]"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#202844]">{m.name}</p>
                      <p className="text-[10px] text-[#64718A]">
                        {m.wonDeals} Won Deals • {m.conversionPct}% Conversion
                      </p>
                    </div>
                    {m.revenuePaise !== null && (
                      <span className="text-xs font-bold text-[#0CA58A]">
                        {formatInrCompact(m.revenuePaise)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <CustomizeDashboardModal
        open={isCustomizeOpen}
        canViewTeamOverview={data.canViewTeamOverview}
        onClose={() => setIsCustomizeOpen(false)}
        onSaved={loadDashboard}
      />
    </div>
  );
}
