import { Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import {
  DealModel,
  IDeal,
  DealActivityModel,
  LeadModel,
  ClientModel,
  EmployeeModel,
  ProjectModel,
} from '../../models/index.js';
import {
  NotFoundError,
  ValidationError,
  PermissionDeniedError,
  ConflictError,
  DuplicateResourceError,
  InvalidStateTransitionError,
} from '../../errors/AppError.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { logger } from '../../utils/logger.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { AuthActorContext } from '../leads/lead.service.js';

export const OPPORTUNITY_TYPES = [
  'All Opportunities',
  'Website Development',
  'Mobile Application',
  'CRM Implementation',
  'IT Consulting',
  'Digital Marketing',
  'Other Services',
] as const;

export const PIPELINE_STAGES = [
  'Qualification',
  'Discovery',
  'Proposal Sent',
  'Negotiation',
  'Closed Won',
  'Closed Lost',
] as const;

export const DEFAULT_STAGE_PROBABILITY: Record<string, number> = {
  Qualification: 20,
  Discovery: 40,
  'Proposal Sent': 60,
  Proposal: 60,
  Negotiation: 75,
  'Closed Won': 100,
  Won: 100,
  'Closed Lost': 0,
  Lost: 0,
};

export interface QueryDealsParams {
  page?: number;
  limit?: number;
  search?: string;
  opportunityType?: string;
  savedFilter?: 'all' | 'my' | 'open' | 'closing_month' | 'high_value';
  stage?: string;
  ownerId?: string;
  status?: 'Open' | 'Won' | 'Lost' | 'All';
  closingDateRange?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

function normalizeStageForStorage(stage: string): IDeal['stage'] {
  const s = stage.trim().toLowerCase();
  if (s === 'proposal' || s === 'proposal sent') return 'Proposal Sent';
  if (s === 'won' || s === 'closed won') return 'Closed Won';
  if (s === 'lost' || s === 'closed lost') return 'Closed Lost';
  if (s === 'discovery') return 'Discovery';
  if (s === 'negotiation') return 'Negotiation';
  return 'Qualification';
}

function normalizeStageForDisplay(stage: string): string {
  if (stage === 'Proposal') return 'Proposal Sent';
  if (stage === 'Won') return 'Closed Won';
  if (stage === 'Lost') return 'Closed Lost';
  return stage;
}

function calculateWeightedValue(valuePaise: number, probability: number): number {
  return Math.round(valuePaise * (probability / 100));
}

/**
 * 1. Query Opportunities with server-side filters, search, types, and pagination
 */
export async function queryDeals(
  params: QueryDealsParams,
  actor: AuthActorContext
): Promise<{
  deals: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 10));
  const skip = (page - 1) * limit;

  const query: any = { isDeleted: false };

  // RBAC scoping: regular employees see assigned deals if restricted
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    // If strict scoping is enabled, allow seeing only assigned deals
    // By default for Sales Pipeline, check if user has team or individual view
  }

  // 1. Text Search across Title, Company, Deal Code, Owner, Contact
  if (params.search?.trim()) {
    const q = params.search.trim();
    const regex = new RegExp(q, 'i');
    query.$or = [
      { title: regex },
      { dealCode: regex },
      { companyName: regex },
      { ownerName: regex },
      { 'contactPerson.name': regex },
      { serviceType: regex },
    ];
  }

  // 2. Opportunity Type filter
  if (params.opportunityType && params.opportunityType !== 'All Opportunities') {
    const typeRegex = new RegExp(`^${params.opportunityType.replace(/s$/, '')}`, 'i');
    query.serviceType = { $regex: typeRegex };
  }

  // 3. Saved Filter quick presets
  if (params.savedFilter) {
    if (params.savedFilter === 'my' && actor.employeeId) {
      query.ownerId = new Types.ObjectId(actor.employeeId);
    } else if (params.savedFilter === 'open') {
      query.status = 'Open';
    } else if (params.savedFilter === 'closing_month') {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      query.expectedCloseDate = { $regex: new RegExp(`^${year}-${month}`) };
    } else if (params.savedFilter === 'high_value') {
      query.expectedValuePaise = { $gte: 50000000 }; // >= ₹5,00,000
    }
  }

  // 4. Stage filter
  if (params.stage && params.stage !== 'All' && params.stage !== 'All Stages') {
    const norm = normalizeStageForStorage(params.stage);
    query.$or = [
      { stage: norm },
      { stage: params.stage },
    ];
  }

  // 5. Owner filter
  if (params.ownerId && params.ownerId !== 'All' && params.ownerId !== 'All Owners') {
    if (Types.ObjectId.isValid(params.ownerId)) {
      query.ownerId = new Types.ObjectId(params.ownerId);
    } else {
      query.ownerName = new RegExp(`^${params.ownerId}$`, 'i');
    }
  }

  // 6. Status filter
  if (params.status && params.status !== 'All') {
    query.status = params.status;
  }

  // Sorting
  const sortField = params.sortBy || 'createdAt';
  const sortDirection = params.sortOrder === 'asc' ? 1 : -1;
  const sort: any = { [sortField]: sortDirection };

  const [rawDeals, total] = await Promise.all([
    DealModel.find(query)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    DealModel.countDocuments(query),
  ]);

  const deals = rawDeals.map((d: any) => ({
    ...d,
    stage: normalizeStageForDisplay(d.stage),
    dealValueRupees: Math.round((d.expectedValuePaise || 0) / 100),
    weightedValueRupees: Math.round((d.weightedValuePaise || 0) / 100),
  }));

  return {
    deals,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

/**
 * 2. Get Deal by ID
 */
export async function getDealById(id: string, actor: AuthActorContext): Promise<any> {
  const query: any = { isDeleted: false };
  if (Types.ObjectId.isValid(id)) {
    query._id = new Types.ObjectId(id);
  } else {
    query.dealCode = id.trim().toUpperCase();
  }

  const deal: any = await DealModel.findOne(query).lean();
  if (!deal) {
    throw new NotFoundError('Opportunity record not found');
  }

  // Fetch activities from DealActivityModel
  const activities = await DealActivityModel.find({ dealId: deal._id })
    .sort({ createdAt: -1 })
    .lean();

  const sourceLead: any = deal.leadId
    ? await LeadModel.findOne({ _id: deal.leadId, isDeleted: false }).lean()
    : null;

  const linkedId = deal.clientId || deal.convertedClientId;
  const linkedClient = linkedId
    ? await ClientModel.findOne({ _id: linkedId, isDeleted: false })
        .select('clientCode companyName status accountOwnerName contacts location industry website')
        .lean()
    : null;

  const linkedProject = await ProjectModel.findOne({
    originatingDealId: deal._id,
    isDeleted: false,
  })
    .select('projectCode title status clientName')
    .lean();

  const handoffPrefill = {
    companyName: deal.companyName || sourceLead?.companyName || '',
    contactName: deal.contactPerson?.name || sourceLead?.contactPerson?.name || '',
    email: deal.contactPerson?.email || sourceLead?.contactPerson?.email || '',
    phone: deal.contactPerson?.phone || sourceLead?.contactPerson?.phone || '',
    alternatePhone: sourceLead?.contactPerson?.alternatePhone || '',
    website: sourceLead?.website || '',
    industry: '',
    location: sourceLead?.location || '',
    leadSource: sourceLead?.source || deal.source || '',
    accountOwnerName: deal.ownerName || '',
    linkedOpportunityId: deal.dealCode,
    leadId: deal.leadId ? String(deal.leadId) : null,
    leadCode: sourceLead?.leadCode || null,
  };

  return {
    ...deal,
    stage: normalizeStageForDisplay(deal.stage),
    dealValueRupees: Math.round((deal.expectedValuePaise || 0) / 100),
    weightedValueRupees: Math.round((deal.weightedValuePaise || 0) / 100),
    activities,
    linkedClient,
    linkedProject,
    handoffPrefill,
    sourceLead: sourceLead
      ? {
          _id: sourceLead._id,
          leadCode: sourceLead.leadCode,
          companyName: sourceLead.companyName,
          source: sourceLead.source,
        }
      : null,
  };
}

/**
 * 3. Create a new Opportunity / Deal
 */
export async function createDeal(
  input: {
    title: string;
    companyName?: string;
    contactPerson?: {
      name?: string;
      email?: string;
      phone?: string;
      designation?: string;
    };
    serviceType?: string;
    pipeline?: string;
    dealValueRupees: number;
    stage?: string;
    probability?: number;
    expectedCloseDate?: string;
    ownerId?: string;
    ownerName?: string;
    priority?: 'Urgent' | 'High' | 'Medium' | 'Low';
    description?: string;
    requirements?: string;
    leadId?: string;
    clientId?: string;
  },
  actor: AuthActorContext
): Promise<any> {
  if (!input.title || !input.title.trim()) {
    throw new ValidationError('Opportunity title is required');
  }

  const valRupees = Math.max(0, Number(input.dealValueRupees || 0));
  const expectedValuePaise = Math.round(valRupees * 100);

  const stage = normalizeStageForStorage(input.stage || 'Qualification');
  const probability = input.probability ?? (DEFAULT_STAGE_PROBABILITY[stage] ?? 20);
  const weightedValuePaise = calculateWeightedValue(expectedValuePaise, probability);

  // Generate sequential code: DEAL-2026-XXXX
  const count = await DealModel.countDocuments();
  const dealCode = `DEAL-2026-${String(count + 1).padStart(4, '0')}`;

  // Resolve Owner
  let resolvedOwnerId: Types.ObjectId = new Types.ObjectId();
  let resolvedOwnerName = input.ownerName || actor.fullName || 'Deepansh Tyagi';

  if (input.ownerId && Types.ObjectId.isValid(input.ownerId)) {
    resolvedOwnerId = new Types.ObjectId(input.ownerId);
    const emp = await EmployeeModel.findById(resolvedOwnerId).lean();
    if (emp) resolvedOwnerName = emp.fullName;
  } else if (actor.employeeId) {
    resolvedOwnerId = new Types.ObjectId(actor.employeeId);
    resolvedOwnerName = actor.fullName;
  } else {
    const defaultEmp = await EmployeeModel.findOne({ employmentStatus: 'Active' }).lean();
    if (defaultEmp) {
      resolvedOwnerId = defaultEmp._id as Types.ObjectId;
      resolvedOwnerName = defaultEmp.fullName;
    }
  }

  const status: 'Open' | 'Won' | 'Lost' =
    stage === 'Closed Won' || stage === 'Won'
      ? 'Won'
      : stage === 'Closed Lost' || stage === 'Lost'
      ? 'Lost'
      : 'Open';

  const deal = new DealModel({
    dealCode,
    title: input.title.trim(),
    companyName: input.companyName?.trim() || `${input.title.trim()} Account`,
    contactPerson: input.contactPerson,
    serviceType: input.serviceType?.trim() || 'CRM / SaaS',
    pipeline: input.pipeline?.trim() || 'Enterprise Sales',
    leadId: input.leadId && Types.ObjectId.isValid(input.leadId) ? new Types.ObjectId(input.leadId) : null,
    clientId: input.clientId && Types.ObjectId.isValid(input.clientId) ? new Types.ObjectId(input.clientId) : null,
    ownerId: resolvedOwnerId,
    ownerName: resolvedOwnerName,
    stage,
    status,
    priority: input.priority || 'Medium',
    currency: 'INR',
    expectedValuePaise,
    probability,
    weightedValuePaise,
    expectedCloseDate: input.expectedCloseDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    description: input.description?.trim(),
    requirements: input.requirements?.trim(),
    tasks: [],
    notes: [],
    documents: [],
    stageHistory: [
      {
        fromStage: 'None',
        toStage: stage,
        changedByName: actor.fullName,
        changedById: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
        changedAt: new Date(),
        notes: 'Opportunity created in Sales Pipeline.',
      },
    ],
  });

  await deal.save();

  // Record initial activity
  await DealActivityModel.create({
    dealId: deal._id,
    actorEmployeeId: resolvedOwnerId,
    activityType: 'Stage Change',
    action: 'Opportunity Created',
    notes: `Initial stage set to ${stage} with expected value ₹${valRupees.toLocaleString('en-IN')}`,
  });

  // Create outbox event for deal assignment email
  try {
    await createOutboxEvent({
      eventType: 'deal.assigned',
      aggregateType: 'Deal',
      aggregateId: deal._id.toString(),
      actorId: actor.employeeId?.toString(),
      actorType: 'employee',
      payload: {
        dealId: deal._id.toString(),
        dealCode,
        title: deal.title,
        ownerId: resolvedOwnerId.toString(),
        ownerName: resolvedOwnerName,
        createdByName: actor.fullName,
        dealValueRupees: valRupees,
        stage,
        expectedCloseDate: input.expectedCloseDate,
      },
    });
  } catch (err) {
    logger.error({ err, dealId: deal._id }, 'Failed to create deal assignment outbox event');
  }

  // Audit event
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'deals',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'deals',
    targetId: deal._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      dealCode: { next: dealCode },
      title: { next: deal.title },
      valueRupees: { next: valRupees },
    },
  });

  return {
    ...deal.toObject(),
    stage: normalizeStageForDisplay(deal.stage),
    dealValueRupees: valRupees,
    weightedValueRupees: Math.round(weightedValuePaise / 100),
  };
}

