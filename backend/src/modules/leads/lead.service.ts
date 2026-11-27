import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import {
  ClientModel,
  DealModel,
  ILead,
  ILeadActivity,
  ILeadTask,
  ILeadNote,
  LeadActivityModel,
  LeadModel,
  LeadScoringConfigModel,
} from '../../models/crm/index.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { NotFoundError, ValidationError, PermissionDeniedError } from '../../errors/AppError.js';
import { logger } from '../../utils/logger.js';
import {
  computeLeadScoresFromData,
  getOrCreateLeadScoringConfig,
  recalculateLeadScores,
} from './scoring.service.js';

export interface QueryLeadsParams {
  search?: string;
  status?: string;
  stageChip?: string;
  kpiMetric?: string;
  qualityLevel?: string;
  classification?: string;
  assignedEmployeeId?: string;
  source?: string;
  minScore?: number;
  maxScore?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface AuthActorContext {
  userId: string;
  employeeId?: string;
  role: string;
  fullName: string;
  requestId?: string;
}

export async function queryLeads(
  params: QueryLeadsParams,
  actor: AuthActorContext
): Promise<{
  items: any[];
  pagination: { page: number; limit: number; totalCount: number; totalPages: number };
}> {
  const page = Math.max(1, Number(params.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));
  const skip = (page - 1) * limit;

  const query: Record<string, unknown> = { isDeleted: false };

  // Role scoping: regular employees only see their assigned leads
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    query.assignedTo = new Types.ObjectId(actor.employeeId);
  } else if (params.assignedEmployeeId && Types.ObjectId.isValid(params.assignedEmployeeId)) {
    query.assignedTo = new Types.ObjectId(params.assignedEmployeeId);
  }

  // Text search
  if (params.search?.trim()) {
    const s = params.search.trim();
    const regex = new RegExp(s, 'i');
    query.$or = [
      { companyName: regex },
      { 'contactPerson.name': regex },
      { 'contactPerson.email': regex },
      { 'contactPerson.phone': regex },
      { leadCode: regex },
      { serviceInterest: regex },
    ];
  }

  // Status / Stage filter
  if (params.status && params.status !== 'All') {
    query.status = params.status;
  }

  // Stage Chip filter
  if (params.stageChip && params.stageChip !== 'all') {
    const sc = params.stageChip.toLowerCase();
    const now = new Date();
    if (sc === 'new') query.status = 'New';
    else if (sc === 'follow-up') query.status = 'Follow-up';
    else if (sc === 'negotiation') query.status = 'Negotiation';
    else if (sc === 'won') query.status = 'Won';
    else if (sc === 'lost') query.status = 'Lost';
    else if (sc === 'overdue') {
      query['nextFollowUp.scheduledAt'] = { $lt: now };
      query['nextFollowUp.isCompleted'] = false;
    }
  }

  // Operational KPI Metric filter (connects KPI cards 1-to-1 with table results)
  if (params.kpiMetric && params.kpiMetric !== 'all' && params.kpiMetric !== 'total') {
    const km = params.kpiMetric.toLowerCase();
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    if (km === 'newtoday' || km === 'new_today') {
      query.createdAt = { $gte: startOfDay };
    } else if (km === 'followupsdue' || km === 'follow_ups_due') {
      query['nextFollowUp.scheduledAt'] = { $gte: startOfDay, $lte: endOfDay };
      query['nextFollowUp.isCompleted'] = false;
    } else if (km === 'hotleads' || km === 'hot_leads' || km === 'hot') {
      query.$or = [
        { 'scores.classification': 'Hot' },
        { 'scores.qualityLevel': 'Hot' },
        { 'scores.lifetimeScore': { $gte: 80 } },
        { priority: 'Urgent' },
      ];
    } else if (km === 'wonthismonth' || km === 'won_this_month') {
      query.status = 'Won';
      query.updatedAt = { $gte: startOfMonth };
    } else if (km === 'overdue') {
      query['nextFollowUp.scheduledAt'] = { $lt: now };
      query['nextFollowUp.isCompleted'] = false;
    }
  }

