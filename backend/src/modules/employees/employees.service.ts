import { Types } from 'mongoose';
import { AuthenticatedActor, PaginationMeta } from '@dream-byte/shared';
import { createSortParser } from '../../api/contracts/sorting.js';
import { createSearchParser } from '../../api/contracts/filtering.js';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import { ConflictError, NotFoundError, ValidationError } from '../../errors/AppError.js';
import {
  EmployeeModel,
  IEmployee,
  IUser,
  TeamMembershipModel,
  TeamModel,
  UserModel,
} from '../../models/identity/index.js';
import { CounterModel } from '../../models/system/index.js';
import { deriveEmployeeInitials } from './employeeCreation.service.js';
import { EmployeeRoleAssignmentModel } from '../../models/access/index.js';
import {
  AttendanceRecordModel,
  EmployeeConfidentialModel,
  HRRecordModel,
} from '../../models/hr/index.js';
import { UpsertHrRecordBody } from './employees.validation.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import { provisionAccountForEmployee } from '../auth/auth.service.js';
import {
  EmployeeDirectoryDto,
  toEmployeeDirectoryDto,
} from './employees.dto.js';
import {
  BulkUpdateEmployeeStatusBody,
  BulkUpdateEmployeeTeamBody,
  CreateEmployeeBody,
  ListEmployeesQuery,
  UpdateEmployeeDirectoryBody,
} from './employees.validation.js';

const parseEmployeeSort = createSortParser(
  ['fullName', 'employeeCode', 'department', 'employmentStatus', 'joinDate', 'createdAt'],
  { field: 'employeeCode', order: 'asc' }
);

const parseEmployeeSearch = createSearchParser({ maxLength: 100 });

type EmployeeLean = IEmployee & { _id: Types.ObjectId };
type UserLean = IUser & { _id: Types.ObjectId };

