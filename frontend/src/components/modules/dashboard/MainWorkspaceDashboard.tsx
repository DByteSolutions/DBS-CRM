'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Sun,
  Moon,
  Settings,
  Calendar,
  UserPlus,
  CalendarClock,
  CheckSquare,
  Target,
  Users,
  Trophy,
  Clock,
  AlertTriangle,
  FolderKanban,
  Info,
  CheckCircle2,
  ChevronRight,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Briefcase,
  Zap,
} from 'lucide-react';
import {
  WorkspaceDashboardData,
  fetchWorkspaceDashboard,
} from '@/lib/dashboardApi';
import { completeTask } from '@/lib/tasksApi';
import { formatInrCompact } from '@/lib/reportsApi';
import { CustomizeDashboardModal } from './CustomizeDashboardModal';

function getIstGreeting(): { label: string; isEvening: boolean } {
  const hourStr = new Date().toLocaleString('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
  const hour = Number(hourStr);
  if (hour >= 5 && hour < 12) return { label: 'Good Morning!', isEvening: false };
  if (hour >= 12 && hour < 17) return { label: 'Good Afternoon!', isEvening: false };
  return { label: 'Good Evening!', isEvening: true };
}

function formatIstTime(iso?: string): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

const STAGE_BAR_COLORS = [
  'bg-blue-600',
  'bg-sky-500',
  'bg-purple-500',
  'bg-indigo-400',
  'bg-emerald-400',
];

const PROJECT_STATUS_BADGE: Record<string, string> = {
  'In Progress': 'bg-blue-50 text-blue-700 border-blue-200',
  Active: 'bg-blue-50 text-blue-700 border-blue-200',
  'At Risk': 'bg-amber-50 text-amber-700 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Planning: 'bg-slate-100 text-slate-700 border-slate-200',
  Planned: 'bg-slate-100 text-slate-700 border-slate-200',
  'On Hold': 'bg-rose-50 text-rose-700 border-rose-200',
};

export function MainWorkspaceDashboard() {
  const [tab, setTab] = useState<'my' | 'team'>('my');
  const [datePreset, setDatePreset] = useState('last_30_days');
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [data, setData] = useState<WorkspaceDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [hoveredTrendIdx, setHoveredTrendIdx] = useState<number | null>(null);

  const greeting = useMemo(() => getIstGreeting(), []);

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetchWorkspaceDashboard({ tab, datePreset, granularity });
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Unable to load workspace dashboard.');
    } finally {
      setLoading(false);
    }
  }, [tab, datePreset, granularity]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCompleteTask = async (taskId: string) => {
    if (busyTaskId) return;
    try {
      setBusyTaskId(taskId);
      await completeTask(taskId);
      await loadDashboard();
    } catch (err: any) {
      alert(err?.message || 'Unable to complete task.');
    } finally {
      setBusyTaskId(null);
    }
  };

  const enabledSet = useMemo(
    () => new Set(data?.enabledWidgetIds || []),
    [data?.enabledWidgetIds]
  );

  const dynamicSubtitle = useMemo(() => {
    if (!data) return 'Your leads, tasks, deals and team activity at a glance.';
    const parts: string[] = [];
    if (data.permissions.leads.view) parts.push('leads');
    if (data.permissions.tasks.view) parts.push('tasks');
    if (data.permissions.deals.view) parts.push('deals');
    if (data.permissions.projects.view) parts.push('projects');
    if (parts.length === 0) {
      return 'Your workspace will display the modules and activities available to your account.';
    }
    return `Your ${parts.join(', ')} at a glance.`;
  }, [data]);

  const renderDelta = (delta: number | null | undefined) => {
    if (delta === null || delta === undefined) {
      return <span className="text-[10px] font-medium text-slate-400">—</span>;
    }
    const pos = delta >= 0;
    return (
      <span
        className={`inline-flex items-center gap-0.5 text-[11px] font-semibold shrink-0 ${
          pos ? 'text-emerald-600' : 'text-rose-600'
        }`}
      >
        {pos ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
        {pos ? '+' : ''}
        {delta}%
      </span>
    );
  };

  // Build ordered KPI cards strictly from backend-authorized KPIs
  const kpiCards = useMemo(() => {
    if (!data || !enabledSet.has('kpis')) return [];
    const cards: Array<{
      key: string;
      label: string;
      value: number;
      delta?: number | null;
      caption: string;
      href: string;
      icon: React.ReactNode;
      iconBg: string;
      valueClass?: string;
    }> = [];

    if (data.kpis.totalLeads) {
      cards.push({
        key: 'totalLeads',
        label: 'Total Leads',
        value: data.kpis.totalLeads.value,
        delta: data.kpis.totalLeads.deltaPct,
        caption: 'vs. previous period',
        href: '/leads',
        icon: <Users className="w-4 h-4" />,
        iconBg: 'bg-blue-50 text-blue-600',
      });
    }
    if (data.kpis.myOpenLeads) {
      cards.push({
        key: 'myOpenLeads',
        label: 'My Open Leads',
        value: data.kpis.myOpenLeads.value,
        caption: 'Assigned active leads',
        href: '/leads',
        icon: <UserPlus className="w-4 h-4" />,
        iconBg: 'bg-purple-50 text-purple-600',
      });
    }
    if (data.kpis.activeOpportunities) {
      cards.push({
        key: 'activeOpportunities',
        label: 'Active Opportunities',
        value: data.kpis.activeOpportunities.value,
        delta: data.kpis.activeOpportunities.deltaPct,
        caption: 'Open pipeline deals',
        href: '/deals',
        icon: <Target className="w-4 h-4" />,
        iconBg: 'bg-sky-50 text-sky-600',
      });
    }
    if (data.kpis.wonDeals) {
      cards.push({
        key: 'wonDeals',
        label: 'Won Deals',
        value: data.kpis.wonDeals.value,
        delta: data.kpis.wonDeals.deltaPct,
        caption: 'vs. previous period',
        href: '/deals',
        icon: <Trophy className="w-4 h-4" />,
        iconBg: 'bg-emerald-50 text-emerald-600',
      });
    }
    if (data.kpis.tasksDueToday) {
      cards.push({
        key: 'tasksDueToday',
        label: 'Tasks Due Today',
        value: data.kpis.tasksDueToday.value,
        caption: 'Due today (IST)',
        href: '/tasks',
        icon: <Clock className="w-4 h-4" />,
        iconBg: 'bg-amber-50 text-amber-600',
      });
    }
    if (data.kpis.overdueFollowUps) {
      cards.push({
        key: 'overdueFollowUps',
        label: 'Overdue Follow-ups',
        value: data.kpis.overdueFollowUps.value,
        caption: 'Require attention',
        href: '/tasks',
        icon: <AlertTriangle className="w-4 h-4" />,
        iconBg: 'bg-rose-50 text-rose-600',
        valueClass: 'text-rose-600',
      });
    }
    if (cards.length < 6 && data.kpis.activeProjects) {
      cards.push({
        key: 'activeProjects',
        label: 'Active Projects',
        value: data.kpis.activeProjects.value,
        caption: 'Currently in progress',
        href: '/projects',
        icon: <FolderKanban className="w-4 h-4" />,
        iconBg: 'bg-indigo-50 text-indigo-600',
      });
    }
    return cards;
  }, [data, enabledSet]);

  // SVG Trend chart math
  const trends = data?.leadTrends || [];
  const svgW = 540;
  const svgH = 180;
  const padL = 32;
  const padR = 14;
  const padT = 16;
  const padB = 24;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;
  const maxTrend = Math.max(10, ...trends.map((t) => Math.max(t.leads, t.conversions)));
  const getPt = (idx: number, val: number) => ({
    x: trends.length <= 1 ? padL + chartW / 2 : padL + (idx / (trends.length - 1)) * chartW,
    y: padT + chartH - (val / maxTrend) * chartH,
  });
  const leadsPath = trends
    .map((t, i) => `${i === 0 ? 'M' : 'L'} ${getPt(i, t.leads).x.toFixed(1)} ${getPt(i, t.leads).y.toFixed(1)}`)
    .join(' ');
  const convPath = trends
    .map((t, i) => `${i === 0 ? 'M' : 'L'} ${getPt(i, t.conversions).x.toFixed(1)} ${getPt(i, t.conversions).y.toFixed(1)}`)
    .join(' ');
  const leadsArea =
    trends.length > 0
      ? `${leadsPath} L ${getPt(trends.length - 1, 0).x.toFixed(1)} ${(padT + chartH).toFixed(1)} L ${getPt(0, 0).x.toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : '';

  const showLeadTrend = Boolean(data?.leadTrends && enabledSet.has('lead_conversion_trend'));
  const showPipeline = Boolean(data?.salesPipeline && enabledSet.has('sales_pipeline_overview'));
  const showTasks = Boolean(data?.myTasks && enabledSet.has('my_tasks'));
  const showSchedule = Boolean(data?.todaysSchedule && enabledSet.has('todays_schedule'));
  const showAlerts = Boolean(data && enabledSet.has('quick_actions_alerts'));
  const showProjects = Boolean(data?.projects && enabledSet.has('project_delivery_overview'));
  const showActivity = Boolean(data && enabledSet.has('recent_activity'));
  const showTeamPerf = Boolean(data?.teamPerformance && enabledSet.has('top_team_performance'));

  return (
    <div className="space-y-4 pb-8">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-100 text-amber-500 flex items-center justify-center shrink-0">
            {greeting.isEvening ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              {greeting.label} Welcome to your Workspace
            </h1>
            <p className="text-xs text-slate-500">{dynamicSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCustomizeOpen(true)}
            className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-slate-500" />
            <span>Customize Dashboard</span>
          </button>

          <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
            >
              <option value="today">Today</option>
              <option value="last_7_days">Last 7 Days</option>
              <option value="last_30_days">Last 30 Days</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabs + Permission-Gated Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('my')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === 'my'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            My Workspace
          </button>

          {data?.canViewTeamOverview && (
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                tab === 'team'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Team Overview
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.permissions.leads.create && (
            <Link
              href="/leads"
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5 text-blue-600" />
              <span>Add Lead</span>
            </Link>
          )}
          {data?.permissions.tasks.create && (
            <>
              <Link
                href="/tasks"
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
              >
                <CalendarClock className="w-3.5 h-3.5 text-purple-600" />
                <span>Schedule Follow-up</span>
              </Link>
              <Link
                href="/tasks"
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
              >
                <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                <span>Create Task</span>
              </Link>
            </>
          )}
          {data?.permissions.deals.create && (
            <Link
              href="/deals"
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
            >
              <Target className="w-3.5 h-3.5 text-sky-600" />
              <span>Add Opportunity</span>
            </Link>
          )}
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3 text-xs text-rose-700 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadDashboard}
            className="px-3 py-1 rounded-lg bg-white border border-rose-200 font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7 h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="xl:col-span-5 h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
          </div>
        </div>
      ) : data && kpiCards.length === 0 && !showLeadTrend && !showPipeline && !showTasks && !showSchedule && !showProjects ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-2">
          <h2 className="text-base font-bold text-slate-900">Welcome to Dream Byte Solutions CRM</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Your workspace will display the modules and activities available to your account.
          </p>
        </div>
      ) : (
        <>
          {/* Six Clickable KPI Cards */}
          {kpiCards.length > 0 && (
            <div
              className={`grid gap-3 grid-cols-2 md:grid-cols-3 ${
                kpiCards.length >= 6
                  ? 'xl:grid-cols-6'
                  : kpiCards.length === 5
                  ? 'xl:grid-cols-5'
                  : kpiCards.length === 4
                  ? 'xl:grid-cols-4'
                  : 'xl:grid-cols-3'
              }`}
            >
              {kpiCards.map((card) => (
                <Link
                  key={card.key}
                  href={card.href}
                  className="bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm transition-all rounded-xl p-3.5 shadow-2xs overflow-hidden block"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${card.iconBg}`}
                    >
                      {card.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-slate-500 truncate">
                        {card.label}
                      </div>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span
                          className={`text-lg font-bold tabular-nums ${
                            card.valueClass || 'text-slate-900'
                          }`}
                        >
                          {card.value}
                        </span>
                        {card.delta !== undefined && renderDelta(card.delta)}
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1.5 truncate">{card.caption}</div>
                </Link>
              ))}
            </div>
          )}

          {/* Row 1: Lead & Conversion Trend + Sales Pipeline Overview */}
          {(showLeadTrend || showPipeline) && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              {showLeadTrend && (
                <div
                  className={`${
                    showPipeline ? 'xl:col-span-7' : 'xl:col-span-12'
                  } bg-white border border-slate-200 rounded-xl p-4 shadow-2xs`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-slate-900">Lead &amp; Conversion Trend</h3>
                      <Info className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-blue-600" />
                          Leads ({trends.reduce((s, t) => s + t.leads, 0)})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-purple-500" />
                          Conversions ({trends.reduce((s, t) => s + t.conversions, 0)})
                        </span>
                      </div>
                      <select
                        value={granularity}
                        onChange={(e) =>
                          setGranularity(e.target.value as 'daily' | 'weekly' | 'monthly')
                        }
                        className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700 outline-none"
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                      </select>
                    </div>
                  </div>

                  {trends.length === 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                      No lead activity in the selected period.
                    </div>
                  ) : (
                    <div className="relative">
                      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 overflow-visible">
                        <defs>
                          <linearGradient id="wsLeadGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.16" />
                            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>
                        {[0, 0.25, 0.5, 0.75, 1].map((r, i) => {
                          const v = Math.round(maxTrend * r);
                          const y = padT + chartH - (v / maxTrend) * chartH;
                          return (
                            <g key={i}>
                              <line x1={padL} x2={svgW - padR} y1={y} y2={y} stroke="#f1f5f9" />
                              <text x={padL - 5} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px]">
                                {v}
                              </text>
                            </g>
                          );
                        })}
                        {leadsArea && <path d={leadsArea} fill="url(#wsLeadGrad)" />}
                        <path d={leadsPath} fill="none" stroke="#2563eb" strokeWidth="2.2" strokeLinecap="round" />
                        <path d={convPath} fill="none" stroke="#8b5cf6" strokeWidth="2.2" strokeLinecap="round" />
                        {trends.map((t, i) => {
                          const lp = getPt(i, t.leads);
                          const cp = getPt(i, t.conversions);
                          const showLbl = trends.length <= 8 || i === 0 || i === trends.length - 1 || i % Math.ceil(trends.length / 6) === 0;
                          return (
                            <g
                              key={t.date}
                              onMouseEnter={() => setHoveredTrendIdx(i)}
                              onMouseLeave={() => setHoveredTrendIdx(null)}
                              className="cursor-pointer"
                            >
                              <circle cx={lp.x} cy={lp.y} r="3" fill="#fff" stroke="#2563eb" strokeWidth="1.8" />
                              <circle cx={cp.x} cy={cp.y} r="3" fill="#fff" stroke="#8b5cf6" strokeWidth="1.8" />
                              {showLbl && (
                                <text x={lp.x} y={svgH - 5} textAnchor="middle" className="fill-slate-400 text-[9.5px]">
                                  {t.date.slice(5)}
                                </text>
                              )}
                            </g>
                          );
                        })}
                      </svg>
                      {hoveredTrendIdx !== null && trends[hoveredTrendIdx] && (
                        <div className="absolute top-2 right-2 bg-slate-900 text-white text-[11px] rounded-lg px-2.5 py-1.5 shadow-lg pointer-events-none">
                          <div className="font-semibold">{trends[hoveredTrendIdx].date}</div>
                          <div>Leads: {trends[hoveredTrendIdx].leads}</div>
                          <div>Conversions: {trends[hoveredTrendIdx].conversions}</div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {showPipeline && data?.salesPipeline && (
                <div
                  className={`${
                    showLeadTrend ? 'xl:col-span-5' : 'xl:col-span-12'
                  } bg-white border border-slate-200 rounded-xl p-4 shadow-2xs`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-sm font-bold text-slate-900">Sales Pipeline Overview</h3>
                      <Info className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <Link
                      href="/deals"
                      className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    >
                      Opportunities ({data.salesPipeline.totalDeals})
                    </Link>
                  </div>

                  {data.salesPipeline.totalDeals === 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                      No authorized opportunities found.
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1">
                      {data.salesPipeline.stages.map((st, idx) => (
                        <Link
                          key={st.stage}
                          href="/deals"
                          className="grid grid-cols-12 items-center gap-2 text-xs group"
                        >
                          <div className="col-span-3 text-slate-700 font-medium truncate group-hover:text-blue-600">
                            {st.stage}
                          </div>
                          <div className="col-span-6 bg-slate-100 rounded-md h-4 overflow-hidden">
                            <div
                              className={`h-full rounded-md ${STAGE_BAR_COLORS[idx % STAGE_BAR_COLORS.length]} transition-all`}
                              style={{ width: `${Math.max(4, st.percentage)}%` }}
                            />
                          </div>
                          <div className="col-span-3 text-right font-semibold text-slate-800 tabular-nums">
                            {st.count} ({st.percentage}%)
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Row 2: My Tasks & Follow-ups + Today's Schedule + Quick Actions & Alerts */}
          {(showTasks || showSchedule || showAlerts) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {showTasks && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        My Tasks &amp; Follow-ups ({data?.myTasks?.length || 0})
                      </h3>
                    </div>
                    <Link href="/tasks" className="text-xs font-semibold text-blue-600 hover:underline">
                      View All
                    </Link>
                  </div>

                  {!data?.myTasks || data.myTasks.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No tasks due right now.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {data.myTasks.map((t) => (
                        <div key={t._id} className="py-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-start gap-2.5 min-w-0">
                            {data.permissions.tasks.edit && (
                              <button
                                type="button"
                                disabled={busyTaskId === t._id}
                                onClick={() => handleCompleteTask(t._id)}
                                title="Mark Complete"
                                className="mt-0.5 w-4 h-4 rounded border border-slate-300 hover:border-emerald-500 hover:bg-emerald-50 flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                {busyTaskId === t._id && (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600 animate-pulse" />
                                )}
                              </button>
                            )}
                            <div className="min-w-0">
                              <Link
                                href={`/tasks/${t._id}`}
                                className="text-xs font-semibold text-slate-900 hover:text-blue-600 block truncate"
                              >
                                {t.title}
                              </Link>
                              <div className="text-[11px] text-slate-500 truncate">
                                {t.relatedLabel} • {t.taskCode}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-md shrink-0 ${
                              t.isOverdue
                                ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {t.dueDate}
                            {t.dueTime ? `, ${t.dueTime}` : ''}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showSchedule && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">Today&apos;s Schedule</h3>
                    </div>
                    <Link href="/calendar" className="text-xs font-semibold text-blue-600 hover:underline">
                      View Calendar
                    </Link>
                  </div>

                  {!data?.todaysSchedule || data.todaysSchedule.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      You have no meetings scheduled for today.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.todaysSchedule.map((ev) => (
                        <Link
                          key={ev.id}
                          href={ev.href}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50/60 border border-slate-100 transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {ev.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ev.time} • {ev.type}
                            </div>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showAlerts && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">Quick Actions &amp; Alerts</h3>
                    </div>
                    <Link href="/tasks" className="text-xs font-semibold text-blue-600 hover:underline">
                      View All
                    </Link>
                  </div>

                  {!data?.alerts || data.alerts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      All operational alerts are clear.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {data.alerts.map((al) => (
                        <Link
                          key={al.id}
                          href={al.href}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 hover:border-blue-200 bg-slate-50/70 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                al.severity === 'danger'
                                  ? 'bg-rose-500'
                                  : al.severity === 'warning'
                                  ? 'bg-amber-500'
                                  : al.severity === 'success'
                                  ? 'bg-emerald-500'
                                  : 'bg-blue-500'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-900 truncate">
                                {al.title}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">{al.subtitle}</div>
                            </div>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Row 3: Project Delivery Overview + Recent CRM Activity + Top Team Performance */}
          {(showProjects || showActivity || showTeamPerf) && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {showProjects && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Project Delivery Overview ({data?.projects?.length || 0})
                      </h3>
                    </div>
                    <Link href="/projects" className="text-xs font-semibold text-blue-600 hover:underline">
                      View All
                    </Link>
                  </div>

                  {!data?.projects || data.projects.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No projects are available in your workspace.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {data.projects.map((p) => (
                        <Link
                          key={p._id}
                          href={`/projects/${p._id}`}
                          className="block space-y-1.5 group"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 group-hover:text-blue-600 truncate">
                                {p.title}
                              </div>
                              {p.clientName && (
                                <div className="text-[10px] text-slate-400 truncate">
                                  Client: {p.clientName}
                                </div>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                                PROJECT_STATUS_BADGE[p.status] || 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {p.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                              <div
                                className="h-full bg-blue-600 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(0, p.progressPercentage))}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
                              {p.progressPercentage}%
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showActivity && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Activity className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">Recent CRM Activity</h3>
                    </div>
                    <Link
                      href={data?.permissions.leads.view ? '/leads' : '/tasks'}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      View All
                    </Link>
                  </div>

                  {!data?.recentActivity || data.recentActivity.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No recent authorized activity.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {data.recentActivity.map((act) => (
                        <Link
                          key={act.id}
                          href={act.href}
                          className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 transition-colors"
                        >
                          <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {act.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {act.subtitle} • {formatIstTime(act.timestamp)}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showTeamPerf && data?.teamPerformance && (
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-600" />
                      <h3 className="text-sm font-bold text-slate-900">Top Team Performance</h3>
                    </div>
                    <Link href="/reports" className="text-xs font-semibold text-blue-600 hover:underline">
                      Reports
                    </Link>
                  </div>

                  {data.teamPerformance.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No team performance records for this scope.
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 text-[11px] text-slate-500">
                          <th className="py-1.5 font-semibold">Team Member</th>
                          <th className="py-1.5 font-semibold text-right">Won</th>
                          {data.permissions.financials.view && (
                            <th className="py-1.5 font-semibold text-right">Revenue</th>
                          )}
                          <th className="py-1.5 font-semibold text-right">Conv.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.teamPerformance.map((m) => (
                          <tr key={m.employeeId || m.name}>
                            <td className="py-2 font-semibold text-slate-900 truncate max-w-[120px]">
                              {m.name}
                            </td>
                            <td className="py-2 text-right tabular-nums text-slate-700">
                              {m.wonDeals}
                            </td>
                            {data.permissions.financials.view && (
                              <td className="py-2 text-right tabular-nums font-semibold text-slate-900">
                                {m.revenuePaise !== null ? formatInrCompact(m.revenuePaise) : '—'}
                              </td>
                            )}
                            <td className="py-2 text-right tabular-nums text-emerald-600 font-semibold">
                              {m.conversionPct}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <CustomizeDashboardModal
        open={isCustomizeOpen}
        canViewTeamOverview={Boolean(data?.canViewTeamOverview)}
        onClose={() => setIsCustomizeOpen(false)}
        onSaved={loadDashboard}
      />
    </div>
  );
}
