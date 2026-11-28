import { Types } from 'mongoose';
import { randomUUID } from 'crypto';
import {
  ProspectModel,
  IProspect,
  CollectionFormModel,
  ICollectionForm,
  CaptureSourceModel,
  ICaptureSource,
  ImportJobModel,
  IImportJob,
  LeadModel,
  EmployeeModel,
} from '../../models/index.js';
import { createLead } from '../leads/lead.service.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { AuthActorContext } from '../leads/lead.service.js';
import { NotFoundError, ValidationError } from '../../errors/AppError.js';

// ==========================================
// CANONICAL INITIAL CAPTURE SOURCES
// ==========================================
export const DEFAULT_CAPTURE_SOURCES = [
  {
    sourceId: 'SRC-META-00',
    name: 'Meta / Facebook Ads',
    type: 'meta_ads',
    description: 'Direct webhook & Graph API sync for Facebook & Instagram Lead Ads',
    status: 'Active',
    prospectsCount: 0,
  },
  {
    sourceId: 'SRC-WEB-01',
    name: 'Website Forms',
    type: 'website',
    description: 'Capture leads from website and landing pages',
    status: 'Active',
    prospectsCount: 356,
  },
  {
    sourceId: 'SRC-LP-02',
    name: 'Landing Page',
    type: 'landing_page',
    description: 'Capture data from dedicated landing pages',
    status: 'Active',
    prospectsCount: 128,
  },
  {
    sourceId: 'SRC-LI-03',
    name: 'LinkedIn',
    type: 'linkedin',
    description: 'Capture prospects from LinkedIn campaigns',
    status: 'Active',
    prospectsCount: 89,
  },
  {
    sourceId: 'SRC-REF-04',
    name: 'Referral',
    type: 'referral',
    description: 'Add leads from referrals and partners',
    status: 'Active',
    prospectsCount: 64,
  },
  {
    sourceId: 'SRC-CMP-05',
    name: 'Campaign',
    type: 'campaign',
    description: 'Collect data from marketing campaigns',
    status: 'Active',
    prospectsCount: 210,
  },
  {
    sourceId: 'SRC-MAN-06',
    name: 'Manual Entry',
    type: 'manual',
    description: 'Add prospects manually from any source',
    status: 'Active',
    prospectsCount: 45,
  },
  {
    sourceId: 'SRC-EMB-07',
    name: 'Embedded Forms',
    type: 'embedded',
    description: 'Embed forms on external websites or blogs',
    status: 'Active',
    prospectsCount: 72,
  },
  {
    sourceId: 'SRC-LNK-08',
    name: 'Form Link',
    type: 'link',
    description: 'Share a direct form link to collect prospects',
    status: 'Active',
    prospectsCount: 53,
  },
  {
    sourceId: 'SRC-QR-09',
    name: 'QR Code',
    type: 'qr',
    description: 'Generate QR codes for offline and event campaigns',
    status: 'Active',
    prospectsCount: 31,
  },
  {
    sourceId: 'SRC-API-10',
    name: 'API Integration',
    type: 'api',
    description: 'Capture leads from external applications (API/Webhook)',
    status: 'Inactive',
    prospectsCount: 0,
  },
];

// Helper: Normalize Phone
export function normalizePhone(phone?: string): string {
  if (!phone) return '';
  return phone.replace(/[^0-9+]/g, '').trim();
}

// Helper: Normalize Email
export function normalizeEmail(email?: string): string {
  if (!email) return '';
  return email.trim().toLowerCase();
}

// ==========================================
// 1. PROSPECTS CRUD & DEDUPLICATION
// ==========================================

