import fs from 'fs/promises';
import path from 'path';
import type { AuthenticatedActor } from '@dream-byte/shared';
import { hasSensitivePermission } from '../../authorization/permissionEvaluator.js';
import { PermissionDeniedError } from '../../errors/AppError.js';
import { checkSystemReadiness } from '../../database/readiness.js';
import { AuditLogModel } from '../../models/access/index.js';
import { ClientModel, DealModel, LeadModel } from '../../models/crm/index.js';
import { AttendanceRecordModel, HRRecordModel } from '../../models/hr/index.js';
import { EmployeeModel } from '../../models/identity/index.js';
import { ProjectModel, TaskModel } from '../../models/projects/index.js';

export type AdminDashboardRange = 'today' | '7d' | '30d' | 'this_month' | '90d' | 'custom';

export function getTodayKolkataIso(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function resolveAdminDateRange(
  range: AdminDashboardRange = '30d',
  customFrom?: string,
  customTo?: string,
  now: Date = new Date()
) {
  const todayIso = getTodayKolkataIso(now);
  let startIso = todayIso;
  let endIso = todayIso;

  if (range === 'today') {
    startIso = todayIso;
  } else if (range === '7d') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCDate(dt.getUTCDate() - 6);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === '30d') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCDate(dt.getUTCDate() - 29);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === '90d') {
    const dt = new Date(`${todayIso}T00:00:00.000Z`);
    dt.setUTCDate(dt.getUTCDate() - 89);
    startIso = dt.toISOString().slice(0, 10);
  } else if (range === 'this_month') {
    startIso = `${todayIso.slice(0, 7)}-01`;
  } else if (range === 'custom' && customFrom && customTo) {
    startIso = customFrom <= customTo ? customFrom : customTo;
    endIso = customFrom <= customTo ? customTo : customFrom;
  }

  const startDate = new Date(`${startIso}T00:00:00.000+05:30`);
  const endDate = new Date(`${endIso}T23:59:59.999+05:30`);

  const spanDays = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000))
  );
  const prevEnd = new Date(startDate.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanDays * 24 * 60 * 60 * 1000 + 1);

  return {
    range,
    startIso,
    endIso,
    todayIso,
    startDate,
    endDate,
    prevStartDate: prevStart,
    prevEndDate: prevEnd,
  };
}

function calcDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

function formatInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatAuditTitle(action: string, targetResource?: string): string {
  const clean = action.replace(/_/g, ' ').toLowerCase();
  const titled = clean.replace(/\b\w/g, (c) => c.toUpperCase());
  return targetResource ? `${titled} · ${targetResource}` : titled;
}

export function assertAdminDashboardAccess(actor: AuthenticatedActor) {
  if (
    actor.user.primaryRole !== 'SUPER_ADMIN' &&
    !hasSensitivePermission(actor, 'admin:view_dashboard')
  ) {
    throw new PermissionDeniedError('Super Admin Dashboard access is restricted.');
  }
}

