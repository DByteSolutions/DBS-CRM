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
import { withDatabaseTransaction } from '../../database/transaction.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import {
  EmployeeDirectoryDto,
  toEmployeeDirectoryDto,
} from './employees.dto.js';
import {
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

  const [users, assignments] = await Promise.all([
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
  ]);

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

  return employees.map((emp) =>
    toEmployeeDirectoryDto({
      employee: emp,
      account: emp.userId ? userMap.get(emp.userId.toHexString()) ?? null : null,
      roleCodes: rolesMap.get(emp._id.toHexString()) ?? [],
    })
  );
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

  return toEmployeeDirectoryDto({
    employee: created.toObject() as EmployeeLean,
    account: null,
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