export async function queryProspects(
  filters: {
    page?: number;
    limit?: number;
    search?: string;
    statusTab?: 'all' | 'pending' | 'verified' | 'duplicates' | 'converted';
    verification?: string;
    source?: string;
    ownerId?: string;
    duplicateStatus?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  },
  actor: AuthActorContext
): Promise<{
  prospects: any[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts: {
    all: number;
    pending: number;
    verified: number;
    duplicates: number;
    converted: number;
  };
}> {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.max(1, Math.min(100, Number(filters.limit) || 10));
  const skip = (page - 1) * limit;

  const baseMatch: any = { isDeleted: false };

  // Role scoping: regular EMPLOYEE only sees assigned/collected records
  if (actor.role === 'EMPLOYEE' && actor.employeeId) {
    baseMatch.$or = [
      { assignedOwnerId: new Types.ObjectId(actor.employeeId) },
      { collectedById: new Types.ObjectId(actor.employeeId) },
    ];
  }

  // Calculate status badge counts independently from MongoDB
  const [allCount, pendingCount, verifiedCount, duplicatesCount, convertedCount] =
    await Promise.all([
      ProspectModel.countDocuments(baseMatch),
      ProspectModel.countDocuments({
        ...baseMatch,
        verificationStatus: 'Pending',
        status: { $ne: 'Converted to Lead' },
      }),
      ProspectModel.countDocuments({
        ...baseMatch,
        verificationStatus: 'Verified',
        status: { $ne: 'Converted to Lead' },
      }),
      ProspectModel.countDocuments({
        ...baseMatch,
        $or: [
          { isDuplicate: true },
          { duplicateStatus: { $in: ['Possible', 'Confirmed'] } },
        ],
      }),
      ProspectModel.countDocuments({
        ...baseMatch,
        $or: [
          { status: 'Converted to Lead' },
          { verificationStatus: 'Converted to Lead' },
        ],
      }),
    ]);

  // Apply tab filter
  const queryConditions: any = { ...baseMatch };

  if (filters.statusTab === 'pending') {
    queryConditions.verificationStatus = 'Pending';
    queryConditions.status = { $ne: 'Converted to Lead' };
  } else if (filters.statusTab === 'verified') {
    queryConditions.verificationStatus = 'Verified';
    queryConditions.status = { $ne: 'Converted to Lead' };
  } else if (filters.statusTab === 'duplicates') {
    queryConditions.$or = [
      { isDuplicate: true },
      { duplicateStatus: { $in: ['Possible', 'Confirmed'] } },
    ];
  } else if (filters.statusTab === 'converted') {
    queryConditions.$or = [
      { status: 'Converted to Lead' },
      { verificationStatus: 'Converted to Lead' },
    ];
  }

  // Verification filter
  if (filters.verification && filters.verification !== 'All') {
    queryConditions.verificationStatus = filters.verification;
  }

  // Source filter
  if (filters.source && filters.source !== 'All') {
    queryConditions.source = filters.source;
  }

  // Owner filter
  if (filters.ownerId && filters.ownerId !== 'All') {
    if (Types.ObjectId.isValid(filters.ownerId)) {
      queryConditions.assignedOwnerId = new Types.ObjectId(filters.ownerId);
    } else {
      queryConditions.assignedOwnerName = new RegExp(filters.ownerId, 'i');
    }
  }

  // Duplicate status filter
  if (filters.duplicateStatus && filters.duplicateStatus !== 'All') {
    if (filters.duplicateStatus === 'Yes') {
      queryConditions.$or = [
        { isDuplicate: true },
        { duplicateStatus: { $in: ['Possible', 'Confirmed'] } },
      ];
    } else if (filters.duplicateStatus === 'No') {
      queryConditions.isDuplicate = false;
      queryConditions.duplicateStatus = { $in: ['None', 'Resolved Unique'] };
    }
  }

  // Text search
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim();
    const regex = new RegExp(q, 'i');
    const searchConditions = [
      { companyName: regex },
      { 'contactPerson.name': regex },
      { 'contactPerson.email': regex },
      { 'contactPerson.phone': regex },
      { prospectCode: regex },
      { source: regex },
    ];

    if (queryConditions.$or) {
      queryConditions.$and = [{ $or: queryConditions.$or }, { $or: searchConditions }];
      delete queryConditions.$or;
    } else {
      queryConditions.$or = searchConditions;
    }
  }

  // Sorting
  let sortField = filters.sortBy || 'createdAt';
  if (sortField === 'name') sortField = 'contactPerson.name';
  const sortDirection = filters.sortOrder === 'asc' ? 1 : -1;
  const sort: any = { [sortField]: sortDirection };

  const [prospects, totalFiltered] = await Promise.all([
    ProspectModel.find(queryConditions)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    ProspectModel.countDocuments(queryConditions),
  ]);

  return {
    prospects,
    total: totalFiltered,
    page,
    limit,
    totalPages: Math.ceil(totalFiltered / limit) || 1,
    statusCounts: {
      all: allCount,
      pending: pendingCount,
      verified: verifiedCount,
      duplicates: duplicatesCount,
      converted: convertedCount,
    },
  };
}

export async function getProspectById(id: string, _actor: AuthActorContext): Promise<any> {
  const prospect = await ProspectModel.findById(id).lean();
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  let linkedLead = null;
  if (prospect.convertedLeadId) {
    linkedLead = await LeadModel.findById(prospect.convertedLeadId)
      .select('_id leadCode companyName status scores')
      .lean();
  }

  return {
    ...prospect,
    linkedLead,
  };
}

