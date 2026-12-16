import { ClientSession, Types } from 'mongoose';
import { AuthenticatedActor } from '@dream-byte/shared';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import {
  AttendanceRecordModel,
  EmployeeRequestModel,
  EmployeeRequestStatus,
  EmployeeRequestType,
  RequestApprovalHistoryModel,
  WorkArrangementOverrideModel,
} from '../../models/hr/index.js';
import {
  CounterModel,
  HolidayModel,
} from '../../models/system/index.js';
import {
  EmployeeModel,
  UserModel,
} from '../../models/identity/index.js';
import { CalendarEventModel } from '../../models/projects/index.js';
import { hasModulePermission } from '../../authorization/permissionEvaluator.js';
import { recordAuditEvent } from '../audit/audit.service.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import { correctAttendanceRecord } from '../attendance/attendance.service.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  CreateEmployeeRequestBody,
  ListRequestsQuery,
  RejectRequestBody,
  RequestInfoBody,
  ReviewRequestBody,
  UpdateEmployeeRequestBody,
} from './employeeRequests.validation.js';

const IST_OFFSET_MS = 330 * 60 * 1000;

function todayIstStr(): string {
  return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export interface EmployeeRequestDto {
  id: string;
  requestId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  employeeDepartment: string;
  employeeDesignation: string;
  requestType: EmployeeRequestType;
  startDate: string;
  endDate: string;
  details: Record<string, unknown>;
  reason: string;
  status: EmployeeRequestStatus;
  assignedApproverEmployeeId: string | null;
  assignedApproverName: string | null;
  submittedAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  attachments: Array<{
    fileName: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
  }>;
}

export interface RequestHistoryEntry {
  id: string;
  action: string;
  previousStatus: EmployeeRequestStatus;
  newStatus: EmployeeRequestStatus;
  actorName: string;
  comment: string | null;
  timestamp: string;
}

export interface RequestSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  let cur = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cur <= last) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

async function generateRequestId(session?: ClientSession): Promise<string> {
  const year = new Date(Date.now() + IST_OFFSET_MS).getUTCFullYear();
  const key = `employee_request_${year}`;
  const counter = await CounterModel.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 }, $setOnInsert: { prefix: 'REQ' } },
    { new: true, upsert: true, session }
  ).exec();
  const seq = counter?.seq ?? 1;
  return `REQ-${year}-${String(seq).padStart(6, '0')}`;
}

async function resolveApproverEmployeeId(
  employeeId: Types.ObjectId
): Promise<Types.ObjectId | null> {
  const employee = await EmployeeModel.findById(employeeId)
    .select('reportingManagerId userId')
    .populate('userId', 'primaryRole')
    .lean()
    .exec();

  if (!employee) return null;

  const userRole = (employee.userId as { primaryRole?: string })?.primaryRole || 'EMPLOYEE';

  // Hierarchy: Employee → Manager AND HR (both can approve), Manager → HR or Admin, HR → Admin
  switch (userRole) {
    case 'EMPLOYEE':
      // Employee requests - no specific approver assigned
      // Both reporting manager AND HR/Admin can approve based on permissions
      // This allows either manager or HR to approve the request
      return null;

    case 'PROJECT_MANAGER':
    case 'SALES_MANAGER':
      // Manager requests go to HR or Admin
      const hrOrAdmin = await EmployeeModel.findOne({
        $or: [
          { department: 'Human Resources', employmentStatus: { $in: ['Active', 'Probation'] }, isDeleted: false },
          { userId: { $exists: true }, isDeleted: false },
        ],
        'userId.primaryRole': { $in: ['HR', 'SUPER_ADMIN'] },
      })
        .select('_id')
        .lean()
        .exec();
      return hrOrAdmin?._id ?? null;

    case 'HR':
      // HR requests go to Admin/Super Admin
      const adminApprover = await EmployeeModel.findOne({
        'userId.primaryRole': 'SUPER_ADMIN',
        isDeleted: false,
      })
        .select('_id')
        .lean()
        .exec();
      return adminApprover?._id ?? null;

    case 'SUPER_ADMIN':
      // Admin requests - no approver needed (auto-approve or self-manage)
      return null;

    default:
      // Default fallback - no specific approver, allow manager/HR/Admin to approve
      return null;
  }
}

function canManageRequests(actor: AuthenticatedActor): boolean {
  return (
    hasModulePermission(actor, 'attendance', 'manage') ||
    hasModulePermission(actor, 'super_admin', 'manage')
  );
}

function canViewAllRequests(actor: AuthenticatedActor): boolean {
  return (
    hasModulePermission(actor, 'attendance', 'view', 'all') ||
    hasModulePermission(actor, 'super_admin', 'view') ||
    actor.user.primaryRole === 'HR' ||
    actor.user.primaryRole === 'SUPER_ADMIN'
  );
}