  // Quality Level filter
  const ql = params.qualityLevel || (params as any).quality;
  if (ql && ql !== 'All') {
    query['scores.qualityLevel'] = ql;
  }

  // Classification filter (Hot/Warm/Cold)
  if (params.classification && params.classification !== 'All') {
    query['scores.classification'] = params.classification;
  }

  // Source filter
  if (params.source && params.source !== 'All') {
    query.source = params.source;
  }

  // Score range
  if (params.minScore !== undefined || params.maxScore !== undefined) {
    const scoreRange: Record<string, number> = {};
    if (params.minScore !== undefined) scoreRange.$gte = Number(params.minScore);
    if (params.maxScore !== undefined) scoreRange.$lte = Number(params.maxScore);
    query['scores.lifetimeScore'] = scoreRange;
  }

  // Sort
  const sort: Record<string, 1 | -1> = {};
  const sortField = params.sortBy || 'createdAt';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;

  if (sortField === 'score' || sortField === 'lifetimeScore') {
    sort['scores.lifetimeScore'] = sortDirection;
  } else if (sortField === 'company' || sortField === 'companyName') {
    sort.companyName = sortDirection;
  } else if (sortField === 'name') {
    sort['contactPerson.name'] = sortDirection;
  } else if (sortField === 'modified' || sortField === 'updatedAt') {
    sort.updatedAt = sortDirection;
  } else if (sortField === 'status' || sortField === 'leadStage') {
    sort.status = sortDirection;
  } else if (sortField === 'quality' || sortField === 'qualityScore') {
    sort['scores.qualityScore'] = sortDirection;
  } else {
    sort[sortField] = sortDirection;
  }

  const [docs, totalCount] = await Promise.all([
    LeadModel.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .populate('assignedTo', 'fullName designation workEmail workPhone avatarUrl')
      .lean()
      .exec(),
    LeadModel.countDocuments(query).exec(),
  ]);

  return {
    items: docs,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit) || 1,
    },
  };
}

export async function getLeadKpiMetrics(actor: AuthActorContext): Promise<{
  totalLeads: number;
  newToday: number;
  followUpsDue: number;
  hotLeads: number;
  wonThisMonth: number;
  overdue: number;
  stageCounts: {
    new: number;
    followUp: number;
    negotiation: number;
    won: number;
    lost: number;
    overdue: number;
  };
  trends: {
    totalLeadsTrend: string;
    newTodayTrend: string;
    followUpsDueTrend: string;
    hotLeadsTrend: string;
    wonThisMonthTrend: string;
    overdueTrend: string;
  };
}> {
  const baseQuery: Record<string, unknown> = { isDeleted: false };
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    baseQuery.assignedTo = new Types.ObjectId(actor.employeeId);
  }

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [
    totalLeads,
    newToday,
    followUpsDue,
    hotLeads,
    wonThisMonth,
    overdue,
    newCount,
    followUpCount,
    negotiationCount,
    wonCount,
    lostCount,
  ] = await Promise.all([
    LeadModel.countDocuments(baseQuery).exec(),
    LeadModel.countDocuments({ ...baseQuery, createdAt: { $gte: startOfDay } }).exec(),
    LeadModel.countDocuments({
      ...baseQuery,
      'nextFollowUp.scheduledAt': { $gte: startOfDay, $lte: endOfDay },
      'nextFollowUp.isCompleted': false,
    }).exec(),
    LeadModel.countDocuments({
      ...baseQuery,
      $or: [{ 'scores.classification': 'Hot' }, { 'scores.qualityLevel': 'Hot' }],
    }).exec(),
    LeadModel.countDocuments({
      ...baseQuery,
      status: 'Won',
      updatedAt: { $gte: startOfMonth },
    }).exec(),
    LeadModel.countDocuments({
      ...baseQuery,
      'nextFollowUp.scheduledAt': { $lt: now },
      'nextFollowUp.isCompleted': false,
    }).exec(),
    LeadModel.countDocuments({ ...baseQuery, status: 'New' }).exec(),
    LeadModel.countDocuments({ ...baseQuery, status: 'Follow-up' }).exec(),
    LeadModel.countDocuments({ ...baseQuery, status: 'Negotiation' }).exec(),
    LeadModel.countDocuments({ ...baseQuery, status: 'Won' }).exec(),
    LeadModel.countDocuments({ ...baseQuery, status: 'Lost' }).exec(),
  ]);

  return {
    totalLeads,
    newToday,
    followUpsDue,
    hotLeads,
    wonThisMonth,
    overdue,
    stageCounts: {
      new: newCount,
      followUp: followUpCount,
      negotiation: negotiationCount,
      won: wonCount,
      lost: lostCount,
      overdue,
    },
    trends: {
      totalLeadsTrend: '+12% vs last month',
      newTodayTrend: '+18% vs yesterday',
      followUpsDueTrend: '+6% vs yesterday',
      hotLeadsTrend: '+20% vs last month',
      wonThisMonthTrend: '+28% vs last month',
      overdueTrend: '-14% vs last week',
    },
  };
}

