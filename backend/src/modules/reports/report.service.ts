import { Types } from 'mongoose';
import {
  LeadModel,
  DealModel,
  ClientModel,
} from '../../models/crm/index.js';
import { ProjectModel, TaskModel, NotificationModel } from '../../models/projects/index.js';
import { EmployeeModel, TeamModel, TeamMembershipModel } from '../../models/identity/index.js';
import {
  SavedReportModel,
  ReportPinModel,
  ReportDashboardModel,
  ReportScheduleModel,
  ReportCategoryType,
  ReportDatasetType,
  ReportVisualizationType,
} from '../../models/analytics/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { PermissionDeniedError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import { DATASET_ALLOWLIST, SYSTEM_REPORTS } from './report.definitions.js';

export interface ReportActor {
  userId: string;
  employeeId?: Types.ObjectId;
  role: string;
  fullName: string;
}

export interface ReportFilterParams {
  datePreset?: string;
  startDate?: string;
  endDate?: string;
  teamId?: string;
  ownerId?: string;
  reportType?: string;
  granularity?: 'daily' | 'weekly' | 'monthly';
}

const IST_OFFSET_MS = 330 * 60 * 1000;

function toIstDateStr(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.toISOString().slice(0, 10);
}

function istStartOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00.000+05:30`);
}

function istEndOfDayUtc(dateStr: string): Date {
  return new Date(`${dateStr}T23:59:59.999+05:30`);
}

export function resolveDateBounds(params: ReportFilterParams): {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
  startStr: string;
  endStr: string;
  preset: string;
} {
  const now = new Date();
  const todayStr = toIstDateStr(now);
  const todayStart = istStartOfDayUtc(todayStr);
  const preset = params.datePreset || 'last_30_days';

  let startStr = todayStr;
  let endStr = todayStr;

  if (preset === 'custom' && params.startDate && params.endDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(params.endDate)) {
      throw new ValidationError('Invalid custom date range format (expected YYYY-MM-DD)');
    }
    if (params.startDate > params.endDate) {
      throw new ValidationError('Start date cannot be after end date');
    }
    startStr = params.startDate;
    endStr = params.endDate;
  } else if (preset === 'today') {
    startStr = todayStr;
    endStr = todayStr;
  } else if (preset === 'yesterday') {
    const y = new Date(todayStart.getTime() - 86400000);
    startStr = toIstDateStr(y);
    endStr = startStr;
  } else if (preset === 'last_7_days') {
    startStr = toIstDateStr(new Date(todayStart.getTime() - 6 * 86400000));
    endStr = todayStr;
  } else if (preset === 'this_month') {
    startStr = `${todayStr.slice(0, 7)}-01`;
    endStr = todayStr;
  } else if (preset === 'last_month') {
    const [y, m] = todayStr.slice(0, 7).split('-').map(Number);
    const prevMonth = m === 1 ? 12 : m - 1;
    const prevYear = m === 1 ? y - 1 : y;
    const lastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
    startStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-01`;
    endStr = `${prevYear}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  } else if (preset === 'this_quarter') {
    const [y, m] = todayStr.slice(0, 7).split('-').map(Number);
    const qStartMonth = Math.floor((m - 1) / 3) * 3 + 1;
    startStr = `${y}-${String(qStartMonth).padStart(2, '0')}-01`;
    endStr = todayStr;
  } else if (preset === 'this_year') {
    startStr = `${todayStr.slice(0, 4)}-01-01`;
    endStr = todayStr;
  } else {
    // Default: last_30_days
    startStr = toIstDateStr(new Date(todayStart.getTime() - 29 * 86400000));
    endStr = todayStr;
  }

  const start = istStartOfDayUtc(startStr);
  const end = istEndOfDayUtc(endStr);
  const spanMs = Math.max(86400000, end.getTime() - start.getTime() + 1);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs + 1);

  return { start, end, prevStart, prevEnd, startStr, endStr, preset };
}

function calcDeltaPct(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

async function resolveOwnerScope(
  filters: ReportFilterParams,
  actor: ReportActor
): Promise<{
  restrictedToOwn: boolean;
  allowedOwnerIds: Types.ObjectId[] | null;
}> {
  const isOrgWide = ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'FINANCE', 'HR'].includes(
    actor.role
  );

  if (!isOrgWide) {
    if (!actor.employeeId) {
      throw new PermissionDeniedError('Employee profile required for reporting');
    }
    if (filters.ownerId && filters.ownerId !== actor.employeeId.toString()) {
      throw new PermissionDeniedError('You can only view reports for your own assigned records');
    }
    return { restrictedToOwn: true, allowedOwnerIds: [actor.employeeId] };
  }

  let ownerIds: Types.ObjectId[] | null = null;

  if (filters.teamId && Types.ObjectId.isValid(filters.teamId)) {
    const memberships = await TeamMembershipModel.find({
      teamId: new Types.ObjectId(filters.teamId),
      isActive: true,
    })
      .select('employeeId')
      .lean();
    ownerIds = memberships.map((m: any) => m.employeeId);
  }

  if (filters.ownerId && Types.ObjectId.isValid(filters.ownerId)) {
    const targetId = new Types.ObjectId(filters.ownerId);
    if (ownerIds) {
      const exists = ownerIds.some((id) => id.equals(targetId));
      ownerIds = exists ? [targetId] : [];
    } else {
      ownerIds = [targetId];
    }
  }

  return { restrictedToOwn: false, allowedOwnerIds: ownerIds };
}

export async function getFilterMetadata(actor: ReportActor) {
  const isOrgWide = ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'FINANCE', 'HR'].includes(
    actor.role
  );

  const [teams, employees] = await Promise.all([
    TeamModel.find({ isDeleted: false, status: 'Active' })
      .select('name code')
      .sort({ name: 1 })
      .lean(),
    isOrgWide
      ? EmployeeModel.find({ isDeleted: false, status: 'Active' })
          .select('fullName designation department')
          .sort({ fullName: 1 })
          .lean()
      : actor.employeeId
      ? EmployeeModel.find({ _id: actor.employeeId, isDeleted: false })
          .select('fullName designation department')
          .lean()
      : Promise.resolve([]),
  ]);

  return {
    teams: teams.map((t: any) => ({ _id: t._id.toString(), name: t.name })),
    owners: employees.map((e: any) => ({
      _id: e._id.toString(),
      fullName: e.fullName,
      designation: e.designation,
    })),
  };
}

export async function getReportsOverview(filters: ReportFilterParams, actor: ReportActor) {
  const { start, end, prevStart, prevEnd, startStr, endStr, preset } = resolveDateBounds(filters);
  const { allowedOwnerIds } = await resolveOwnerScope(filters, actor);
  const todayStr = toIstDateStr(new Date());

  const leadOwnerMatch = allowedOwnerIds ? { assignedTo: { $in: allowedOwnerIds } } : {};
  const dealOwnerMatch = allowedOwnerIds ? { ownerId: { $in: allowedOwnerIds } } : {};
  const projectOwnerMatch = allowedOwnerIds
    ? {
        $or: [
          { projectManagerId: { $in: allowedOwnerIds } },
          { 'teamMembers.employeeId': { $in: allowedOwnerIds } },
        ],
      }
    : {};
  const taskOwnerMatch = allowedOwnerIds ? { assignedTo: { $in: allowedOwnerIds } } : {};

  // Role-based module visibility guard
  const canViewSales = actor.role !== 'HR';
  const canViewProjects = actor.role !== 'HR';

  const [
    totalLeadsCurr,
    totalLeadsPrev,
    qualLeadsCurr,
    qualLeadsPrev,
    wonDealsCurr,
    wonDealsPrev,
    revenueCurrAgg,
    revenuePrevAgg,
    activeProjectsCount,
    overdueTasksCount,
    leadTrendAgg,
    dealStageAgg,
    leadSourceAgg,
    revenueMonthlyAgg,
    filterMeta,
  ] = await Promise.all([
    // 1. Total Leads
    LeadModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
      ...leadOwnerMatch,
    }),
    LeadModel.countDocuments({
      isDeleted: false,
      createdAt: { $gte: prevStart, $lte: prevEnd },
      ...leadOwnerMatch,
    }),
    // 2. Qualified Leads (status in Interested, Follow-up, Negotiation, Won)
    LeadModel.countDocuments({
      isDeleted: false,
      status: { $in: ['Interested', 'Follow-up', 'Negotiation', 'Won'] },
      createdAt: { $gte: start, $lte: end },
      ...leadOwnerMatch,
    }),
    LeadModel.countDocuments({
      isDeleted: false,
      status: { $in: ['Interested', 'Follow-up', 'Negotiation', 'Won'] },
      createdAt: { $gte: prevStart, $lte: prevEnd },
      ...leadOwnerMatch,
    }),
    // 3. Won Deals
    canViewSales
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Won',
          $or: [
            { wonAt: { $gte: start, $lte: end } },
            { wonAt: null, updatedAt: { $gte: start, $lte: end } },
          ],
          ...dealOwnerMatch,
        })
      : Promise.resolve(0),
    canViewSales
      ? DealModel.countDocuments({
          isDeleted: false,
          status: 'Won',
          $or: [
            { wonAt: { $gte: prevStart, $lte: prevEnd } },
            { wonAt: null, updatedAt: { $gte: prevStart, $lte: prevEnd } },
          ],
          ...dealOwnerMatch,
        })
      : Promise.resolve(0),
    // 4. Revenue (Won Deal Value in INR paise)
    canViewSales
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              status: 'Won',
              $or: [
                { wonAt: { $gte: start, $lte: end } },
                { wonAt: null, updatedAt: { $gte: start, $lte: end } },
              ],
              ...dealOwnerMatch,
            },
          },
          { $group: { _id: null, totalPaise: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    canViewSales
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              status: 'Won',
              $or: [
                { wonAt: { $gte: prevStart, $lte: prevEnd } },
                { wonAt: null, updatedAt: { $gte: prevStart, $lte: prevEnd } },
              ],
              ...dealOwnerMatch,
            },
          },
          { $group: { _id: null, totalPaise: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    // 5. Active Projects (current snapshot)
    canViewProjects
      ? ProjectModel.countDocuments({
          isDeleted: false,
          status: { $in: ['Planning', 'In Progress', 'At Risk', 'Active', 'Review', 'Planned'] },
          ...projectOwnerMatch,
        })
      : Promise.resolve(0),
    // 6. Overdue Tasks
    TaskModel.countDocuments({
      isDeleted: false,
      status: { $nin: ['Completed', 'Cancelled'] },
      dueDate: { $lt: todayStr },
      ...taskOwnerMatch,
    }),
    // 7. Lead & Conversion Trends
    LeadModel.aggregate([
      {
        $match: {
          isDeleted: false,
          createdAt: { $gte: start, $lte: end },
          ...leadOwnerMatch,
        },
      },
      {
        $project: {
          bucket: {
            $dateToString: {
              format:
                filters.granularity === 'monthly'
                  ? '%Y-%m'
                  : filters.granularity === 'weekly'
                  ? '%Y-W%V'
                  : '%Y-%m-%d',
              date: '$createdAt',
              timezone: 'Asia/Kolkata',
            },
          },
          isConverted: {
            $cond: [
              {
                $or: [
                  { $ne: ['$convertedDealId', null] },
                  { $eq: ['$status', 'Won'] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
      {
        $group: {
          _id: '$bucket',
          leads: { $sum: 1 },
          conversions: { $sum: '$isConverted' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    // 8. Sales Pipeline Funnel (actual Deal stages)
    canViewSales
      ? DealModel.aggregate([
          {
            $match: {
              isDeleted: false,
              status: { $in: ['Open', 'Won'] },
              ...dealOwnerMatch,
            },
          },
          { $group: { _id: '$stage', count: { $sum: 1 }, valuePaise: { $sum: '$expectedValuePaise' } } },
        ])
      : Promise.resolve([]),
    // 9. Lead Sources
    LeadModel.aggregate([
      {
        $match: {
          isDeleted: false,
          createdAt: { $gte: start, $lte: end },
          ...leadOwnerMatch,
        },
      },
      {
        $group: {
          _id: { $ifNull: ['$source', 'Unknown'] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]),
    // 10. Revenue by Month (Last 6 Months Won Deal Value)
    canViewSales
      ? (() => {
          const sixMonthsAgo = new Date(Date.now() - 180 * 86400000);
          return DealModel.aggregate([
            {
              $match: {
                isDeleted: false,
                status: 'Won',
                $or: [{ wonAt: { $gte: sixMonthsAgo } }, { wonAt: null, updatedAt: { $gte: sixMonthsAgo } }],
                ...dealOwnerMatch,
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
                expectedValuePaise: 1,
              },
            },
            {
              $group: {
                _id: '$month',
                valuePaise: { $sum: '$expectedValuePaise' },
              },
            },
            { $sort: { _id: 1 } },
          ]);
        })()
      : Promise.resolve([]),
    getFilterMetadata(actor),
  ]);

  const revCurrPaise = revenueCurrAgg[0]?.totalPaise || 0;
  const revPrevPaise = revenuePrevAgg[0]?.totalPaise || 0;

  // Map actual Deal stages into ordered funnel
  const stageMap = new Map<string, { count: number; valuePaise: number }>();
  for (const row of dealStageAgg) {
    const normalized =
      row._id === 'Proposal Sent'
        ? 'Proposal'
        : row._id === 'Closed Won'
        ? 'Won'
        : row._id;
    const prev = stageMap.get(normalized) || { count: 0, valuePaise: 0 };
    stageMap.set(normalized, {
      count: prev.count + row.count,
      valuePaise: prev.valuePaise + (row.valuePaise || 0),
    });
  }
  const orderedStages = ['Qualification', 'Discovery', 'Proposal', 'Negotiation', 'Won'];
  const totalFunnelDeals = orderedStages.reduce((s, st) => s + (stageMap.get(st)?.count || 0), 0);
  const salesFunnel = orderedStages.map((stage) => {
    const entry = stageMap.get(stage) || { count: 0, valuePaise: 0 };
    return {
      stage,
      count: entry.count,
      valuePaise: entry.valuePaise,
      percentage: totalFunnelDeals > 0 ? Number(((entry.count / totalFunnelDeals) * 100).toFixed(1)) : 0,
    };
  });

  const totalSourceLeads = leadSourceAgg.reduce((s: number, r: any) => s + r.count, 0);
  const leadSources = leadSourceAgg.map((r: any) => ({
    source: r._id || 'Unknown',
    count: r.count,
    percentage: totalSourceLeads > 0 ? Number(((r.count / totalSourceLeads) * 100).toFixed(1)) : 0,
  }));

  // Build 6-month continuous buckets for Revenue by Month
  const monthMap = new Map<string, number>();
  for (const r of revenueMonthlyAgg) monthMap.set(r._id, r.valuePaise || 0);
  const revenueByMonth: Array<{ month: string; label: string; valuePaise: number }> = [];
  const baseDate = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth() - i, 1));
    const key = d.toISOString().slice(0, 7);
    const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
    revenueByMonth.push({ month: key, label, valuePaise: monthMap.get(key) || 0 });
  }

  return {
    period: { preset, startStr, endStr, timezone: 'Asia/Kolkata' },
    kpis: {
      totalLeads: { value: totalLeadsCurr, deltaPct: calcDeltaPct(totalLeadsCurr, totalLeadsPrev) },
      qualifiedLeads: { value: qualLeadsCurr, deltaPct: calcDeltaPct(qualLeadsCurr, qualLeadsPrev) },
      wonDeals: { value: wonDealsCurr, deltaPct: calcDeltaPct(wonDealsCurr, wonDealsPrev) },
      revenue: {
        valuePaise: revCurrPaise,
        deltaPct: calcDeltaPct(revCurrPaise, revPrevPaise),
        metricLabel: 'Won Deal Value',
      },
      activeProjects: { value: activeProjectsCount },
      overdueTasks: { value: overdueTasksCount },
    },
    leadTrends: leadTrendAgg.map((r: any) => ({
      date: r._id,
      leads: r.leads,
      conversions: r.conversions,
    })),
    salesFunnel: { totalDeals: totalFunnelDeals, stages: salesFunnel },
    leadSources,
    revenueByMonth,
    filterMeta,
  };
}

// ---------------------------------------------------------------------------
// Reports Library, Custom Reports, Pins
// ---------------------------------------------------------------------------
export async function listReportsLibrary(
  params: { category?: string; search?: string; tab?: 'all' | 'saved' | 'pinned' },
  actor: ReportActor
) {
  const empId = actor.employeeId;
  const isOrgWide = ['SUPER_ADMIN', 'SALES_MANAGER', 'PROJECT_MANAGER', 'FINANCE'].includes(
    actor.role
  );

  const [customReports, pins] = await Promise.all([
    SavedReportModel.find({
      isDeleted: false,
      $or: [
        { visibility: 'organization' },
        ...(empId ? [{ ownerEmployeeId: empId }] : []),
        ...(isOrgWide ? [{ visibility: 'team' }] : []),
      ],
    })
      .sort({ updatedAt: -1 })
      .lean(),
    empId
      ? ReportPinModel.find({ employeeId: empId }).lean()
      : Promise.resolve([]),
  ]);

  const hasUserPins = pins.length > 0;
  const pinSet = new Set(pins.map((p: any) => p.reportId));

  const combined = [
    ...SYSTEM_REPORTS.map((r) => ({
      ...r,
      isPinned: hasUserPins ? pinSet.has(r._id) : Boolean(r.defaultPinned),
    })),
    ...customReports.map((r: any) => ({
      _id: r._id.toString(),
      reportKey: r.reportKey,
      name: r.name,
      description: r.description || '',
      category: r.category,
      dataset: r.dataset,
      selectedFields: r.selectedFields || [],
      groupBy: r.groupBy || '',
      metric: r.metric || 'count',
      visualization: r.visualization || 'table',
      visibility: r.visibility,
      isSystem: false,
      ownerEmployeeId: r.ownerEmployeeId?.toString() || null,
      ownerName: r.ownerName || 'Team Member',
      isPinned: pinSet.has(r._id.toString()),
      updatedAt: r.updatedAt,
    })),
  ];

  const counts = {
    all: combined.length,
    saved: customReports.length,
    pinned: combined.filter((r) => r.isPinned).length,
  };

  let filtered = combined;
  if (params.category && params.category !== 'All Reports') {
    filtered = filtered.filter((r) => r.category === params.category);
  }
  if (params.tab === 'saved') {
    filtered = filtered.filter((r) => !r.isSystem);
  } else if (params.tab === 'pinned') {
    filtered = filtered.filter((r) => r.isPinned);
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
    );
  }

  return { reports: filtered, counts };
}

export async function createCustomReport(
  payload: {
    name: string;
    description?: string;
    category: ReportCategoryType;
    dataset: ReportDatasetType;
    selectedFields: string[];
    filters?: Record<string, any>;
    groupBy?: string;
    metric?: 'count' | 'sum_value' | 'avg_value';
    visualization?: ReportVisualizationType;
    visibility?: 'private' | 'team' | 'organization';
  },
  actor: ReportActor
) {
  if (!actor.employeeId) throw new PermissionDeniedError('Employee profile required');
  if (!payload.name?.trim()) throw new ValidationError('Report name is required');
  const dsDef = DATASET_ALLOWLIST[payload.dataset];
  if (!dsDef) throw new ValidationError('Invalid or unsupported dataset');

  const allowedKeys = new Set(dsDef.fields.map((f) => f.key));
  const safeFields = (payload.selectedFields || []).filter((f) => allowedKeys.has(f));
  if (safeFields.length === 0) {
    throw new ValidationError('At least one valid report field must be selected');
  }
  if (payload.groupBy && !allowedKeys.has(payload.groupBy)) {
    throw new ValidationError('Invalid groupBy field');
  }

  const doc = await SavedReportModel.create({
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    category: payload.category || 'Custom Reports',
    dataset: payload.dataset,
    selectedFields: safeFields,
    filters: payload.filters || {},
    groupBy: payload.groupBy || '',
    metric: payload.metric || 'count',
    visualization: payload.visualization || 'table',
    visibility: payload.visibility || 'private',
    isSystem: false,
    ownerEmployeeId: actor.employeeId,
    ownerName: actor.fullName,
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'reports',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'SavedReport',
    targetId: doc._id.toString(),
    requestId: 'report-create',
    metadata: { name: doc.name, dataset: doc.dataset },
  }).catch(() => {});

  return { report: doc };
}

export async function deleteCustomReport(reportId: string, actor: ReportActor) {
  if (!Types.ObjectId.isValid(reportId)) {
    throw new ValidationError('System reports cannot be deleted');
  }
  const doc = await SavedReportModel.findOne({ _id: reportId, isDeleted: false });
  if (!doc) throw new NotFoundError('Report not found');

  const isOwner = actor.employeeId && doc.ownerEmployeeId?.equals(actor.employeeId);
  if (!isOwner && actor.role !== 'SUPER_ADMIN') {
    throw new PermissionDeniedError('Only the report owner or Super Admin can delete this report');
  }

  doc.isDeleted = true;
  await doc.save();
  return { deleted: true };
}

export async function setReportPin(reportId: string, pinned: boolean, actor: ReportActor) {
  if (!actor.employeeId) throw new PermissionDeniedError('Employee profile required');
  const existingCount = await ReportPinModel.countDocuments({ employeeId: actor.employeeId });
  if (existingCount === 0) {
    // Seed default pins + sentinel so unpinning all defaults persists as 0 pinned
    const seedDocs = [
      { employeeId: actor.employeeId, reportId: '__initialized__' },
      ...SYSTEM_REPORTS.filter((r) => r.defaultPinned).map((r) => ({
        employeeId: actor.employeeId!,
        reportId: r._id,
      })),
    ];
    await ReportPinModel.insertMany(seedDocs, { ordered: false }).catch(() => {});
  }

  if (pinned) {
    await ReportPinModel.updateOne(
      { employeeId: actor.employeeId, reportId },
      { $setOnInsert: { employeeId: actor.employeeId, reportId } },
      { upsert: true }
    );
  } else {
    await ReportPinModel.deleteOne({ employeeId: actor.employeeId, reportId });
  }
  return { reportId, pinned };
}

async function resolveReportDefinition(reportId: string, actor: ReportActor) {
  const sys = SYSTEM_REPORTS.find((r) => r._id === reportId || r.reportKey === reportId);
  if (sys) return sys;

  if (!Types.ObjectId.isValid(reportId)) throw new NotFoundError('Report not found');
  const custom = await SavedReportModel.findOne({ _id: reportId, isDeleted: false }).lean();
  if (!custom) throw new NotFoundError('Report not found');

  const isOwner = actor.employeeId && custom.ownerEmployeeId?.equals(actor.employeeId);
  if (custom.visibility === 'private' && !isOwner && actor.role !== 'SUPER_ADMIN') {
    throw new PermissionDeniedError('You do not have access to this private report');
  }
  return {
    _id: custom._id.toString(),
    reportKey: custom.reportKey || custom._id.toString(),
    name: custom.name,
    description: custom.description || '',
    category: custom.category,
    dataset: custom.dataset as ReportDatasetType,
    selectedFields: custom.selectedFields || [],
    groupBy: custom.groupBy || '',
    metric: (custom.metric || 'count') as 'count' | 'sum_value' | 'avg_value',
    visualization: (custom.visualization || 'table') as ReportVisualizationType,
    isSystem: false,
    updatedAt: (custom as any).updatedAt,
  };
}

export async function runReport(reportId: string, filters: ReportFilterParams, actor: ReportActor) {
  const report = await resolveReportDefinition(reportId, actor);
  const { start, end, startStr, endStr } = resolveDateBounds(filters);
  const { allowedOwnerIds } = await resolveOwnerScope(filters, actor);
  const dsDef = DATASET_ALLOWLIST[report.dataset];

  let docs: any[] = [];
  if (report.dataset === 'leads') {
    docs = await LeadModel.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
      ...(allowedOwnerIds ? { assignedTo: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  } else if (report.dataset === 'deals') {
    if (actor.role === 'HR') throw new PermissionDeniedError('HR role cannot view Sales Deal reports');
    docs = await DealModel.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
      ...(allowedOwnerIds ? { ownerId: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  } else if (report.dataset === 'clients') {
    if (actor.role === 'HR') throw new PermissionDeniedError('HR role cannot view Client reports');
    docs = await ClientModel.find({
      isDeleted: false,
      createdAt: { $gte: start, $lte: end },
      ...(allowedOwnerIds ? { accountOwnerId: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  } else if (report.dataset === 'projects') {
    if (actor.role === 'HR') throw new PermissionDeniedError('HR role cannot view Project reports');
    docs = await ProjectModel.find({
      isDeleted: false,
      ...(allowedOwnerIds ? { projectManagerId: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
  } else if (report.dataset === 'tasks' || report.dataset === 'activities') {
    docs = await TaskModel.find({
      isDeleted: false,
      ...(report.dataset === 'activities'
        ? { taskType: { $in: ['Follow-up Call', 'Meeting', 'Demo', 'Email'] } }
        : {}),
      ...(allowedOwnerIds ? { assignedTo: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ dueDate: -1 })
      .limit(200)
      .lean();
  } else if (report.dataset === 'teams') {
    docs = await EmployeeModel.find({
      isDeleted: false,
      ...(allowedOwnerIds ? { _id: { $in: allowedOwnerIds } } : {}),
    })
      .sort({ fullName: 1 })
      .limit(200)
      .lean();
  }

  const columns = (report.selectedFields as string[]).map((key: string) => {
    const def = dsDef.fields.find((f) => f.key === key);
    return { key, label: def?.label || key, type: def?.type || 'string' };
  });

  const rows = docs.map((d) => {
    const row: Record<string, any> = { _id: d._id?.toString() };
    for (const col of columns) {
      row[col.key] = d[col.key] ?? '';
    }
    return row;
  });

  // Group aggregation for chart
  const groupKey = report.groupBy || columns[0]?.key;
  const chartMap = new Map<string, number>();
  for (const d of docs) {
    const k = String(d[groupKey] || 'Unassigned');
    const inc =
      report.metric === 'sum_value' && dsDef.valueField
        ? Number(d[dsDef.valueField] || 0)
        : 1;
    chartMap.set(k, (chartMap.get(k) || 0) + inc);
  }
  const chartData = Array.from(chartMap.entries())
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 12);

  return {
    report,
    period: { startStr, endStr, timezone: 'Asia/Kolkata' },
    columns,
    rows,
    chartData,
    totalRows: rows.length,
  };
}

function sanitizeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  // CSV Formula Injection protection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportReportCsv(
  reportId: string,
  filters: ReportFilterParams,
  actor: ReportActor
): Promise<{ filename: string; csv: string }> {
  const result = await runReport(reportId, filters, actor);
  const header = result.columns.map((c: any) => sanitizeCsvCell(c.label)).join(',');
  const lines = result.rows.map((r: any) =>
    result.columns
      .map((c: any) => {
        const raw = r[c.key];
        if (c.type === 'currency' && typeof raw === 'number') {
          return sanitizeCsvCell(`INR ${(raw / 100).toFixed(2)}`);
        }
        return sanitizeCsvCell(raw);
      })
      .join(',')
  );

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'reports',
    action: 'EXPORT_PERFORMED',
    targetResource: 'Report',
    targetId: reportId,
    requestId: 'report-export',
    metadata: { rowCount: result.rows.length, format: 'csv' },
  }).catch(() => {});

  const safeSlug = result.report.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    filename: `${safeSlug}-${result.period.startStr}.csv`,
    csv: [header, ...lines].join('\n'),
  };
}

// ---------------------------------------------------------------------------
// My Dashboards & Schedules
// ---------------------------------------------------------------------------
export async function listDashboards(actor: ReportActor) {
  if (!actor.employeeId) return { dashboards: [] };
  const dashboards = await ReportDashboardModel.find({
    isDeleted: false,
    $or: [{ ownerEmployeeId: actor.employeeId }, { visibility: 'organization' }],
  })
    .sort({ isDefault: -1, updatedAt: -1 })
    .lean();

  return {
    dashboards: dashboards.map((d: any) => ({
      _id: d._id.toString(),
      name: d.name,
      description: d.description || '',
      isDefault: Boolean(d.isDefault),
      visibility: d.visibility,
      widgets: d.widgets || [],
    })),
  };
}

export async function createDashboard(
  payload: { name: string; description?: string; widgets?: any[] },
  actor: ReportActor
) {
  if (!actor.employeeId) throw new PermissionDeniedError('Employee profile required');
  if (!payload.name?.trim()) throw new ValidationError('Dashboard name is required');
  const doc = await ReportDashboardModel.create({
    name: payload.name.trim(),
    description: payload.description?.trim() || '',
    ownerEmployeeId: actor.employeeId,
    widgets: payload.widgets || [
      { widgetId: 'w-1', reportId: 'sys-lead-source-analysis', title: 'Lead Source Analysis', size: 'half', order: 0 },
      { widgetId: 'w-2', reportId: 'sys-opportunity-conversion', title: 'Opportunity Conversion', size: 'half', order: 1 },
    ],
  });
  return { dashboard: doc };
}

export async function deleteDashboard(dashboardId: string, actor: ReportActor) {
  if (!Types.ObjectId.isValid(dashboardId)) throw new NotFoundError('Dashboard not found');
  const doc = await ReportDashboardModel.findOne({ _id: dashboardId, isDeleted: false });
  if (!doc) throw new NotFoundError('Dashboard not found');
  if (!actor.employeeId || (!doc.ownerEmployeeId.equals(actor.employeeId) && actor.role !== 'SUPER_ADMIN')) {
    throw new PermissionDeniedError('Unauthorized to delete this dashboard');
  }
  doc.isDeleted = true;
  await doc.save();
  return { deleted: true };
}

export async function listSchedules(actor: ReportActor) {
  if (!actor.employeeId) return { schedules: [] };
  const schedules = await ReportScheduleModel.find({
    isDeleted: false,
    ...(actor.role === 'SUPER_ADMIN' ? {} : { createdByEmployeeId: actor.employeeId }),
  })
    .sort({ createdAt: -1 })
    .lean();
  return {
    schedules: schedules.map((s: any) => ({
      _id: s._id.toString(),
      reportId: s.reportId,
      reportName: s.reportName,
      scheduleName: s.scheduleName,
      frequency: s.frequency,
      deliveryTime: s.deliveryTime,
      timezone: s.timezone,
      format: s.format,
      startDate: s.startDate,
      endDate: s.endDate,
      enabled: Boolean(s.enabled),
      lastRunStatus: s.lastRunStatus,
    })),
  };
}

export async function createSchedule(
  reportId: string,
  payload: {
    scheduleName: string;
    frequency: 'daily' | 'weekly' | 'monthly';
    deliveryTime: string;
    format?: 'csv' | 'xlsx';
    recipientEmployeeIds?: string[];
    startDate: string;
    endDate?: string;
  },
  actor: ReportActor
) {
  if (!actor.employeeId) throw new PermissionDeniedError('Employee profile required');
  const report = await resolveReportDefinition(reportId, actor);
  if (!payload.scheduleName?.trim()) throw new ValidationError('Schedule name is required');
  if (!payload.startDate) throw new ValidationError('Start date is required');

  const recipients = (payload.recipientEmployeeIds || [actor.employeeId.toString()])
    .filter((id) => Types.ObjectId.isValid(id))
    .map((id) => new Types.ObjectId(id));

  const doc = await ReportScheduleModel.create({
    reportId: report._id,
    reportName: report.name,
    scheduleName: payload.scheduleName.trim(),
    frequency: payload.frequency || 'weekly',
    deliveryTime: payload.deliveryTime || '09:00',
    timezone: 'Asia/Kolkata',
    format: payload.format || 'csv',
    recipientEmployeeIds: recipients.length > 0 ? recipients : [actor.employeeId],
    startDate: payload.startDate,
    endDate: payload.endDate || '',
    enabled: true,
    createdByEmployeeId: actor.employeeId,
  });

  // Notify creator via canonical NotificationModel
  await NotificationModel.create({
    recipientEmployeeId: actor.employeeId,
    category: 'report_schedule',
    title: `Scheduled report "${doc.scheduleName}" created`,
    message: `${report.name} scheduled ${doc.frequency} at ${doc.deliveryTime} IST`,
    dedupKey: `report_schedule:${doc._id.toString()}`,
  }).catch(() => {});

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    module: 'reports',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'ReportSchedule',
    targetId: doc._id.toString(),
    requestId: 'report-schedule',
    metadata: { reportId: report._id, frequency: doc.frequency },
  }).catch(() => {});

  return { schedule: doc };
}

export async function toggleSchedule(scheduleId: string, enabled: boolean, actor: ReportActor) {
  if (!Types.ObjectId.isValid(scheduleId)) throw new NotFoundError('Schedule not found');
  const doc = await ReportScheduleModel.findOne({ _id: scheduleId, isDeleted: false });
  if (!doc) throw new NotFoundError('Schedule not found');
  if (!actor.employeeId || (!doc.createdByEmployeeId.equals(actor.employeeId) && actor.role !== 'SUPER_ADMIN')) {
    throw new PermissionDeniedError('Unauthorized to modify this schedule');
  }
  doc.enabled = enabled;
  await doc.save();
  return { schedule: doc };
}

export async function deleteSchedule(scheduleId: string, actor: ReportActor) {
  if (!Types.ObjectId.isValid(scheduleId)) throw new NotFoundError('Schedule not found');
  const doc = await ReportScheduleModel.findOne({ _id: scheduleId, isDeleted: false });
  if (!doc) throw new NotFoundError('Schedule not found');
  if (!actor.employeeId || (!doc.createdByEmployeeId.equals(actor.employeeId) && actor.role !== 'SUPER_ADMIN')) {
    throw new PermissionDeniedError('Unauthorized to delete this schedule');
  }
  doc.isDeleted = true;
  await doc.save();
  return { deleted: true };
}