/**
 * Returns the roles that this actor can receive requests from, based on the hierarchy:
 *   EMPLOYEE  → approved by MANAGER (PROJECT_MANAGER / SALES_MANAGER) or HR or SUPER_ADMIN
 *   MANAGER   → approved by HR or SUPER_ADMIN
 *   HR        → approved by SUPER_ADMIN
 *   SUPER_ADMIN → no approver needed (self-managed)
 *
 * HR gets every request (from EMPLOYEE and MANAGER).
 * SUPER_ADMIN/Admin gets every request.
 */

async function assertCanApprove(
  actor: AuthenticatedActor,
  request: { employeeId: Types.ObjectId; assignedApproverEmployeeId?: Types.ObjectId | null }
): Promise<void> {
  if (actor.employee.id === request.employeeId.toHexString()) {
    throw new PermissionDeniedError('You cannot approve or reject your own request.');
  }

  // SUPER_ADMIN can act on any request
  if (actor.user.primaryRole === 'SUPER_ADMIN') return;

  // HR can approve requests from Employees and Managers (but not other HRs or Admins)
  if (actor.user.primaryRole === 'HR') {
    const requesterEmployee = await EmployeeModel.findById(request.employeeId)
      .select('userId')
      .populate('userId', 'primaryRole')
      .lean()
      .exec();
    const requesterRole = (requesterEmployee?.userId as { primaryRole?: string })?.primaryRole ?? 'EMPLOYEE';
    if (requesterRole !== 'HR' && requesterRole !== 'SUPER_ADMIN') {
      return; // HR can approve this
    }
    throw new PermissionDeniedError('HR cannot approve requests from other HR members or Admin.');
  }

  const isAssigned =
    request.assignedApproverEmployeeId?.toHexString() === actor.employee.id;
  const isReportingManager = !!(await EmployeeModel.exists({
    _id: request.employeeId,
    reportingManagerId: new Types.ObjectId(actor.employee.id),
    isDeleted: false,
  }));
  const hasManage = canManageRequests(actor);
  if (!isAssigned && !isReportingManager && !hasManage) {
    throw new PermissionDeniedError('You are not authorized to act on this request.');
  }
}

function normalizeRequestDates(body: CreateEmployeeRequestBody): {
  startDate: string;
  endDate: string;
} {
  switch (body.requestType) {
    case 'HALF_DAY':
      return { startDate: body.date, endDate: body.date };
    case 'SHORT_LEAVE':
      return { startDate: body.date, endDate: body.date };
    case 'LATE_ARRIVAL':
      return { startDate: body.date, endDate: body.date };
    case 'ATTENDANCE_REGULARIZATION':
      return { startDate: body.attendanceDate, endDate: body.attendanceDate };
    case 'COMP_OFF':
      return { startDate: body.requestedOffDate, endDate: body.requestedOffDate };
    case 'OPTIONAL_HOLIDAY':
      return { startDate: body.date, endDate: body.date };
    case 'WORK_ON_OFF_DAY':
      return { startDate: body.workDate, endDate: body.workDate };
    case 'OTHER':
      return { startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10) };
    default:
      return { startDate: body.startDate, endDate: body.endDate };
  }
}

function buildDetails(body: CreateEmployeeRequestBody): Record<string, unknown> {
  const { requestType, reason, ...rest } = body;
  return rest;
}