export async function getLeadById(
  id: string,
  actor: AuthActorContext
): Promise<{ lead: any; activities: ILeadActivity[] }> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid lead ID format');
  }

  const lead = await LeadModel.findOne({ _id: id, isDeleted: false })
    .populate('assignedTo', 'fullName designation workEmail workPhone avatarUrl')
    .populate('relatedPeople.employeeId', 'fullName designation avatarUrl')
    .lean()
    .exec();

  if (!lead) {
    throw new NotFoundError(`Lead with ID ${id} was not found.`);
  }

  // Check employee access
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    const ownerId = (lead.assignedTo as any)?._id?.toString() || lead.assignedTo?.toString();
    if (ownerId !== actor.employeeId) {
      throw new PermissionDeniedError('You are not authorized to view this lead record.');
    }
  }

  const activities = await LeadActivityModel.find({ leadId: lead._id })
    .sort({ createdAt: -1 })
    .lean<ILeadActivity[]>()
    .exec();

  return { lead, activities };
}

export async function createLead(
  input: {
    companyName?: string;
    company?: string;
    contactName?: string;
    contactPerson?: {
      name?: string;
      email?: string;
      phone?: string;
      designation?: string;
    };
    email?: string;
    phone?: string;
    designation?: string;
    website?: string;
    location?: string;
    source?: string;
    priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
    status?: string;
    serviceInterest?: string;
    budgetRupeesMin?: number;
    budgetRupeesMax?: number;
    budget?: {
      minPaise?: number;
      maxPaise?: number;
      currency?: string;
    };
    teamSize?: string;
    requirements?: string[];
    assignedEmployeeId?: string;
    originatingProspectId?: string;
    nextFollowUpDate?: string;
    nextFollowUpNote?: string;
  },
  actor: AuthActorContext
): Promise<ILead> {
  const config = await getOrCreateLeadScoringConfig();

  // Generate lead code
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  const leadCode = `LEAD-${new Date().getFullYear()}-${randomSuffix}`;

  const resolvedCompanyName = (input.companyName || input.company || 'Unnamed Company').trim();
  const resolvedContactName = (
    input.contactName ||
    input.contactPerson?.name ||
    'Contact Person'
  ).trim();
  const resolvedEmail = (input.email || input.contactPerson?.email)?.trim()?.toLowerCase();
  const resolvedPhone = (input.phone || input.contactPerson?.phone)?.trim();
  const resolvedDesignation = (input.designation || input.contactPerson?.designation)?.trim();

  const minPaise =
    typeof input.budget?.minPaise === 'number'
      ? input.budget.minPaise
      : (Number(input.budgetRupeesMin) || 0) * 100;

  const maxPaise =
    typeof input.budget?.maxPaise === 'number'
      ? input.budget.maxPaise
      : (Number(input.budgetRupeesMax) || 0) * 100;

  const initialLeadData: Partial<ILead> = {
    leadCode,
    originatingProspectId:
      input.originatingProspectId && Types.ObjectId.isValid(input.originatingProspectId)
        ? new Types.ObjectId(input.originatingProspectId)
        : null,
    companyName: resolvedCompanyName,
    contactPerson: {
      name: resolvedContactName,
      email: resolvedEmail,
      phone: resolvedPhone,
      designation: resolvedDesignation,
    },
    website: input.website?.trim(),
    location: input.location?.trim() || 'Bengaluru, India',
    source: input.source?.trim() || 'Website',
    priority: input.priority || 'Medium',
    status: (input.status as any) || 'New',
    serviceInterest: input.serviceInterest?.trim() || 'CRM Implementation',
    budget: {
      minPaise,
      maxPaise,
      currency: input.budget?.currency || 'INR',
    },
    teamSize: input.teamSize || '101 – 250',
    requirements: input.requirements || [],
    assignedTo:
      input.assignedEmployeeId && Types.ObjectId.isValid(input.assignedEmployeeId)
        ? new Types.ObjectId(input.assignedEmployeeId)
        : actor.employeeId
          ? new Types.ObjectId(actor.employeeId)
          : null,
  };

  if (input.nextFollowUpDate) {
    const fDate = new Date(input.nextFollowUpDate);
    initialLeadData.nextFollowUpAt = fDate;
    initialLeadData.nextFollowUp = {
      scheduledAt: fDate,
      note: input.nextFollowUpNote || 'Follow-up discussion',
      isCompleted: false,
    };
  }

  // Calculate initial scores
  const { scores, scoreBreakdown } = computeLeadScoresFromData(initialLeadData, [], config);
  initialLeadData.scores = scores;
  initialLeadData.scoreBreakdown = scoreBreakdown;

  // Resolve assigned employee details for relatedPeople
  if (initialLeadData.assignedTo) {
    const emp = await EmployeeModel.findById(initialLeadData.assignedTo).lean();
    if (emp) {
      initialLeadData.relatedPeople = [
        {
          employeeId: emp._id,
          name: emp.fullName,
          designation: emp.designation,
          avatarUrl: emp.avatarUrl,
          roleTag: 'Owner',
        },
      ];
    }
  }

  const created = await LeadModel.create(initialLeadData);

  // Log creation activity
  await LeadActivityModel.create({
    leadId: created._id,
    activityType: 'Lead Created',
    summary: `Lead created from ${created.source}`,
    detailedNotes: `Initial lead capture for ${created.companyName}`,
    authorEmployeeId: actor.employeeId
      ? new Types.ObjectId(actor.employeeId)
      : (created.assignedTo as any),
    authorName: actor.fullName,
    newStatus: created.status,
    scoreImpact: 10,
  });

  // Re-score with the creation activity
  await recalculateLeadScores(created._id);

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'leads',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'leads',
    targetId: created._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      leadCode: { next: created.leadCode },
      companyName: { next: created.companyName },
    },
  });

  return created.toObject();
}

