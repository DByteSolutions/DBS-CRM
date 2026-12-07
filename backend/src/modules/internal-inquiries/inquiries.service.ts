import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { AuditLogModel } from '../../models/access/index.js';
import {
  IInternalInquiry,
  InquiryApprovalModel,
  InquiryAssignmentHistoryModel,
  InquiryAttachmentModel,
  InquiryInternalNoteModel,
  InquiryUpdateModel,
  InquiryVisibilityScope,
  InternalInquiryModel,
} from '../../models/communication/inquiry.model.js';
import { EmployeeModel, TeamMembershipModel, TeamModel } from '../../models/identity/index.js';
import { ProjectModel } from '../../models/projects/index.js';
import { CounterModel } from '../../models/system/index.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import {
  AssignInquiryBody,
  BulkInquiryActionBody,
  CreateInquiryBody,
  ListInquiriesQuery,
  ResolveInquiryBody,
  UpdateInquiryBody,
  UploadInquiryAttachmentBody,
} from './inquiries.validation.js';

const INQUIRY_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'inquiries');
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_ATTACHMENT_EXTS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.zip',
]);

type InquiryLean = IInternalInquiry & { _id: Types.ObjectId };

function sanitizePlainText(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function isAdminOrHr(actor: AuthenticatedActor): { isAdmin: boolean; isHr: boolean; isManager: boolean } {
  const role = actor.user.primaryRole;
  const isAdmin = role === 'SUPER_ADMIN';
  const isHr = role === 'HR';
  const isManager = role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER';
  return { isAdmin, isHr, isManager };
}

function resolveVisibilityForRole(role: string): {
  classification: IInternalInquiry['visibilityClassification'];
  scope: InquiryVisibilityScope;
} {
  if (role === 'SUPER_ADMIN') {
    return { classification: 'Admin Inquiry', scope: 'ADMIN_ONLY' };
  }
  if (role === 'HR') {
    return { classification: 'HR Inquiry', scope: 'ADMIN_ONLY' };
  }
  if (role === 'SALES_MANAGER' || role === 'PROJECT_MANAGER') {
    return { classification: 'Manager Inquiry', scope: 'HR_ADMIN' };
  }
  return { classification: 'Employee Inquiry', scope: 'MANAGER_HR_ADMIN' };
}

async function resolveManagerChain(employeeId: Types.ObjectId): Promise<Types.ObjectId[]> {
  const chain: Types.ObjectId[] = [];
  let currentId: Types.ObjectId | null = employeeId;
  const visited = new Set<string>([employeeId.toHexString()]);

  for (let depth = 0; depth < 4 && currentId; depth += 1) {
    const emp: { reportingManagerId?: Types.ObjectId | null } | null =
      await EmployeeModel.findById(currentId)
        .select('reportingManagerId')
        .lean<{ reportingManagerId?: Types.ObjectId | null } | null>()
        .exec();
    const mgrId: Types.ObjectId | null = emp?.reportingManagerId ?? null;
    if (!mgrId) break;
    const hex = mgrId.toHexString();
    if (visited.has(hex)) break;
    visited.add(hex);
    chain.push(mgrId);
    currentId = mgrId;
  }
  return chain;
}

async function getActorTeamIds(employeeId: Types.ObjectId): Promise<Types.ObjectId[]> {
  const memberships = await TeamMembershipModel.find({ employeeId })
    .select('teamId')
    .lean<Array<{ teamId: Types.ObjectId }>>()
    .exec();
  return memberships.map((m) => m.teamId);
}

async function generateInquiryNumber(): Promise<string> {
  const counter = await CounterModel.findOneAndUpdate(
    { key: 'internal_inquiry' },
    { $inc: { seq: 1 }, $setOnInsert: { prefix: 'INQ' } },
    { new: true, upsert: true }
  ).exec();
  const num = 1000 + (counter?.seq ?? 1);
  return `INQ-${num}`;
}

export async function canActorViewInquiry(
  inquiry: InquiryLean,
  actor: AuthenticatedActor
): Promise<boolean> {
  const empId = actor.employee.id;
  const { isAdmin, isHr } = isAdminOrHr(actor);

  // 1. Originator always sees their own inquiry
  if (inquiry.requesterEmployeeId.toHexString() === empId) {
    return true;
  }

  // Drafts are strictly private to the creator
  if (inquiry.status === 'DRAFT') {
    return false;
  }

  // 2. Super Admin sees all submitted inquiries
  if (isAdmin) {
    return true;
  }

  // 3. Explicit assignee or participant or current approver
  if (inquiry.assignedUserId && inquiry.assignedUserId.toHexString() === empId) {
    return true;
  }
  if (
    inquiry.currentApproverEmployeeId &&
    inquiry.currentApproverEmployeeId.toHexString() === empId
  ) {
    return true;
  }
  if (inquiry.allowedParticipantIds?.some((id) => id.toHexString() === empId)) {
    return true;
  }

  // 4. Assigned internal team membership
  if (inquiry.assignedTeamId) {
    const teamIds = await getActorTeamIds(new Types.ObjectId(empId));
    if (teamIds.some((t) => t.toHexString() === inquiry.assignedTeamId?.toHexString())) {
      return true;
    }
  }

  // 5. Organizational hierarchy visibility
  if (inquiry.visibilityScope === 'ADMIN_ONLY') {
    return false;
  }
  if (inquiry.visibilityScope === 'HR_ADMIN') {
    return isHr;
  }
  // MANAGER_HR_ADMIN
  if (isHr) {
    return true;
  }
  if (inquiry.managerIds?.some((m) => m.toHexString() === empId)) {
    return true;
  }
  return false;
}

export function canActorViewInternalNotes(
  inquiry: InquiryLean,
  actor: AuthenticatedActor
): boolean {
  const { isAdmin, isHr, isManager } = isAdminOrHr(actor);
  if (isAdmin || isHr) return true;
  if (inquiry.requesterEmployeeId.toHexString() === actor.employee.id) {
    // Requesters do NOT see confidential internal notes
    return false;
  }
  if (inquiry.assignedUserId?.toHexString() === actor.employee.id) return true;
  if (isManager && inquiry.managerIds?.some((m) => m.toHexString() === actor.employee.id)) {
    return true;
  }
  return false;
}

function serializeInquiry(doc: InquiryLean) {
  return {
    id: doc._id.toHexString(),
    inquiryNumber: doc.inquiryNumber,
    title: doc.title,
    category: doc.category,
    description: doc.description,
    requesterEmployeeId: doc.requesterEmployeeId.toHexString(),
    requesterName: doc.requesterName,
    requesterDesignation: doc.requesterDesignation,
    requesterRole: doc.requesterRole,
    department: doc.department,
    projectId: doc.projectId ? doc.projectId.toHexString() : null,
    projectName: doc.projectName || '',
    visibilityClassification: doc.visibilityClassification,
    visibilityScope: doc.visibilityScope,
    assignedTeamId: doc.assignedTeamId ? doc.assignedTeamId.toHexString() : null,
    assignedTeamName: doc.assignedTeamName || '',
    assignedUserId: doc.assignedUserId ? doc.assignedUserId.toHexString() : null,
    assignedUserName: doc.assignedUserName || '',
    priority: doc.priority,
    status: doc.status,
    approvalRequired: doc.approvalRequired,
    approvalStatus: doc.approvalStatus,
    currentApprovalLevel: doc.currentApprovalLevel,
    totalApprovalLevels: doc.totalApprovalLevels,
    currentApproverEmployeeId: doc.currentApproverEmployeeId
      ? doc.currentApproverEmployeeId.toHexString()
      : null,
    currentApproverName: doc.currentApproverName || '',
    escalated: doc.escalated,
    escalationLevel: doc.escalationLevel,
    escalationReason: doc.escalationReason || '',
    dueAt: doc.dueAt ? new Date(doc.dueAt).toISOString() : null,
    submittedAt: doc.submittedAt ? new Date(doc.submittedAt).toISOString() : null,
    resolvedAt: doc.resolvedAt ? new Date(doc.resolvedAt).toISOString() : null,
    resolvedByName: doc.resolvedByName || '',
    closedAt: doc.closedAt ? new Date(doc.closedAt).toISOString() : null,
    closedByName: doc.closedByName || '',
    resolutionSummary: doc.resolutionSummary || '',
    rootCauseAction: doc.rootCauseAction || '',
    linkedRequestId: doc.linkedRequestId || '',
    reopenedCount: doc.reopenedCount,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

async function resolveInquiryOrThrow(id: string): Promise<InquiryLean> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid inquiry identifier.');
  }
  const doc = await InternalInquiryModel.findOne({
    _id: new Types.ObjectId(id),
    isDeleted: false,
  })
    .lean<InquiryLean | null>()
    .exec();
  if (!doc) {
    throw new NotFoundError('Inquiry not found.');
  }
  return doc;
}

export async function createInquiry(
  actor: AuthenticatedActor,
  input: CreateInquiryBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const { classification, scope } = resolveVisibilityForRole(actor.user.primaryRole);
  const managerIds = await resolveManagerChain(empObjId);

  let assignedTeamId: Types.ObjectId | null = null;
  let assignedTeamName = input.assignedTeamName?.trim() || '';
  if (input.assignedTeamId) {
    const team = await TeamModel.findOne({
      _id: new Types.ObjectId(input.assignedTeamId),
      isDeleted: false,
    })
      .select('name')
      .lean<{ name: string } | null>()
      .exec();
    if (!team) {
      throw new NotFoundError('Selected internal team was not found.');
    }
    assignedTeamId = new Types.ObjectId(input.assignedTeamId);
    assignedTeamName = team.name;
  }

  let projectId: Types.ObjectId | null = null;
  let projectName = '';
  if (input.projectId) {
    const project = await ProjectModel.findOne({
      _id: new Types.ObjectId(input.projectId),
      isDeleted: false,
    })
      .select('name')
      .lean<{ name: string } | null>()
      .exec();
    if (!project) {
      throw new NotFoundError('Selected project was not found.');
    }
    projectId = new Types.ObjectId(input.projectId);
    projectName = project.name;
  }

  let dueAt: Date | null = null;
  if (input.dueAt) {
    const parsed = new Date(input.dueAt);
    if (Number.isNaN(parsed.getTime())) {
      throw new ValidationError('Invalid due date format.');
    }
    dueAt = parsed;
  }

  const inquiryNumber = await generateInquiryNumber();
  const isDraft = Boolean(input.saveAsDraft);
  const initialStatus = isDraft ? 'DRAFT' : 'PENDING';
  const approvalRequired = Boolean(input.approvalRequired);
  const approvalStatus = !isDraft && approvalRequired ? 'PENDING' : 'NOT_REQUIRED';

  // Resolve initial approver when approvalRequired is true
  let currentApproverEmployeeId: Types.ObjectId | null = null;
  let currentApproverName = '';
  if (!isDraft && approvalRequired) {
    const candidateApproverId = managerIds[0] ?? null;
    if (candidateApproverId) {
      const mgr = await EmployeeModel.findById(candidateApproverId)
        .select('fullName')
        .lean<{ fullName: string } | null>()
        .exec();
      currentApproverEmployeeId = candidateApproverId;
      currentApproverName = mgr?.fullName ?? 'Reporting Manager';
    } else {
      const adminEmp = await EmployeeModel.findOne({
        _id: { $ne: empObjId },
        isDeleted: false,
        employmentStatus: 'Active',
      })
        .select('fullName')
        .lean<{ _id: Types.ObjectId; fullName: string } | null>()
        .exec();
      if (adminEmp) {
        currentApproverEmployeeId = adminEmp._id;
        currentApproverName = adminEmp.fullName;
      }
    }
  }

  const created = await withDatabaseTransaction(async (dbSession) => {
    const [doc] = await InternalInquiryModel.create(
      [
        {
          inquiryNumber,
          title: sanitizePlainText(input.title),
          category: input.category,
          description: sanitizePlainText(input.description),
          requesterUserId: new Types.ObjectId(actor.user.id),
          requesterEmployeeId: empObjId,
          requesterName: actor.employee.fullName,
          requesterDesignation: actor.employee.designation,
          requesterRole: actor.user.primaryRole,
          department: input.department || actor.employee.department,
          projectId,
          projectName,
          relatedEmployeeId: input.relatedEmployeeId
            ? new Types.ObjectId(input.relatedEmployeeId)
            : null,
          visibilityClassification: classification,
          visibilityScope: scope,
          managerIds,
          allowedParticipantIds: [],
          assignedTeamId,
          assignedTeamName,
          priority: input.priority,
          status: initialStatus,
          approvalRequired,
          approvalStatus,
          currentApprovalLevel: !isDraft && approvalRequired ? 1 : 0,
          totalApprovalLevels: approvalRequired ? 2 : 0,
          currentApproverEmployeeId,
          currentApproverName,
          dueAt,
          submittedAt: isDraft ? null : new Date(),
          linkedRequestId: input.linkedRequestId || '',
        },
      ],
      { session: dbSession }
    );

    if (!isDraft && approvalRequired) {
      await InquiryApprovalModel.create(
        [
          {
            inquiryId: doc._id,
            level: 1,
            stageLabel: managerIds[0] ? 'Manager / Lead Approval' : 'Admin / HR Approval',
            assignedApproverEmployeeId: currentApproverEmployeeId,
            assignedApproverName: currentApproverName || 'Authorized Approver',
            decision: 'PENDING',
          },
        ],
        { session: dbSession }
      );
    }

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'inquiries',
        action: 'BUSINESS_RECORD_CREATED',
        targetResource: 'internal_inquiries',
        targetId: doc._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { inquiryNumber, status: initialStatus, scope },
      },
      dbSession
    );

    if (!isDraft) {
      await createOutboxEvent(
        {
          eventType: 'inquiry.submitted',
          aggregateType: 'InternalInquiry',
          aggregateId: doc._id.toHexString(),
          payload: {
            inquiryNumber,
            title: doc.title,
            visibilityScope: scope,
            assignedTeamName,
          },
        },
        dbSession
      );
    }

    return doc;
  });

  return serializeInquiry(created.toObject() as InquiryLean);
}