async function hydrateEmployeeDirectoryDtos(
  employees: EmployeeLean[]
): Promise<EmployeeDirectoryDto[]> {
  if (employees.length === 0) {
    return [];
  }

  const userIds = employees
    .map((e) => e.userId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const empIds = employees.map((e) => e._id);
  const managerIds = Array.from(
    new Set(
      employees
        .map((e) => e.reportingManagerId)
        .filter((id): id is Types.ObjectId => Boolean(id))
        .map((id) => id.toHexString())
    )
  ).map((hex) => new Types.ObjectId(hex));

  const today = todayIstStr();

  const [users, assignments, memberships, managers, hrRecords, todayLeaves] = await Promise.all([
    userIds.length > 0
      ? UserModel.find({ _id: { $in: userIds }, isDeleted: false })
          .select('email status primaryRole lastLoginAt')
          .lean<UserLean[]>()
          .exec()
      : Promise.resolve([] as UserLean[]),
    EmployeeRoleAssignmentModel.find({
      employeeId: { $in: empIds },
      status: 'Active',
    })
      .select('employeeId roleCode')
      .lean()
      .exec(),
    TeamMembershipModel.find({
      employeeId: { $in: empIds },
      isActive: true,
    })
      .select('employeeId teamId')
      .lean()
      .exec(),
    managerIds.length > 0
      ? EmployeeModel.find({ _id: { $in: managerIds }, isDeleted: false })
          .select('fullName employeeCode')
          .lean()
          .exec()
      : Promise.resolve([]),
    HRRecordModel.find({ employeeId: { $in: empIds } })
      .select('employeeId leaveStatus')
      .lean()
      .exec(),
    AttendanceRecordModel.find({
      employeeId: { $in: empIds },
      attendanceDate: today,
      status: 'On Leave',
    })
      .select('employeeId')
      .lean()
      .exec(),
  ]);

  const teamIds = Array.from(
    new Set(memberships.map((m: any) => m.teamId?.toString()).filter(Boolean))
  ).map((hex) => new Types.ObjectId(hex));

  const teams =
    teamIds.length > 0
      ? await TeamModel.find({ _id: { $in: teamIds }, isDeleted: false })
          .select('name code')
          .lean()
          .exec()
      : [];

  const teamById = new Map<string, { id: string; name: string; code: string }>();
  for (const t of teams as any[]) {
    teamById.set(t._id.toString(), { id: t._id.toString(), name: t.name, code: t.code });
  }

  const empTeamMap = new Map<string, { id: string; name: string; code: string }>();
  for (const m of memberships as any[]) {
    const empKey = m.employeeId?.toString();
    const teamInfo = m.teamId ? teamById.get(m.teamId.toString()) : undefined;
    if (empKey && teamInfo && !empTeamMap.has(empKey)) {
      empTeamMap.set(empKey, teamInfo);
    }
  }

  const managerMap = new Map<string, { id: string; fullName: string; employeeCode: string }>();
  for (const mgr of managers as any[]) {
    managerMap.set(mgr._id.toString(), {
      id: mgr._id.toString(),
      fullName: mgr.fullName,
      employeeCode: mgr.employeeCode,
    });
  }

  const hrSet = new Set<string>();
  const onLeaveSet = new Set<string>();
  for (const hr of hrRecords as any[]) {
    const empKey = hr.employeeId?.toString();
    if (empKey) {
      hrSet.add(empKey);
      if (hr.leaveStatus === 'On Approved Leave') {
        onLeaveSet.add(empKey);
      }
    }
  }
  for (const att of todayLeaves as any[]) {
    if (att.employeeId) onLeaveSet.add(att.employeeId.toString());
  }

  const userMap = new Map<string, UserLean>();
  for (const u of users) {
    userMap.set(u._id.toHexString(), u);
  }

  const rolesMap = new Map<string, string[]>();
  for (const a of assignments) {
    const key = a.employeeId.toHexString();
    const list = rolesMap.get(key) ?? [];
    list.push(a.roleCode);
    rolesMap.set(key, list);
  }

  return employees.map((emp) => {
    const empKey = emp._id.toHexString();
    const mgrKey = emp.reportingManagerId?.toHexString();
    return toEmployeeDirectoryDto({
      employee: emp,
      account: emp.userId ? userMap.get(emp.userId.toHexString()) ?? null : null,
      roleCodes: rolesMap.get(empKey) ?? [],
      reportingManager: mgrKey ? managerMap.get(mgrKey) ?? null : null,
      team: empTeamMap.get(empKey) ?? null,
      hrEnrolled: hrSet.has(empKey),
      isOnLeave: onLeaveSet.has(empKey),
    });
  });
}

function todayIstStr(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

export async function createCanonicalEmployee(
  body: CreateEmployeeBody,
  actor: AuthenticatedActor,
  meta: { requestId?: string; ipAddress?: string }
): Promise<EmployeeDirectoryDto> {
  const normalizedEmail = body.workEmail.trim().toLowerCase();
  const existing = await EmployeeModel.exists({
    workEmail: normalizedEmail,
    isDeleted: false,
  });
  if (existing) {
    throw new ConflictError(
      `An active employee with work email '${normalizedEmail}' already exists.`
    );
  }

  let managerObjId: Types.ObjectId | null = null;
  if (body.reportingManagerId) {
    managerObjId = new Types.ObjectId(body.reportingManagerId);
    const mgrExists = await EmployeeModel.exists({ _id: managerObjId, isDeleted: false });
    if (!mgrExists) {
      throw new NotFoundError('Selected reporting manager was not found.');
    }
  }

  let teamObjId: Types.ObjectId | null = null;
  if (body.teamId) {
    teamObjId = new Types.ObjectId(body.teamId);
    const teamExists = await TeamModel.exists({ _id: teamObjId, isDeleted: false });
    if (!teamExists) {
      throw new NotFoundError('Selected team was not found.');
    }
  }

  const initials = deriveEmployeeInitials(body.fullName);
  const joinDate = body.joinDate || todayIstStr();
  const requestId = meta.requestId || `emp-create-${Date.now()}`;

  // Ensure CounterModel is never behind existing EMP-DBS-NNN records
  const existingCodes = await EmployeeModel.find({
    employeeCode: /^EMP-DBS-\d+$/i,
  })
    .select('employeeCode')
    .lean();
  let maxSeq = 0;
  for (const row of existingCodes) {
    const num = Number(String(row.employeeCode || '').replace(/^EMP-DBS-/i, ''));
    if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
  }
  await CounterModel.updateOne(
    { key: 'employee' },
    { $setOnInsert: { prefix: 'EMP-DBS-' }, $max: { seq: maxSeq } },
    { upsert: true }
  );

  const created = await withDatabaseTransaction(
    async (dbSession) => {
      const counter = await CounterModel.findOneAndUpdate(
        { key: 'employee' },
        { $setOnInsert: { prefix: 'EMP-DBS-' }, $inc: { seq: 1 } },
        { returnDocument: 'after', upsert: true, session: dbSession }
      ).exec();

      const seqNum = counter?.seq ?? 1;
      const prefix = counter?.prefix ?? 'EMP-DBS-';
      const employeeCode = `${prefix}${String(seqNum).padStart(3, '0')}`;

      const [saved] = await EmployeeModel.create(
        [
          {
            employeeCode,
            userId: null,
            fullName: body.fullName.trim(),
            workEmail: normalizedEmail,
            workPhone: body.workPhone?.trim() || undefined,
            department: body.department,
            designation: body.designation.trim(),
            employmentStatus: body.employmentStatus || 'Active',
            reportingManagerId: managerObjId,
            skills: [],
            location: body.location.trim(),
            joinDate,
            initials,
            isDeleted: false,
          },
        ],
        { session: dbSession }
      );

      if (teamObjId) {
        await TeamMembershipModel.create(
          [
            {
              teamId: teamObjId,
              employeeId: saved._id,
              roleInTeam: 'Member',
              isActive: true,
              joinedAt: new Date(),
            },
          ],
          { session: dbSession }
        );
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee?.id ?? null,
          action: 'EMPLOYEE_IDENTITY_CREATED',
          targetResource: 'employees',
          targetId: saved._id.toHexString(),
          requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: meta.ipAddress,
          metadata: {
            employeeCode: saved.employeeCode,
            department: saved.department,
            designation: saved.designation,
            teamId: teamObjId?.toHexString() ?? null,
            reportingManagerId: managerObjId?.toHexString() ?? null,
          },
        },
        dbSession
      );

      return saved;
    },
    { requestId }
  );

  // Provision account and send activation email if requested
  let account: any = null;
  if (body.createAccount !== false) {
    try {
      const provisionResult = await provisionAccountForEmployee({
        employeeId: created._id.toHexString(),
        primaryRole: 'EMPLOYEE',
        operatorActor: actor,
        requestId,
      });
      // Fetch the created user to get full account details
      const user = await UserModel.findById(provisionResult.userId)
        .select('email status primaryRole lastLoginAt')
        .lean()
        .exec();
      if (user) {
        account = user;
      }
    } catch (err) {
      // Employee is created; account provisioning failed. Log but don't fail the employee creation.
      console.error('[AccountProvisioning] Failed to provision account:', err);
    }
  }

  return toEmployeeDirectoryDto({
    employee: created.toObject() as EmployeeLean,
    account,
    roleCodes: [],
  });
}

export async function listEmployeeDirectory(
  rawQuery: ListEmployeesQuery
): Promise<{ items: EmployeeDirectoryDto[]; pagination: PaginationMeta }> {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const { mongoSort } = parseEmployeeSort(rawQuery);
  const { escaped } = parseEmployeeSearch(rawQuery);

  const filter: Record<string, unknown> = { isDeleted: false };

  if (rawQuery.department) {
    filter.department = rawQuery.department;
  }
  if (rawQuery.employmentStatus) {
    filter.employmentStatus = rawQuery.employmentStatus;
  }
  if (rawQuery.hasAccount === 'true') {
    filter.userId = { $ne: null };
  } else if (rawQuery.hasAccount === 'false') {
    filter.userId = null;
  }
  if (rawQuery.reportingManagerId) {
    filter.reportingManagerId = new Types.ObjectId(rawQuery.reportingManagerId);
  }
  if (rawQuery.teamId) {
    const memberships = await TeamMembershipModel.find({
      teamId: new Types.ObjectId(rawQuery.teamId),
      isActive: true,
    })
      .select('employeeId')
      .lean()
      .exec();
    const teamEmpIds = memberships.map((m: any) => m.employeeId);
    filter._id = { $in: teamEmpIds };
  }
  if (rawQuery.roleCode) {
    const roleAssignments = await EmployeeRoleAssignmentModel.find({
      roleCode: rawQuery.roleCode,
      status: 'Active',
    })
      .select('employeeId')
      .lean()
      .exec();
    const roleEmpIds = roleAssignments.map((a: any) => a.employeeId);
    filter._id = filter._id
      ? { $in: (filter._id as any).$in.filter((id: Types.ObjectId) => roleEmpIds.some((r: Types.ObjectId) => r.equals(id))) }
      : { $in: roleEmpIds };
  }
  if (rawQuery.hrStatus) {
    const hrEmps = await HRRecordModel.find({}).select('employeeId').lean().exec();
    const hrEmpIds = hrEmps.map((h: any) => h.employeeId).filter(Boolean);
    if (rawQuery.hrStatus === 'Enrolled') {
      filter._id = filter._id
        ? { $in: (filter._id as any).$in.filter((id: Types.ObjectId) => hrEmpIds.some((h: Types.ObjectId) => h.equals(id))) }
        : { $in: hrEmpIds };
    } else {
      filter._id = filter._id
        ? { ...(filter._id as any), $nin: hrEmpIds }
        : { $nin: hrEmpIds };
    }
  }
  if (escaped) {
    const regex = new RegExp(escaped, 'i');
    filter.$or = [
      { fullName: regex },
      { employeeCode: regex },
      { workEmail: regex },
      { designation: regex },
    ];
  }

  const [employees, totalCount] = await Promise.all([
    EmployeeModel.find(filter)
      .sort(mongoSort)
      .skip(skip)
      .limit(limit)
      .lean<EmployeeLean[]>()
      .exec(),
    EmployeeModel.countDocuments(filter).exec(),
  ]);

  const items = await hydrateEmployeeDirectoryDtos(employees);
  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function getEmployeeDirectoryById(
  employeeId: string
): Promise<EmployeeDirectoryDto> {
  if (!Types.ObjectId.isValid(employeeId)) {
    throw new ValidationError('Invalid employee identifier.');
  }

  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(employeeId),
    isDeleted: false,
  })
    .lean<EmployeeLean | null>()
    .exec();

  if (!employee) {
    throw new NotFoundError('Employee record not found.');
  }

  const [dto] = await hydrateEmployeeDirectoryDtos([employee]);
  return dto;
}