export async function getSuperAdminDashboardData(
  actor: AuthenticatedActor,
  params: {
    range?: AdminDashboardRange;
    from?: string;
    to?: string;
    trendMetric?: 'won_deals' | 'open_pipeline';
  } = {}
) {
  assertAdminDashboardAccess(actor);

  const bounds = resolveAdminDateRange(params.range || '30d', params.from, params.to);
  const trendMetric = params.trendMetric === 'open_pipeline' ? 'open_pipeline' : 'won_deals';

  const [
    totalLeads,
    leadsInPeriod,
    leadsPrevPeriod,
    totalCustomers,
    customersInPeriod,
    customersPrevPeriod,
    openDealsAgg,
    wonDealsInPeriodAgg,
    wonDealsPrevPeriodAgg,
    activeProjects,
    projectsInPeriod,
    projectsPrevPeriod,
    totalEmployees,
    activeEmployees,
    newJoinees,
    onLeaveCount,
    attendanceTodayMarked,
    attendanceTodayPresent,
    funnelLeadsCount,
    funnelDealsByStage,
    dealTrendAgg,
    teamPerfAgg,
    projectHealthAgg,
    recentAudits,
    upcomingTasksRaw,
    readiness,
  ] = await Promise.all([
    LeadModel.countDocuments({ isDeleted: false }),
    LeadModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
    }),
    LeadModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: bounds.prevStartDate, $lte: bounds.prevEndDate },
    }),
    ClientModel.countDocuments({ isDeleted: false, status: { $ne: 'Archived' } }),
    ClientModel.countDocuments({
      isDeleted: false,
      status: { $ne: 'Archived' },
      createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
    }),
    ClientModel.countDocuments({
      isDeleted: false,
      status: { $ne: 'Archived' },
      createdAt: { $gte: bounds.prevStartDate, $lte: bounds.prevEndDate },
    }),
    DealModel.aggregate([
      { $match: { isDeleted: false, status: 'Open' } },
      {
        $group: {
          _id: null,
          totalPaise: { $sum: '$expectedValuePaise' },
          count: { $sum: 1 },
        },
      },
    ]),
    DealModel.aggregate([
      {
        $match: {
          isDeleted: false,
          status: 'Won',
          createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$expectedValuePaise' } } },
    ]),
    DealModel.aggregate([
      {
        $match: {
          isDeleted: false,
          status: 'Won',
          createdAt: { $gte: bounds.prevStartDate, $lte: bounds.prevEndDate },
        },
      },
      { $group: { _id: null, totalPaise: { $sum: '$expectedValuePaise' } } },
    ]),
    ProjectModel.countDocuments({
      isDeleted: false,
      status: { $nin: ['Completed', 'Cancelled'] },
    }),
    ProjectModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
    }),
    ProjectModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: bounds.prevStartDate, $lte: bounds.prevEndDate },
    }),
    EmployeeModel.countDocuments({
      isDeleted: false,
      employmentStatus: { $ne: 'Exited' },
    }),
    EmployeeModel.countDocuments({
      isDeleted: false,
      employmentStatus: { $in: ['Active', 'Probation', 'Notice Period'] },
    }),
    EmployeeModel.countDocuments({
      isDeleted: false,
      joinDate: { $gte: bounds.startIso, $lte: bounds.endIso },
    }),
    HRRecordModel.countDocuments({ leaveStatus: 'On Approved Leave' }),
    AttendanceRecordModel.countDocuments({ attendanceDate: bounds.todayIso }),
    AttendanceRecordModel.countDocuments({
      attendanceDate: bounds.todayIso,
      status: { $in: ['Present', 'Half Day'] },
    }),
    LeadModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
    }),
    DealModel.aggregate([
      {
        $match: {
          isDeleted: false,
          createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
        },
      },
      { $group: { _id: '$stage', count: { $sum: 1 } } },
    ]),
    DealModel.aggregate([
      {
        $match: {
          isDeleted: false,
          ...(trendMetric === 'won_deals' ? { status: 'Won' } : { status: 'Open' }),
          createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          totalPaise: { $sum: '$expectedValuePaise' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    DealModel.aggregate([
      {
        $match: {
          isDeleted: false,
          status: 'Won',
          createdAt: { $gte: bounds.startDate, $lte: bounds.endDate },
        },
      },
      {
        $group: {
          _id: '$ownerId',
          ownerName: { $first: '$ownerName' },
          wonValuePaise: { $sum: '$expectedValuePaise' },
          dealCount: { $sum: 1 },
        },
      },
      { $sort: { wonValuePaise: -1 } },
      { $limit: 5 },
    ]),
    ProjectModel.aggregate([
      { $match: { isDeleted: false } },
      { $group: { _id: '$health', count: { $sum: 1 } } },
    ]),
    AuditLogModel.find({})
      .sort({ createdAt: -1 })
      .limit(6)
      .select('action targetResource targetId createdAt')
      .lean(),
    TaskModel.find({ isDeleted: false, status: { $ne: 'Completed' } })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(5)
      .select('title dueDate priority status projectName')
      .lean(),
    checkSystemReadiness().catch(() => ({
      ready: false,
      database: { state: 'disconnected', transactionsSupported: false },
    })),
  ]);

  const openDealsPaise = Number(openDealsAgg[0]?.totalPaise || 0);
  const openDealsCount = Number(openDealsAgg[0]?.count || 0);
  const wonInPeriodPaise = Number(wonDealsInPeriodAgg[0]?.totalPaise || 0);
  const wonPrevPeriodPaise = Number(wonDealsPrevPeriodAgg[0]?.totalPaise || 0);

  // Sales Funnel stages
  const stageCountMap = new Map<string, number>(
    funnelDealsByStage.map((s: any) => [String(s._id), Number(s.count)])
  );
  const qualifiedCount =
    (stageCountMap.get('Qualification') || 0) + (stageCountMap.get('Discovery') || 0);
  const proposalCount =
    (stageCountMap.get('Proposal') || 0) + (stageCountMap.get('Proposal Sent') || 0);
  const negotiationCount = stageCountMap.get('Negotiation') || 0;
  const wonCount = (stageCountMap.get('Won') || 0) + (stageCountMap.get('Closed Won') || 0);
  const funnelBase = Math.max(funnelLeadsCount, qualifiedCount, 1);

  const salesFunnel = [
    {
      stage: 'Leads',
      count: funnelLeadsCount,
      percentage: funnelLeadsCount > 0 ? 100 : 0,
      href: '/leads',
    },
    {
      stage: 'Qualified',
      count: qualifiedCount,
      percentage: funnelLeadsCount > 0 ? Number(((qualifiedCount / funnelBase) * 100).toFixed(1)) : 0,
      href: '/deals?stage=Qualification',
    },
    {
      stage: 'Proposal',
      count: proposalCount,
      percentage: funnelLeadsCount > 0 ? Number(((proposalCount / funnelBase) * 100).toFixed(1)) : 0,
      href: '/deals?stage=Proposal',
    },
    {
      stage: 'Negotiation',
      count: negotiationCount,
      percentage: funnelLeadsCount > 0 ? Number(((negotiationCount / funnelBase) * 100).toFixed(1)) : 0,
      href: '/deals?stage=Negotiation',
    },
    {
      stage: 'Won',
      count: wonCount,
      percentage: funnelLeadsCount > 0 ? Number(((wonCount / funnelBase) * 100).toFixed(1)) : 0,
      href: '/deals?stage=Won',
    },
  ];

  // Project Status Donut
  const healthMap = new Map<string, number>(
    projectHealthAgg.map((p: any) => [String(p._id || 'On Track'), Number(p.count)])
  );
  const onTrackCount = healthMap.get('On Track') || 0;
  const atRiskCount = healthMap.get('Needs Attention') || 0;
  const delayedCount = healthMap.get('Overdue') || 0;
  const completedCount = healthMap.get('Completed') || 0;
  const totalProjects = onTrackCount + atRiskCount + delayedCount + completedCount;

  const projectStatus = {
    totalProjects,
    breakdown: [
      {
        label: 'On Track',
        count: onTrackCount,
        percentage: totalProjects > 0 ? Number(((onTrackCount / totalProjects) * 100).toFixed(1)) : 0,
      },
      {
        label: 'At Risk',
        count: atRiskCount,
        percentage: totalProjects > 0 ? Number(((atRiskCount / totalProjects) * 100).toFixed(1)) : 0,
      },
      {
        label: 'Delayed',
        count: delayedCount,
        percentage: totalProjects > 0 ? Number(((delayedCount / totalProjects) * 100).toFixed(1)) : 0,
      },
      {
        label: 'Completed',
        count: completedCount,
        percentage: totalProjects > 0 ? Number(((completedCount / totalProjects) * 100).toFixed(1)) : 0,
      },
    ],
  };

  // System Health (honest real checks without leaking secrets)
  let storageStatus: 'Operational' | 'Unavailable' = 'Operational';
  try {
    await fs.access(path.resolve(process.cwd(), 'uploads'));
  } catch {
    try {
      await fs.mkdir(path.resolve(process.cwd(), 'uploads'), { recursive: true });
    } catch {
      storageStatus = 'Unavailable';
    }
  }

  const dbStatus: 'Operational' | 'Degraded' | 'Unavailable' = readiness.ready
    ? 'Operational'
    : readiness.database?.state === 'connected_transactions_unavailable'
      ? 'Degraded'
      : 'Unavailable';

  const emailConfigured = Boolean(process.env.SMTP_HOST || process.env.RESEND_API_KEY);
  const emailStatus: 'Configured (Unverified)' | 'Not Configured' = emailConfigured
    ? 'Configured (Unverified)'
    : 'Not Configured';

  const overallSystemStatus =
    dbStatus === 'Operational' && storageStatus === 'Operational'
      ? 'All Systems Operational'
      : dbStatus === 'Unavailable' || storageStatus === 'Unavailable'
        ? 'Service Degraded'
        : 'Partial Operational Status';

  const attendanceTodayPct =
    attendanceTodayMarked > 0 && activeEmployees > 0
      ? Math.round((attendanceTodayPresent / activeEmployees) * 100)
      : null;

  return {
    dateRange: {
      range: bounds.range,
      startIso: bounds.startIso,
      endIso: bounds.endIso,
      todayIso: bounds.todayIso,
    },
    kpis: {
      totalLeads: {
        value: totalLeads,
        inPeriod: leadsInPeriod,
        deltaPct: calcDelta(leadsInPeriod, leadsPrevPeriod),
      },
      totalCustomers: {
        value: totalCustomers,
        inPeriod: customersInPeriod,
        deltaPct: calcDelta(customersInPeriod, customersPrevPeriod),
      },
      openDeals: {
        valuePaise: openDealsPaise,
        count: openDealsCount,
        deltaPct: calcDelta(wonInPeriodPaise, wonPrevPeriodPaise),
      },
      activeProjects: {
        value: activeProjects,
        inPeriod: projectsInPeriod,
        deltaPct: calcDelta(projectsInPeriod, projectsPrevPeriod),
      },
      totalEmployees: {
        value: totalEmployees,
        newJoinees,
        deltaPct: null as number | null,
      },
    },
    salesFunnel,
    dealValueTrend: {
      metric: trendMetric,
      points: dealTrendAgg.map((pt: any) => ({
        date: String(pt._id),
        valuePaise: Number(pt.totalPaise || 0),
        count: Number(pt.count || 0),
      })),
    },
    teamPerformance: teamPerfAgg.map((t: any) => ({
      ownerId: t._id ? String(t._id) : '',
      ownerName: t.ownerName || 'CRM Representative',
      initials: formatInitials(t.ownerName || 'CR'),
      wonValuePaise: Number(t.wonValuePaise || 0),
      dealCount: Number(t.dealCount || 0),
    })),
    projectStatus,
    employeeOverview: {
      activeEmployees,
      onLeave: onLeaveCount,
      attendanceTodayPct,
      attendanceTodayMarked,
      newJoinees,
    },
    recentActivities: recentAudits.map((a: any) => ({
      id: String(a._id),
      title: formatAuditTitle(String(a.action || 'EVENT'), a.targetResource),
      targetResource: a.targetResource || 'system',
      createdAt: a.createdAt,
    })),
    upcomingTasks: upcomingTasksRaw.map((t: any) => ({
      id: String(t._id),
      title: t.title,
      dueDate: t.dueDate || null,
      priority: t.priority || 'Medium',
      status: t.status,
      projectName: t.projectName || '',
      isOverdue: Boolean(t.dueDate && t.dueDate < bounds.todayIso),
    })),
    systemHealth: {
      overall: overallSystemStatus,
      checkedAt: new Date().toISOString(),
      components: [
        { name: 'CRM', status: 'Operational' as const },
        { name: 'Database', status: dbStatus },
        { name: 'Storage', status: storageStatus },
        { name: 'Email', status: emailStatus },
      ],
    },
  };
}