export async function listInquiries(actor: AuthenticatedActor, query: ListInquiriesQuery) {
  const empObjId = new Types.ObjectId(actor.employee.id);
  const { isAdmin, isHr, isManager } = isAdminOrHr(actor);
  const actorTeamIds = await getActorTeamIds(empObjId);

  // Base visibility clause enforced at MongoDB query layer
  let visibilityFilter: Record<string, unknown> = {};
  if (isAdmin) {
    visibilityFilter = {
      $or: [{ status: { $ne: 'DRAFT' } }, { requesterEmployeeId: empObjId }],
    };
  } else {
    const visibleClauses: Record<string, unknown>[] = [
      { requesterEmployeeId: empObjId },
      {
        status: { $ne: 'DRAFT' },
        assignedUserId: empObjId,
      },
      {
        status: { $ne: 'DRAFT' },
        currentApproverEmployeeId: empObjId,
      },
      {
        status: { $ne: 'DRAFT' },
        allowedParticipantIds: empObjId,
      },
    ];
    if (actorTeamIds.length > 0) {
      visibleClauses.push({
        status: { $ne: 'DRAFT' },
        assignedTeamId: { $in: actorTeamIds },
      });
    }
    if (isHr) {
      visibleClauses.push({
        status: { $ne: 'DRAFT' },
        visibilityScope: { $in: ['MANAGER_HR_ADMIN', 'HR_ADMIN'] },
      });
    }
    if (isManager) {
      visibleClauses.push({
        status: { $ne: 'DRAFT' },
        visibilityScope: 'MANAGER_HR_ADMIN',
        managerIds: empObjId,
      });
    }
    visibilityFilter = { $or: visibleClauses };
  }

  // Tab-specific scoping
  const tabFilter: Record<string, unknown> = { isDeleted: false };
  if (query.tab === 'me') {
    tabFilter.requesterEmployeeId = empObjId;
  } else if (query.tab === 'team') {
    if (!isAdmin && !isHr && !isManager && actorTeamIds.length === 0) {
      throw new PermissionDeniedError('You do not have access to Team Inquiries.');
    }
    tabFilter.status = { $ne: 'DRAFT' };
    if (!isAdmin && !isHr) {
      tabFilter.$or = [
        { managerIds: empObjId },
        ...(actorTeamIds.length > 0 ? [{ assignedTeamId: { $in: actorTeamIds } }] : []),
      ];
    }
  } else if (query.tab === 'all') {
    if (!isAdmin && !isHr) {
      throw new PermissionDeniedError(
        'Organization-wide All Inquiries view requires Admin or HR access.'
      );
    }
    tabFilter.status = { $ne: 'DRAFT' };
  } else if (query.tab === 'assigned') {
    tabFilter.status = { $ne: 'DRAFT' };
    tabFilter.assignedUserId = empObjId;
  } else if (query.tab === 'approvals') {
    tabFilter.status = { $ne: 'DRAFT' };
    tabFilter.approvalRequired = true;
    if (!isAdmin && !isHr) {
      tabFilter.currentApproverEmployeeId = empObjId;
    }
  } else if (query.tab === 'closed') {
    tabFilter.status = { $in: ['RESOLVED', 'CLOSED', 'ARCHIVED', 'REJECTED'] };
  }

  // User filters
  const filterClauses: Record<string, unknown>[] = [visibilityFilter, tabFilter];
  if (query.status) filterClauses.push({ status: query.status });
  if (query.approvalStatus) filterClauses.push({ approvalStatus: query.approvalStatus });
  if (query.category) filterClauses.push({ category: query.category });
  if (query.priority) filterClauses.push({ priority: query.priority });
  if (query.department) filterClauses.push({ department: query.department });
  if (query.teamId) filterClauses.push({ assignedTeamId: new Types.ObjectId(query.teamId) });
  if (query.raisedByRole) filterClauses.push({ requesterRole: query.raisedByRole });
  if (query.search) {
    const safe = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filterClauses.push({
      $or: [
        { title: { $regex: safe, $options: 'i' } },
        { inquiryNumber: { $regex: safe, $options: 'i' } },
        { requesterName: { $regex: safe, $options: 'i' } },
      ],
    });
  }

  const finalFilter = { $and: filterClauses };
  const skip = (query.page - 1) * query.limit;
  const sortSpec: Record<string, 1 | -1> =
    query.sortBy === 'oldest'
      ? { createdAt: 1 }
      : query.sortBy === 'due_soon'
        ? { dueAt: 1, createdAt: -1 }
        : { createdAt: -1 };

  const [docs, totalCount, statusAgg] = await Promise.all([
    InternalInquiryModel.find(finalFilter)
      .sort(sortSpec)
      .skip(skip)
      .limit(query.limit)
      .lean<InquiryLean[]>()
      .exec(),
    InternalInquiryModel.countDocuments(finalFilter).exec(),
    InternalInquiryModel.aggregate([
      { $match: { $and: [visibilityFilter, tabFilter] } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          pending: {
            $sum: {
              $cond: [{ $in: ['$status', ['SUBMITTED', 'PENDING', 'WAITING_FOR_INFORMATION']] }, 1, 0],
            },
          },
          inProgress: {
            $sum: { $cond: [{ $eq: ['$status', 'IN_PROGRESS'] }, 1, 0] },
          },
          awaitingApproval: {
            $sum: { $cond: [{ $eq: ['$approvalStatus', 'PENDING'] }, 1, 0] },
          },
          resolved: {
            $sum: { $cond: [{ $eq: ['$status', 'RESOLVED'] }, 1, 0] },
          },
          closed: {
            $sum: { $cond: [{ $in: ['$status', ['CLOSED', 'ARCHIVED']] }, 1, 0] },
          },
          rejected: {
            $sum: { $cond: [{ $eq: ['$status', 'REJECTED'] }, 1, 0] },
          },
          escalated: {
            $sum: { $cond: [{ $eq: ['$escalated', true] }, 1, 0] },
          },
        },
      },
    ]).exec(),
  ]);

  const kpis = statusAgg[0] ?? {
    total: 0,
    pending: 0,
    inProgress: 0,
    awaitingApproval: 0,
    resolved: 0,
    closed: 0,
    rejected: 0,
    escalated: 0,
  };

  return {
    items: docs.map(serializeInquiry),
    kpis,
    pagination: {
      page: query.page,
      limit: query.limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / query.limit)),
    },
  };
}

