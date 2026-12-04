import { AccessRequestModel, RoleModel } from '../../models/access/index.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import { Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { assignRoleToEmployee } from '../roles/roles.service.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { CreateAccessRequestBody, ListAccessRequestsQuery } from './accessRequests.validation.js';

export interface AccessRequestDto {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  employmentStatus: string;
  email: string;
  requestedRoleId: string;
  requestedRoleCode: string;
  requestedRoleName: string;
  requestedModules: string[];
  justification: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'ChangesRequested';
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  reviewerName: string | null;
}

interface AccessRequestLean {
  _id: Types.ObjectId;
  employeeId: Types.ObjectId;
  userId?: Types.ObjectId | null;
  requestedRoleId: Types.ObjectId;
  requestedRoleCode: string;
  requestedModules: string[];
  justification: string;
  status: AccessRequestDto['status'];
  submittedBy: Types.ObjectId;
  reviewedBy?: Types.ObjectId | null;
  reviewedAt?: Date | null;
  reviewNotes?: string;
  createdAt: Date;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function hydrateAccessRequests(
  requests: AccessRequestLean[]
): Promise<AccessRequestDto[]> {
  if (requests.length === 0) return [];

  const employeeIds = [...new Set(requests.map((r) => r.employeeId.toHexString()))];
  const roleIds = [...new Set(requests.map((r) => r.requestedRoleId.toHexString()))];
  const reviewerIds = [
    ...new Set(
      requests
        .map((r) => r.reviewedBy?.toHexString())
        .filter((v): v is string => Boolean(v))
    ),
  ];

  const [employees, roles, reviewers] = await Promise.all([
    EmployeeModel.find({ _id: { $in: employeeIds.map((id) => new Types.ObjectId(id)) }, isDeleted: false })
      .select('employeeCode fullName department designation employmentStatus workEmail')
      .lean()
      .exec(),
    RoleModel.find({ _id: { $in: roleIds.map((id) => new Types.ObjectId(id)) } })
      .select('code name')
      .lean()
      .exec(),
    reviewerIds.length > 0
      ? UserModel.find({ _id: { $in: reviewerIds.map((id) => new Types.ObjectId(id)) }, isDeleted: false })
          .select('email')
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);

  const empMap = new Map(employees.map((e) => [e._id.toHexString(), e]));
  const roleMap = new Map(roles.map((r) => [r._id.toHexString(), r]));
  const reviewerMap = new Map(reviewers.map((u) => [u._id.toHexString(), u.email]));

  return requests.map((req) => {
    const emp = empMap.get(req.employeeId.toHexString());
    const role = roleMap.get(req.requestedRoleId.toHexString());
    return {
      id: req._id.toHexString(),
      employeeId: req.employeeId.toHexString(),
      employeeCode: emp?.employeeCode ?? '—',
      employeeName: emp?.fullName ?? 'Unknown Employee',
      department: emp?.department ?? '—',
      designation: emp?.designation ?? '—',
      employmentStatus: emp?.employmentStatus ?? '—',
      email: emp?.workEmail ?? '—',
      requestedRoleId: req.requestedRoleId.toHexString(),
      requestedRoleCode: req.requestedRoleCode,
      requestedRoleName: role?.name ?? req.requestedRoleCode,
      requestedModules: req.requestedModules ?? [],
      justification: req.justification,
      status: req.status,
      submittedAt: req.createdAt.toISOString(),
      reviewedAt: req.reviewedAt ? req.reviewedAt.toISOString() : null,
      reviewNotes: req.reviewNotes ?? null,
      reviewerName: req.reviewedBy ? reviewerMap.get(req.reviewedBy.toHexString()) ?? null : null,
    };
  });
}

export async function createAccessRequest(
  input: CreateAccessRequestBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<AccessRequestDto> {
  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(actor.employee.id),
    isDeleted: false,
  })
    .lean()
    .exec();

  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }
  if (employee.employmentStatus === 'Exited' || employee.employmentStatus === 'Inactive') {
    throw new InvalidStateTransitionError('Cannot request CRM access for an inactive employee.');
  }

  const role = await RoleModel.findById(input.requestedRoleId).lean().exec();
  if (!role || role.status !== 'Active') {
    throw new NotFoundError('Requested role not found or inactive.');
  }
  if (role.code === 'SUPER_ADMIN' && actor.user.primaryRole !== 'SUPER_ADMIN') {
    throw new PermissionDeniedError('Cannot request SUPER_ADMIN role.');
  }

  const existing = await AccessRequestModel.findOne({
    employeeId: employee._id,
    status: 'Pending',
  }).lean().exec();
  if (existing) {
    throw new ConflictError('A pending access request already exists for this employee.');
  }

  const request = await withDatabaseTransaction(
    async (dbSession) => {
      const created = await AccessRequestModel.create(
        [
          {
            employeeId: employee._id,
            userId: actor.user.id,
            requestedRoleId: role._id,
            requestedRoleCode: role.code,
            requestedModules: input.requestedModules,
            justification: input.justification,
            status: 'Pending',
            submittedBy: employee._id,
          },
        ],
        { session: dbSession }
      );

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ACCESS_REQUEST_CREATED',
          targetResource: 'access_requests',
          targetId: created[0]._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          ipAddress: ctx.ipAddress,
          metadata: { requestedRoleCode: role.code },
        },
        dbSession
      );