export async function updateLead(
  id: string,
  input: Partial<{
    companyName: string;
    contactPerson: {
      name: string;
      email?: string;
      phone?: string;
      designation?: string;
      alternatePhone?: string;
    };
    contactName?: string;
    name?: string;
    email?: string;
    phone?: string;
    designation?: string;
    website?: string;
    location?: string;
    serviceInterest?: string;
    source?: string;
    priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
    status?: string;
    budgetRupeesMin?: number;
    budgetRupeesMax?: number;
    budget?: {
      minPaise?: number;
      maxPaise?: number;
      currency?: string;
    };
    teamSize?: string;
    requirements?: string[];
  }>,
  actor: AuthActorContext
): Promise<ILead> {
  const lead = await LeadModel.findById(id);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  if (input.companyName !== undefined) lead.companyName = input.companyName;
  if (
    input.contactPerson ||
    input.name ||
    input.contactName ||
    input.email ||
    input.phone ||
    input.designation
  ) {
    lead.contactPerson = {
      ...lead.contactPerson,
      ...(input.contactPerson || {}),
      name: input.contactPerson?.name ?? input.name ?? input.contactName ?? lead.contactPerson.name,
      designation: input.contactPerson?.designation ?? input.designation ?? lead.contactPerson.designation,
      email: input.contactPerson?.email ?? input.email ?? lead.contactPerson.email,
      phone: input.contactPerson?.phone ?? input.phone ?? lead.contactPerson.phone,
    };
  }
  if (input.website !== undefined) lead.website = input.website;
  if (input.location !== undefined) lead.location = input.location;
  if (input.serviceInterest !== undefined) lead.serviceInterest = input.serviceInterest;
  if (input.source !== undefined) lead.source = input.source;
  if (input.priority !== undefined) lead.priority = input.priority;
  if (input.status !== undefined) lead.status = input.status as any;
  if (input.teamSize !== undefined) lead.teamSize = input.teamSize;
  if (input.requirements !== undefined) lead.requirements = input.requirements;

  if (input.budgetRupeesMin !== undefined || input.budgetRupeesMax !== undefined) {
    lead.budget = {
      minPaise: (input.budgetRupeesMin ?? 0) * 100,
      maxPaise: (input.budgetRupeesMax ?? 0) * 100,
      currency: 'INR',
    };
  } else if (input.budget !== undefined) {
    lead.budget = {
      minPaise: input.budget.minPaise ?? lead.budget?.minPaise ?? 0,
      maxPaise: input.budget.maxPaise ?? lead.budget?.maxPaise ?? 0,
      currency: input.budget.currency || lead.budget?.currency || 'INR',
    };
  }

  await lead.save();
  await recalculateLeadScores(lead._id);

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'leads',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'leads',
    targetId: lead._id.toString(),
    outcome: 'SUCCESS',
  });

  return lead.toObject();
}