async function applyApprovalEffects(
  request: {
    _id: Types.ObjectId;
    employeeId: Types.ObjectId;
    requestType: EmployeeRequestType;
    startDate: string;
    endDate: string;
    details: Record<string, unknown>;
    requestId: string;
  },
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  session: ClientSession
): Promise<void> {
  const empId = request.employeeId;
  const dates = datesBetween(request.startDate, request.endDate);

  switch (request.requestType) {
    case 'WFH':
    case 'WFO':
    case 'FIELD_WORK': {
      const modeMap: Record<string, 'Work From Home' | 'In Office' | 'Field Work'> = {
        WFH: 'Work From Home',
        WFO: 'In Office',
        FIELD_WORK: 'Field Work',
      };
      await WorkArrangementOverrideModel.create(
        [
          {
            employeeId: empId,
            workMode: modeMap[request.requestType],
            startDate: request.startDate,
            endDate: request.endDate,
            sourceRequestId: request.requestId,
            sourceRequestRef: request._id,
            assignedBy: new Types.ObjectId(actor.user.id),
            isActive: true,
          },
        ],
        { session }
      );
      break;
    }
    case 'HYBRID_CHANGE': {
      await WorkArrangementOverrideModel.create(
        [
          {
            employeeId: empId,
            workMode: 'Hybrid',
            startDate: request.startDate,
            endDate: request.endDate,
            sourceRequestId: request.requestId,
            sourceRequestRef: request._id,
            assignedBy: new Types.ObjectId(actor.user.id),
            isActive: true,
          },
        ],
        { session }
      );
      break;
    }
    case 'LEAVE': {
      for (const date of dates) {
        await AttendanceRecordModel.updateOne(
          { employeeId: empId, attendanceDate: date },
          {
            $set: {
              status: 'On Leave',
              remarks: `Applied via request ${request.requestId}`,
              isFinalized: false,
            },
            $setOnInsert: {
              employeeId: empId,
              attendanceDate: date,
              isLateArrival: false,
              markedBy: new Types.ObjectId(actor.user.id),
              markedAt: new Date(),
              correctionCount: 0,
              scheduleVersion: 1,
            },
          },
          { upsert: true, session }
        ).exec();
      }
      break;
    }
    case 'HALF_DAY': {
      for (const date of dates) {
        await AttendanceRecordModel.updateOne(
          { employeeId: empId, attendanceDate: date },
          {
            $set: {
              status: 'Half Day',
              remarks: `Half day approved via ${request.requestId}`,
              isFinalized: false,
            },
            $setOnInsert: {
              employeeId: empId,
              attendanceDate: date,
              isLateArrival: false,
              markedBy: new Types.ObjectId(actor.user.id),
              markedAt: new Date(),
              correctionCount: 0,
              scheduleVersion: 1,
            },
          },
          { upsert: true, session }
        ).exec();
      }
      break;
    }
    case 'OPTIONAL_HOLIDAY': {
      for (const date of dates) {
        await AttendanceRecordModel.updateOne(
          { employeeId: empId, attendanceDate: date },
          {
            $set: {
              status: 'Holiday',
              remarks: `Optional holiday approved via ${request.requestId}`,
              isFinalized: false,
            },
            $setOnInsert: {
              employeeId: empId,
              attendanceDate: date,
              isLateArrival: false,
              markedBy: new Types.ObjectId(actor.user.id),
              markedAt: new Date(),
              correctionCount: 0,
              scheduleVersion: 1,
            },
          },
          { upsert: true, session }
        ).exec();
      }
      break;
    }
    case 'COMP_OFF': {
      for (const date of dates) {
        await AttendanceRecordModel.updateOne(
          { employeeId: empId, attendanceDate: date },
          {
            $set: {
              status: 'On Leave',
              remarks: `Compensatory off approved via ${request.requestId}`,
              isFinalized: false,
            },
            $setOnInsert: {
              employeeId: empId,
              attendanceDate: date,
              isLateArrival: false,
              markedBy: new Types.ObjectId(actor.user.id),
              markedAt: new Date(),
              correctionCount: 0,
              scheduleVersion: 1,
            },
          },
          { upsert: true, session }
        ).exec();
      }
      break;
    }
    case 'ATTENDANCE_REGULARIZATION': {
      const correction =
        (request.details.requestedCorrection as
          | { newStatus?: string; newCheckIn?: string; newCheckOut?: string }
          | undefined) ?? {};
      if (correction.newStatus || correction.newCheckIn || correction.newCheckOut) {
        await correctAttendanceRecord(
          {
            employeeId: empId.toHexString(),
            attendanceDate: request.startDate,
            newStatus: (correction.newStatus as 'Present') ?? 'Present',
            newCheckIn: correction.newCheckIn ?? '',
            newCheckOut: correction.newCheckOut ?? '',
            correctionReason: `Regularization approved via ${request.requestId}`,
          },
          actor,
          ctx
        );
      }
      break;
    }
    // SHORT_LEAVE, LATE_ARRIVAL, WORK_ON_OFF_DAY, OTHER: no automatic attendance change
    default:
      break;
  }

  // ── Calendar event: create a personal calendar entry for every approved request ──
  try {
    const REQUEST_TYPE_LABELS: Record<string, string> = {
      WFH: 'Work From Home',
      WFO: 'Work From Office',
      FIELD_WORK: 'Field Work / Client Visit',
      HYBRID_CHANGE: 'Hybrid Schedule Change',
      HALF_DAY: 'Half Day',
      LEAVE: 'Leave',
      SHORT_LEAVE: 'Short Leave / Early Departure',
      LATE_ARRIVAL: 'Late Arrival',
      ATTENDANCE_REGULARIZATION: 'Attendance Regularization',
      COMP_OFF: 'Compensatory Off',
      OPTIONAL_HOLIDAY: 'Optional Holiday',
      WORK_ON_OFF_DAY: 'Work on Holiday / Weekly Off',
      OTHER: 'HR Request',
    };

    const label = REQUEST_TYPE_LABELS[request.requestType] ?? request.requestType;
    const startAtDate = new Date(`${request.startDate}T09:00:00+05:30`);
    const endAtDate = new Date(`${request.endDate}T18:00:00+05:30`);
    // For single-day events that are part-day, keep 1-hour duration
    const isSingleDay = request.startDate === request.endDate;
    const effectiveEnd = isSingleDay
      ? new Date(startAtDate.getTime() + 60 * 60 * 1000)
      : endAtDate;

    await CalendarEventModel.create(
      [
        {
          title: `${label} — Approved (${request.requestId})`,
          eventType: 'General Reminder',
          status: 'Scheduled',
          priority: 'Medium',
          ownerEmployeeId: request.employeeId,
          participantEmployeeIds: [],
          isAllDay: !isSingleDay,
          startAt: startAtDate,
          endAt: effectiveEnd,
          visibility: 'Private',
          isDeleted: false,
        },
      ],
      { session }
    );
  } catch {
    // Calendar event creation is non-critical — never fail the approval
  }
}