      return created[0];
    },
    { requestId: ctx.requestId }
  );

  const [dto] = await hydrateAccessRequests([request.toObject() as AccessRequestLean]);
  return dto;
}

export async function listAccessRequests(
  query: ListAccessRequestsQuery
): Promise<{ items: AccessRequestDto[]; pagination: { page: number; limit: number; totalCount: number; totalPages: number } }> {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;

  if (query.search?.trim()) {
    const employeeIds = await EmployeeModel.find({
      isDeleted: false,
      $or: [
        { fullName: { $regex: escapeRegex(query.search.trim()), $options: 'i' } },
        { employeeCode: { $regex: escapeRegex(query.search.trim()), $options: 'i' } },
        { workEmail: { $regex: escapeRegex(query.search.trim()), $options: 'i' } },
      ],
    })
      .select('_id')
      .lean()
      .exec();
    filter.employeeId = { $in: employeeIds.map((e) => e._id) };
  }

  if (query.department?.trim()) {
    const deptEmployeeIds = await EmployeeModel.find({
      isDeleted: false,
      department: query.department.trim(),
    })
      .select('_id')
      .lean()
      .exec();
    filter.employeeId = {
      ...(filter.employeeId as Record<string, unknown> | undefined),
      $in: deptEmployeeIds.map((e) => e._id),
    };
  }

  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const [items, total] = await Promise.all([
    AccessRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean<AccessRequestLean[]>()
      .exec(),
    AccessRequestModel.countDocuments(filter).exec(),
  ]);

  return {
    items: await hydrateAccessRequests(items),
    pagination: { page, limit, totalCount: total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

export async function getAccessRequestSummary(): Promise<{
  pending: number;
  approvedToday: number;
  rejected: number;
  changesRequested: number;
}> {
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  const [pending, approvedToday, rejected, changesRequested] = await Promise.all([
    AccessRequestModel.countDocuments({ status: 'Pending' }).exec(),
    AccessRequestModel.countDocuments({
      status: 'Approved',
      reviewedAt: { $gte: todayStart },
    }).exec(),
    AccessRequestModel.countDocuments({ status: 'Rejected' }).exec(),
    AccessRequestModel.countDocuments({ status: 'ChangesRequested' }).exec(),
  ]);
  return { pending, approvedToday, rejected, changesRequested };
}

async function transitionRequest(
  requestId: string,
  nextStatus: 'Approved' | 'Rejected' | 'ChangesRequested',
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<AccessRequestDto> {
  if (!Types.ObjectId.isValid(requestId)) {
    throw new ValidationError('Invalid access request identifier.');
  }

  const request = await AccessRequestModel.findById(requestId).exec();
  if (!request) {
    throw new NotFoundError('Access request not found.');
  }
  if (request.status !== 'Pending') {
    throw new InvalidStateTransitionError(
      `Access request is already '${request.status}' and cannot be modified.`
    );
  }
  if (nextStatus === 'Rejected' && !notes?.trim()) {
    throw new ValidationError('A review note is required when rejecting a request.');
  }

  if (nextStatus === 'Approved') {
    await assignRoleToEmployee(
      {
        employeeId: request.employeeId.toHexString(),
        roleId: request.requestedRoleId.toHexString(),
        isPrimary: true,
      },
      actor,
      ctx
    );
  }

  await withDatabaseTransaction(
    async (dbSession) => {
      request.status = nextStatus;
      request.reviewedBy = new Types.ObjectId(actor.user.id);
      request.reviewedAt = new Date();
      request.reviewNotes = notes?.trim() || undefined;
      await request.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action:
            nextStatus === 'Approved'
              ? 'ACCESS_REQUEST_APPROVED'
              : nextStatus === 'Rejected'
                ? 'ACCESS_REQUEST_REJECTED'
                : 'ACCESS_REQUEST_CHANGES_REQUESTED',
          targetResource: 'access_requests',
          targetId: request._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { requestedRoleCode: request.requestedRoleCode, notes: notes?.trim() },
        },
        dbSession
      );

      await createOutboxEvent(
        {
          eventType: 'ACCESS_REQUEST_REVIEW_NOTIFICATION',
          aggregateType: 'AccessRequest',
          aggregateId: request._id.toHexString(),
          payload: {
            employeeId: request.employeeId.toHexString(),
            status: nextStatus,
            roleCode: request.requestedRoleCode,
            notes: notes?.trim() ?? null,
          },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  const [dto] = await hydrateAccessRequests([request.toObject() as AccessRequestLean]);
  return dto;
}

export function approveAccessRequest(
  requestId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<AccessRequestDto> {
  return transitionRequest(requestId, 'Approved', actor, ctx, notes);
}

export function rejectAccessRequest(
  requestId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<AccessRequestDto> {
  return transitionRequest(requestId, 'Rejected', actor, ctx, notes);
}

export function requestAccessRequestChanges(
  requestId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<AccessRequestDto> {
  return transitionRequest(requestId, 'ChangesRequested', actor, ctx, notes);
}