export async function checkProspectDuplicate(
  email?: string,
  phone?: string,
  excludeId?: string
): Promise<{
  isDuplicate: boolean;
  duplicateStatus: 'None' | 'Possible' | 'Confirmed';
  details?: {
    matchedRecordId: Types.ObjectId;
    matchedRecordType: 'Prospect' | 'Lead';
    matchedField: 'email' | 'phone';
    matchedValue: string;
    reason: string;
    confidenceScore: number;
  };
}> {
  const normEmail = normalizeEmail(email);
  const normPhone = normalizePhone(phone);

  if (!normEmail && !normPhone) {
    return { isDuplicate: false, duplicateStatus: 'None' };
  }

  // 1. Check existing prospects
  const prospectQuery: any = { isDeleted: false };
  if (excludeId && Types.ObjectId.isValid(excludeId)) {
    prospectQuery._id = { $ne: new Types.ObjectId(excludeId) };
  }

  const emailOrPhoneMatch: any[] = [];
  if (normEmail) emailOrPhoneMatch.push({ normalizedEmail: normEmail });
  if (normPhone) emailOrPhoneMatch.push({ normalizedPhone: normPhone });

  if (emailOrPhoneMatch.length > 0) {
    prospectQuery.$or = emailOrPhoneMatch;
    const match = await ProspectModel.findOne(prospectQuery).lean();
    if (match) {
      const isEmailMatch = normEmail && match.normalizedEmail === normEmail;
      return {
        isDuplicate: true,
        duplicateStatus: isEmailMatch ? 'Confirmed' : 'Possible',
        details: {
          matchedRecordId: match._id,
          matchedRecordType: 'Prospect',
          matchedField: isEmailMatch ? 'email' : 'phone',
          matchedValue: isEmailMatch ? normEmail : normPhone,
          reason: `Matching ${isEmailMatch ? 'email address' : 'phone number'} with prospect ${match.prospectCode} (${match.companyName})`,
          confidenceScore: isEmailMatch ? 95 : 85,
        },
      };
    }
  }

  // 2. Check existing leads
  const leadMatchQuery: any = { isDeleted: false, $or: [] };
  if (normEmail) leadMatchQuery.$or.push({ 'contactPerson.email': normEmail });
  if (normPhone) leadMatchQuery.$or.push({ 'contactPerson.phone': normPhone });

  if (leadMatchQuery.$or.length > 0) {
    const leadMatch = await LeadModel.findOne(leadMatchQuery).lean();
    if (leadMatch) {
      const isEmailMatch = normEmail && leadMatch.contactPerson.email?.toLowerCase() === normEmail;
      return {
        isDuplicate: true,
        duplicateStatus: isEmailMatch ? 'Confirmed' : 'Possible',
        details: {
          matchedRecordId: leadMatch._id,
          matchedRecordType: 'Lead',
          matchedField: isEmailMatch ? 'email' : 'phone',
          matchedValue: isEmailMatch ? normEmail : normPhone,
          reason: `Matching ${isEmailMatch ? 'email address' : 'phone number'} with existing lead ${leadMatch.leadCode} (${leadMatch.companyName})`,
          confidenceScore: isEmailMatch ? 98 : 88,
        },
      };
    }
  }

  return { isDuplicate: false, duplicateStatus: 'None' };
}

export async function createProspect(
  input: {
    companyName: string;
    contactPerson?: {
      name?: string;
      email?: string;
      phone?: string;
      alternatePhone?: string;
      designation?: string;
    };
    contactName?: string;
    email?: string;
    phone?: string;
    designation?: string;
    website?: string;
    location?: string;
    industry?: string;
    source?: string;
    serviceRequirement?: string;
    estimatedBudgetRupees?: number;
    assignedOwnerId?: string;
    assignedOwnerName?: string;
    notes?: string;
  },
  actor: AuthActorContext
): Promise<IProspect> {
  const companyName = input.companyName?.trim();
  if (!companyName) {
    throw new ValidationError('Company name is required');
  }

  const name = (input.contactName || input.contactPerson?.name || '').trim();
  const email = (input.email || input.contactPerson?.email || '').trim();
  const phone = (input.phone || input.contactPerson?.phone || '').trim();
  const designation = (input.designation || input.contactPerson?.designation || '').trim();
  const alternatePhone = (input.contactPerson?.alternatePhone || '').trim();

  const normEmail = normalizeEmail(email);
  const normPhone = normalizePhone(phone);

  // Duplicate Check
  const dupCheck = await checkProspectDuplicate(normEmail, normPhone);

  // Generate unique Prospect Code (DC-XXXX)
  const count = await ProspectModel.countDocuments();
  const prospectCode = `DC-${String(count + 1).padStart(4, '0')}`;

  // Resolve assigned owner (Defaults to the user who adds the prospect, same as Lead Management)
  let ownerId = input.assignedOwnerId ? new Types.ObjectId(input.assignedOwnerId) : null;
  let ownerName = input.assignedOwnerName;
  if (!ownerName || ownerName === actor.fullName) {
    if (actor.employeeId) {
      ownerId = new Types.ObjectId(actor.employeeId);
    }
    ownerName = actor.fullName;
  } else if (!ownerId && ownerName) {
    const emp = await EmployeeModel.findOne({ fullName: new RegExp(`^${ownerName}$`, 'i') }).lean();
    if (emp) ownerId = emp._id as any;
  }
  if (!ownerId && actor.employeeId) {
    ownerId = new Types.ObjectId(actor.employeeId);
    ownerName = ownerName || actor.fullName;
  }

  const notesList = [];
  if (input.notes?.trim()) {
    notesList.push({
      noteId: randomUUID(),
      authorId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
      authorName: actor.fullName,
      text: input.notes.trim(),
      createdAt: new Date(),
    });
  }

  const prospect = new ProspectModel({
    prospectCode,
    companyName,
    contactPerson: {
      name: name || undefined,
      email: email || undefined,
      phone: phone || undefined,
      alternatePhone: alternatePhone || undefined,
      designation: designation || undefined,
    },
    website: input.website?.trim(),
    location: input.location?.trim() || 'Bengaluru, India',
    industry: input.industry?.trim() || 'Other',
    source: input.source?.trim() || 'Manual Entry',
    serviceRequirement: input.serviceRequirement?.trim(),
    estimatedBudgetRupees: Number(input.estimatedBudgetRupees) || 0,
    status: dupCheck.isDuplicate ? 'Potential Duplicate' : 'Pending',
    verificationStatus: 'Pending',
    isDuplicate: dupCheck.isDuplicate,
    duplicateStatus: dupCheck.duplicateStatus,
    duplicateDetails: dupCheck.details,
    normalizedEmail: normEmail || undefined,
    normalizedPhone: normPhone || undefined,
    assignedOwnerId: ownerId,
    assignedOwnerName: ownerName || 'Aman S.',
    collectedById: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    collectedByName: actor.fullName,
    notes: notesList,
    verificationHistory: [
      {
        action: 'Record Collected',
        performedBy: actor.fullName,
        performedAt: new Date(),
        details: `Prospect added via ${input.source || 'Manual Entry'}.`,
      },
    ],
  });

  await prospect.save();

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'BUSINESS_RECORD_CREATED',
    targetResource: 'prospects',
    targetId: prospect._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      prospectCode: { next: prospect.prospectCode },
      companyName: { next: prospect.companyName },
    },
  });

  return prospect.toObject();
}