async function hydrateRequests(
  items: Array<{
    _id: Types.ObjectId;
    requestId: string;
    employeeId: Types.ObjectId;
    requestType: EmployeeRequestType;
    startDate: string;
    endDate: string;
    details: Record<string, unknown>;
    reason: string;
    status: EmployeeRequestStatus;
    assignedApproverEmployeeId?: Types.ObjectId | null;
    createdAt: Date;
    resolvedAt?: Date | null;
    resolutionNotes?: string;
    attachments: Array<{
      fileName: string;
      storageKey: string;
      mimeType: string;
      sizeBytes: number;
      uploadedAt: Date;
    }>;
  }>
): Promise<EmployeeRequestDto[]> {
  if (items.length === 0) return [];
  const employeeIds = [...new Set(items.map((i) => i.employeeId.toHexString()))];
  const approverIds = [
    ...new Set(
      items
        .map((i) => i.assignedApproverEmployeeId?.toHexString())
        .filter((v): v is string => Boolean(v))
    ),
  ];
  const [employees, approvers] = await Promise.all([
    EmployeeModel.find({
      _id: { $in: employeeIds.map((id) => new Types.ObjectId(id)) },
      isDeleted: false,
    })
      .select('employeeCode fullName department designation')
      .lean()
      .exec(),
    approverIds.length > 0
      ? EmployeeModel.find({
          _id: { $in: approverIds.map((id) => new Types.ObjectId(id)) },
          isDeleted: false,
        })
          .select('fullName')
          .lean()
          .exec()
      : Promise.resolve([]),
  ]);
  const empMap = new Map(employees.map((e) => [e._id.toHexString(), e]));
  const approverMap = new Map(approvers.map((e) => [e._id.toHexString(), e.fullName]));

  return items.map((r) => {
    const emp = empMap.get(r.employeeId.toHexString());
    const approverId = r.assignedApproverEmployeeId?.toHexString() ?? null;
    return {
      id: r._id.toHexString(),
      requestId: r.requestId,
      employeeId: r.employeeId.toHexString(),
      employeeCode: emp?.employeeCode ?? '—',
      employeeName: emp?.fullName ?? 'Unknown Employee',
      employeeDepartment: emp?.department ?? '—',
      employeeDesignation: emp?.designation ?? '—',
      requestType: r.requestType,
      startDate: r.startDate,
      endDate: r.endDate,
      details: r.details ?? {},
      reason: r.reason,
      status: r.status,
      assignedApproverEmployeeId: approverId,
      assignedApproverName: approverId ? approverMap.get(approverId) ?? null : null,
      submittedAt: r.createdAt.toISOString(),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      resolutionNotes: r.resolutionNotes ?? null,
      attachments: (r.attachments ?? []).map((a) => ({
        fileName: a.fileName,
        storageKey: a.storageKey,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        uploadedAt: a.uploadedAt.toISOString(),
      })),
    };
  });
}