/**
 * 4. Update Deal attributes
 */
export async function updateDeal(
  id: string,
  input: Partial<{
    title: string;
    companyName: string;
    serviceType: string;
    pipeline: string;
    dealValueRupees: number;
    probability: number;
    expectedCloseDate: string;
    ownerId: string;
    ownerName: string;
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
    description: string;
    requirements: string;
  }>,
  actor: AuthActorContext
): Promise<any> {
  const deal = await DealModel.findById(id);
  if (!deal || deal.isDeleted) {
    throw new NotFoundError('Opportunity record not found');
  }

  if (input.title !== undefined) deal.title = input.title.trim();
  if (input.companyName !== undefined) deal.companyName = input.companyName.trim();
  if (input.serviceType !== undefined) deal.serviceType = input.serviceType.trim();
  if (input.pipeline !== undefined) deal.pipeline = input.pipeline.trim();
  if (input.priority !== undefined) deal.priority = input.priority;
  if (input.description !== undefined) deal.description = input.description.trim();
  if (input.requirements !== undefined) deal.requirements = input.requirements.trim();
  if (input.expectedCloseDate !== undefined) deal.expectedCloseDate = input.expectedCloseDate;

  if (input.dealValueRupees !== undefined) {
    deal.expectedValuePaise = Math.round(Math.max(0, Number(input.dealValueRupees)) * 100);
  }
  if (input.probability !== undefined) {
    deal.probability = Math.min(100, Math.max(0, Number(input.probability)));
  }

  deal.weightedValuePaise = calculateWeightedValue(deal.expectedValuePaise, deal.probability);

  if (input.ownerId && Types.ObjectId.isValid(input.ownerId)) {
    deal.ownerId = new Types.ObjectId(input.ownerId);
    if (input.ownerName) deal.ownerName = input.ownerName;
    else {
      const emp = await EmployeeModel.findById(deal.ownerId).lean();
      if (emp) deal.ownerName = emp.fullName;
    }
  }

  await deal.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'deals',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'deals',
    targetId: deal._id.toString(),
    outcome: 'SUCCESS',
  });

  return {
    ...deal.toObject(),
    stage: normalizeStageForDisplay(deal.stage),
    dealValueRupees: Math.round(deal.expectedValuePaise / 100),
    weightedValueRupees: Math.round(deal.weightedValuePaise / 100),
  };
}