export async function updateProspect(
  id: string,
  input: Partial<{
    companyName: string;
    contactPerson: {
      name?: string;
      email?: string;
      phone?: string;
      alternatePhone?: string;
      designation?: string;
    };
    website?: string;
    location?: string;
    industry?: string;
    source?: string;
    serviceRequirement?: string;
    estimatedBudgetRupees?: number;
    assignedOwnerId?: string;
    assignedOwnerName?: string;
  }>,
  actor: AuthActorContext
): Promise<IProspect> {
  const prospect = await ProspectModel.findById(id);
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  if (input.companyName) prospect.companyName = input.companyName.trim();
  if (input.contactPerson) {
    prospect.contactPerson = {
      ...prospect.contactPerson,
      ...input.contactPerson,
    };
  }
  if (input.website !== undefined) prospect.website = input.website.trim();
  if (input.location !== undefined) prospect.location = input.location.trim();
  if (input.industry !== undefined) prospect.industry = input.industry.trim();
  if (input.source !== undefined) prospect.source = input.source.trim();
  if (input.serviceRequirement !== undefined) prospect.serviceRequirement = input.serviceRequirement.trim();
  if (input.estimatedBudgetRupees !== undefined) prospect.estimatedBudgetRupees = Number(input.estimatedBudgetRupees) || 0;

  if (input.assignedOwnerId !== undefined) {
    prospect.assignedOwnerId = input.assignedOwnerId ? new Types.ObjectId(input.assignedOwnerId) : null;
    if (input.assignedOwnerName) prospect.assignedOwnerName = input.assignedOwnerName;
  } else if (input.assignedOwnerName) {
    prospect.assignedOwnerName = input.assignedOwnerName;
    const emp = await EmployeeModel.findOne({ fullName: new RegExp(`^${input.assignedOwnerName}$`, 'i') }).lean();
    if (emp) prospect.assignedOwnerId = emp._id as any;
  }

  // Re-normalize and re-check duplicates if email or phone changed
  if (prospect.contactPerson.email) {
    prospect.normalizedEmail = normalizeEmail(prospect.contactPerson.email);
  }
  if (prospect.contactPerson.phone) {
    prospect.normalizedPhone = normalizePhone(prospect.contactPerson.phone);
  }

  const dupCheck = await checkProspectDuplicate(prospect.normalizedEmail, prospect.normalizedPhone, id);
  prospect.isDuplicate = dupCheck.isDuplicate;
  prospect.duplicateStatus = dupCheck.duplicateStatus;
  prospect.duplicateDetails = dupCheck.details;

  prospect.verificationHistory.push({
    action: 'Record Modified',
    performedBy: actor.fullName,
    performedAt: new Date(),
    details: 'Prospect details updated.',
  });

  await prospect.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'prospects',
    targetId: prospect._id.toString(),
    outcome: 'SUCCESS',
  });

  return prospect.toObject();
}

export async function verifyProspect(
  id: string,
  decision: 'Verified' | 'Rejected',
  notes: string = '',
  actor: AuthActorContext
): Promise<IProspect> {
  const prospect = await ProspectModel.findById(id);
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  prospect.verificationStatus = decision;
  prospect.status = decision;
  prospect.verificationInfo = {
    verifiedBy: actor.fullName,
    verifiedAt: new Date(),
    notes: notes.trim(),
    decision,
  };

  prospect.verificationHistory.push({
    action: decision === 'Verified' ? 'Record Verified' : 'Record Rejected',
    performedBy: actor.fullName,
    performedAt: new Date(),
    details: notes.trim() || `Marked ${decision} by reviewer.`,
  });

  await prospect.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: decision === 'Verified' ? 'PROSPECT_VERIFIED' : 'PROSPECT_REJECTED',
    targetResource: 'prospects',
    targetId: prospect._id.toString(),
    outcome: 'SUCCESS',
    metadata: {
      decision: { next: decision },
      notes: { next: notes },
    },
  });

  return prospect.toObject();
}

export async function resolveDuplicate(
  id: string,
  action: 'mark_unique' | 'reject',
  notes: string = '',
  actor: AuthActorContext
): Promise<IProspect> {
  const prospect = await ProspectModel.findById(id);
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  if (action === 'mark_unique') {
    prospect.isDuplicate = false;
    prospect.duplicateStatus = 'Resolved Unique';
    prospect.verificationHistory.push({
      action: 'Duplicate Resolved: Unique',
      performedBy: actor.fullName,
      performedAt: new Date(),
      details: notes.trim() || 'Marked unique by reviewer after inspecting matching records.',
    });
  } else if (action === 'reject') {
    prospect.isDuplicate = true;
    prospect.duplicateStatus = 'Confirmed';
    prospect.verificationStatus = 'Rejected';
    prospect.status = 'Rejected';
    prospect.verificationHistory.push({
      action: 'Duplicate Resolved: Rejected',
      performedBy: actor.fullName,
      performedAt: new Date(),
      details: notes.trim() || 'Confirmed duplicate and rejected.',
    });
  }

  await prospect.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'DUPLICATE_RESOLVED',
    targetResource: 'prospects',
    targetId: prospect._id.toString(),
    outcome: 'SUCCESS',
    metadata: { action: { next: action } },
  });

  return prospect.toObject();
}