export async function createEmployeeRequest(
  body: CreateEmployeeRequestBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<EmployeeRequestDto> {
  if (!actor.employee?.id) {
    throw new PermissionDeniedError('You must have a linked employee profile to submit a request.');
  }
  const empId = new Types.ObjectId(actor.employee.id);
  const employee = await EmployeeModel.findById(empId).lean().exec();
  if (!employee || employee.isDeleted) {
    throw new NotFoundError('Linked employee record not found.');
  }
  if (employee.employmentStatus === 'Exited' || employee.employmentStatus === 'Inactive') {
    throw new InvalidStateTransitionError('Cannot submit a request for an inactive employee.');
  }

  const { startDate, endDate } = normalizeRequestDates(body);
  const details = buildDetails(body);

  // Conflict detection: overlapping pending request of same type
  const overlap = await EmployeeRequestModel.findOne({
    employeeId: empId,
    requestType: body.requestType,
    status: { $in: ['Pending', 'MoreInfoRequired'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  })
    .lean()
    .exec();
  if (overlap) {
    throw new ConflictError(
      `You already have a pending ${body.requestType} request overlapping these dates.`
    );
  }

  const created = await withDatabaseTransaction(
    async (session) => {
      const requestId = await generateRequestId(session);
      const approverId = await resolveApproverEmployeeId(empId);

      const [doc] = await EmployeeRequestModel.create(
        [
          {
            requestId,
            employeeId: empId,
            requestType: body.requestType,
            startDate,
            endDate,
            details,
            reason: body.reason,
            status: 'Pending',
            assignedApproverEmployeeId: approverId,
          },
        ],
        { session }
      );

      await RequestApprovalHistoryModel.create(
        [
          {
            requestId,
            requestRef: doc._id,
            actorUserId: new Types.ObjectId(actor.user.id),
            actorEmployeeId: empId,
            actorName: actor.employee.fullName,
            action: 'Submitted',
            previousStatus: 'Pending',
            newStatus: 'Pending',
            timestamp: new Date(),
          },
        ],
        { session }
      );

      await recordAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          actorName: actor.employee.fullName,
          module: 'attendance',
          action: 'EMPLOYEE_REQUEST_CREATED',
          targetResource: 'employee_requests',
          targetId: doc._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { requestId, requestType: body.requestType },
        },
        session
      );

      await createOutboxEvent(
        {
          eventType: 'EMPLOYEE_REQUEST_SUBMITTED',
          aggregateType: 'EmployeeRequest',
          aggregateId: doc._id.toHexString(),
          payload: {
            requestId,
            employeeId: empId.toHexString(),
            requestType: body.requestType,
            approverEmployeeId: approverId?.toHexString() ?? null,
          },
        },
        session
      );

      return doc;
    },
    { requestId: ctx.requestId }
  );

  const [dto] = await hydrateRequests([created.toObject()]);
  return dto;
}

async function buildBaseFilter(
  actor: AuthenticatedActor,
  view: ListRequestsQuery['view']
): Promise<Record<string, unknown>> {
  const empId = new Types.ObjectId(actor.employee.id);
  const actorRole = actor.user.primaryRole;

  switch (view) {
    case 'mine':
      return { employeeId: empId };

    case 'pending-approval': {
      const pendingStatuses = { status: { $in: ['Pending', 'MoreInfoRequired'] } };

      // SUPER_ADMIN sees every pending request
      if (actorRole === 'SUPER_ADMIN') {
        return { ...pendingStatuses };
      }

      // HR sees all pending requests from Employees and Managers (not from other HRs or Admins)
      if (actorRole === 'HR') {
        // Find all users whose role is EMPLOYEE, PROJECT_MANAGER, SALES_MANAGER, or FINANCE
        const approvableUsers = await UserModel.find({
          primaryRole: { $in: ['EMPLOYEE', 'PROJECT_MANAGER', 'SALES_MANAGER', 'FINANCE'] },
          status: 'ACTIVE',
          isDeleted: false,
        })
          .select('_id')
          .lean()
          .exec();
        const approvableUserIds = approvableUsers.map((u) => u._id);

        // Get all employees linked to those users
        const approvableEmployees = await EmployeeModel.find({
          userId: { $in: approvableUserIds },
          isDeleted: false,
        })
          .select('_id')
          .lean()
          .exec();
        const approvableEmployeeIds = approvableEmployees.map((e) => e._id);

        return {
          ...pendingStatuses,
          employeeId: { $in: approvableEmployeeIds },
        };
      }

      // Managers (PROJECT_MANAGER / SALES_MANAGER) see pending requests from their direct reportees
      // plus any explicitly assigned to them
      const reportees = await EmployeeModel.find({
        reportingManagerId: empId,
        isDeleted: false,
      })
        .select('_id')
        .lean()
        .exec();
      const reporteeIds = reportees.map((e) => e._id);

      return {
        ...pendingStatuses,
        $or: [
          { assignedApproverEmployeeId: empId },
          { employeeId: { $in: reporteeIds } },
        ],
      };
    }

    case 'team': {
      // SUPER_ADMIN and HR can see all employees as "team"
      if (actorRole === 'SUPER_ADMIN' || actorRole === 'HR') {
        return {};
      }
      const reportees = await EmployeeModel.find({
        reportingManagerId: empId,
        isDeleted: false,
      })
        .select('_id')
        .lean()
        .exec();
      const reporteeIds = reportees.map((e) => e._id);
      return { employeeId: { $in: reporteeIds } };
    }

    case 'all':
    default:
      if (!canViewAllRequests(actor)) {
        throw new PermissionDeniedError('You are not authorized to view all requests.');
      }
      return {};
  }
}

export async function listEmployeeRequests(
  query: ListRequestsQuery,
  actor: AuthenticatedActor
): Promise<{
  items: EmployeeRequestDto[];
  pagination: { page: number; limit: number; totalCount: number; totalPages: number };
}> {
  const base = await buildBaseFilter(actor, query.view);
  const filter: Record<string, unknown> = { ...base };
  if (query.status) filter.status = query.status;
  if (query.requestType) filter.requestType = query.requestType;
  if (query.startDate) filter.endDate = { $gte: query.startDate };
  if (query.endDate) filter.startDate = { $lte: query.endDate };

  if (query.search?.trim()) {
    const term = escapeRegex(query.search.trim());
    const employeeMatches = await EmployeeModel.find({
      isDeleted: false,
      $or: [
        { fullName: { $regex: term, $options: 'i' } },
        { employeeCode: { $regex: term, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean()
      .exec();
    filter.$or = [
      { requestId: { $regex: term, $options: 'i' } },
      { reason: { $regex: term, $options: 'i' } },
      ...(employeeMatches.length > 0
        ? [{ employeeId: { $in: employeeMatches.map((e) => e._id) } }]
        : []),
    ];
  }

  const page = query.page;
  const limit = query.limit;
  const [items, total] = await Promise.all([
    EmployeeRequestModel.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec(),
    EmployeeRequestModel.countDocuments(filter).exec(),
  ]);

  return {
    items: await hydrateRequests(items as Parameters<typeof hydrateRequests>[0]),
    pagination: {
      page,
      limit,
      totalCount: total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getRequestSummary(
  actor: AuthenticatedActor,
  view: ListRequestsQuery['view']
): Promise<RequestSummary> {
  const base = await buildBaseFilter(actor, view);
  const [total, pending, approved, rejected] = await Promise.all([
    EmployeeRequestModel.countDocuments(base).exec(),
    EmployeeRequestModel.countDocuments({ ...base, status: { $in: ['Pending', 'MoreInfoRequired'] } }).exec(),
    EmployeeRequestModel.countDocuments({ ...base, status: 'Approved' }).exec(),
    EmployeeRequestModel.countDocuments({ ...base, status: 'Rejected' }).exec(),
  ]);
  return { total, pending, approved, rejected };
}

export async function getEmployeeRequestById(
  id: string,
  actor: AuthenticatedActor
): Promise<EmployeeRequestDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid request identifier.');
  }
  const request = await EmployeeRequestModel.findById(id).lean().exec();
  if (!request) {
    throw new NotFoundError('Request not found.');
  }
  const isOwner = request.employeeId.toHexString() === actor.employee.id;
  const isApprover =
    request.assignedApproverEmployeeId?.toHexString() === actor.employee.id;
  const canViewAll = canViewAllRequests(actor);
  const isReportingManager = !!(await EmployeeModel.exists({
    _id: request.employeeId,
    reportingManagerId: new Types.ObjectId(actor.employee.id),
    isDeleted: false,
  }));

  // HR can view requests from Employees and Managers
  const isHrWithAccess =
    actor.user.primaryRole === 'HR' &&
    (() => {
      // We allow HR to view; fine-grained check is done in assertCanApprove for mutations
      return true;
    })();

  if (!isOwner && !isApprover && !canViewAll && !isReportingManager && !isHrWithAccess) {
    throw new PermissionDeniedError('You are not authorized to view this request.');
  }
  const [dto] = await hydrateRequests([request as Parameters<typeof hydrateRequests>[0][number]]);
  return dto;
}

export async function getRequestHistory(id: string, actor: AuthenticatedActor): Promise<RequestHistoryEntry[]> {
  // Access check
  await getEmployeeRequestById(id, actor);
  const history = await RequestApprovalHistoryModel.find({ requestRef: new Types.ObjectId(id) })
    .sort({ timestamp: 1 })
    .lean()
    .exec();
  return history.map((h) => ({
    id: h._id.toHexString(),
    action: h.action,
    previousStatus: h.previousStatus,
    newStatus: h.newStatus,
    actorName: h.actorName,
    comment: h.comment ?? null,
    timestamp: h.timestamp.toISOString(),
  }));
}

async function transitionRequest(
  id: string,
  nextStatus: 'Approved' | 'Rejected' | 'Cancelled' | 'MoreInfoRequired',
  action: 'Approved' | 'Rejected' | 'Cancelled' | 'MoreInfoRequired',
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<EmployeeRequestDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid request identifier.');
  }
  const request = await EmployeeRequestModel.findById(id).exec();
  if (!request) {
    throw new NotFoundError('Request not found.');
  }
  if (nextStatus === 'Cancelled') {
    if (request.employeeId.toHexString() !== actor.employee.id) {
      throw new PermissionDeniedError('Only the requester can cancel this request.');
    }
    if (request.status !== 'Pending' && request.status !== 'MoreInfoRequired') {
      throw new InvalidStateTransitionError(
        `Only pending requests can be cancelled (current: ${request.status}).`
      );
    }
  } else {
    await assertCanApprove(actor, request);
    if (request.status !== 'Pending' && request.status !== 'MoreInfoRequired') {
      throw new InvalidStateTransitionError(
        `Request is already '${request.status}' and cannot be modified.`
      );
    }
    if (nextStatus === 'Rejected' && !notes?.trim()) {
      throw new ValidationError('A rejection reason is required.');
    }
    if (nextStatus === 'MoreInfoRequired' && !notes?.trim()) {
      throw new ValidationError('A note is required when requesting more information.');
    }
  }

  const previousStatus = request.status;

  await withDatabaseTransaction(
    async (session) => {
      // Concurrent decision guard
      const locked = await EmployeeRequestModel.findOneAndUpdate(
        { _id: request._id, status: { $in: ['Pending', 'MoreInfoRequired'] } },
        {
          $set: {
            status: nextStatus,
            ...(nextStatus === 'Approved' || nextStatus === 'Rejected'
              ? {
                  resolvedBy: new Types.ObjectId(actor.user.id),
                  resolvedAt: new Date(),
                  resolutionNotes: notes?.trim() || undefined,
                }
              : {}),
            ...(nextStatus === 'Cancelled'
              ? {
                  cancelledBy: new Types.ObjectId(actor.user.id),
                  cancelledAt: new Date(),
                  resolutionNotes: notes?.trim() || undefined,
                }
              : {}),
            ...(nextStatus === 'MoreInfoRequired'
              ? { resolutionNotes: notes?.trim() }
              : {}),
          },
          $inc: { version: 1 },
        },
        { new: true, session }
      ).exec();

      if (!locked) {
        throw new ConflictError('This request was already resolved by another reviewer.');
      }

      if (nextStatus === 'Approved') {
        await applyApprovalEffects(
          {
            _id: request._id,
            employeeId: request.employeeId,
            requestType: request.requestType,
            startDate: request.startDate,
            endDate: request.endDate,
            details: request.details,
            requestId: request.requestId,
          },
          actor,
          ctx,
          session
        );
      }

      await RequestApprovalHistoryModel.create(
        [
          {
            requestId: request.requestId,
            requestRef: request._id,
            actorUserId: new Types.ObjectId(actor.user.id),
            actorEmployeeId: new Types.ObjectId(actor.employee.id),
            actorName: actor.employee.fullName,
            action,
            previousStatus,
            newStatus: nextStatus,
            comment: notes?.trim(),
            timestamp: new Date(),
          },
        ],
        { session }
      );

      await recordAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          actorName: actor.employee.fullName,
          module: 'attendance',
          action: `EMPLOYEE_REQUEST_${action.toUpperCase()}`,
          targetResource: 'employee_requests',
          targetId: request._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { requestId: request.requestId, notes: notes?.trim() },
        },
        session
      );

      await createOutboxEvent(
        {
          eventType: `EMPLOYEE_REQUEST_${action.toUpperCase()}`,
          aggregateType: 'EmployeeRequest',
          aggregateId: request._id.toHexString(),
          payload: {
            requestId: request.requestId,
            employeeId: request.employeeId.toHexString(),
            status: nextStatus,
            notes: notes?.trim() ?? null,
          },
        },
        session
      );
    },
    { requestId: ctx.requestId }
  );

  const refreshed = await EmployeeRequestModel.findById(id).lean().exec();
  const [dto] = await hydrateRequests([refreshed as Parameters<typeof hydrateRequests>[0][number]]);
  return dto;
}

export function approveEmployeeRequest(
  id: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes?: string
): Promise<EmployeeRequestDto> {
  return transitionRequest(id, 'Approved', 'Approved', actor, ctx, notes);
}

export function rejectEmployeeRequest(
  id: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes: string
): Promise<EmployeeRequestDto> {
  return transitionRequest(id, 'Rejected', 'Rejected', actor, ctx, notes);
}

export function requestMoreInfo(
  id: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  notes: string
): Promise<EmployeeRequestDto> {
  return transitionRequest(id, 'MoreInfoRequired', 'MoreInfoRequired', actor, ctx, notes);
}

export function cancelEmployeeRequest(
  id: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string },
  reason?: string
): Promise<EmployeeRequestDto> {
  return transitionRequest(id, 'Cancelled', 'Cancelled', actor, ctx, reason);
}

export async function updateEmployeeRequest(
  id: string,
  body: UpdateEmployeeRequestBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<EmployeeRequestDto> {
  if (!Types.ObjectId.isValid(id)) {
    throw new ValidationError('Invalid request identifier.');
  }

  const request = await EmployeeRequestModel.findById(id).exec();
  if (!request) {
    throw new NotFoundError('Request not found.');
  }

  // Permission check: requester can edit their own, admin/HR can edit any
  const isOwner = request.employeeId.toHexString() === actor.employee.id;
  const isAdmin = actor.user.primaryRole === 'SUPER_ADMIN';
  const isHR = actor.user.primaryRole === 'HR';
  const canManage = canManageRequests(actor);

  if (!isOwner && !isAdmin && !isHR && !canManage) {
    throw new PermissionDeniedError('You can only update your own requests.');
  }

  // Cannot update rejected or cancelled requests
  if (request.status === 'Rejected' || request.status === 'Cancelled') {
    throw new InvalidStateTransitionError(
      `Cannot update a ${request.status.toLowerCase()} request.`
    );
  }

  // If approved, require re-approval by resetting status to Pending
  const isApproved = request.status === 'Approved';

  // Check for overlapping requests if dates are being updated
  const newStartDate = body.startDate || request.startDate;
  const newEndDate = body.endDate || request.endDate;

  if (body.startDate || body.endDate) {
    const overlap = await EmployeeRequestModel.findOne({
      _id: { $ne: request._id },
      employeeId: request.employeeId,
      requestType: request.requestType,
      status: { $in: ['Pending', 'MoreInfoRequired', 'Approved'] },
      startDate: { $lte: newEndDate },
      endDate: { $gte: newStartDate },
    })
      .lean()
      .exec();

    if (overlap) {
      throw new ConflictError(
        `You already have an overlapping ${request.requestType} request for these dates.`
      );
    }
  }

  // Build update object
  const updateData: Record<string, unknown> = {};

  if (body.reason !== undefined) {
    updateData.reason = body.reason;
  }

  if (body.startDate !== undefined) {
    updateData.startDate = body.startDate;
  }

  if (body.endDate !== undefined) {
    updateData.endDate = body.endDate;
  }

  if (body.date !== undefined) {
    updateData.details = { ...request.details, date: body.date };
  }

  // Type-specific fields
  const typeSpecificFields = [
    'workLocationDescription',
    'clientProject',
    'fieldWorkLocation',
    'purpose',
    'expectedSchedule',
    'workModePerDay',
    'recurringPattern',
    'half',
    'leaveCategory',
    'leaveType',
    'dayPart',
    'startTime',
    'endTime',
    'expectedDepartureTime',
    'expectedArrivalTime',
    'attendanceDate',
    'issueType',
    'requestedCorrection',
    'requestedOffDate',
    'relatedApprovedWorkDate',
    'holidaySelection',
    'workDate',
    'projectClient',
    'expectedWorkingHours',
    'subject',
  ];

  const detailsUpdate: Record<string, unknown> = { ...(request.details as Record<string, unknown>) };
  let detailsChanged = false;

  for (const field of typeSpecificFields) {
    if (body[field as keyof UpdateEmployeeRequestBody] !== undefined) {
      detailsUpdate[field] = body[field as keyof UpdateEmployeeRequestBody];
      detailsChanged = true;
    }
  }

  if (detailsChanged) {
    updateData.details = detailsUpdate;
  }

  // If approved request is being updated by non-admin/HR, reset status to Pending for re-approval
  // If admin/HR updates an approved request, keep it approved but log the change
  if (isApproved && !isAdmin && !isHR && !canManage) {
    updateData.status = 'Pending';
    updateData.resolvedBy = null;
    updateData.resolvedAt = null;
    updateData.resolutionNotes = null;
  }

  await withDatabaseTransaction(
    async (session) => {
      const locked = await EmployeeRequestModel.findOneAndUpdate(
        { _id: request._id, status: request.status },
        {
          $set: updateData,
          $inc: { version: 1 },
        },
        { new: true, session }
      ).exec();

      if (!locked) {
        throw new ConflictError('This request was modified by another user. Please refresh and try again.');
      }

      // Add history entry
      await RequestApprovalHistoryModel.create(
        [
          {
            requestId: request.requestId,
            requestRef: request._id,
            actorUserId: new Types.ObjectId(actor.user.id),
            actorEmployeeId: new Types.ObjectId(actor.employee.id),
            actorName: actor.employee.fullName,
            action: 'Updated',
            previousStatus: request.status,
            newStatus: isApproved && !isAdmin && !isHR && !canManage ? 'Pending' : request.status,
            comment: isApproved
              ? (isAdmin || isHR || canManage
                ? 'Request details updated by admin/HR'
                : 'Request details updated (re-approval required)')
              : 'Request details updated',
            timestamp: new Date(),
          },
        ],
        { session }
      );

      await recordAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          actorName: actor.employee.fullName,
          module: 'attendance',
          action: 'EMPLOYEE_REQUEST_UPDATED',
          targetResource: 'employee_requests',
          targetId: request._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { requestId: request.requestId, isApproved, isAdmin, isHR },
        },
        session
      );
    },
    { requestId: ctx.requestId }
  );

  const refreshed = await EmployeeRequestModel.findById(id).lean().exec();
  const [dto] = await hydrateRequests([refreshed as Parameters<typeof hydrateRequests>[0][number]]);
  return dto;
}

export async function getRequestTypes(): Promise<Array<{ type: EmployeeRequestType; label: string }>> {
  return [
    { type: 'WFH', label: 'Work From Home (WFH)' },
    { type: 'WFO', label: 'Work From Office (WFO)' },
    { type: 'FIELD_WORK', label: 'Field Work / Client Visit' },
    { type: 'HYBRID_CHANGE', label: 'Hybrid / Work Schedule Change' },
    { type: 'HALF_DAY', label: 'Half Day' },
    { type: 'LEAVE', label: 'Leave Application' },
    { type: 'SHORT_LEAVE', label: 'Short Leave / Early Departure' },
    { type: 'LATE_ARRIVAL', label: 'Late Arrival Permission' },
    { type: 'ATTENDANCE_REGULARIZATION', label: 'Attendance Regularization' },
    { type: 'COMP_OFF', label: 'Compensatory Off (Comp-Off)' },
    { type: 'OPTIONAL_HOLIDAY', label: 'Optional / Restricted Holiday' },
    { type: 'WORK_ON_OFF_DAY', label: 'Work on Holiday / Weekly Off' },
    { type: 'OTHER', label: 'Other HR Request' },
  ];
}