/**
 * 5. Change Deal Stage (Kanban Drag-and-Drop & Modal)
 */
export async function changeDealStage(
  id: string,
  newStageRaw: string,
  notes?: string,
  actor?: AuthActorContext
): Promise<any> {
  const deal = await DealModel.findById(id);
  if (!deal || deal.isDeleted) {
    throw new NotFoundError('Opportunity record not found');
  }

  const prevStage = deal.stage;
  const targetStage = normalizeStageForStorage(newStageRaw);

  deal.stage = targetStage;

  if (targetStage === 'Closed Won' || targetStage === 'Won') {
    deal.status = 'Won';
    deal.wonAt = new Date();
    deal.actualCloseDate = new Date();
    deal.probability = 100;
  } else if (targetStage === 'Closed Lost' || targetStage === 'Lost') {
    deal.status = 'Lost';
    deal.actualCloseDate = new Date();
    deal.probability = 0;
    if (notes) deal.lostReason = notes;
  } else {
    deal.status = 'Open';
    deal.wonAt = null;
    deal.probability = DEFAULT_STAGE_PROBABILITY[targetStage] ?? 50;
  }

  deal.weightedValuePaise = calculateWeightedValue(deal.expectedValuePaise, deal.probability);

  const actorName = actor?.fullName || 'Sales Rep';
  const actorId = actor?.employeeId ? new Types.ObjectId(actor.employeeId) : null;

  deal.stageHistory.push({
    fromStage: prevStage,
    toStage: targetStage,
    changedByName: actorName,
    changedById: actorId,
    changedAt: new Date(),
    notes: notes || `Moved to ${targetStage}`,
  });

  await deal.save();

  // Log timeline activity
  await DealActivityModel.create({
    dealId: deal._id,
    actorEmployeeId: actorId || deal.ownerId,
    activityType: 'Stage Change',
    action: `Stage updated to ${targetStage}`,
    notes: notes || `Moved from ${prevStage} to ${targetStage}`,
  });

  return {
    ...deal.toObject(),
    stage: normalizeStageForDisplay(deal.stage),
    dealValueRupees: Math.round(deal.expectedValuePaise / 100),
    weightedValueRupees: Math.round(deal.weightedValuePaise / 100),
  };
}