export async function updateEmployeeDirectoryById(
  employeeId: string,
  updates: UpdateEmployeeDirectoryBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<EmployeeDirectoryDto> {
  if (!Types.ObjectId.isValid(employeeId)) {
    throw new ValidationError('Invalid employee identifier.');
  }

  if (updates.reportingManagerId) {
    if (updates.reportingManagerId === employeeId) {
      throw new ValidationError('Employee cannot be their own reporting manager.');
    }
    const managerExists = await EmployeeModel.exists({
      _id: new Types.ObjectId(updates.reportingManagerId),
      isDeleted: false,
    });
    if (!managerExists) {
      throw new NotFoundError('Reporting manager employee record not found.');
    }
  }

  const updatePayload: Record<string, unknown> = {};
  if (updates.fullName !== undefined) updatePayload.fullName = updates.fullName;
  if (updates.workPhone !== undefined) updatePayload.workPhone = updates.workPhone;
  if (updates.designation !== undefined) updatePayload.designation = updates.designation;
  if (updates.location !== undefined) updatePayload.location = updates.location;
  if (updates.employmentStatus !== undefined) {
    updatePayload.employmentStatus = updates.employmentStatus;
  }
  if (updates.skills !== undefined) updatePayload.skills = updates.skills;
  if (updates.reportingManagerId !== undefined) {
    updatePayload.reportingManagerId = updates.reportingManagerId
      ? new Types.ObjectId(updates.reportingManagerId)
      : null;
  }

  const updated = await withDatabaseTransaction(
    async (dbSession) => {
      const doc = await EmployeeModel.findOneAndUpdate(
        { _id: new Types.ObjectId(employeeId), isDeleted: false },
        { $set: updatePayload },
        { returnDocument: 'after', runValidators: true, session: dbSession }
      )
        .lean<EmployeeLean | null>()
        .exec();

      if (!doc) {
        throw new NotFoundError('Employee record not found.');
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'EMPLOYEE_DIRECTORY_UPDATED',
          targetResource: 'employees',
          targetId: doc._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { updatedFields: Object.keys(updatePayload) },
        },
        dbSession
      );

      return doc;
    },
    { requestId: ctx.requestId }
  );

  const [dto] = await hydrateEmployeeDirectoryDtos([updated]);
  return dto;
}