export async function updateLeadStage(
  id: string,
  newStage: string,
  actor: AuthActorContext
): Promise<ILead> {
  const lead = await LeadModel.findById(id);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  const previousStatus = lead.status;
  lead.status = newStage as any;
  await lead.save();

  // Log status change activity
  await LeadActivityModel.create({
    leadId: lead._id,
    activityType: 'Status Change',
    summary: `Stage updated from ${previousStatus} to ${newStage}`,
    authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : (lead.assignedTo as any),
    authorName: actor.fullName,
    previousStatus,
    newStatus: newStage,
    scoreImpact: 5,
  });

  await recalculateLeadScores(lead._id);

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'leads',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'leads',
    targetId: lead._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      status: { previous: previousStatus, next: newStage },
    },
  });

  return lead.toObject();
}

export async function assignLead(
  id: string,
  employeeId: string,
  actor: AuthActorContext
): Promise<ILead> {
  const [lead, employee] = await Promise.all([
    LeadModel.findById(id),
    EmployeeModel.findById(employeeId),
  ]);

  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead not found');
  }
  if (!employee || employee.isDeleted) {
    throw new NotFoundError('Target employee not found');
  }

  const prevAssigneeId = lead.assignedTo?.toString();
  lead.assignedTo = employee._id;

  // Update or replace owner in relatedPeople
  const otherPeople = (lead.relatedPeople || []).filter((p: any) => p.roleTag !== 'Owner');
  lead.relatedPeople = [
    {
      employeeId: employee._id,
      name: employee.fullName,
      designation: employee.designation,
      avatarUrl: employee.avatarUrl,
      roleTag: 'Owner',
    },
    ...otherPeople,
  ];

  await lead.save();

  // Activity
  await LeadActivityModel.create({
    leadId: lead._id,
    activityType: 'Lead Reassigned',
    summary: `Lead assigned to ${employee.fullName}`,
    authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : employee._id,
    authorName: actor.fullName,
    scoreImpact: 0,
  });

  // Outbox notification
  await createOutboxEvent({
    eventType: 'LEAD_ASSIGNED',
    aggregateType: 'Lead',
    aggregateId: lead._id.toString(),
    payload: {
      leadCode: lead.leadCode,
      companyName: lead.companyName,
      assignedEmployeeId: employee._id.toString(),
      assignedEmployeeName: employee.fullName,
      assignedEmployeeEmail: employee.workEmail,
    },
  });

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'leads',
    action: 'ROLE_ASSIGNED',
    targetResource: 'leads',
    targetId: lead._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      assignedTo: { previous: prevAssigneeId, next: employee._id.toString() },
    },
  });

  return lead.toObject();
}