/**
 * 6. Mark Deal Won
 */
export async function markDealWon(id: string, notes: string = '', actor: AuthActorContext): Promise<any> {
  return changeDealStage(id, 'Closed Won', notes || 'Marked Won by Sales Manager', actor);
}

/**
 * 7. Mark Deal Lost
 */
export async function markDealLost(id: string, reason: string, actor: AuthActorContext): Promise<any> {
  if (!reason || !reason.trim()) {
    throw new ValidationError('Loss reason is required when marking an opportunity Lost');
  }
  return changeDealStage(id, 'Closed Lost', reason.trim(), actor);
}

/**
 * 7b. Link an existing Client account to a Won Opportunity (Sales Pipeline → Client Management handoff)
 *
 * Reuses the existing single `clientId` reference on the Deal document — it does NOT create a new
 * client or a duplicate relationship collection. Enforces:
 *  - Won-only handoff (status must be 'Won')
 *  - Idempotency: linking the already-linked client returns the existing relationship
 *  - Conflict protection: an opportunity already linked to a different client is rejected
 *  - Atomic concurrency protection via a conditional single-document update
 */
export async function linkExistingClient(
  dealId: string,
  clientId: string,
  actor: AuthActorContext
): Promise<{ deal: any; client: any; alreadyLinked: boolean }> {
  if (!Types.ObjectId.isValid(dealId)) {
    throw new ValidationError('A valid opportunity identifier is required');
  }
  if (!clientId || !Types.ObjectId.isValid(clientId)) {
    throw new ValidationError('Select a valid existing client account to link');
  }

  const decorate = (d: any) => ({
    ...(typeof d.toObject === 'function' ? d.toObject() : d),
    stage: normalizeStageForDisplay((typeof d.toObject === 'function' ? d.toObject() : d).stage),
    dealValueRupees: Math.round(((typeof d.toObject === 'function' ? d.toObject() : d).expectedValuePaise || 0) / 100),
    weightedValueRupees: Math.round(((typeof d.toObject === 'function' ? d.toObject() : d).weightedValuePaise || 0) / 100),
  });

  const deal = await DealModel.findOne({ _id: dealId, isDeleted: false }).lean();
  if (!deal) {
    throw new NotFoundError('Opportunity record not found');
  }

  // Won-only handoff — the client relationship is established only after an opportunity is Won.
  if (deal.status !== 'Won') {
    throw new InvalidStateTransitionError(
      'Only opportunities marked as Won can be linked to a client account.'
    );
  }

  const client = (await ClientModel.findOne({ _id: clientId, isDeleted: false }).lean()) as any;
  if (!client) {
    throw new NotFoundError('Client account not found');
  }

  const currentClientId = deal.clientId ? deal.clientId.toString() : null;

  // Case 1 — already linked to this same client (idempotent, repeated request / double-click safe).
  if (currentClientId === clientId) {
    return { deal: decorate(deal), client, alreadyLinked: true };
  }

  // Case 2 — already linked to a different client: require an authorized correction workflow.
  if (currentClientId && currentClientId !== clientId) {
    throw new ConflictError(
      'This opportunity is already linked to a different client account. An authorized correction is required before relinking.'
    );
  }

  // Atomic conditional update protects against concurrent employees linking simultaneously.
  const updated = await DealModel.findOneAndUpdate(
    {
      _id: dealId,
      isDeleted: false,
      status: 'Won',
      $or: [
        { clientId: null },
        { clientId: { $exists: false } },
        { clientId: new Types.ObjectId(clientId) },
      ],
    },
    {
      $set: {
        clientId: new Types.ObjectId(clientId),
        convertedClientId: new Types.ObjectId(clientId),
      },
    },
    { new: true }
  );

  if (!updated) {
    const latest: any = await DealModel.findOne({ _id: dealId, isDeleted: false }).lean();
    if (latest && latest.clientId && latest.clientId.toString() === clientId) {
      return { deal: decorate(latest), client, alreadyLinked: true };
    }
    throw new ConflictError(
      'The opportunity state changed while linking. Please refresh and try again.'
    );
  }

  const actorId = actor.employeeId ? new Types.ObjectId(actor.employeeId) : updated.ownerId;

  await DealActivityModel.create({
    dealId: updated._id,
    actorEmployeeId: actorId,
    activityType: 'Client Linked',
    action: 'Linked to existing client account',
    notes: `Opportunity linked to client ${client.companyName} (${client.clientCode})`,
  });

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'deals',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'deals',
    targetId: updated._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      relationship: { next: 'opportunity_linked_to_client' },
      dealCode: { next: updated.dealCode },
      linkedClientId: { next: client._id.toString() },
      linkedClientCode: { next: client.clientCode },
    },
  });

  return { deal: decorate(updated), client, alreadyLinked: false };
}