export async function getEmployeeDirectorySummary() {
  const today = todayIstStr();
  const [employees, hrRecords, assignments, users, todayLeaves] = await Promise.all([
    EmployeeModel.find({ isDeleted: false })
      .select('_id userId employmentStatus')
      .lean()
      .exec(),
    HRRecordModel.find({}).select('employeeId leaveStatus').lean().exec(),
    EmployeeRoleAssignmentModel.find({ status: 'Active' })
      .select('employeeId')
      .lean()
      .exec(),
    UserModel.find({ isDeleted: false }).select('_id status').lean().exec(),
    AttendanceRecordModel.find({ attendanceDate: today, status: 'On Leave' })
      .select('employeeId')
      .lean()
      .exec(),
  ]);

  const hrSet = new Set(hrRecords.map((h: any) => h.employeeId?.toString()).filter(Boolean));
  const roleSet = new Set(assignments.map((a: any) => a.employeeId?.toString()).filter(Boolean));
  const userStatusMap = new Map(users.map((u: any) => [u._id.toString(), u.status]));
  const onLeaveSet = new Set<string>();
  for (const h of hrRecords as any[]) {
    if (h.employeeId && h.leaveStatus === 'On Approved Leave') {
      onLeaveSet.add(h.employeeId.toString());
    }
  }
  for (const a of todayLeaves as any[]) {
    if (a.employeeId) onLeaveSet.add(a.employeeId.toString());
  }

  let active = 0;
  let inactive = 0;
  let pendingOnboarding = 0;
  let hrPending = 0;
  let accountPending = 0;
  let permissionsPending = 0;
  let activationPending = 0;

  for (const emp of employees as any[]) {
    const idStr = emp._id.toString();
    if (emp.employmentStatus === 'Active') active += 1;
    if (emp.employmentStatus === 'Inactive' || emp.employmentStatus === 'Exited') inactive += 1;

    const hasHr = hrSet.has(idStr);
    const hasAcc = Boolean(emp.userId);
    const hasPerms = hasAcc && roleSet.has(idStr);
    const accStatus = emp.userId ? userStatusMap.get(emp.userId.toString()) : null;

    if (!hasHr) hrPending += 1;
    if (!hasAcc) accountPending += 1;
    if (hasAcc && !hasPerms) permissionsPending += 1;
    if (hasAcc && accStatus === 'INVITED') activationPending += 1;

    if (!hasHr || !hasAcc || !hasPerms) {
      pendingOnboarding += 1;
    }
  }

  return {
    totalEmployees: employees.length,
    active,
    pendingOnboarding,
    onLeave: onLeaveSet.size,
    inactive,
    hrPending,
    accountPending,
    permissionsPending,
    activationPending,
  };
}