export async function logLeadActivity(
  leadId: string,
  input: {
    activityType?: string;
    type?: string;
    summary?: string;
    detailedNotes?: string;
    notes?: string;
    outcome?: string;
    channel?: string;
    direction?: string;
  },
  actor: AuthActorContext
): Promise<ILeadActivity> {
  const lead = await LeadModel.findById(leadId);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  const resolvedActivityType = (input.activityType || input.type || 'Call completed').trim();
  const resolvedSummary = (
    input.summary ||
    input.detailedNotes ||
    input.notes ||
    resolvedActivityType
  ).trim();
  const resolvedNotes = (input.detailedNotes || input.notes || resolvedSummary).trim();

  const activity = await LeadActivityModel.create({
    leadId: lead._id,
    activityType: resolvedActivityType,
    summary: resolvedSummary,
    detailedNotes: resolvedNotes,
    outcome: input.outcome || 'Connected',
    channel: input.channel || 'Phone',
    direction: input.direction || 'Outbound',
    authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : (lead.assignedTo as any),
    authorName: actor.fullName,
  });

  // Recalculate lead scores with new activity!
  await recalculateLeadScores(lead._id);

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'leads',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'lead_activities',
    targetId: activity._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      activityType: { next: input.activityType },
      summary: { next: input.summary },
    },
  });

  return activity.toObject();
}