export async function addProspectNote(
  id: string,
  text: string,
  actor: AuthActorContext
): Promise<IProspect> {
  if (!text || !text.trim()) {
    throw new ValidationError('Note text is required');
  }

  const prospect = await ProspectModel.findById(id);
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  const newNote = {
    noteId: randomUUID(),
    authorId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    authorName: actor.fullName,
    text: text.trim(),
    createdAt: new Date(),
  };

  prospect.notes.push(newNote);
  prospect.verificationHistory.push({
    action: 'Note Added',
    performedBy: actor.fullName,
    performedAt: new Date(),
    details: text.trim().slice(0, 100),
  });

  await prospect.save();
  return prospect.toObject();
}

// ==========================================
// 2. PROSPECT TO LEAD CONVERSION
// ==========================================

export async function convertProspectToLead(
  id: string,
  actor: AuthActorContext
): Promise<{ prospect: IProspect; lead: any }> {
  const prospect = await ProspectModel.findById(id);
  if (!prospect || prospect.isDeleted) {
    throw new NotFoundError('Prospect not found');
  }

  // Idempotency: if already converted, return existing linked lead
  if (prospect.convertedLeadId) {
    const existingLead = await LeadModel.findById(prospect.convertedLeadId).lean();
    if (existingLead) {
      return { prospect: prospect.toObject(), lead: existingLead };
    }
  }

  // Create lead in Lead Management
  const lead = await createLead(
    {
      companyName: prospect.companyName,
      contactPerson: {
        name: prospect.contactPerson.name || 'Contact Person',
        email: prospect.contactPerson.email,
        phone: prospect.contactPerson.phone,
        designation: prospect.contactPerson.designation,
      },
      website: prospect.website,
      location: prospect.location || 'Bengaluru, India',
      source: prospect.source || 'Website',
      serviceInterest: prospect.serviceRequirement || 'CRM Implementation',
      budgetRupeesMin: prospect.estimatedBudgetRupees || 1500000,
      budgetRupeesMax: (prospect.estimatedBudgetRupees || 1500000) * 1.5,
      status: 'New',
      priority: 'High',
      originatingProspectId: prospect._id.toString(),
      assignedEmployeeId: prospect.assignedOwnerId ? prospect.assignedOwnerId.toString() : undefined,
    },
    actor
  );

  // Link prospect
  prospect.status = 'Converted to Lead';
  prospect.verificationStatus = 'Converted to Lead';
  prospect.convertedLeadId = lead._id;
  prospect.verificationHistory.push({
    action: 'Converted to Lead',
    performedBy: actor.fullName,
    performedAt: new Date(),
    details: `Successfully converted into Lead ${lead.leadCode}.`,
  });

  await prospect.save();

  // Audit
  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'PROSPECT_CONVERTED_TO_LEAD',
    targetResource: 'prospects',
    targetId: prospect._id!.toString(),
    outcome: 'SUCCESS',
    metadata: {
      leadId: { next: lead._id?.toString() || '' },
      leadCode: { next: lead.leadCode },
    },
  });

  return { prospect: prospect.toObject(), lead };
}

// ==========================================
// 3. FORMS MANAGEMENT & FORM BUILDER
// ==========================================

export async function queryForms(filters: { search?: string; status?: string }): Promise<any[]> {
  const query: any = { isDeleted: false };
  if (filters.status && filters.status !== 'All') {
    query.status = filters.status;
  }
  if (filters.search && filters.search.trim()) {
    const regex = new RegExp(filters.search.trim(), 'i');
    query.$or = [{ title: regex }, { purpose: regex }, { description: regex }];
  }

  const forms = await CollectionFormModel.find(query).sort({ updatedAt: -1 }).lean();
  return forms.map((f) => ({
    ...f,
    fieldsCount: f.fields?.length || 0,
  }));
}

export async function getFormById(id: string): Promise<any> {
  const form = await CollectionFormModel.findById(id).lean();
  if (!form || form.isDeleted) {
    throw new NotFoundError('Form not found');
  }
  return form;
}

export async function getFormBySlug(slug: string): Promise<any> {
  const form = await CollectionFormModel.findOne({ slug: slug.toLowerCase(), isDeleted: false }).lean();
  if (!form) {
    throw new NotFoundError('Form not found or has been unpublished');
  }
  return form;
}

export async function createForm(
  input: {
    title: string;
    description?: string;
    purpose?: string;
    status?: 'Draft' | 'Active' | 'Inactive';
    fields?: any[];
    settings?: any;
  },
  actor: AuthActorContext
): Promise<ICollectionForm> {
  const title = input.title?.trim();
  if (!title) throw new ValidationError('Form title is required');

  const count = await CollectionFormModel.countDocuments();
  const formId = `FORM-${String(count + 1).padStart(3, '0')}`;
  const baseSlug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const slug = `${baseSlug}-${formId.toLowerCase()}`;

  const form = new CollectionFormModel({
    formId,
    title,
    slug,
    description: input.description?.trim(),
    purpose: input.purpose?.trim() || 'General Enquiry',
    status: input.status || 'Active',
    fields: input.fields || [],
    settings: {
      successMessage: 'Thank you! Your information has been received successfully.',
      duplicateHandling: 'flag_as_duplicate',
      submitButtonText: 'Submit',
      ...input.settings,
    },
    submissionsCount: 0,
    createdById: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    createdByName: actor.fullName,
    publishedAt: input.status === 'Active' ? new Date() : null,
  });

  await form.save();
  return form.toObject();
}