export async function bulkUpdateEmployeeStatus(
  body: BulkUpdateEmployeeStatusBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ updated: number; failed: Array<{ id: string; reason: string }> }> {
  const updatedIds: string[] = [];
  const failed: Array<{ id: string; reason: string }> = [];

  for (const empId of body.employeeIds) {
    try {
      const doc = await EmployeeModel.findOneAndUpdate(
        { _id: new Types.ObjectId(empId), isDeleted: false },
        { $set: { employmentStatus: body.employmentStatus } },
        { returnDocument: 'after', runValidators: true }
      )
        .select('_id')
        .lean()
        .exec();

      if (!doc) {
        failed.push({ id: empId, reason: 'Employee not found' });
      } else {
        updatedIds.push(empId);
      }
    } catch (err: any) {
      failed.push({ id: empId, reason: err?.message || 'Update failed' });
    }
  }

  if (updatedIds.length > 0) {
    await recordSecurityAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee?.id ?? null,
      action: 'EMPLOYEE_DIRECTORY_UPDATED',
      targetResource: 'employees',
      requestId: ctx.requestId,
      primaryRole: actor.user.primaryRole,
      roleIds: actor.roleAssignments.map((r) => r.roleId),
      ipAddress: ctx.ipAddress,
      metadata: {
        bulkOperation: 'status',
        employmentStatus: body.employmentStatus,
        updatedCount: updatedIds.length,
        employeeIds: updatedIds,
      },
    });
  }

  return { updated: updatedIds.length, failed };
}