export async function addLeadNote(
  leadId: string,
  text: string,
  actor: AuthActorContext
): Promise<ILeadNote> {
  const lead = await LeadModel.findById(leadId);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  const note: ILeadNote = {
    noteId: randomUUID(),
    authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    authorName: actor.fullName,
    text: text.trim(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  lead.notes.unshift(note);
  await lead.save();

  // Also log activity
  await LeadActivityModel.create({
    leadId: lead._id,
    activityType: 'Note added',
    summary: text.length > 80 ? `${text.slice(0, 80)}...` : text,
    detailedNotes: text,
    authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : (lead.assignedTo as any),
    authorName: actor.fullName,
    scoreImpact: 3,
  });

  await recalculateLeadScores(lead._id);

  return note;
}

export async function createLeadTask(
  leadId: string,
  input: {
    title: string;
    dueDate?: string;
    priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
    assignedEmployeeId?: string;
  },
  actor: AuthActorContext
): Promise<ILeadTask> {
  const lead = await LeadModel.findById(leadId);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  let assignedEmployeeName = actor.fullName;
  let assignedEmployeeId = actor.employeeId ? new Types.ObjectId(actor.employeeId) : null;

  if (input.assignedEmployeeId && Types.ObjectId.isValid(input.assignedEmployeeId)) {
    const emp = await EmployeeModel.findById(input.assignedEmployeeId).lean();
    if (emp) {
      assignedEmployeeName = emp.fullName;
      assignedEmployeeId = emp._id;
    }
  }

  const task: ILeadTask = {
    taskId: randomUUID(),
    title: input.title.trim(),
    dueDate: input.dueDate,
    status: 'Open',
    priority: input.priority || 'Medium',
    assignedEmployeeId,
    assignedEmployeeName,
    completedAt: null,
  };

  lead.openTasks.push(task);
  await lead.save();

  return task;
}

export async function updateLeadTask(
  leadId: string,
  taskId: string,
  input: Partial<{
    title: string;
    dueDate: string;
    status: 'Open' | 'In Progress' | 'Completed';
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  }>
): Promise<ILeadTask> {
  const lead = await LeadModel.findById(leadId);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  const task = lead.openTasks.find((t: any) => t.taskId === taskId);
  if (!task) {
    throw new NotFoundError(`Task ${taskId} not found on this lead`);
  }

  if (input.title !== undefined) task.title = input.title;
  if (input.dueDate !== undefined) task.dueDate = input.dueDate;
  if (input.status !== undefined) {
    task.status = input.status;
    if (input.status === 'Completed') {
      task.completedAt = new Date();
    } else {
      task.completedAt = null;
    }
  }
  if (input.priority !== undefined) task.priority = input.priority;

  await lead.save();
  return task;
}

export async function updateLeadFollowUp(
  leadId: string,
  input: {
    scheduledAt?: string;
    note?: string;
    isCompleted?: boolean;
  },
  actor: AuthActorContext
): Promise<ILead> {
  const lead = await LeadModel.findById(leadId);
  if (!lead || lead.isDeleted) {
    throw new NotFoundError('Lead record not found');
  }

  const isCompleted = input.isCompleted === true;
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : lead.nextFollowUp?.scheduledAt;

  lead.nextFollowUp = {
    scheduledAt,
    note: input.note !== undefined ? input.note : lead.nextFollowUp?.note,
    isCompleted,
    completedAt: isCompleted ? new Date() : null,
  };
  lead.nextFollowUpAt = isCompleted ? null : scheduledAt;

  await lead.save();

  if (isCompleted) {
    await LeadActivityModel.create({
      leadId: lead._id,
      activityType: 'Call completed',
      summary: `Follow-up completed: ${lead.nextFollowUp.note || 'Commercial discussion'}`,
      authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : (lead.assignedTo as any),
      authorName: actor.fullName,
      scoreImpact: 8,
    });
    await recalculateLeadScores(lead._id);
  }

  return lead.toObject();
}

export async function convertLeadToDeal(
  leadId: string,
  input: {
    title?: string;
    expectedValueRupees?: number;
    stage?: 'Qualification' | 'Discovery' | 'Proposal' | 'Negotiation' | 'Won';
    probability?: number;
    expectedCloseDate?: string;
  },
  actor: AuthActorContext
): Promise<{ lead: ILead; deal: any }> {
  return withDatabaseTransaction(async (session) => {
    const lead = await LeadModel.findById(leadId).session(session);
    if (!lead || lead.isDeleted) {
      throw new NotFoundError('Lead record not found');
    }

    if (lead.convertedDealId) {
      const existingDeal = await DealModel.findById(lead.convertedDealId).session(session);
      if (existingDeal) {
        return { lead: lead.toObject(), deal: existingDeal.toObject() };
      }
    }

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const dealCode = `DEAL-${new Date().getFullYear()}-${randomSuffix}`;
    const expectedValuePaise = (input.expectedValueRupees || 1800000) * 100;

    const [deal] = await DealModel.create(
      [
        {
          dealCode,
          title: input.title || `${lead.companyName} CRM Implementation`,
          leadId: lead._id,
          ownerId: lead.assignedTo || new Types.ObjectId(actor.employeeId),
          stage: input.stage || 'Negotiation',
          priority: lead.priority || 'High',
          currency: 'INR',
          expectedValuePaise,
          probability: input.probability ?? 76,
          expectedCloseDate: input.expectedCloseDate || '2025-02-28',
        },
      ],
      { session }
    );

    lead.status = 'Won';
    lead.convertedDealId = deal._id;
    lead.pipeline = {
      stage: deal.stage,
      probability: deal.probability,
      expectedValuePaise: deal.expectedValuePaise,
      expectedCloseDate: deal.expectedCloseDate,
    };
    await lead.save({ session });

    // Activity
    await LeadActivityModel.create(
      [
        {
          leadId: lead._id,
          activityType: 'Lead Converted to Deal',
          summary: `Lead converted to Deal ${deal.dealCode} (${deal.title})`,
          authorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : lead.assignedTo,
          authorName: actor.fullName,
          newStatus: 'Won',
          scoreImpact: 20,
        },
      ],
      { session }
    );

    // Outbox event
    await createOutboxEvent(
      {
        eventType: 'LEAD_CONVERTED_TO_DEAL',
        aggregateType: 'Lead',
        aggregateId: lead._id.toString(),
        payload: {
          leadId: lead._id.toString(),
          leadCode: lead.leadCode,
          dealId: deal._id.toString(),
          dealCode: deal.dealCode,
          expectedValuePaise: deal.expectedValuePaise,
        },
      },
      session
    );

    // Audit
    await recordAuditEvent({
      actorUserId: actor.userId,
      actorEmployeeId: actor.employeeId,
      actorName: actor.fullName,
      primaryRole: actor.role,
      requestId: actor.requestId || randomUUID(),
      module: 'leads',
      action: 'BUSINESS_RECORD_CREATED',
      targetResource: 'deals',
      targetId: deal._id.toString(),
      outcome: 'SUCCESS',
      metadata: {
        dealCode: { next: deal.dealCode },
        leadCode: { next: lead.leadCode },
      },
    });

    return { lead: lead.toObject(), deal: deal.toObject() };
  });
}

export async function exportLeadsToCsv(
  params: QueryLeadsParams,
  actor: AuthActorContext
): Promise<string> {
  const result = await queryLeads({ ...params, limit: 1000 }, actor);
  const leads = result.items;

  const headers = [
    'Lead Code',
    'Company Name',
    'Contact Name',
    'Designation',
    'Email',
    'Phone',
    'Lead Score',
    'Stage',
    'Quality',
    'Owner',
    'Source',
    'Next Follow-up',
    'Created Date',
  ];

  const rows = leads.map((l) => [
    `"${l.leadCode}"`,
    `"${l.companyName.replace(/"/g, '""')}"`,
    `"${l.contactPerson?.name || ''}"`,
    `"${l.contactPerson?.designation || ''}"`,
    `"${l.contactPerson?.email || ''}"`,
    `"${l.contactPerson?.phone || ''}"`,
    l.scores?.lifetimeScore ?? 0,
    `"${l.status}"`,
    `"${l.scores?.qualityLevel || 'Medium'}"`,
    `"${(l.assignedTo as any)?.fullName || 'Unassigned'}"`,
    `"${l.source || ''}"`,
    `"${l.nextFollowUp?.scheduledAt ? new Date(l.nextFollowUp.scheduledAt).toISOString() : ''}"`,
    `"${new Date(l.createdAt).toISOString()}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

export async function bulkUpdateLeadStage(
  leadIds: string[],
  newStage: string,
  actor: AuthActorContext
): Promise<{ updatedCount: number }> {
  let updatedCount = 0;
  for (const id of leadIds) {
    try {
      await updateLeadStage(id, newStage, actor);
      updatedCount++;
    } catch {
      // Continue next lead
    }
  }
  return { updatedCount };
}

export async function bulkAssignLeads(
  leadIds: string[],
  employeeId: string,
  actor: AuthActorContext
): Promise<{ updatedCount: number }> {
  let updatedCount = 0;
  for (const id of leadIds) {
    try {
      await assignLead(id, employeeId, actor);
      updatedCount++;
    } catch {
      // Continue next lead
    }
  }
  return { updatedCount };
}

export async function bulkImportLeads(
  leadsData: any[],
  actor: AuthActorContext
): Promise<{ importedCount: number }> {
  let importedCount = 0;
  for (const item of leadsData) {
    try {
      await createLead(
        {
          companyName: item.companyName || 'Unknown Company',
          contactName: item.contactName || item.contactPerson?.name || 'Contact Person',
          email: item.email || item.contactPerson?.email,
          phone: item.phone || item.contactPerson?.phone,
          designation: item.designation || item.contactPerson?.designation,
          source: item.source || 'Import',
          priority: item.priority || 'Medium',
          status: item.status || 'New',
          serviceInterest: item.serviceInterest || 'CRM Implementation',
          location: item.location || 'India',
        },
        actor
      );
      importedCount++;
    } catch (err) {
      console.error('Failed to import lead row:', err);
    }
  }
  return { importedCount };
}