export async function updateForm(
  id: string,
  input: Partial<ICollectionForm>,
  actor: AuthActorContext
): Promise<ICollectionForm> {
  const form = await CollectionFormModel.findById(id);
  if (!form || form.isDeleted) throw new NotFoundError('Form not found');

  if (input.title) form.title = input.title.trim();
  if (input.description !== undefined) form.description = input.description?.trim();
  if (input.purpose) form.purpose = input.purpose.trim();
  if (input.status) {
    form.status = input.status;
    if (input.status === 'Active' && !form.publishedAt) {
      form.publishedAt = new Date();
    }
  }
  if (input.fields) form.fields = input.fields;
  if (input.settings) {
    form.settings = { ...form.settings, ...input.settings };
  }

  await form.save();
  return form.toObject();
}

export async function duplicateForm(id: string, actor: AuthActorContext): Promise<ICollectionForm> {
  const original = await CollectionFormModel.findById(id).lean();
  if (!original || original.isDeleted) throw new NotFoundError('Form not found');

  const count = await CollectionFormModel.countDocuments();
  const formId = `FORM-${String(count + 1).padStart(3, '0')}`;
  const slug = `${original.slug}-copy-${formId.toLowerCase()}`;

  const copy = new CollectionFormModel({
    ...original,
    _id: new Types.ObjectId(),
    formId,
    title: `${original.title} (Copy)`,
    slug,
    status: 'Draft',
    submissionsCount: 0,
    createdById: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    createdByName: actor.fullName,
    publishedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  await copy.save();
  return copy.toObject();
}

export async function deleteForm(id: string, _actor: AuthActorContext): Promise<void> {
  const form = await CollectionFormModel.findById(id);
  if (!form || form.isDeleted) throw new NotFoundError('Form not found');
  form.isDeleted = true;
  form.deletedAt = new Date();
  await form.save();
}

// Public Submission Handler
export async function submitPublicForm(
  identifier: string,
  answers: Record<string, any>
): Promise<{ success: boolean; message: string; prospectCode: string }> {
  let form = await CollectionFormModel.findOne({ slug: identifier.toLowerCase(), isDeleted: false });
  if (!form) {
    if (Types.ObjectId.isValid(identifier)) {
      form = await CollectionFormModel.findById(identifier);
    }
  }

  if (!form || form.isDeleted || form.status === 'Inactive') {
    throw new ValidationError('This form is currently not accepting submissions.');
  }

  // Extract prospect attributes using form field mapping
  let contactName = '';
  let email = '';
  let phone = '';
  let companyName = '';
  let designation = '';
  let website = '';
  let location = '';
  let serviceRequirement = '';
  let notes = '';

  for (const field of form.fields) {
    const val = answers[field.id] || answers[field.label];
    if (field.required && (!val || String(val).trim() === '')) {
      throw new ValidationError(`Field "${field.label}" is required.`);
    }

    if (val !== undefined && val !== null) {
      const strVal = String(val).trim();
      switch (field.mappingField) {
        case 'contactName':
          contactName = strVal;
          break;
        case 'email':
          email = strVal;
          break;
        case 'phone':
          phone = strVal;
          break;
        case 'companyName':
          companyName = strVal;
          break;
        case 'designation':
          designation = strVal;
          break;
        case 'website':
          website = strVal;
          break;
        case 'location':
          location = strVal;
          break;
        case 'serviceRequirement':
          serviceRequirement = strVal;
          break;
        case 'notes':
          notes += `${field.label}: ${strVal}\n`;
          break;
        default:
          notes += `${field.label}: ${strVal}\n`;
          break;
      }
    }
  }

  if (!companyName) {
    companyName = contactName ? `${contactName}'s Company` : 'Web Form Prospect';
  }

  const normEmail = normalizeEmail(email);
  const normPhone = normalizePhone(phone);
  const dupCheck = await checkProspectDuplicate(normEmail, normPhone);

  const count = await ProspectModel.countDocuments();
  const prospectCode = `DC-${String(count + 1).padStart(4, '0')}`;

  const prospect = new ProspectModel({
    prospectCode,
    companyName,
    contactPerson: {
      name: contactName || undefined,
      email: email || undefined,
      phone: phone || undefined,
      designation: designation || undefined,
    },
    website: website || undefined,
    location: location || 'Bengaluru, India',
    source: form.settings.sourceName || 'Website Forms',
    sourceDetails: {
      formId: form._id,
      formName: form.title,
    },
    serviceRequirement: serviceRequirement || undefined,
    status: dupCheck.isDuplicate ? 'Potential Duplicate' : 'Pending',
    verificationStatus: 'Pending',
    isDuplicate: dupCheck.isDuplicate,
    duplicateStatus: dupCheck.duplicateStatus,
    duplicateDetails: dupCheck.details,
    normalizedEmail: normEmail || undefined,
    normalizedPhone: normPhone || undefined,
    assignedOwnerId: form.settings.defaultOwnerId || null,
    assignedOwnerName: form.settings.defaultOwnerName || 'Aman S.',
    notes: notes.trim()
      ? [
          {
            noteId: randomUUID(),
            authorName: 'System (Web Form Intake)',
            text: notes.trim(),
            createdAt: new Date(),
          },
        ]
      : [],
    verificationHistory: [
      {
        action: 'Record Collected',
        performedBy: 'System',
        performedAt: new Date(),
        details: `Submitted via published form "${form.title}"`,
      },
    ],
  });

  await prospect.save();

  // Increment submission counter on form
  form.submissionsCount = (form.submissionsCount || 0) + 1;
  await form.save();

  return {
    success: true,
    message: form.settings.successMessage || 'Thank you! Your information has been received.',
    prospectCode,
  };
}

// ==========================================
// 4. CSV IMPORT PROCESSING
// ==========================================

export async function validateCsvData(
  rows: Record<string, string>[],
  mapping: Record<string, string>
): Promise<{
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  previewRows: Array<{
    rowIndex: number;
    data: any;
    isValid: boolean;
    isDuplicate: boolean;
    errors: string[];
  }>;
}> {
  const previewRows = [];
  let validCount = 0;
  let invalidCount = 0;
  let duplicateCount = 0;

  for (let i = 0; i < rows.length; i++) {
    const raw = rows[i];
    const errors: string[] = [];

    // Map fields
    const company = (raw[mapping.companyName] || raw['Company'] || raw['Company Name'] || '').trim();
    const contactName = (raw[mapping.contactName] || raw['Full Name'] || raw['Name'] || raw['Contact Name'] || '').trim();
    const email = (raw[mapping.email] || raw['Email'] || raw['Email ID'] || '').trim();
    const phone = (raw[mapping.phone] || raw['Phone'] || raw['Mobile'] || '').trim();
    const source = (raw[mapping.source] || raw['Source'] || raw['Lead Source'] || 'CSV Import').trim();

    if (!company) errors.push('Company name is required');
    if (!contactName) errors.push('Contact name is required');

    let isDup = false;
    if (email || phone) {
      const dup = await checkProspectDuplicate(normalizeEmail(email), normalizePhone(phone));
      if (dup.isDuplicate) {
        isDup = true;
        duplicateCount++;
      }
    }

    const isValid = errors.length === 0;
    if (isValid) validCount++;
    else invalidCount++;

    previewRows.push({
      rowIndex: i + 1,
      data: {
        companyName: company,
        contactName,
        email,
        phone,
        source,
      },
      isValid,
      isDuplicate: isDup,
      errors,
    });
  }

  return {
    totalRows: rows.length,
    validRows: validCount,
    invalidRows: invalidCount,
    duplicateRows: duplicateCount,
    previewRows,
  };
}

export async function executeCsvImport(
  filename: string,
  rows: Record<string, string>[],
  mapping: Record<string, string>,
  actor: AuthActorContext
): Promise<{
  importedCount: number;
  skippedCount: number;
  failedCount: number;
  jobId: string;
}> {
  const validation = await validateCsvData(rows, mapping);
  let importedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const errorsList: any[] = [];

  const existingCount = await ProspectModel.countDocuments();

  for (let i = 0; i < validation.previewRows.length; i++) {
    const item = validation.previewRows[i];
    if (!item.isValid) {
      failedCount++;
      errorsList.push({ row: item.rowIndex, error: item.errors.join('; ') });
      continue;
    }

    try {
      const prospectCode = `DC-${String(existingCount + importedCount + 1).padStart(4, '0')}`;
      const normEmail = normalizeEmail(item.data.email);
      const normPhone = normalizePhone(item.data.phone);

      const prospect = new ProspectModel({
        prospectCode,
        companyName: item.data.companyName,
        contactPerson: {
          name: item.data.contactName,
          email: item.data.email || undefined,
          phone: item.data.phone || undefined,
        },
        source: item.data.source || 'CSV Import',
        status: item.isDuplicate ? 'Potential Duplicate' : 'Pending',
        verificationStatus: 'Pending',
        isDuplicate: item.isDuplicate,
        duplicateStatus: item.isDuplicate ? 'Possible' : 'None',
        normalizedEmail: normEmail || undefined,
        normalizedPhone: normPhone || undefined,
        assignedOwnerId: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
        assignedOwnerName: actor.fullName,
        verificationHistory: [
          {
            action: 'Record Imported',
            performedBy: actor.fullName,
            performedAt: new Date(),
            details: `Imported via file ${filename}.`,
          },
        ],
      });

      await prospect.save();
      importedCount++;
    } catch (err: any) {
      failedCount++;
      errorsList.push({ row: item.rowIndex, error: err.message });
    }
  }

  const jobId = `IMP-${Date.now().toString().slice(-6)}`;
  const importJob = new ImportJobModel({
    jobId,
    filename,
    totalRows: rows.length,
    validRows: validation.validRows,
    importedRows: importedCount,
    skippedRows: skippedCount,
    failedRows: failedCount,
    duplicateRows: validation.duplicateRows,
    status: 'Completed',
    fieldMapping: mapping,
    errors: errorsList,
    importedById: actor.employeeId ? new Types.ObjectId(actor.employeeId) : null,
    importedByName: actor.fullName,
  });

  await importJob.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'CSV_IMPORT_COMPLETED',
    targetResource: 'prospects',
    targetId: jobId,
    outcome: 'SUCCESS',
    metadata: {
      filename: { next: filename },
      imported: { next: importedCount },
      failed: { next: failedCount },
    },
  });

  return {
    importedCount,
    skippedCount,
    failedCount,
    jobId,
  };
}