export async function bulkUpdateEmployeeTeam(
  body: BulkUpdateEmployeeTeamBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ updated: number; failed: Array<{ id: string; reason: string }> }> {
  const teamObjId = new Types.ObjectId(body.teamId);
  const teamExists = await TeamModel.exists({ _id: teamObjId, isDeleted: false });
  if (!teamExists) {
    throw new NotFoundError('Selected team was not found.');
  }

  const updatedIds: string[] = [];
  const failed: Array<{ id: string; reason: string }> = [];

  for (const empId of body.employeeIds) {
    try {
      const empObjId = new Types.ObjectId(empId);
      const empExists = await EmployeeModel.exists({ _id: empObjId, isDeleted: false });
      if (!empExists) {
        failed.push({ id: empId, reason: 'Employee not found' });
        continue;
      }

      await TeamMembershipModel.updateMany(
        { employeeId: empObjId, isActive: true },
        { $set: { isActive: false, leftAt: new Date() } }
      );
      await TeamMembershipModel.create({
        teamId: teamObjId,
        employeeId: empObjId,
        roleInTeam: 'Member',
        isActive: true,
        joinedAt: new Date(),
      });
      updatedIds.push(empId);
    } catch (err: any) {
      failed.push({ id: empId, reason: err?.message || 'Team update failed' });
    }
  }

  if (updatedIds.length > 0) {
    await recordSecurityAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee?.id ?? null,
      action: 'EMPLOYEE_DIRECTORY_UPDATED',
      targetResource: 'employees',
      requestId: ctx.requestId,
      primaryRole: actor.user.primaryRole,
      roleIds: actor.roleAssignments.map((r) => r.roleId),
      ipAddress: ctx.ipAddress,
      metadata: {
        bulkOperation: 'team',
        teamId: body.teamId,
        updatedCount: updatedIds.length,
        employeeIds: updatedIds,
      },
    });
  }

  return { updated: updatedIds.length, failed };
}

export async function listHrRecords() {
  const [records, confidentials] = await Promise.all([
    HRRecordModel.find({}).sort({ updatedAt: -1 }).lean().exec(),
    EmployeeConfidentialModel.find({}).lean().exec(),
  ]);

  const confByEmpId = new Map<string, any>(
    confidentials.map((c: any) => [String(c.employeeId), c])
  );

  return records.map((r: any) => {
    const empIdStr = String(r.employeeId);
    const conf = confByEmpId.get(empIdStr);
    const annualCtcINR = conf ? Math.round(Number(conf.annualCtcPaise || 0) / 100) : 0;
    const monthlyGrossINR = conf ? Math.round(Number(conf.monthlyGrossPaise || 0) / 100) : 0;

    return {
      id: String(r._id),
      employeeId: empIdStr,
      employmentStatus: r.employmentStatus,
      workArrangement: r.workArrangement,
      leaveStatus: r.leaveStatus,
      employmentType: r.employmentType,
      dateOfJoining: r.dateOfJoining,
      probationEndDate: r.probationEndDate || undefined,
      exitDate: r.exitDate || undefined,
      noticePeriodDays: Number(r.noticePeriodDays ?? 30),
      workLocation: r.workLocation || 'Gurugram',
      currentCompensation: {
        annualCtcINR,
        monthlyGrossINR,
        effectiveDate: conf?.effectiveDate || r.dateOfJoining,
      },
      compensationHistory: (conf?.compensationHistory || []).map((h: any, idx: number) => ({
        id: `rev-${empIdStr}-${idx}`,
        effectiveDate: h.effectiveDate,
        annualCtcINR: Math.round(Number(h.annualCtcPaise || 0) / 100),
        monthlyGrossINR: Math.round(Number(h.monthlyGrossPaise || 0) / 100),
        revisedBy: h.revisedBy,
        notes: h.notes || undefined,
      })),
      confidentialNotes: [],
      activities: (r.activities || []).map((a: any, idx: number) => ({
        id: `act-${empIdStr}-${idx}`,
        employeeId: empIdStr,
        actorName: a.actorName,
        action: a.action,
        timestamp: a.timestamp,
      })),
      updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString().slice(0, 10) : r.dateOfJoining,
    };
  });
}

