import { Types } from 'mongoose';
import type { AuthenticatedActor, PermissionModuleId } from '@dream-byte/shared';
import {
  hasModulePermission,
  hasSensitivePermission,
} from '../../authorization/permissionEvaluator.js';
import { PermissionDeniedError, ValidationError } from '../../errors/AppError.js';
import { LeadModel, DealModel, ClientModel } from '../../models/crm/index.js';
import { ProjectModel, TaskModel, CalendarEventModel } from '../../models/projects/index.js';
import { EmployeeModel, TeamMembershipModel } from '../../models/identity/index.js';
import { WorkspacePreferenceModel } from '../../models/analytics/index.js';
import { resolveDateBounds } from '../reports/report.service.js';

export interface DashboardWidgetDef {
  id: string;
  title: string;
  module: PermissionModuleId;
  route: string;
}

export const WORKSPACE_WIDGET_REGISTRY: DashboardWidgetDef[] = [
  { id: 'kpis', title: 'KPI Summary Cards', module: 'dashboard', route: '/dashboard' },
  { id: 'lead_conversion_trend', title: 'Lead & Conversion Trend', module: 'leads', route: '/leads' },
  { id: 'sales_pipeline_overview', title: 'Sales Pipeline Overview', module: 'deals', route: '/deals' },
  { id: 'my_tasks', title: 'My Tasks & Follow-ups', module: 'tasks', route: '/tasks' },
  { id: 'todays_schedule', title: "Today's Schedule", module: 'calendar', route: '/calendar' },
  { id: 'quick_actions_alerts', title: 'Quick Actions & Alerts', module: 'tasks', route: '/tasks' },
  { id: 'project_delivery_overview', title: 'Project Delivery Overview', module: 'projects', route: '/projects' },
  { id: 'recent_activity', title: 'Recent CRM Activity', module: 'dashboard', route: '/dashboard' },
  { id: 'top_team_performance', title: 'Top Team Performance', module: 'reports', route: '/reports' },
];