export async function getImportJobs(): Promise<IImportJob[]> {
  return ImportJobModel.find().sort({ createdAt: -1 }).limit(20).lean();
}

// ==========================================
// 5. CAPTURE SOURCES MANAGEMENT
// ==========================================

export async function queryCaptureSources(): Promise<any[]> {
  let sources = await CaptureSourceModel.find({ isDeleted: false }).sort({ createdAt: 1 }).lean();

  if (sources.length === 0) {
    // Seed default sources if collection is empty
    for (const src of DEFAULT_CAPTURE_SOURCES) {
      await CaptureSourceModel.create({
        ...src,
        config: {
          publicUrl: `https://crm.dreambytesolutions.com/forms/${src.sourceId.toLowerCase()}`,
        },
      });
    }
    sources = await CaptureSourceModel.find({ isDeleted: false }).sort({ createdAt: 1 }).lean();
  } else {
    // Ensure Meta Ads source exists in database
    const hasMeta = sources.some(
      (s) => s.type === 'meta_ads' || s.sourceId === 'SRC-META-00' || /meta|facebook/i.test(s.name)
    );
    if (!hasMeta) {
      const metaDoc = await CaptureSourceModel.create({
        sourceId: 'SRC-META-00',
        name: 'Meta / Facebook Ads',
        type: 'meta_ads',
        description: 'Direct webhook & Graph API sync for Facebook & Instagram Lead Ads',
        status: 'Active',
        prospectsCount: 0,
        config: {
          publicUrl: 'https://crm.dreambytesolutions.com/forms/src-meta-00',
        },
      });
      sources.unshift(metaDoc.toObject());
    }
  }

  // Sort so Meta Ads is prominently at the very top
  sources.sort((a, b) => {
    if (a.type === 'meta_ads') return -1;
    if (b.type === 'meta_ads') return 1;
    return 0;
  });

  // Aggregate actual prospect counts dynamically
  const countsBySource = await ProspectModel.aggregate([
    { $match: { isDeleted: false } },
    { $group: { _id: '$source', count: { $sum: 1 } } },
  ]);

  const countMap = new Map<string, number>();
  countsBySource.forEach((c) => countMap.set(c._id, c.count));

  return sources.map((s) => ({
    ...s,
    prospectsCount: (countMap.get(s.name) || 0) + (s.prospectsCount || 0),
  }));
}