export async function upsertHrRecord(
  employeeId: string,
  body: UpsertHrRecordBody,
  actor: AuthenticatedActor
) {
  const emp = await EmployeeModel.findById(employeeId);
  if (!emp) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  const actorName = actor.employee?.fullName || actor.user?.email || 'HR Admin';
  const nowStr = new Date().toISOString();
  const empObjId = new Types.ObjectId(employeeId);

  const existing = await HRRecordModel.findOne({ employeeId: empObjId });
  if (existing) {
    existing.employmentStatus = body.employmentStatus;
    existing.workArrangement = body.workArrangement;
    existing.leaveStatus = body.leaveStatus;
    existing.employmentType = body.employmentType;
    existing.dateOfJoining = body.dateOfJoining;
    existing.probationEndDate = body.probationEndDate || undefined;
    existing.exitDate = body.exitDate || undefined;
    existing.noticePeriodDays = body.noticePeriodDays;
    existing.workLocation = body.workLocation;
    existing.activities.unshift({
      actorName,
      action: `HR Record updated (status '${body.employmentStatus}')`,
      timestamp: nowStr,
    });
    await existing.save();
  } else {
    await HRRecordModel.create({
      employeeId: empObjId,
      employmentStatus: body.employmentStatus,
      workArrangement: body.workArrangement,
      leaveStatus: body.leaveStatus,
      employmentType: body.employmentType,
      dateOfJoining: body.dateOfJoining,
      probationEndDate: body.probationEndDate || undefined,
      exitDate: body.exitDate || undefined,
      noticePeriodDays: body.noticePeriodDays,
      workLocation: body.workLocation,
      activities: [
        {
          actorName,
          action: `HR Record enrolled with status '${body.employmentStatus}'`,
          timestamp: nowStr,
        },
      ],
    });
  }

  const annualCtcPaise = Math.max(0, Math.round(body.annualCtcINR * 100));
  const monthlyGrossPaise = Math.max(0, Math.round(body.monthlyGrossINR * 100));

  const existingConf = await EmployeeConfidentialModel.findOne({ employeeId: empObjId });
  if (existingConf) {
    const changed =
      existingConf.annualCtcPaise !== annualCtcPaise ||
      existingConf.monthlyGrossPaise !== monthlyGrossPaise;
    existingConf.annualCtcPaise = annualCtcPaise;
    existingConf.monthlyGrossPaise = monthlyGrossPaise;
    existingConf.effectiveDate = body.dateOfJoining;
    if (changed) {
      existingConf.compensationHistory.push({
        effectiveDate: body.dateOfJoining,
        monthlyGrossPaise,
        annualCtcPaise,
        revisedBy: actorName,
        notes: 'Updated via HR Record enrollment/edit',
      });
    }
    await existingConf.save();
  } else {
    await EmployeeConfidentialModel.create({
      employeeId: empObjId,
      currency: 'INR',
      monthlyGrossPaise,
      annualCtcPaise,
      effectiveDate: body.dateOfJoining,
      compensationHistory: [
        {
          effectiveDate: body.dateOfJoining,
          monthlyGrossPaise,
          annualCtcPaise,
          revisedBy: actorName,
          notes: 'Initial joining offer compensation',
        },
      ],
    });
  }

  // Keep canonical Employee status/location aligned
  if (emp.employmentStatus !== body.employmentStatus || emp.location !== body.workLocation) {
    emp.employmentStatus = body.employmentStatus as any;
    emp.location = body.workLocation;
    await emp.save();
  }

  const all = await listHrRecords();
  return all.find((r: any) => r.employeeId === employeeId);
}