const IST_OFFSET_MS = 330 * 60 * 1000;
function toIstDateStr(date: Date): string {
  return new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

export function getEligibleWidgets(actor: AuthenticatedActor): DashboardWidgetDef[] {
  return WORKSPACE_WIDGET_REGISTRY.filter((w) => {
    if (w.id === 'kpis' || w.id === 'recent_activity') return true;
    if (w.id === 'todays_schedule') {
      return (
        hasModulePermission(actor, 'calendar', 'view', 'own') ||
        hasModulePermission(actor, 'tasks', 'view', 'own')
      );
    }
    if (w.id === 'quick_actions_alerts') {
      return (
        hasModulePermission(actor, 'tasks', 'view', 'own') ||
        hasModulePermission(actor, 'leads', 'view', 'own') ||
        hasModulePermission(actor, 'projects', 'view', 'own')
      );
    }
    if (w.id === 'top_team_performance') {
      return (
        hasModulePermission(actor, 'reports', 'view', 'team') ||
        hasModulePermission(actor, 'deals', 'view', 'team')
      );
    }
    return hasModulePermission(actor, w.module, 'view', 'own');
  });
}

export function canAccessTeamOverview(actor: AuthenticatedActor): boolean {
  const modulesToCheck: PermissionModuleId[] = ['leads', 'deals', 'tasks', 'projects', 'reports'];
  return modulesToCheck.some((mod) => hasModulePermission(actor, mod, 'view', 'team'));
}

// Per-request cache for team member IDs to avoid repeated DB queries within a single request.
// Must be created fresh per request — never share across requests to avoid stale
// membership data and unbounded growth.
type TeamScopeCache = Map<string, Types.ObjectId[]>;

async function resolveScopeEmployeeIds(
  actor: AuthenticatedActor,
  moduleId: PermissionModuleId,
  requestedTab: 'my' | 'team',
  teamScopeCache?: TeamScopeCache
): Promise<{ allowed: boolean; ownerIds: Types.ObjectId[] | null }> {
  if (!hasModulePermission(actor, moduleId, 'view', 'own')) {
    return { allowed: false, ownerIds: [] };
  }

  const empId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;
  const grant = actor.effectiveGrants.modules[moduleId];
  const scope = grant?.scope || 'own';

  if (requestedTab === 'my') {
    return { allowed: true, ownerIds: empId ? [empId] : [] };
  }

  // requestedTab === 'team'
  if (scope === 'all') {
    return { allowed: true, ownerIds: null }; // org-wide authorized
  }
  if (scope === 'team') {
    if (!empId) return { allowed: true, ownerIds: [] };
    
    // Use per-request cache to avoid repeated team member resolution
    const cacheKey = empId.toString();
    const cached = teamScopeCache?.get(cacheKey);
    if (cached) {
      return { allowed: true, ownerIds: cached };
    }

    const myMemberships = await TeamMembershipModel.find({
      employeeId: empId,
      isActive: true,
    })
      .select('teamId')
      .lean();
    const teamIds = myMemberships.map((m: any) => m.teamId);
    if (teamIds.length === 0) {
      teamScopeCache?.set(cacheKey, [empId]);
      return { allowed: true, ownerIds: [empId] };
    }

    const teamPeers = await TeamMembershipModel.find({
      teamId: { $in: teamIds },
      isActive: true,
    })
      .select('employeeId')
      .lean();
    const uniqueIds = new Map<string, Types.ObjectId>();
    uniqueIds.set(empId.toString(), empId);
    teamPeers.forEach((p: any) => {
      if (p.employeeId) uniqueIds.set(p.employeeId.toString(), p.employeeId);
    });
    const ownerIds = Array.from(uniqueIds.values());
    teamScopeCache?.set(cacheKey, ownerIds);
    return { allowed: true, ownerIds };
  }

  // Own/assigned only — fallback to own when user has team overview from another module
  return { allowed: true, ownerIds: empId ? [empId] : [] };
}

export async function getWorkspaceDashboard(
  params: {
    tab?: 'my' | 'team';
    datePreset?: string;
    startDate?: string;
    endDate?: string;
    granularity?: 'daily' | 'weekly' | 'monthly';
  },
  actor: AuthenticatedActor
) {
  const teamOverviewAllowed = canAccessTeamOverview(actor);
  const tab: 'my' | 'team' = params.tab === 'team' ? 'team' : 'my';
  if (tab === 'team' && !teamOverviewAllowed) {
    throw new PermissionDeniedError('Team Overview is not permitted for your account');
  }

  const { start, end, prevStart, prevEnd, startStr, endStr, preset } = resolveDateBounds({
    datePreset: params.datePreset || 'last_30_days',
    startDate: params.startDate,
    endDate: params.endDate,
  });
  const todayStr = toIstDateStr(new Date());
  const empId = actor.employee?.id ? new Types.ObjectId(actor.employee.id) : null;

  // Evaluate permissions, scopes and preferences in parallel.
  // teamScopeCache dedupes team-membership lookups across the 6 module scopes
  // within this request only.
  const teamScopeCache: TeamScopeCache = new Map();
  const [leadScope, dealScope, projectScope, taskScope, calendarScope, clientScope, prefDoc] =
    await Promise.all([
      resolveScopeEmployeeIds(actor, 'leads', tab, teamScopeCache),
      resolveScopeEmployeeIds(actor, 'deals', tab, teamScopeCache),
      resolveScopeEmployeeIds(actor, 'projects', tab, teamScopeCache),
      resolveScopeEmployeeIds(actor, 'tasks', tab, teamScopeCache),
      resolveScopeEmployeeIds(actor, 'calendar', tab, teamScopeCache),
      resolveScopeEmployeeIds(actor, 'clients', tab, teamScopeCache),
      WorkspacePreferenceModel.findOne({
        userId: new Types.ObjectId(actor.user.id),
      }).lean(),
    ]);

  const canViewFinancials =
    hasSensitivePermission(actor, 'finance:view_summary') ||
    hasModulePermission(actor, 'finance_overview', 'view', 'own') ||
    ['SUPER_ADMIN', 'SALES_MANAGER', 'FINANCE'].includes(actor.user.primaryRole);

  const canViewTeamPerf =
    tab === 'team' &&
    (hasModulePermission(actor, 'reports', 'view', 'team') ||
      hasModulePermission(actor, 'deals', 'view', 'team'));

  const leadMatch = leadScope.ownerIds ? { assignedTo: { $in: leadScope.ownerIds } } : {};
  const dealMatch = dealScope.ownerIds ? { ownerId: { $in: dealScope.ownerIds } } : {};
  const taskMatch = taskScope.ownerIds ? { assignedTo: { $in: taskScope.ownerIds } } : {};
  const clientMatch = clientScope.ownerIds ? { accountManagerId: { $in: clientScope.ownerIds } } : {};
  const projectMatch = projectScope.ownerIds
    ? {
        $or: [
          { projectManagerId: { $in: projectScope.ownerIds } },
          { 'teamMembers.employeeId': { $in: projectScope.ownerIds } },
        ],
      }
    : {};

  const eligibleWidgets = getEligibleWidgets(actor);
  const eligibleIds = new Set(eligibleWidgets.map((w) => w.id));
  const enabledWidgetIds =
    prefDoc && prefDoc.enabledWidgetIds.length > 0
      ? prefDoc.enabledWidgetIds.filter((id: string) => eligibleIds.has(id))
      : eligibleWidgets.map((w) => w.id);

  const isEnabled = (id: string) => enabledWidgetIds.includes(id) && eligibleIds.has(id);

  // Execute ONLY authorized queries in a single parallel batch.
  // Splitting into sequential batches would add a full round-trip of latency
  // because the second batch must wait for the first to resolve.
  const [
    totalLeadsCurr,
    totalLeadsPrev,
    myOpenLeadsCurr,
    activeDealsCurr,
    activeDealsPrev,
    wonDealsCurr,
    wonDealsPrev,
    tasksDueTodayCurr,
    overdueFollowUpsCurr,
    activeProjectsCount,
    leadTrendsRaw,
    pipelineRaw,
    myTasksRaw,
    todayTasksRaw,
    todayCalEventsRaw,
    projectsRaw,
    recentLeads,
    recentDeals,
    recentTasks,
    teamPerfRaw,
    revenueCurrAgg,
    revenuePrevAgg,
    activePipelineValAgg,
    totalLeadsAllTime,
    qualifiedLeadsCount,
    opportunitiesAllCount,
    wonDealsAllCount,
    revenueTrendRaw,
    customerSegmentsRaw,
    teamActivityRaw,
  ] = await Promise.all([
    leadScope.allowed
      ? LeadModel.countDocuments({ isDeleted: false, createdAt: { $gte: start, $lte: end }, ...leadMatch })
      : Promise.resolve(null),
    leadScope.allowed
      ? LeadModel.countDocuments({ isDeleted: false, createdAt: { $gte: prevStart, $lte: prevEnd }, ...leadMatch })
      : Promise.resolve(null),
    leadScope.allowed && empId
      ? LeadModel.countDocuments({
          isDeleted: false,
          assignedTo: empId,
          status: { $in: ['New', 'Contacted', 'Interested', 'Follow-up', 'Negotiation'] },
        })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({ isDeleted: false, status: 'Open', ...dealMatch })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Open',
          createdAt: { $gte: prevStart, $lte: prevEnd },
          ...dealMatch,
        })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Won',
          $or: [
            { wonAt: { $gte: start, $lte: end } },
            { wonAt: null, updatedAt: { $gte: start, $lte: end } },
          ],
          ...dealMatch,
        })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Won',
          $or: [
            { wonAt: { $gte: prevStart, $lte: prevEnd } },
            { wonAt: null, updatedAt: { $gte: prevStart, $lte: prevEnd } },
          ],
          ...dealMatch,
        })
      : Promise.resolve(null),
    taskScope.allowed
      ? TaskModel.countDocuments({
          isDeleted: false,
          status: { $nin: ['Completed', 'Cancelled'] },
          dueDate: todayStr,
          ...taskMatch,
        })
      : Promise.resolve(null),
    taskScope.allowed
      ? TaskModel.countDocuments({
          isDeleted: false,
          status: { $nin: ['Completed', 'Cancelled'] },
          dueDate: { $lt: todayStr },
          ...taskMatch,
        })
      : Promise.resolve(null),
    projectScope.allowed
      ? ProjectModel.countDocuments({
          isDeleted: false,
          status: { $in: ['Planning', 'In Progress', 'At Risk', 'Active', 'Review', 'Planned'] },
          ...projectMatch,
        })
      : Promise.resolve(null),
    // Lead & Conversion Trend
    leadScope.allowed && isEnabled('lead_conversion_trend')
      ? LeadModel.aggregate([
          { $match: { isDeleted: false, createdAt: { $gte: start, $lte: end }, ...leadMatch } },
          {
            $project: {
              bucket: {
                $dateToString: {
                  format:
                    params.granularity === 'monthly'
                      ? '%Y-%m'
                      : params.granularity === 'weekly'
                      ? '%Y-W%V'
                      : '%Y-%m-%d',
                  date: '$createdAt',
                  timezone: 'Asia/Kolkata',
                },
              },
              isConverted: {
                $cond: [
                  { $or: [{ $ne: ['$convertedDealId', null] }, { $eq: ['$status', 'Won'] }] },
                  1,
                  0,
                ],
              },
            },
          },
          { $group: { _id: '$bucket', leads: { $sum: 1 }, conversions: { $sum: '$isConverted' } } },
          { $sort: { _id: 1 } },
        ])
      : Promise.resolve([]),
    // Sales Pipeline Overview
    dealScope.allowed && isEnabled('sales_pipeline_overview')
      ? DealModel.aggregate([
          { $match: { isDeleted: false, status: { $in: ['Open', 'Won'] }, ...dealMatch } },
          {
            $group: {
              _id: '$stage',
              count: { $sum: 1 },
              valuePaise: { $sum: '$expectedValuePaise' },
            },
          },
        ])
      : Promise.resolve([]),
    // My Tasks & Follow-ups (top 6 incomplete)
    taskScope.allowed && isEnabled('my_tasks')
      ? TaskModel.find({
          isDeleted: false,
          status: { $nin: ['Completed', 'Cancelled'] },
          ...taskMatch,
        })
          .sort({ dueDate: 1, dueTime: 1 })
          .limit(6)
          .lean()
      : Promise.resolve([]),
    // Today's Schedule (Tasks/Meetings due today)
    (calendarScope.allowed || taskScope.allowed) && isEnabled('todays_schedule')
      ? TaskModel.find({
          isDeleted: false,
          dueDate: todayStr,
          status: { $ne: 'Cancelled' },
          ...taskMatch,
        })
          .sort({ dueTime: 1 })
          .limit(6)
          .lean()
      : Promise.resolve([]),
    calendarScope.allowed && isEnabled('todays_schedule')
      ? CalendarEventModel.find({
          isDeleted: false,
          eventDate: todayStr,
          ...(calendarScope.ownerIds ? { ownerEmployeeId: { $in: calendarScope.ownerIds } } : {}),
        })
          .sort({ startTime: 1 })
          .limit(6)
          .lean()
      : Promise.resolve([]),
    // Project Delivery Overview
    projectScope.allowed && isEnabled('project_delivery_overview')
      ? ProjectModel.find({
          isDeleted: false,
          status: { $ne: 'Cancelled' },
          ...projectMatch,
        })
          .sort({ updatedAt: -1 })
          .limit(5)
          .lean()
      : Promise.resolve([]),
    // Recent CRM Activity (from authorized modules)
    leadScope.allowed && isEnabled('recent_activity')
      ? LeadModel.find({ isDeleted: false, ...leadMatch })
          .sort({ createdAt: -1 })
          .limit(3)
          .select('companyName leadCode createdAt')
          .lean()
      : Promise.resolve([]),
    dealScope.allowed && isEnabled('recent_activity')
      ? DealModel.find({ isDeleted: false, ...dealMatch })
          .sort({ updatedAt: -1 })
          .limit(3)
          .select('title stage ownerName updatedAt')
          .lean()
      : Promise.resolve([]),
    taskScope.allowed && isEnabled('recent_activity')
      ? TaskModel.find({ isDeleted: false, status: 'Completed', ...taskMatch })
          .sort({ completedAt: -1, updatedAt: -1 })
          .limit(3)
          .select('title assignedToName completedAt updatedAt')
          .lean()
      : Promise.resolve([]),
    // Top Team Performance (only when authorized for Team Overview)
    canViewTeamPerf && dealScope.allowed && isEnabled('top_team_performance')
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              ...dealMatch,
            },
          },
          {
            $group: {
              _id: '$ownerId',
              ownerName: { $first: '$ownerName' },
              totalDeals: { $sum: 1 },
              wonDeals: { $sum: { $cond: [{ $eq: ['$status', 'Won'] }, 1, 0] } },
              wonValuePaise: {
                $sum: { $cond: [{ $eq: ['$status', 'Won'] }, '$expectedValuePaise', 0] },
              },
            },
          },
          { $sort: { wonDeals: -1, wonValuePaise: -1 } },
          { $limit: 5 },
        ])
      : Promise.resolve([]),
    // Total Revenue (current period Won deals)
    dealScope.allowed && canViewFinancials
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              status: 'Won',
              $or: [
                { wonAt: { $gte: start, $lte: end } },
                { wonAt: null, updatedAt: { $gte: start, $lte: end } },
              ],
              ...dealMatch,
            },
          },
          { $group: { _id: null, total: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    // Total Revenue (previous period Won deals)
    dealScope.allowed && canViewFinancials
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              status: 'Won',
              $or: [
                { wonAt: { $gte: prevStart, $lte: prevEnd } },
                { wonAt: null, updatedAt: { $gte: prevStart, $lte: prevEnd } },
              ],
              ...dealMatch,
            },
          },
          { $group: { _id: null, total: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    // Active Pipeline Value (Open deals)
    dealScope.allowed && canViewFinancials
      ? DealModel.aggregate([
          { $match: { isDeleted: false, status: 'Open', ...dealMatch } },
          { $group: { _id: null, total: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    // Lead Funnel counts
    leadScope.allowed && dealScope.allowed
      ? LeadModel.countDocuments({ isDeleted: false, ...leadMatch })
      : Promise.resolve(null),
    leadScope.allowed
      ? LeadModel.countDocuments({
          isDeleted: false,
          status: { $in: ['Interested', 'Follow-up', 'Negotiation', 'Won'] },
          ...leadMatch,
        })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({
          isDeleted: false,
          status: { $in: ['Open', 'Won'] },
          ...dealMatch,
        })
      : Promise.resolve(null),
    dealScope.allowed
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Won',
          ...dealMatch,
        })
      : Promise.resolve(null),
    // Revenue Trend (last 6 months Won deal value)
    dealScope.allowed && canViewFinancials
      ? (() => {
          const sixMonthsAgo = new Date(end);
          sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
          sixMonthsAgo.setDate(1);
          sixMonthsAgo.setHours(0, 0, 0, 0);
          return DealModel.aggregate([
            {
              $match: {
                isDeleted: false,
                status: 'Won',
                $or: [
                  { wonAt: { $gte: sixMonthsAgo, $lte: end } },
                  { wonAt: null, updatedAt: { $gte: sixMonthsAgo, $lte: end } },
                ],
                ...dealMatch,
              },
            },
            {
              $project: {
                month: {
                  $dateToString: {
                    format: '%Y-%m',
                    date: { $ifNull: ['$wonAt', '$updatedAt'] },
                    timezone: 'Asia/Kolkata',
                  },
                },
                valuePaise: '$expectedValuePaise',
              },
            },
            { $group: { _id: '$month', revenuePaise: { $sum: '$valuePaise' } } },
            { $sort: { _id: 1 } },
          ]);
        })()
      : Promise.resolve([]),
    // Customer Segments (accounts by accountType)
    clientScope.allowed
      ? ClientModel.aggregate([
          { $match: { isDeleted: false, ...clientMatch } },
          {
            $group: {
              _id: { $ifNull: ['$accountType', 'Others'] },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ])
      : Promise.resolve([]),
    // Team Activity (by employee tasks)
    taskScope.allowed
      ? TaskModel.aggregate([
          { $match: { isDeleted: false, assignedTo: { $ne: null }, ...taskMatch } },
          {
            $group: {
              _id: '$assignedTo',
              name: { $first: '$assignedToName' },
              calls: { $sum: { $cond: [{ $eq: ['$taskType', 'Call'] }, 1, 0] } },
              emails: { $sum: { $cond: [{ $eq: ['$taskType', 'Email'] }, 1, 0] } },
              meetings: { $sum: { $cond: [{ $in: ['$taskType', ['Meeting', 'Demo']] }, 1, 0] } },
              totalTasks: { $sum: 1 },
            },
          },
          { $sort: { totalTasks: -1 } },
          { $limit: 4 },
        ])
      : Promise.resolve([]),
  ]);

  const totalRevenueCurrPaise = revenueCurrAgg[0]?.total ?? 0;
  const totalRevenuePrevPaise = revenuePrevAgg[0]?.total ?? 0;
  const activePipelineValPaise = activePipelineValAgg[0]?.total ?? 0;
  const conversionRatePct =
    totalLeadsAllTime && totalLeadsAllTime > 0 && wonDealsAllCount !== null
      ? Number(((wonDealsAllCount / totalLeadsAllTime) * 100).toFixed(1))
      : 0;

  // Normalize Sales Pipeline stages using real DealModel stages
  const stageMap = new Map<string, { count: number; valuePaise: number }>();
  for (const row of pipelineRaw) {
    const norm =
      row._id === 'Proposal Sent' ? 'Proposal' : row._id === 'Closed Won' ? 'Won' : row._id;
    const prev = stageMap.get(norm) || { count: 0, valuePaise: 0 };
    stageMap.set(norm, {
      count: prev.count + (row.count || 0),
      valuePaise: prev.valuePaise + (row.valuePaise || 0),
    });
  }
  const orderedStages = ['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Won'];
  const totalPipelineDeals = orderedStages.reduce((s, st) => s + (stageMap.get(st)?.count || 0), 0);
  const totalPipelineValuePaise = orderedStages.reduce(
    (s, st) => s + (stageMap.get(st)?.valuePaise || 0),
    0
  );
  const pipelineStages = orderedStages.map((stage) => {
    const entry = stageMap.get(stage) || { count: 0, valuePaise: 0 };
    return {
      stage,
      count: entry.count,
      valuePaise: canViewFinancials ? entry.valuePaise : null,
      percentage:
        totalPipelineDeals > 0 ? Number(((entry.count / totalPipelineDeals) * 100).toFixed(1)) : 0,
    };
  });

  // Merge Today's Schedule (Tasks + CalendarEvents for today IST)
  const scheduleItems = [
    ...todayCalEventsRaw.map((c: any) => ({
      id: c._id.toString(),
      title: c.title,
      time: c.startTime ? `${c.startTime}${c.endTime ? ` - ${c.endTime}` : ''}` : 'All Day',
      type: c.eventType || 'Meeting',
      status: c.status || 'Scheduled',
      href: '/calendar',
    })),
    ...todayTasksRaw.map((t: any) => ({
      id: t._id.toString(),
      title: t.title,
      time: t.dueTime || 'Due Today',
      type: t.taskType || 'Task',
      status: t.status,
      href: `/tasks/${t._id.toString()}`,
    })),
  ].slice(0, 6);

  // Operational Alerts (only for permitted modules)
  const alerts: Array<{
    id: string;
    severity: 'danger' | 'warning' | 'info' | 'success';
    title: string;
    subtitle: string;
    href: string;
  }> = [];
  if (taskScope.allowed && (overdueFollowUpsCurr || 0) > 0) {
    alerts.push({
      id: 'overdue-followups',
      severity: 'danger',
      title: `${overdueFollowUpsCurr} Overdue Follow-up${overdueFollowUpsCurr === 1 ? '' : 's'}`,
      subtitle: 'Require immediate attention',
      href: '/tasks',
    });
  }
  if (taskScope.allowed && (tasksDueTodayCurr || 0) > 0) {
    alerts.push({
      id: 'due-today',
      severity: 'warning',
      title: `${tasksDueTodayCurr} Task${tasksDueTodayCurr === 1 ? '' : 's'} Due Today`,
      subtitle: 'Scheduled for completion today',
      href: '/tasks',
    });
  }
  if (leadScope.allowed && (myOpenLeadsCurr || 0) > 0) {
    alerts.push({
      id: 'open-leads',
      severity: 'info',
      title: `${myOpenLeadsCurr} Open Lead${myOpenLeadsCurr === 1 ? '' : 's'} Assigned`,
      subtitle: 'Active leads awaiting follow-up',
      href: '/leads',
    });
  }
  if (projectScope.allowed && (activeProjectsCount || 0) > 0) {
    alerts.push({
      id: 'active-projects',
      severity: 'success',
      title: `${activeProjectsCount} Active Project${activeProjectsCount === 1 ? '' : 's'}`,
      subtitle: 'Track milestones and delivery health',
      href: '/projects',
    });
  }

  // Recent CRM Activity (permission-filtered)
  const activityFeed = [
    ...recentLeads.map((l: any) => ({
      id: `lead-${l._id}`,
      type: 'lead',
      title: `New lead created — ${l.companyName}`,
      subtitle: l.leadCode,
      timestamp: l.createdAt,
      href: `/leads/${l._id}`,
    })),
    ...recentDeals.map((d: any) => ({
      id: `deal-${d._id}`,
      type: 'deal',
      title: `Opportunity "${d.title}" in ${d.stage}`,
      subtitle: d.ownerName || 'Sales Pipeline',
      timestamp: d.updatedAt,
      href: `/deals/${d._id}`,
    })),
    ...recentTasks.map((t: any) => ({
      id: `task-${t._id}`,
      type: 'task',
      title: `Task completed — ${t.title}`,
      subtitle: t.assignedToName || 'Tasks',
      timestamp: t.completedAt || t.updatedAt,
      href: `/tasks/${t._id}`,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 6);

  return {
    tab,
    canViewTeamOverview: teamOverviewAllowed,
    period: { preset, startStr, endStr, timezone: 'Asia/Kolkata' },
    permissions: {
      leads: {
        view: leadScope.allowed,
        create: hasModulePermission(actor, 'leads', 'create', 'own'),
      },
      deals: {
        view: dealScope.allowed,
        create: hasModulePermission(actor, 'deals', 'create', 'own'),
      },
      tasks: {
        view: taskScope.allowed,
        create: hasModulePermission(actor, 'tasks', 'create', 'own'),
        edit: hasModulePermission(actor, 'tasks', 'edit', 'own'),
      },
      projects: {
        view: projectScope.allowed,
      },
      calendar: {
        view: calendarScope.allowed,
      },
      clients: {
        view: clientScope.allowed,
      },
      financials: {
        view: canViewFinancials,
      },
    },
    eligibleWidgets,
    enabledWidgetIds,
    kpis: {
      totalRevenue:
        dealScope.allowed && canViewFinancials
          ? {
              valuePaise: totalRevenueCurrPaise,
              prevValuePaise: totalRevenuePrevPaise,
              deltaPct: calcDeltaPct(totalRevenueCurrPaise, totalRevenuePrevPaise),
            }
          : null,
      activePipeline:
        dealScope.allowed && canViewFinancials
          ? {
              valuePaise: activePipelineValPaise,
              dealCount: activeDealsCurr ?? 0,
              deltaPct: calcDeltaPct(activeDealsCurr ?? 0, activeDealsPrev ?? 0),
            }
          : null,
      totalLeads: leadScope.allowed
        ? { value: totalLeadsCurr ?? 0, deltaPct: calcDeltaPct(totalLeadsCurr ?? 0, totalLeadsPrev ?? 0) }
        : null,
      myOpenLeads: leadScope.allowed ? { value: myOpenLeadsCurr ?? 0 } : null,
      activeOpportunities: dealScope.allowed
        ? {
            value: activeDealsCurr ?? 0,
            deltaPct: calcDeltaPct(activeDealsCurr ?? 0, activeDealsPrev ?? 0),
          }
        : null,
      wonDeals: dealScope.allowed
        ? { value: wonDealsCurr ?? 0, deltaPct: calcDeltaPct(wonDealsCurr ?? 0, wonDealsPrev ?? 0) }
        : null,
      conversionRate:
        leadScope.allowed && dealScope.allowed
          ? {
              valuePct: conversionRatePct,
            }
          : null,
      tasksDueToday: taskScope.allowed ? { value: tasksDueTodayCurr ?? 0 } : null,
      overdueFollowUps: taskScope.allowed ? { value: overdueFollowUpsCurr ?? 0 } : null,
      activeProjects: projectScope.allowed ? { value: activeProjectsCount ?? 0 } : null,
    },
    revenueTrend:
      dealScope.allowed && canViewFinancials
        ? revenueTrendRaw.map((r: any) => ({
            month: r._id,
            revenuePaise: r.revenuePaise || 0,
          }))
        : null,
    leadFunnel:
      leadScope.allowed && dealScope.allowed
        ? {
            leads: totalLeadsAllTime ?? 0,
            qualified: qualifiedLeadsCount ?? 0,
            opportunities: opportunitiesAllCount ?? 0,
            won: wonDealsAllCount ?? 0,
            conversionPct: conversionRatePct,
          }
        : null,
    customerSegments: clientScope.allowed
      ? (() => {
          const totalClients = customerSegmentsRaw.reduce(
            (sum: number, s: any) => sum + (s.count || 0),
            0
          );
          return {
            totalAccounts: totalClients,
            segments: customerSegmentsRaw.map((s: any) => ({
              segment: s._id || 'Others',
              count: s.count || 0,
              percentage: totalClients > 0 ? Math.round(((s.count || 0) / totalClients) * 100) : 0,
            })),
          };
        })()
      : null,
    teamActivity: taskScope.allowed
      ? teamActivityRaw.map((m: any) => ({
          employeeId: m._id?.toString() || '',
          name: m.name || 'Team Member',
          calls: m.calls || 0,
          emails: m.emails || 0,
          meetings: m.meetings || 0,
          totalTasks: m.totalTasks || 0,
        }))
      : null,
    leadTrends: leadScope.allowed
      ? leadTrendsRaw.map((r: any) => ({
          date: r._id,
          leads: r.leads,
          conversions: r.conversions,
        }))
      : null,
    salesPipeline: dealScope.allowed
      ? {
          totalDeals: totalPipelineDeals,
          totalValuePaise: canViewFinancials ? totalPipelineValuePaise : null,
          stages: pipelineStages,
        }
      : null,
    myTasks: taskScope.allowed
      ? myTasksRaw.map((t: any) => ({
          _id: t._id.toString(),
          taskCode: t.taskCode,
          title: t.title,
          dueDate: t.dueDate,
          dueTime: t.dueTime || '',
          priority: t.priority,
          status: t.status,
          isOverdue: t.dueDate < todayStr,
          relatedLabel: t.relatedEntity?.label || t.taskType,
        }))
      : null,
    todaysSchedule: calendarScope.allowed || taskScope.allowed ? scheduleItems : null,
    alerts,
    projects: projectScope.allowed
      ? projectsRaw.map((p: any) => ({
          _id: p._id.toString(),
          projectCode: p.projectCode,
          title: p.title,
          clientName: p.clientName || '',
          progressPercentage: p.progressPercentage ?? 0,
          status: p.status,
          health: p.health,
        }))
      : null,
    recentActivity: activityFeed,
    teamPerformance: canViewTeamPerf
      ? teamPerfRaw.map((m: any) => ({
          employeeId: m._id?.toString() || '',
          name: m.ownerName || 'Team Member',
          wonDeals: m.wonDeals || 0,
          revenuePaise: canViewFinancials ? m.wonValuePaise || 0 : null,
          conversionPct:
            m.totalDeals > 0 ? Number(((m.wonDeals / m.totalDeals) * 100).toFixed(1)) : 0,
        }))
      : null,
  };
}

export async function getWorkspacePreferences(actor: AuthenticatedActor) {
  const eligible = getEligibleWidgets(actor);
  const eligibleIds = new Set(eligible.map((w) => w.id));
  const pref = await WorkspacePreferenceModel.findOne({
    userId: new Types.ObjectId(actor.user.id),
  }).lean();

  const teamAllowed = canAccessTeamOverview(actor);
  return {
    eligibleWidgets: eligible,
    enabledWidgetIds:
      pref && pref.enabledWidgetIds.length > 0
        ? pref.enabledWidgetIds.filter((id: string) => eligibleIds.has(id))
        : eligible.map((w) => w.id),
    widgetOrder:
      pref && pref.widgetOrder.length > 0
        ? pref.widgetOrder.filter((id: string) => eligibleIds.has(id))
        : eligible.map((w) => w.id),
    defaultTab: pref?.defaultTab === 'team' && teamAllowed ? 'team' : 'my',
  };
}

export async function updateWorkspacePreferences(
  payload: {
    enabledWidgetIds?: string[];
    widgetOrder?: string[];
    defaultTab?: 'my' | 'team';
    reset?: boolean;
  },
  actor: AuthenticatedActor
) {
  const eligible = getEligibleWidgets(actor);
  const eligibleIds = new Set(eligible.map((w) => w.id));

  if (payload.reset) {
    const defaultIds = eligible.map((w) => w.id);
    await WorkspacePreferenceModel.updateOne(
      { userId: new Types.ObjectId(actor.user.id) },
      {
        $set: {
          enabledWidgetIds: defaultIds,
          widgetOrder: defaultIds,
          defaultTab: 'my',
        },
      },
      { upsert: true }
    );
    return getWorkspacePreferences(actor);
  }

  // Reject attempts to enable widgets the user is not authorized for
  const requestedEnabled = payload.enabledWidgetIds || [];
  const unauthorized = requestedEnabled.filter((id) => !eligibleIds.has(id));
  if (unauthorized.length > 0) {
    throw new PermissionDeniedError(
      `Cannot enable unauthorized widget(s): ${unauthorized.join(', ')}`
    );
  }

  const teamAllowed = canAccessTeamOverview(actor);
  if (payload.defaultTab === 'team' && !teamAllowed) {
    throw new PermissionDeniedError('Team Overview is not permitted for your account');
  }

  const safeEnabled = requestedEnabled.filter((id) => eligibleIds.has(id));
  const safeOrder = (payload.widgetOrder || safeEnabled).filter((id) => eligibleIds.has(id));

  await WorkspacePreferenceModel.updateOne(
    { userId: new Types.ObjectId(actor.user.id) },
    {
      $set: {
        ...(payload.enabledWidgetIds ? { enabledWidgetIds: safeEnabled } : {}),
        ...(payload.widgetOrder ? { widgetOrder: safeOrder } : {}),
        ...(payload.defaultTab ? { defaultTab: payload.defaultTab } : {}),
      },
    },
    { upsert: true }
  );

  return getWorkspacePreferences(actor);
}

export interface GlobalSearchResultItem {
  id: string;
  type: 'lead' | 'client' | 'deal' | 'task' | 'project' | 'employee';
  title: string;
  subtitle: string;
  href: string;
}

export async function globalSearchWorkspace(
  query: string,
  actor: AuthenticatedActor
): Promise<{ query: string; results: GlobalSearchResultItem[] }> {
  const trimmed = query.trim();
  if (!trimmed) {
    return { query: '', results: [] };
  }

  // Escape user input before building a case-insensitive regex to prevent
  // regex injection / ReDoS and to keep literal searches (e.g. "C++") working.
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');

  const teamScopeCache: TeamScopeCache = new Map();
  const [leadScope, clientScope, dealScope, taskScope, projectScope] = await Promise.all([
    resolveScopeEmployeeIds(actor, 'leads', 'team', teamScopeCache),
    resolveScopeEmployeeIds(actor, 'clients', 'team', teamScopeCache),
    resolveScopeEmployeeIds(actor, 'deals', 'team', teamScopeCache),
    resolveScopeEmployeeIds(actor, 'tasks', 'team', teamScopeCache),
    resolveScopeEmployeeIds(actor, 'projects', 'team', teamScopeCache),
  ]);

  const canViewEmployees =
    hasModulePermission(actor, 'teams', 'view', 'own') ||
    hasModulePermission(actor, 'hr_records', 'view', 'own');

  const leadMatch = leadScope.ownerIds ? { assignedTo: { $in: leadScope.ownerIds } } : {};
  const clientMatch = clientScope.ownerIds ? { accountManagerId: { $in: clientScope.ownerIds } } : {};
  const dealMatch = dealScope.ownerIds ? { ownerId: { $in: dealScope.ownerIds } } : {};
  const taskMatch = taskScope.ownerIds ? { assignedTo: { $in: taskScope.ownerIds } } : {};
  const projectMatch = projectScope.ownerIds
    ? {
        $or: [
          { projectManagerId: { $in: projectScope.ownerIds } },
          { 'teamMembers.employeeId': { $in: projectScope.ownerIds } },
        ],
      }
    : {};

  const [leads, clients, deals, tasks, projects, employees] = await Promise.all([
    leadScope.allowed
      ? LeadModel.find({
          isDeleted: false,
          ...leadMatch,
          $or: [
            { companyName: regex },
            { contactName: regex },
            { leadCode: regex },
            { workEmail: regex },
          ],
        })
          .sort({ updatedAt: -1 })
          .limit(4)
          .select('companyName leadCode status')
          .lean()
      : Promise.resolve([]),
    clientScope.allowed
      ? ClientModel.find({
          isDeleted: false,
          ...clientMatch,
          $or: [{ companyName: regex }, { clientCode: regex }, { industry: regex }],
        })
          .sort({ updatedAt: -1 })
          .limit(4)
          .select('companyName clientCode accountType')
          .lean()
      : Promise.resolve([]),
    dealScope.allowed
      ? DealModel.find({
          isDeleted: false,
          ...dealMatch,
          $or: [{ title: regex }, { dealCode: regex }, { companyName: regex }],
        })
          .sort({ updatedAt: -1 })
          .limit(4)
          .select('title dealCode stage')
          .lean()
      : Promise.resolve([]),
    taskScope.allowed
      ? TaskModel.find({
          isDeleted: false,
          ...taskMatch,
          $or: [{ title: regex }, { taskCode: regex }],
        })
          .sort({ updatedAt: -1 })
          .limit(4)
          .select('title taskCode status')
          .lean()
      : Promise.resolve([]),
    projectScope.allowed
      ? ProjectModel.find({
          isDeleted: false,
          ...projectMatch,
          $or: [{ title: regex }, { projectCode: regex }, { clientName: regex }],
        })
          .sort({ updatedAt: -1 })
          .limit(4)
          .select('title projectCode status')
          .lean()
      : Promise.resolve([]),
    canViewEmployees
      ? EmployeeModel.find({
          isDeleted: false,
          $or: [
            { fullName: regex },
            { employeeCode: regex },
            { workEmail: regex },
            { designation: regex },
          ],
        })
          .sort({ fullName: 1 })
          .limit(4)
          .select('fullName employeeCode designation department')
          .lean()
      : Promise.resolve([]),
  ]);

  const results: GlobalSearchResultItem[] = [
    ...leads.map((l: any) => ({
      id: l._id.toString(),
      type: 'lead' as const,
      title: l.companyName,
      subtitle: `${l.leadCode || 'Lead'} • ${l.status}`,
      href: `/leads/${l._id.toString()}`,
    })),
    ...clients.map((c: any) => ({
      id: c._id.toString(),
      type: 'client' as const,
      title: c.companyName,
      subtitle: `${c.clientCode || 'Client'} • ${c.accountType}`,
      href: `/clients/${c._id.toString()}`,
    })),
    ...deals.map((d: any) => ({
      id: d._id.toString(),
      type: 'deal' as const,
      title: d.title,
      subtitle: `${d.dealCode || 'Deal'} • ${d.stage}`,
      href: `/deals/${d._id.toString()}`,
    })),
    ...tasks.map((t: any) => ({
      id: t._id.toString(),
      type: 'task' as const,
      title: t.title,
      subtitle: `${t.taskCode || 'Task'} • ${t.status}`,
      href: `/tasks/${t._id.toString()}`,
    })),
    ...projects.map((p: any) => ({
      id: p._id.toString(),
      type: 'project' as const,
      title: p.title,
      subtitle: `${p.projectCode || 'Project'} • ${p.status}`,
      href: `/projects/${p._id.toString()}`,
    })),
    ...employees.map((e: any) => ({
      id: e._id.toString(),
      type: 'employee' as const,
      title: e.fullName,
      subtitle: `${e.employeeCode || 'Staff'} • ${e.designation || e.department || ''}`,
      href: `/team/${e._id.toString()}`,
    })),
  ];

  return { query: trimmed, results };
}