export async function getInquiryDetail(actor: AuthenticatedActor, inquiryId: string) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) {
    throw new PermissionDeniedError('You are not authorized to view this inquiry.');
  }

  const showInternalNotes = canActorViewInternalNotes(doc, actor);

  const [updates, notes, approvals, assignmentHistory, attachments, activity] =
    await Promise.all([
      InquiryUpdateModel.find({ inquiryId: doc._id }).sort({ createdAt: 1 }).lean().exec(),
      showInternalNotes
        ? InquiryInternalNoteModel.find({ inquiryId: doc._id }).sort({ createdAt: 1 }).lean().exec()
        : Promise.resolve([]),
      InquiryApprovalModel.find({ inquiryId: doc._id }).sort({ level: 1 }).lean().exec(),
      InquiryAssignmentHistoryModel.find({ inquiryId: doc._id })
        .sort({ createdAt: -1 })
        .lean()
        .exec(),
      InquiryAttachmentModel.find({ inquiryId: doc._id }).sort({ createdAt: -1 }).lean().exec(),
      AuditLogModel.find({ targetId: doc._id.toHexString() })
        .sort({ createdAt: -1 })
        .limit(25)
        .lean()
        .exec(),
    ]);

  return {
    inquiry: serializeInquiry(doc),
    canViewInternalNotes: showInternalNotes,
    updates: updates.map((u) => ({
      id: (u._id as Types.ObjectId).toHexString(),
      authorName: u.authorName,
      authorRole: u.authorRole,
      message: u.message,
      isClarificationRequest: u.isClarificationRequest,
      createdAt: (u as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
    internalNotes: notes.map((n) => ({
      id: (n._id as Types.ObjectId).toHexString(),
      authorName: n.authorName,
      authorRole: n.authorRole,
      note: n.note,
      createdAt: (n as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
    approvals: approvals.map((a) => ({
      id: (a._id as Types.ObjectId).toHexString(),
      level: a.level,
      stageLabel: a.stageLabel,
      assignedApproverName: a.assignedApproverName,
      decision: a.decision,
      reason: a.reason || '',
      decidedByName: a.decidedByName || '',
      decidedAt: a.decidedAt ? new Date(a.decidedAt).toISOString() : null,
    })),
    assignmentHistory: assignmentHistory.map((h) => ({
      id: (h._id as Types.ObjectId).toHexString(),
      previousTeamName: h.previousTeamName || '',
      previousAssigneeName: h.previousAssigneeName || '',
      newTeamName: h.newTeamName || '',
      newAssigneeName: h.newAssigneeName || '',
      assignedByName: h.assignedByName,
      reason: h.reason || '',
      createdAt: (h as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
    attachments: attachments.map((f) => ({
      id: (f._id as Types.ObjectId).toHexString(),
      fileName: f.fileName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
      uploadedByName: f.uploadedByName,
      createdAt: (f as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
    activity: activity.map((a) => ({
      id: (a._id as Types.ObjectId).toHexString(),
      action: String((a as { action?: string }).action ?? ''),
      actorName: String((a as { actorName?: string }).actorName ?? 'System'),
      outcome: String((a as { outcome?: string }).outcome ?? 'SUCCESS'),
      createdAt: (a as { createdAt?: Date }).createdAt?.toISOString() ?? '',
    })),
  };
}

export async function updateInquiryDraftOrDetails(
  actor: AuthenticatedActor,
  inquiryId: string,
  input: UpdateInquiryBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const { isAdmin } = isAdminOrHr(actor);
  const isOwner = doc.requesterEmployeeId.toHexString() === actor.employee.id;
  if (!isOwner && !isAdmin) {
    throw new PermissionDeniedError('Only the inquiry creator or Super Admin can edit this inquiry.');
  }
  if (doc.status !== 'DRAFT' && doc.status !== 'PENDING' && !isAdmin) {
    throw new InvalidStateTransitionError('Only draft or pending inquiries can be edited.');
  }

  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = sanitizePlainText(input.title);
  if (input.category !== undefined) updates.category = input.category;
  if (input.description !== undefined) updates.description = sanitizePlainText(input.description);
  if (input.priority !== undefined) updates.priority = input.priority;
  if (input.department !== undefined) updates.department = input.department;
  if (input.dueAt !== undefined) {
    updates.dueAt = input.dueAt ? new Date(input.dueAt) : null;
  }
  if (input.assignedTeamId !== undefined) {
    updates.assignedTeamId = input.assignedTeamId
      ? new Types.ObjectId(input.assignedTeamId)
      : null;
  }
  if (input.assignedTeamName !== undefined) {
    updates.assignedTeamName = input.assignedTeamName;
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    { $set: updates, $inc: { version: 1 } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function submitDraftInquiry(
  actor: AuthenticatedActor,
  inquiryId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  if (doc.requesterEmployeeId.toHexString() !== actor.employee.id) {
    throw new PermissionDeniedError('Only the creator can submit this draft.');
  }
  if (doc.status !== 'DRAFT') {
    throw new InvalidStateTransitionError('Only DRAFT inquiries can be submitted.');
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id, status: 'DRAFT' },
    {
      $set: {
        status: 'PENDING',
        submittedAt: new Date(),
        approvalStatus: doc.approvalRequired ? 'PENDING' : 'NOT_REQUIRED',
      },
      $inc: { version: 1 },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { transitionedTo: 'PENDING' },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function cancelInquiry(
  actor: AuthenticatedActor,
  inquiryId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const { isAdmin } = isAdminOrHr(actor);
  if (doc.requesterEmployeeId.toHexString() !== actor.employee.id && !isAdmin) {
    throw new PermissionDeniedError('Only the requester or Super Admin can cancel this inquiry.');
  }
  if (['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(doc.status)) {
    throw new InvalidStateTransitionError(`Inquiry is already ${doc.status}.`);
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    { $set: { status: 'CANCELLED' }, $inc: { version: 1 } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { transitionedTo: 'CANCELLED' },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function assignOrReassignInquiry(
  actor: AuthenticatedActor,
  inquiryId: string,
  input: AssignInquiryBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) {
    throw new PermissionDeniedError('You are not authorized to access this inquiry.');
  }
  const { isAdmin, isHr, isManager } = isAdminOrHr(actor);
  const isAssignee = doc.assignedUserId?.toHexString() === actor.employee.id;
  if (!isAdmin && !isHr && !isManager && !isAssignee) {
    throw new PermissionDeniedError('You do not have permission to assign this inquiry.');
  }

  let nextTeamId = doc.assignedTeamId ?? null;
  let nextTeamName = doc.assignedTeamName ?? '';
  if (input.assignedTeamId !== undefined) {
    if (input.assignedTeamId === null) {
      nextTeamId = null;
      nextTeamName = '';
    } else {
      const team = await TeamModel.findOne({
        _id: new Types.ObjectId(input.assignedTeamId),
        isDeleted: false,
      })
        .select('name')
        .lean<{ name: string } | null>()
        .exec();
      if (!team) throw new NotFoundError('Selected team was not found.');
      nextTeamId = new Types.ObjectId(input.assignedTeamId);
      nextTeamName = team.name;
    }
  } else if (input.assignedTeamName) {
    nextTeamName = input.assignedTeamName;
  }

  let nextUserId = doc.assignedUserId ?? null;
  let nextUserName = doc.assignedUserName ?? '';
  if (input.assignedUserId !== undefined) {
    if (input.assignedUserId === null) {
      nextUserId = null;
      nextUserName = '';
    } else {
      const emp = await EmployeeModel.findOne({
        _id: new Types.ObjectId(input.assignedUserId),
        isDeleted: false,
      })
        .select('fullName')
        .lean<{ fullName: string } | null>()
        .exec();
      if (!emp) throw new NotFoundError('Selected assignee was not found.');
      nextUserId = new Types.ObjectId(input.assignedUserId);
      nextUserName = emp.fullName;
    }
  }

  await withDatabaseTransaction(async (dbSession) => {
    await InternalInquiryModel.updateOne(
      { _id: doc._id },
      {
        $set: {
          assignedTeamId: nextTeamId,
          assignedTeamName: nextTeamName,
          assignedUserId: nextUserId,
          assignedUserName: nextUserName,
        },
        $inc: { version: 1 },
      },
      { session: dbSession }
    ).exec();

    await InquiryAssignmentHistoryModel.create(
      [
        {
          inquiryId: doc._id,
          previousTeamName: doc.assignedTeamName || '',
          previousAssigneeName: doc.assignedUserName || '',
          newTeamId: nextTeamId,
          newTeamName: nextTeamName,
          newAssigneeId: nextUserId,
          newAssigneeName: nextUserName,
          assignedByEmployeeId: new Types.ObjectId(actor.employee.id),
          assignedByName: actor.employee.fullName,
          reason: input.reason || '',
        },
      ],
      { session: dbSession }
    );

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'inquiries',
        action: 'BUSINESS_RECORD_UPDATED',
        targetResource: 'internal_inquiries',
        targetId: doc._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { assignedTeamName: nextTeamName, assignedUserName: nextUserName },
      },
      dbSession
    );
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function startInquiryProgress(
  actor: AuthenticatedActor,
  inquiryId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');
  if (['CLOSED', 'ARCHIVED', 'CANCELLED', 'REJECTED'].includes(doc.status)) {
    throw new InvalidStateTransitionError(`Cannot start progress from ${doc.status}.`);
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    { $set: { status: 'IN_PROGRESS' }, $inc: { version: 1 } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { transitionedTo: 'IN_PROGRESS' },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function addInquiryUpdate(
  actor: AuthenticatedActor,
  inquiryId: string,
  message: string,
  isClarificationRequest: boolean,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  await InquiryUpdateModel.create({
    inquiryId: doc._id,
    authorEmployeeId: new Types.ObjectId(actor.employee.id),
    authorName: actor.employee.fullName,
    authorRole: actor.user.primaryRole,
    message: sanitizePlainText(message),
    isClarificationRequest,
  });

  if (isClarificationRequest) {
    await InternalInquiryModel.updateOne(
      { _id: doc._id },
      {
        $set: {
          status: 'WAITING_FOR_INFORMATION',
          ...(doc.approvalRequired ? { approvalStatus: 'CLARIFICATION_REQUIRED' } : {}),
        },
        $inc: { version: 1 },
      }
    ).exec();
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { updateAdded: true, isClarificationRequest },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function addInquiryInternalNote(
  actor: AuthenticatedActor,
  inquiryId: string,
  note: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  if (!canActorViewInternalNotes(doc, actor)) {
    throw new PermissionDeniedError('Only authorized internal handlers can add confidential notes.');
  }

  await InquiryInternalNoteModel.create({
    inquiryId: doc._id,
    authorEmployeeId: new Types.ObjectId(actor.employee.id),
    authorName: actor.employee.fullName,
    authorRole: actor.user.primaryRole,
    note: sanitizePlainText(note),
  });

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { internalNoteAdded: true },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function escalateInquiry(
  actor: AuthenticatedActor,
  inquiryId: string,
  reason: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    {
      $set: {
        escalated: true,
        escalationLevel: (doc.escalationLevel || 0) + 1,
        escalatedBy: new Types.ObjectId(actor.employee.id),
        escalatedByName: actor.employee.fullName,
        escalatedAt: new Date(),
        escalationReason: sanitizePlainText(reason),
      },
      $inc: { version: 1 },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { escalated: true, reason },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function requestInquiryApproval(
  actor: AuthenticatedActor,
  inquiryId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  const approverId = doc.managerIds[0] ?? null;
  let approverName = 'Authorized Approver';
  if (approverId) {
    const emp = await EmployeeModel.findById(approverId)
      .select('fullName')
      .lean<{ fullName: string } | null>()
      .exec();
    if (emp) approverName = emp.fullName;
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    {
      $set: {
        approvalRequired: true,
        approvalStatus: 'PENDING',
        currentApprovalLevel: 1,
        totalApprovalLevels: 2,
        currentApproverEmployeeId: approverId,
        currentApproverName: approverName,
      },
      $inc: { version: 1 },
    }
  ).exec();

  await InquiryApprovalModel.create({
    inquiryId: doc._id,
    level: 1,
    stageLabel: 'Level 1 Approval',
    assignedApproverEmployeeId: approverId,
    assignedApproverName: approverName,
    decision: 'PENDING',
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function processInquiryApproval(
  actor: AuthenticatedActor,
  inquiryId: string,
  decision: 'APPROVED' | 'REJECTED' | 'FORWARD',
  reason: string | undefined,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const { isAdmin, isHr } = isAdminOrHr(actor);

  // Prevent self-approval
  if (doc.requesterEmployeeId.toHexString() === actor.employee.id) {
    throw new PermissionDeniedError('Requesters cannot approve or reject their own inquiry.');
  }

  if (['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(doc.status)) {
    throw new InvalidStateTransitionError(`Cannot process approval on ${doc.status} inquiry.`);
  }

  if (!doc.approvalRequired || doc.approvalStatus !== 'PENDING') {
    throw new ConflictError('This inquiry does not have a pending approval stage.');
  }

  const isDesignatedApprover =
    doc.currentApproverEmployeeId?.toHexString() === actor.employee.id;
  if (!isAdmin && !isHr && !isDesignatedApprover) {
    throw new PermissionDeniedError('You are not the authorized approver for this stage.');
  }

  if (decision === 'REJECTED' && !reason?.trim()) {
    throw new ValidationError('A rejection reason is required.');
  }

  await withDatabaseTransaction(async (dbSession) => {
    await InquiryApprovalModel.updateOne(
      { inquiryId: doc._id, level: doc.currentApprovalLevel, decision: 'PENDING' },
      {
        $set: {
          decision: decision === 'FORWARD' ? 'APPROVED' : decision,
          reason: reason ? sanitizePlainText(reason) : '',
          decidedByEmployeeId: new Types.ObjectId(actor.employee.id),
          decidedByName: actor.employee.fullName,
          decidedAt: new Date(),
        },
      },
      { session: dbSession }
    ).exec();

    if (decision === 'REJECTED') {
      await InternalInquiryModel.updateOne(
        { _id: doc._id },
        {
          $set: { approvalStatus: 'REJECTED', status: 'REJECTED' },
          $inc: { version: 1 },
        },
        { session: dbSession }
      ).exec();
    } else if (decision === 'FORWARD' && doc.currentApprovalLevel < doc.totalApprovalLevels) {
      const nextLevel = doc.currentApprovalLevel + 1;
      await InternalInquiryModel.updateOne(
        { _id: doc._id },
        {
          $set: {
            currentApprovalLevel: nextLevel,
            currentApproverName: 'HR / Super Admin Review',
            currentApproverEmployeeId: null,
          },
          $inc: { version: 1 },
        },
        { session: dbSession }
      ).exec();

      await InquiryApprovalModel.create(
        [
          {
            inquiryId: doc._id,
            level: nextLevel,
            stageLabel: 'Final Management / HR Approval',
            assignedApproverName: 'HR / Super Admin',
            decision: 'PENDING',
          },
        ],
        { session: dbSession }
      );
    } else {
      await InternalInquiryModel.updateOne(
        { _id: doc._id },
        { $set: { approvalStatus: 'APPROVED' }, $inc: { version: 1 } },
        { session: dbSession }
      ).exec();
    }

    await recordAuditEvent(
      {
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        module: 'inquiries',
        action: 'BUSINESS_RECORD_UPDATED',
        targetResource: 'internal_inquiries',
        targetId: doc._id.toHexString(),
        requestId: ctx.requestId,
        outcome: 'SUCCESS',
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { approvalDecision: decision, reason },
      },
      dbSession
    );
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function resolveInquiry(
  actor: AuthenticatedActor,
  inquiryId: string,
  input: ResolveInquiryBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');
  if (['CLOSED', 'ARCHIVED', 'CANCELLED'].includes(doc.status)) {
    throw new InvalidStateTransitionError(`Cannot resolve inquiry in ${doc.status} state.`);
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    {
      $set: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
        resolvedByName: actor.employee.fullName,
        resolutionSummary: sanitizePlainText(input.resolutionSummary),
        rootCauseAction: input.rootCauseAction
          ? sanitizePlainText(input.rootCauseAction)
          : '',
      },
      $inc: { version: 1 },
    }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { transitionedTo: 'RESOLVED' },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function transitionClosedLifecycle(
  actor: AuthenticatedActor,
  inquiryId: string,
  target: 'CLOSED' | 'REOPENED' | 'ARCHIVED',
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  const updates: Record<string, unknown> = { status: target };
  if (target === 'CLOSED') {
    updates.closedAt = new Date();
    updates.closedByName = actor.employee.fullName;
  } else if (target === 'REOPENED') {
    updates.reopenedCount = (doc.reopenedCount || 0) + 1;
  }

  await InternalInquiryModel.updateOne(
    { _id: doc._id },
    { $set: updates, $inc: { version: 1 } }
  ).exec();

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { transitionedTo: target },
  });

  return getInquiryDetail(actor, inquiryId);
}

export async function duplicateInquiryAsDraft(
  actor: AuthenticatedActor,
  inquiryId: string,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  // Intentionally omits confidential internal notes & protected attachments
  return createInquiry(
    actor,
    {
      title: `${doc.title} (Copy)`,
      category: doc.category as CreateInquiryBody['category'],
      description: doc.description,
      priority: doc.priority,
      department: doc.department,
      assignedTeamId: doc.assignedTeamId ? doc.assignedTeamId.toHexString() : null,
      assignedTeamName: doc.assignedTeamName,
      approvalRequired: doc.approvalRequired,
      saveAsDraft: true,
    },
    ctx
  );
}

export async function uploadInquiryAttachment(
  actor: AuthenticatedActor,
  inquiryId: string,
  input: UploadInquiryAttachmentBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  const ext = path.extname(input.fileName).toLowerCase();
  if (!ALLOWED_ATTACHMENT_EXTS.has(ext)) {
    throw new ValidationError(`Unsupported attachment extension '${ext}'.`);
  }

  const rawBase64 = input.fileBase64.includes(',')
    ? input.fileBase64.split(',').pop() ?? ''
    : input.fileBase64;
  const buffer = Buffer.from(rawBase64, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new ValidationError('Attachment size must be between 1 byte and 25 MB.');
  }

  await fs.mkdir(INQUIRY_UPLOAD_ROOT, { recursive: true });
  const storageKey = `${doc._id.toHexString()}-${crypto.randomUUID()}${ext}`;
  await fs.writeFile(path.join(INQUIRY_UPLOAD_ROOT, storageKey), buffer);

  const created = await InquiryAttachmentModel.create({
    inquiryId: doc._id,
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: buffer.length,
    storageKey,
    uploadedByEmployeeId: new Types.ObjectId(actor.employee.id),
    uploadedByName: actor.employee.fullName,
  });

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'inquiry_attachments',
    targetId: doc._id.toHexString(),
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { fileName: input.fileName, sizeBytes: buffer.length },
  });

  return {
    id: created._id.toHexString(),
    fileName: created.fileName,
    mimeType: created.mimeType,
    sizeBytes: created.sizeBytes,
    uploadedByName: created.uploadedByName,
    createdAt: new Date().toISOString(),
  };
}

export async function downloadInquiryAttachment(
  actor: AuthenticatedActor,
  inquiryId: string,
  attachmentId: string
) {
  const doc = await resolveInquiryOrThrow(inquiryId);
  const allowed = await canActorViewInquiry(doc, actor);
  if (!allowed) throw new PermissionDeniedError('Access denied.');

  if (!Types.ObjectId.isValid(attachmentId)) {
    throw new ValidationError('Invalid attachment identifier.');
  }
  const attachment = await InquiryAttachmentModel.findOne({
    _id: new Types.ObjectId(attachmentId),
    inquiryId: doc._id,
  })
    .lean<{ fileName: string; mimeType: string; storageKey: string } | null>()
    .exec();

  if (!attachment) {
    throw new NotFoundError('Attachment not found.');
  }
  const buffer = await fs.readFile(path.join(INQUIRY_UPLOAD_ROOT, attachment.storageKey));
  return {
    buffer,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
  };
}

export async function bulkManageInquiries(
  actor: AuthenticatedActor,
  input: BulkInquiryActionBody,
  ctx: { requestId: string; ipAddress?: string }
) {
  const { isAdmin, isHr } = isAdminOrHr(actor);
  if (!isAdmin && !isHr) {
    throw new PermissionDeniedError('Bulk inquiry management requires Admin or HR access.');
  }

  const objIds = input.inquiryIds.map((id) => new Types.ObjectId(id));
  if (input.action === 'CLOSE') {
    await InternalInquiryModel.updateMany(
      { _id: { $in: objIds }, isDeleted: false },
      { $set: { status: 'CLOSED', closedAt: new Date(), closedByName: actor.employee.fullName } }
    ).exec();
  } else if (input.action === 'ARCHIVE') {
    await InternalInquiryModel.updateMany(
      { _id: { $in: objIds }, isDeleted: false },
      { $set: { status: 'ARCHIVED' } }
    ).exec();
  } else if (input.action === 'ASSIGN_TEAM' && input.assignedTeamId) {
    await InternalInquiryModel.updateMany(
      { _id: { $in: objIds }, isDeleted: false },
      {
        $set: {
          assignedTeamId: new Types.ObjectId(input.assignedTeamId),
          assignedTeamName: input.assignedTeamName || '',
        },
      }
    ).exec();
  }

  await recordAuditEvent({
    actorUserId: actor.user.id,
    actorEmployeeId: actor.employee.id,
    module: 'inquiries',
    action: 'BUSINESS_RECORD_UPDATED',
    targetResource: 'internal_inquiries',
    requestId: ctx.requestId,
    outcome: 'SUCCESS',
    primaryRole: actor.user.primaryRole,
    ipAddress: ctx.ipAddress,
    metadata: { bulkAction: input.action, count: objIds.length },
  });

  return { updatedCount: objIds.length };
}