export interface CreateClientFromDealInput {
  companyName?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  website?: string;
  industry?: string;
  location?: string;
  leadSource?: string;
  accountOwnerName?: string;
  gstin?: string;
  idempotencyKey?: string;
  acknowledgeDuplicates?: boolean;
}

export interface ClientDuplicateCandidate {
  clientId: string;
  clientCode: string;
  companyName: string;
  status: string;
  accountOwnerName?: string;
  email?: string;
  phone?: string;
  reasons: string[];
}

function normalizeCompanyKey(value?: string): string {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(
      /\b(pvt|private|ltd|limited|llp|inc|corp|corporation|co|company|technologies|technology|tech|solutions|services)\b/g,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
}

function digitsOnly(value?: string): string {
  const digits = (value || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

function emailKey(value?: string): string {
  return (value || '').trim().toLowerCase();
}

function websiteHost(value?: string): string {
  const raw = (value || '').trim().toLowerCase();
  if (!raw) return '';
  try {
    const withProtocol = raw.includes('://') ? raw : `https://${raw}`;
    return new URL(withProtocol).hostname.replace(/^www\./, '');
  } catch {
    return raw.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
  }
}

async function findClientDuplicateCandidates(input: {
  companyName: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  website?: string;
  gstin?: string;
}): Promise<ClientDuplicateCandidate[]> {
  const nameKey = normalizeCompanyKey(input.companyName);
  const email = emailKey(input.email);
  const phones = [digitsOnly(input.phone), digitsOnly(input.alternatePhone)].filter((p) => p.length >= 8);
  const gstin = (input.gstin || '').trim().toUpperCase();
  const host = websiteHost(input.website);

  const or: Record<string, unknown>[] = [];
  if (email) or.push({ 'contacts.email': email });
  if (gstin) or.push({ gstin });
  if (nameKey.length >= 3) {
    const token = nameKey.split(' ').find((part) => part.length >= 4) || nameKey;
    or.push({ companyName: new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') });
  }

  if (or.length === 0) return [];

  const clients = await ClientModel.find({ isDeleted: false, $or: or }).limit(25).lean();
  const matches: ClientDuplicateCandidate[] = [];

  for (const client of clients as any[]) {
    const reasons: string[] = [];
    const clientName = normalizeCompanyKey(client.companyName);
    if (nameKey && clientName && (nameKey === clientName || nameKey.includes(clientName) || clientName.includes(nameKey))) {
      reasons.push('Company name matches an existing client account');
    }
    const contactEmails = (client.contacts || []).map((c: any) => emailKey(c.email));
    if (email && contactEmails.includes(email)) {
      reasons.push('Email matches an existing client contact');
    }
    const contactPhones = (client.contacts || []).map((c: any) => digitsOnly(c.phone));
    if (phones.some((phone) => contactPhones.includes(phone))) {
      reasons.push('Phone number matches an existing client contact');
    }
    if (gstin && client.gstin && String(client.gstin).toUpperCase() === gstin) {
      reasons.push('Verified business identifier matches an existing client');
    }
    const clientHost = websiteHost(client.website);
    if (host && clientHost && host === clientHost) {
      reasons.push('Website matches an existing client account');
    }
    if (reasons.length === 0) continue;

    const primary = (client.contacts || []).find((c: any) => c.isPrimary) || client.contacts?.[0];
    matches.push({
      clientId: client._id.toString(),
      clientCode: client.clientCode,
      companyName: client.companyName,
      status: client.status,
      accountOwnerName: client.accountOwnerName,
      email: primary?.email,
      phone: primary?.phone,
      reasons,
    });
  }

  return matches;
}

async function loadLinkedClientResult(deal: any, alreadyLinked: boolean, created: boolean) {
  const client = deal.clientId
    ? await ClientModel.findOne({ _id: deal.clientId, isDeleted: false }).lean()
    : null;
  return {
    deal: {
      ...deal,
      stage: normalizeStageForDisplay(deal.stage),
      dealValueRupees: Math.round((deal.expectedValuePaise || 0) / 100),
      weightedValueRupees: Math.round((deal.weightedValuePaise || 0) / 100),
    },
    client,
    created,
    alreadyLinked,
  };
}

/**
 * Create a Client Management account from a Won opportunity and link it.
 * The client insert and the opportunity link commit in one transaction.
 * A repeated idempotency key, or an opportunity that is already linked, returns the existing relationship.
 */
export async function createClientFromWonOpportunity(
  dealId: string,
  input: CreateClientFromDealInput,
  actor: AuthActorContext
): Promise<{ deal: any; client: any; created: boolean; alreadyLinked: boolean }> {
  if (!Types.ObjectId.isValid(dealId)) {
    throw new ValidationError('A valid opportunity identifier is required');
  }

  const companyName = (input.companyName || '').trim();
  if (!companyName) {
    throw new ValidationError('Company / client name is required');
  }

  const email = emailKey(input.email);
  const phone = (input.phone || '').trim();
  if ((email && !phone) || (!email && phone)) {
    throw new ValidationError('Primary contact email and phone are both required when either is provided');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Enter a valid primary contact email');
  }

  const idempotencyKey = (input.idempotencyKey || '').trim();
  if (!idempotencyKey || idempotencyKey.length < 8 || idempotencyKey.length > 80) {
    throw new ValidationError('A stable operation identifier is required to create a client');
  }

  const existingDeal: any = await DealModel.findOne({ _id: dealId, isDeleted: false }).lean();
  if (!existingDeal) throw new NotFoundError('Opportunity record not found');
  if (existingDeal.status !== 'Won') {
    throw new InvalidStateTransitionError(
      'Only opportunities marked as Won can be linked to a client account.'
    );
  }

  if (existingDeal.clientId) {
    return loadLinkedClientResult(existingDeal, true, false);
  }

  if (existingDeal.handoffIdempotencyKey === idempotencyKey && existingDeal.clientId) {
    return loadLinkedClientResult(existingDeal, true, false);
  }

  const duplicates = await findClientDuplicateCandidates({
    companyName,
    email,
    phone,
    alternatePhone: input.alternatePhone,
    website: input.website,
    gstin: input.gstin,
  });

  if (duplicates.length > 0 && !input.acknowledgeDuplicates) {
    throw new DuplicateResourceError(
      'Possible existing client detected. Review the matching accounts or confirm that a new client should still be created.',
      { candidates: duplicates }
    );
  }

  const contactName = (input.contactName || '').trim();
  const actorId = actor.employeeId ? new Types.ObjectId(actor.employeeId) : existingDeal.ownerId;

  let outcome: { deal: any; client: any; created: boolean; alreadyLinked: boolean };
  try {
    outcome = await withDatabaseTransaction(async (session) => {
      const fresh: any = await DealModel.findOne({ _id: dealId, isDeleted: false }).session(session);
      if (!fresh) throw new NotFoundError('Opportunity record not found');
      if (fresh.status !== 'Won') {
        throw new InvalidStateTransitionError(
          'Only opportunities marked as Won can be linked to a client account.'
        );
      }
      if (fresh.clientId) {
        const client = await ClientModel.findOne({ _id: fresh.clientId, isDeleted: false }).session(session).lean();
        return {
          deal: fresh.toObject(),
          client,
          created: false,
          alreadyLinked: true,
        };
      }

      const guardedDuplicates = await findClientDuplicateCandidates({
        companyName,
        email,
        phone,
        alternatePhone: input.alternatePhone,
        website: input.website,
        gstin: input.gstin,
      });
      if (guardedDuplicates.length > 0 && !input.acknowledgeDuplicates) {
        throw new DuplicateResourceError(
          'Possible existing client detected. Review the matching accounts or confirm that a new client should still be created.',
          { candidates: guardedDuplicates }
        );
      }

      const count = await ClientModel.countDocuments().session(session);
      let clientCode = `CL-${1000 + count + 1}`;
      const contacts =
        email && phone
          ? [
              {
                fullName: contactName || companyName,
                email,
                phone,
                designation: '',
                isPrimary: true,
              },
            ]
          : [];

      const clientDoc = {
        clientCode,
        companyName,
        accountType: 'Customer' as const,
        industry: (input.industry || '').trim() || 'Technology',
        website: (input.website || '').trim(),
        gstin: (input.gstin || '').trim().toUpperCase(),
        location: (input.location || '').trim() || 'Not specified',
        status: 'Onboarding' as const,
        accountHealth: 'Healthy' as const,
        healthScore: 85,
        accountOwnerName: (input.accountOwnerName || '').trim() || actor.fullName || fresh.ownerName,
        accountManagerId: fresh.ownerId || null,
        originatingDealId: fresh._id,
        annualContractValueRupees: Math.round((fresh.expectedValuePaise || 0) / 100),
        renewalStatus: 'None' as const,
        isKeyAccount: false,
        contacts,
        tasks: [],
        notes: [],
        documents: [],
        activities: [
          {
            activityId: new Types.ObjectId().toString(),
            type: 'AccountCreated',
            title: 'Client created from won opportunity',
            description: `Created from ${fresh.dealCode}${fresh.leadId ? ` (lead ${fresh.leadId})` : ''}. Source: ${(input.leadSource || fresh.source || 'Not specified').trim()}.`,
            performedByName: actor.fullName || 'User',
            timestamp: new Date(),
          },
        ],
        requirementsSummary: fresh.requirements || '',
        description: `Created from won opportunity ${fresh.dealCode}.`,
        billingAddress: {
          city: (input.location || '').trim() || undefined,
          country: 'India',
        },
        lastActivityAt: new Date(),
        isDeleted: false,
      };

      let client: any;
      try {
        const created = await ClientModel.create([clientDoc], { session });
        client = created[0];
      } catch (err: any) {
        if (err?.code === 11000) {
          clientCode = `CL-${1000 + count + 1}-${Date.now().toString(36).toUpperCase()}`;
          const created = await ClientModel.create([{ ...clientDoc, clientCode }], { session });
          client = created[0];
        } else {
          throw err;
        }
      }

      const updated = await DealModel.findOneAndUpdate(
        {
          _id: fresh._id,
          isDeleted: false,
          status: 'Won',
          $or: [{ clientId: null }, { clientId: { $exists: false } }],
        },
        {
          $set: {
            clientId: client._id,
            convertedClientId: client._id,
            handoffIdempotencyKey: idempotencyKey,
          },
        },
        { new: true, session }
      );

      if (!updated) {
        throw new ConflictError(
          'This opportunity was linked to a client while the request was in progress. No additional client was created.'
        );
      }

      await DealActivityModel.create(
        [
          {
            dealId: updated._id,
            actorEmployeeId: actorId || updated.ownerId,
            activityType: 'Client Created',
            action: 'Client created from won opportunity',
            notes: `Created and linked client ${client.companyName} (${client.clientCode})`,
          },
        ],
        { session }
      );

      return {
        deal: updated.toObject(),
        client: client.toObject(),
        created: true,
        alreadyLinked: false,
      };
    }, { requestId: actor.requestId });
  } catch (err) {
    if (err instanceof ConflictError || err instanceof DuplicateResourceError) {
      const latest: any = await DealModel.findOne({ _id: dealId, isDeleted: false }).lean();
      if (latest?.clientId) {
        return loadLinkedClientResult(latest, true, false);
      }
    }
    throw err;
  }

  if (outcome.alreadyLinked) {
    return {
      ...outcome,
      deal: {
        ...outcome.deal,
        stage: normalizeStageForDisplay(outcome.deal.stage),
        dealValueRupees: Math.round((outcome.deal.expectedValuePaise || 0) / 100),
        weightedValueRupees: Math.round((outcome.deal.weightedValuePaise || 0) / 100),
      },
    };
  }

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'deals',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'clients',
    targetId: outcome.client._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      relationship: { next: 'client_created_from_won_opportunity' },
      dealCode: { next: outcome.deal.dealCode },
      linkedClientId: { next: outcome.client._id.toString() },
      linkedClientCode: { next: outcome.client.clientCode },
      preservedLeadId: { next: outcome.deal.leadId ? String(outcome.deal.leadId) : '' },
    },
  });

  return {
    deal: {
      ...outcome.deal,
      stage: normalizeStageForDisplay(outcome.deal.stage),
      dealValueRupees: Math.round((outcome.deal.expectedValuePaise || 0) / 100),
      weightedValueRupees: Math.round((outcome.deal.weightedValuePaise || 0) / 100),
    },
    client: outcome.client,
    created: true,
    alreadyLinked: false,
  };
}

/**
 * 8. Add Note
 */
export async function addDealNote(id: string, text: string, actor: AuthActorContext): Promise<any> {
  if (!text || !text.trim()) {
    throw new ValidationError('Note text is required');
  }

  const deal = await DealModel.findById(id);
  if (!deal || deal.isDeleted) throw new NotFoundError('Opportunity record not found');

  const newNote = {
    noteId: randomUUID(),
    authorName: actor.fullName,
    authorId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    text: text.trim(),
    createdAt: new Date(),
  };

  deal.notes.push(newNote);
  await deal.save();

  await DealActivityModel.create({
    dealId: deal._id,
    actorEmployeeId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : deal.ownerId,
    activityType: 'Note Added',
    action: 'Note added to opportunity',
    notes: text.trim().slice(0, 100),
  });

  return { note: newNote, deal: deal.toObject() };
}

/**
 * 9. Add Task
 */
export async function addDealTask(
  id: string,
  task: { title: string; dueDate?: string; priority?: 'Urgent' | 'High' | 'Medium' | 'Low'; assignedToName?: string },
  actor: AuthActorContext
): Promise<any> {
  if (!task.title || !task.title.trim()) throw new ValidationError('Task title is required');

  const deal = await DealModel.findById(id);
  if (!deal || deal.isDeleted) throw new NotFoundError('Opportunity record not found');

  const newTask = {
    taskId: randomUUID(),
    title: task.title.trim(),
    dueDate: task.dueDate,
    priority: task.priority || 'Medium',
    status: 'Pending' as const,
    assignedToName: task.assignedToName || actor.fullName,
    completedAt: null,
  };

  deal.tasks.push(newTask);
  await deal.save();

  return { task: newTask, deal: deal.toObject() };
}

/**
 * 10. KPI Metrics Aggregation for Layout 3
 */
export async function getDealKpis(actor?: AuthActorContext): Promise<{
  totalOpportunities: number;
  openOpportunities: number;
  wonOpportunities: number;
  lostOpportunities: number;
  pipelineValueRupees: number;
  weightedForecastRupees: number;
  typeCounts: Record<string, number>;
  savedFilterCounts: {
    my: number;
    open: number;
    closingMonth: number;
    highValue: number;
  };
}> {
  const query = { isDeleted: false };

  const [
    totalOpportunities,
    openOpportunities,
    wonOpportunities,
    lostOpportunities,
    openValueAgg,
    typeAgg,
    myCount,
    closingMonthCount,
    highValueCount,
  ] = await Promise.all([
    DealModel.countDocuments(query),
    DealModel.countDocuments({ ...query, status: 'Open' }),
    DealModel.countDocuments({ ...query, status: 'Won' }),
    DealModel.countDocuments({ ...query, status: 'Lost' }),
    DealModel.aggregate([
      { $match: { ...query, status: 'Open' } },
      {
        $group: {
          _id: null,
          totalExpectedPaise: { $sum: '$expectedValuePaise' },
          totalWeightedPaise: {
            $sum: {
              $cond: [
                { $gt: ['$weightedValuePaise', 0] },
                '$weightedValuePaise',
                {
                  $divide: [
                    { $multiply: ['$expectedValuePaise', { $ifNull: ['$probability', 0] }] },
                    100,
                  ],
                },
              ],
            },
          },
        },
      },
    ]),
    DealModel.aggregate([
      { $match: query },
      { $group: { _id: '$serviceType', count: { $sum: 1 } } },
    ]),
    actor?.employeeId ? DealModel.countDocuments({ ...query, ownerId: new Types.ObjectId(actor.employeeId) }) : 0,
    DealModel.countDocuments({
      ...query,
      expectedCloseDate: {
        $regex: new RegExp(`^${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`),
      },
    }),
    DealModel.countDocuments({ ...query, expectedValuePaise: { $gte: 50000000 } }),
  ]);

  const openTotals = openValueAgg[0] || { totalExpectedPaise: 0, totalWeightedPaise: 0 };
  const pipelineValueRupees = Math.round((openTotals.totalExpectedPaise || 0) / 100);
  const weightedForecastRupees = Math.round((openTotals.totalWeightedPaise || 0) / 100);

  const typeCounts: Record<string, number> = {
    'All Opportunities': totalOpportunities,
    'Website Development': 0,
    'Mobile Application': 0,
    'CRM Implementation': 0,
    'IT Consulting': 0,
    'Digital Marketing': 0,
    'Other Services': 0,
  };

  typeAgg.forEach((item: any) => {
    const raw = item._id || 'Other Services';
    if (/web/i.test(raw)) typeCounts['Website Development'] += item.count;
    else if (/mobile/i.test(raw)) typeCounts['Mobile Application'] += item.count;
    else if (/crm|saas/i.test(raw)) typeCounts['CRM Implementation'] += item.count;
    else if (/consult/i.test(raw)) typeCounts['IT Consulting'] += item.count;
    else if (/marketing/i.test(raw)) typeCounts['Digital Marketing'] += item.count;
    else typeCounts['Other Services'] += item.count;
  });

  return {
    totalOpportunities,
    openOpportunities,
    wonOpportunities,
    lostOpportunities,
    pipelineValueRupees,
    weightedForecastRupees,
    typeCounts,
    savedFilterCounts: {
      my: myCount,
      open: openOpportunities,
      closingMonth: closingMonthCount,
      highValue: highValueCount,
    },
  };
}

/**
 * 11. Forecast Dashboard Metrics
 */
export async function getForecastMetrics(): Promise<any> {
  const query = { isDeleted: false };

  const [kpis, monthlyAgg, byOwnerAgg, byStageAgg] = await Promise.all([
    getDealKpis(),
    DealModel.aggregate([
      { $match: { ...query, status: 'Open' } },
      {
        $group: {
          _id: { $substr: ['$expectedCloseDate', 0, 7] },
          valuePaise: { $sum: '$expectedValuePaise' },
          weightedPaise: { $sum: '$weightedValuePaise' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    DealModel.aggregate([
      { $match: { ...query, status: 'Open' } },
      {
        $group: {
          _id: '$ownerName',
          valuePaise: { $sum: '$expectedValuePaise' },
          weightedPaise: { $sum: '$weightedValuePaise' },
          count: { $sum: 1 },
        },
      },
      { $sort: { valuePaise: -1 } },
    ]),
    DealModel.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$stage',
          valuePaise: { $sum: '$expectedValuePaise' },
          weightedPaise: { $sum: '$weightedValuePaise' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const monthlyMapped = monthlyAgg.map((m: any) => ({
    month: m._id || 'Unknown',
    valueRupees: Math.round((m.valuePaise || 0) / 100),
    weightedRupees: Math.round((m.weightedPaise || 0) / 100),
    count: m.count,
  }));

  return {
    kpis,
    totalDeals: kpis.totalOpportunities,
    openDealsCount: kpis.openOpportunities,
    pipelineValueRupees: kpis.pipelineValueRupees,
    weightedForecastRupees: kpis.weightedForecastRupees,
    byMonth: monthlyMapped,
    monthlyForecast: monthlyMapped,
    byOwner: byOwnerAgg.map((o: any) => ({
      owner: o._id || 'Unassigned',
      ownerId: o._id || 'Unassigned',
      ownerName: o._id || 'Unassigned',
      valueRupees: Math.round((o.valuePaise || 0) / 100),
      weightedRupees: Math.round((o.weightedPaise || 0) / 100),
      count: o.count,
    })),
    byStage: byStageAgg.map((s: any) => ({
      stage: normalizeStageForDisplay(s._id || 'Unknown'),
      valueRupees: Math.round((s.valuePaise || 0) / 100),
      weightedRupees: Math.round((s.weightedPaise || 0) / 100),
      count: s.count,
    })),
  };
}

/**
 * 12. Export Deals to CSV
 */
export async function exportDealsCsv(params: QueryDealsParams, actor: AuthActorContext): Promise<string> {
  const result = await queryDeals({ ...params, limit: 1000, page: 1 }, actor);
  const rows = [
    ['Deal Code', 'Opportunity Name', 'Company', 'Service Type', 'Stage', 'Status', 'Value (INR)', 'Probability (%)', 'Expected Close', 'Owner'],
  ];

  result.deals.forEach((d) => {
    rows.push([
      `"${(d.dealCode || '').replace(/"/g, '""')}"`,
      `"${(d.title || '').replace(/"/g, '""')}"`,
      `"${(d.companyName || '').replace(/"/g, '""')}"`,
      `"${(d.serviceType || '').replace(/"/g, '""')}"`,
      `"${(d.stage || '').replace(/"/g, '""')}"`,
      `"${(d.status || '').replace(/"/g, '""')}"`,
      `"${d.dealValueRupees || 0}"`,
      `"${d.probability || 0}"`,
      `"${d.expectedCloseDate || ''}"`,
      `"${(d.ownerName || '').replace(/"/g, '""')}"`,
    ]);
  });

  return rows.map((r) => r.join(',')).join('\n');
}