export async function toggleCaptureSource(id: string, actor: AuthActorContext): Promise<ICaptureSource> {
  const source = await CaptureSourceModel.findById(id);
  if (!source || source.isDeleted) throw new NotFoundError('Capture source not found');

  source.status = source.status === 'Active' ? 'Inactive' : 'Active';
  await source.save();

  await recordAuditEvent({
    actorUserId: actor.userId,
    actorEmployeeId: actor.employeeId,
    actorName: actor.fullName,
    primaryRole: actor.role,
    requestId: actor.requestId || randomUUID(),
    module: 'data_collection',
    action: 'CAPTURE_SOURCE_TOGGLED',
    targetResource: 'capture_sources',
    targetId: source._id.toString(),
    outcome: 'SUCCESS',
    metadata: { status: { next: source.status } },
  });

  return source.toObject();
}

export async function createCaptureSource(
  input: {
    name: string;
    type: any;
    description: string;
    status?: 'Active' | 'Inactive';
    config?: any;
  },
  actor: AuthActorContext
): Promise<ICaptureSource> {
  const count = await CaptureSourceModel.countDocuments();
  const sourceId = `SRC-${String(count + 1).padStart(3, '0')}`;

  const source = new CaptureSourceModel({
    sourceId,
    name: input.name.trim(),
    type: input.type,
    description: input.description.trim(),
    status: input.status || 'Active',
    prospectsCount: 0,
    config: input.config || {},
  });

  await source.save();
  return source.toObject();
}

export async function searchAssignees(searchQuery?: string): Promise<Array<{
  _id: string;
  employeeCode: string;
  fullName: string;
  designation?: string;
  department?: string;
  workEmail?: string;
  workPhone?: string;
  avatarUrl?: string;
}>> {
  const query: any = {
    employmentStatus: { $ne: 'Terminated' },
  };

  if (searchQuery?.trim()) {
    const q = searchQuery.trim();
    const regex = new RegExp(q, 'i');
    query.$or = [
      { fullName: regex },
      { employeeCode: regex },
      { workPhone: regex },
      { workEmail: regex },
      { designation: regex },
      { department: regex },
    ];
  }

  const employees = await EmployeeModel.find(query)
    .select('_id employeeCode fullName designation department workEmail workPhone avatarUrl')
    .sort({ fullName: 1 })
    .limit(50)
    .lean();

  return employees.map((emp) => ({
    _id: (emp._id as Types.ObjectId).toString(),
    employeeCode: emp.employeeCode,
    fullName: emp.fullName,
    designation: emp.designation,
    department: emp.department,
    workEmail: emp.workEmail,
    workPhone: emp.workPhone,
    avatarUrl: emp.avatarUrl,
  }));
}
