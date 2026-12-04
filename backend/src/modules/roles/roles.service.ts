import { Types } from 'mongoose';
import {
  AuthenticatedActor,
  EffectiveGrants,
  PaginationMeta,
  PERMISSION_ACTIONS,
  PERMISSION_MODULE_IDS,
  PERMISSION_SCOPES,
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  SENSITIVE_PERMISSIONS,
  SensitivePermission,
  USER_ROLES,
} from '@dream-byte/shared';
import { parsePaginationQuery } from '../../api/contracts/pagination.js';
import { buildPaginationMeta } from '../../api/contracts/response.js';
import { createSearchParser } from '../../api/contracts/filtering.js';
import {
  ConflictError,
  InvalidStateTransitionError,
  NotFoundError,
  PermissionDeniedError,
  ValidationError,
} from '../../errors/AppError.js';
import { withDatabaseTransaction } from '../../database/transaction.js';
import {
  AuditLogModel,
  EmployeeRoleAssignmentModel,
  IRole,
  RoleModel,
} from '../../models/access/index.js';
import { EmployeeModel, UserModel } from '../../models/identity/index.js';
import {
  getAssignedRoles,
  getEffectivePermissions,
} from '../../authorization/roleResolver.js';
import { recordSecurityAuditEvent } from '../auth/auth.audit.js';
import { createOutboxEvent } from '../events/outbox.service.js';
import {
  RoleAssignmentDto,
  RoleDto,
  RoleHistoryDto,
  toRoleDto,
} from './roles.dto.js';
import {
  CreateRoleAssignmentBody,
  CreateRoleBody,
  DuplicateRoleBody,
  ListRoleAssignmentsQuery,
  ListRolesQuery,
  UpdateRoleBody,
} from './roles.validation.js';

const parseRoleSearch = createSearchParser({ maxLength: 100 });
const RESERVED_SYSTEM_CODES = new Set<string>(USER_ROLES);
const SCOPE_RANK: Record<PermissionScope, number> = {
  own: 1,
  assigned: 2,
  team: 3,
  all: 4,
};

type RoleLean = IRole & {
  _id: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};

function normalizeRoleCodeFromName(name: string): string {
  const cleaned = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = cleaned.length >= 2 ? cleaned.slice(0, 48) : 'CUSTOM_ROLE';
  return `CUSTOM_${base}`;
}

async function assertNoPrivilegeEscalation(
  actor: AuthenticatedActor,
  requestedPermissions: Record<
    string,
    { actions: PermissionAction[]; scope: PermissionScope }
  >,
  requestedSensitiveGrants: readonly SensitivePermission[],
  ctx: { requestId: string; ipAddress?: string }
): Promise<void> {
  if (actor.user.primaryRole === 'SUPER_ADMIN') {
    return;
  }

  for (const [modId, reqGrant] of Object.entries(requestedPermissions)) {
    const actorGrant = actor.effectiveGrants.modules[modId as PermissionModuleId];
    if (!actorGrant) {
      await recordSecurityAuditEvent({
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        action: 'PRIVILEGE_ESCALATION_DENIED',
        targetResource: 'roles',
        requestId: ctx.requestId,
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { moduleId: modId, reason: 'ACTOR_LACKS_MODULE_GRANT' },
      });
      throw new PermissionDeniedError(
        `Privilege escalation blocked: you cannot grant permissions for module '${modId}'.`
      );
    }

    if (SCOPE_RANK[reqGrant.scope] > SCOPE_RANK[actorGrant.scope]) {
      await recordSecurityAuditEvent({
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        action: 'PRIVILEGE_ESCALATION_DENIED',
        targetResource: 'roles',
        requestId: ctx.requestId,
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { moduleId: modId, requestedScope: reqGrant.scope },
      });
      throw new PermissionDeniedError(
        `Privilege escalation blocked: scope '${reqGrant.scope}' exceeds your own scope for '${modId}'.`
      );
    }

    for (const action of reqGrant.actions) {
      if (!actorGrant.actions.includes(action)) {
        await recordSecurityAuditEvent({
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'PRIVILEGE_ESCALATION_DENIED',
          targetResource: 'roles',
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          ipAddress: ctx.ipAddress,
          metadata: { moduleId: modId, requestedAction: action },
        });
        throw new PermissionDeniedError(
          `Privilege escalation blocked: action '${action}' on '${modId}' exceeds your own grants.`
        );
      }
    }
  }

  for (const sg of requestedSensitiveGrants) {
    if (!actor.effectiveGrants.sensitiveGrants.includes(sg)) {
      await recordSecurityAuditEvent({
        actorUserId: actor.user.id,
        actorEmployeeId: actor.employee.id,
        action: 'PRIVILEGE_ESCALATION_DENIED',
        targetResource: 'roles',
        requestId: ctx.requestId,
        primaryRole: actor.user.primaryRole,
        ipAddress: ctx.ipAddress,
        metadata: { sensitiveGrant: sg },
      });
      throw new PermissionDeniedError(
        `Privilege escalation blocked: sensitive grant '${sg}' exceeds your own grants.`
      );
    }
  }
}

export function getCanonicalPermissionRegistry() {
  return {
    modules: PERMISSION_MODULE_IDS,
    actions: PERMISSION_ACTIONS,
    scopes: PERMISSION_SCOPES,
    sensitivePermissions: SENSITIVE_PERMISSIONS,
    systemRoles: USER_ROLES,
  };
}

export async function getRoleSummary(): Promise<{
  totalRoles: number;
  assignedUsers: number;
  systemRoles: number;
  customRoles: number;
}> {
  const [totalRoles, systemRoles, customRoles, assignedUserIds] =
    await Promise.all([
      RoleModel.countDocuments({}).exec(),
      RoleModel.countDocuments({ isSystem: true }).exec(),
      RoleModel.countDocuments({ isSystem: false }).exec(),
      EmployeeRoleAssignmentModel.distinct('userId', {
        status: 'Active',
        userId: { $ne: null },
      }).exec(),
    ]);

  const userIds = assignedUserIds.filter(
    (id): id is Types.ObjectId => id instanceof Types.ObjectId
  );
  const assignedUsers =
    userIds.length > 0
      ? await UserModel.countDocuments({
          _id: { $in: userIds },
          status: 'ACTIVE',
          isDeleted: false,
        }).exec()
      : 0;

  return { totalRoles, assignedUsers, systemRoles, customRoles };
}

export async function listRoles(
  rawQuery: ListRolesQuery
): Promise<{ items: RoleDto[]; pagination: PaginationMeta }> {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const { escaped } = parseRoleSearch(rawQuery);

  const filter: Record<string, unknown> = {};
  if (rawQuery.type) filter.type = rawQuery.type;
  if (rawQuery.status) filter.status = rawQuery.status;
  if (escaped) {
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ name: regex }, { code: regex }, { description: regex }];
  }

  const [roles, totalCount] = await Promise.all([
    RoleModel.find(filter)
      .sort({ isSystem: -1, name: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .lean<RoleLean[]>()
      .exec(),
    RoleModel.countDocuments(filter).exec(),
  ]);

  const roleIds = roles.map((r) => r._id);
  const counts =
    roleIds.length > 0
      ? await EmployeeRoleAssignmentModel.aggregate<{
          _id: Types.ObjectId;
          count: number;
        }>([
          { $match: { roleId: { $in: roleIds }, status: 'Active' } },
          { $group: { _id: '$roleId', count: { $sum: 1 } } },
        ]).exec()
      : [];

  const countMap = new Map<string, number>();
  for (const row of counts) {
    countMap.set(row._id.toHexString(), row.count);
  }

  return {
    items: roles.map((r) => toRoleDto(r, countMap.get(r._id.toHexString()) ?? 0)),
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function getRoleById(roleId: string): Promise<RoleDto> {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new ValidationError('Invalid role identifier.');
  }

  const role = await RoleModel.findById(roleId).lean<RoleLean | null>().exec();
  if (!role) {
    throw new NotFoundError('Role not found.');
  }

  const assignedCount = await EmployeeRoleAssignmentModel.countDocuments({
    roleId: role._id,
    status: 'Active',
  }).exec();

  return toRoleDto(role, assignedCount);
}

export async function createCustomRole(
  input: CreateRoleBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<RoleDto> {
  const code = input.code ?? `${normalizeRoleCodeFromName(input.name)}_${Date.now().toString().slice(-4)}`;
  if (RESERVED_SYSTEM_CODES.has(code)) {
    throw new PermissionDeniedError(`Role code '${code}' is reserved for system roles.`);
  }

  const existing = await RoleModel.exists({ code });
  if (existing) {
    throw new ConflictError(`A role with code '${code}' already exists.`);
  }

  let basePermissions = input.permissions ?? {};
  let baseSensitiveGrants = input.sensitiveGrants ?? [];

  if (input.templateRoleId) {
    const template = await RoleModel.findById(input.templateRoleId)
      .lean<RoleLean | null>()
      .exec();
    if (!template) {
      throw new NotFoundError('Template role not found.');
    }
    const templateDto = toRoleDto(template);
    if (Object.keys(basePermissions).length === 0) {
      basePermissions = templateDto.permissions;
    }
    if (baseSensitiveGrants.length === 0) {
      baseSensitiveGrants = templateDto.sensitiveGrants;
    }
  }

  await assertNoPrivilegeEscalation(actor, basePermissions, baseSensitiveGrants, ctx);

  const created = await withDatabaseTransaction(
    async (dbSession) => {
      const doc = new RoleModel({
        code,
        name: input.name,
        description: input.description,
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        category: input.category,
        status: input.status,
        permissions: new Map(Object.entries(basePermissions)),
        sensitiveGrants: baseSensitiveGrants,
        createdBy: new Types.ObjectId(actor.user.id),
        updatedBy: new Types.ObjectId(actor.user.id),
      });

      const saved = await doc.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_CREATED',
          targetResource: 'roles',
          targetId: saved._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            code: saved.code,
            name: saved.name,
            status: saved.status,
          },
        },
        dbSession
      );

      return saved.toObject() as RoleLean;
    },
    { requestId: ctx.requestId }
  );

  return toRoleDto(created, 0);
}

export async function updateCustomRole(
  roleId: string,
  input: UpdateRoleBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<RoleDto> {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new ValidationError('Invalid role identifier.');
  }

  const role = await RoleModel.findById(roleId).lean<RoleLean | null>().exec();
  if (!role) {
    throw new NotFoundError('Role not found.');
  }

  if (role.isSystem || role.isProtected) {
    throw new PermissionDeniedError(
      'Protected system roles cannot be modified through custom role endpoints.'
    );
  }

  if (input.permissions || input.sensitiveGrants) {
    await assertNoPrivilegeEscalation(
      actor,
      input.permissions ?? {},
      input.sensitiveGrants ?? [],
      ctx
    );
  }

  const updateFields: Record<string, unknown> = {
    updatedBy: new Types.ObjectId(actor.user.id),
  };
  if (input.name !== undefined) updateFields.name = input.name;
  if (input.description !== undefined) updateFields.description = input.description;
  if (input.category !== undefined) updateFields.category = input.category;
  if (input.permissions !== undefined) {
    updateFields.permissions = new Map(Object.entries(input.permissions));
  }
  if (input.sensitiveGrants !== undefined) {
    updateFields.sensitiveGrants = input.sensitiveGrants;
  }

  const updated = await withDatabaseTransaction(
    async (dbSession) => {
      const doc = await RoleModel.findByIdAndUpdate(
        role._id,
        { $set: updateFields },
        { returnDocument: 'after', runValidators: true, session: dbSession }
      )
        .lean<RoleLean | null>()
        .exec();

      if (!doc) {
        throw new NotFoundError('Role not found.');
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action:
            input.permissions || input.sensitiveGrants
              ? 'ROLE_PERMISSIONS_UPDATED'
              : 'ROLE_UPDATED',
          targetResource: 'roles',
          targetId: doc._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            code: doc.code,
            reason: input.reason,
            updatedFields: Object.keys(updateFields),
          },
        },
        dbSession
      );

      return doc;
    },
    { requestId: ctx.requestId }
  );

  const assignedCount = await EmployeeRoleAssignmentModel.countDocuments({
    roleId: role._id,
    status: 'Active',
  }).exec();

  return toRoleDto(updated, assignedCount);
}

export async function duplicateRole(
  roleId: string,
  input: DuplicateRoleBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<RoleDto> {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new ValidationError('Invalid role identifier.');
  }

  const source = await RoleModel.findById(roleId).lean<RoleLean | null>().exec();
  if (!source) {
    throw new NotFoundError('Source role not found.');
  }

  const sourceDto = toRoleDto(source);
  await assertNoPrivilegeEscalation(
    actor,
    sourceDto.permissions,
    sourceDto.sensitiveGrants,
    ctx
  );

  const code =
    input.code ?? `${normalizeRoleCodeFromName(input.name)}_${Date.now().toString().slice(-4)}`;
  if (RESERVED_SYSTEM_CODES.has(code)) {
    throw new PermissionDeniedError(`Role code '${code}' is reserved.`);
  }
  if (await RoleModel.exists({ code })) {
    throw new ConflictError(`A role with code '${code}' already exists.`);
  }

  const duplicated = await withDatabaseTransaction(
    async (dbSession) => {
      const doc = new RoleModel({
        code,
        name: input.name,
        description: input.description ?? `Duplicated from ${source.name}`,
        type: 'Custom',
        isSystem: false,
        isProtected: false,
        category: source.category,
        status: 'Active',
        permissions: new Map(Object.entries(sourceDto.permissions)),
        sensitiveGrants: sourceDto.sensitiveGrants,
        createdBy: new Types.ObjectId(actor.user.id),
        updatedBy: new Types.ObjectId(actor.user.id),
      });

      const saved = await doc.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_DUPLICATED',
          targetResource: 'roles',
          targetId: saved._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: { sourceRoleId: source._id.toHexString(), newCode: saved.code },
        },
        dbSession
      );

      return saved.toObject() as RoleLean;
    },
    { requestId: ctx.requestId }
  );

  return toRoleDto(duplicated, 0);
}

export async function updateRoleStatus(
  roleId: string,
  status: 'Active' | 'Inactive',
  reason: string | undefined,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<RoleDto> {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new ValidationError('Invalid role identifier.');
  }

  const role = await RoleModel.findById(roleId).lean<RoleLean | null>().exec();
  if (!role) {
    throw new NotFoundError('Role not found.');
  }

  if (role.isSystem || role.isProtected) {
    throw new PermissionDeniedError(
      'Protected system roles cannot be disabled or altered.'
    );
  }

  if (role.status === status) {
    throw new InvalidStateTransitionError(`Role is already '${status}'.`);
  }

  const updated = await withDatabaseTransaction(
    async (dbSession) => {
      const doc = await RoleModel.findByIdAndUpdate(
        role._id,
        {
          $set: {
            status,
            updatedBy: new Types.ObjectId(actor.user.id),
          },
        },
        { returnDocument: 'after', session: dbSession }
      )
        .lean<RoleLean | null>()
        .exec();

      if (!doc) {
        throw new NotFoundError('Role not found.');
      }

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_STATUS_CHANGED',
          targetResource: 'roles',
          targetId: doc._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            code: doc.code,
            previousStatus: role.status,
            nextStatus: status,
            reason,
          },
        },
        dbSession
      );

      return doc;
    },
    { requestId: ctx.requestId }
  );

  const assignedCount = await EmployeeRoleAssignmentModel.countDocuments({
    roleId: role._id,
    status: 'Active',
  }).exec();

  return toRoleDto(updated, assignedCount);
}

export async function listRoleAssignments(
  rawQuery: ListRoleAssignmentsQuery
): Promise<{ items: RoleAssignmentDto[]; pagination: PaginationMeta }> {
  const { page, limit, skip } = parsePaginationQuery(rawQuery);
  const filter: Record<string, unknown> = { status: rawQuery.status ?? 'Active' };
  if (rawQuery.employeeId) filter.employeeId = new Types.ObjectId(rawQuery.employeeId);
  if (rawQuery.roleId) filter.roleId = new Types.ObjectId(rawQuery.roleId);

  const [assignments, totalCount] = await Promise.all([
    EmployeeRoleAssignmentModel.find(filter)
      .sort({ assignedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    EmployeeRoleAssignmentModel.countDocuments(filter).exec(),
  ]);

  if (assignments.length === 0) {
    return { items: [], pagination: buildPaginationMeta(page, limit, totalCount) };
  }

  const empIds = [...new Set(assignments.map((a) => a.employeeId))];
  const roleIds = [...new Set(assignments.map((a) => a.roleId))];

  const [employees, roles] = await Promise.all([
    EmployeeModel.find({ _id: { $in: empIds } }).lean().exec(),
    RoleModel.find({ _id: { $in: roleIds } }).lean<RoleLean[]>().exec(),
  ]);

  const userIds = employees
    .map((e) => e.userId)
    .filter((id): id is Types.ObjectId => Boolean(id));
  const users =
    userIds.length > 0
      ? await UserModel.find({ _id: { $in: userIds }, isDeleted: false })
          .select('status')
          .lean()
          .exec()
      : [];

  const empMap = new Map(employees.map((e) => [e._id.toHexString(), e]));
  const roleMap = new Map(roles.map((r) => [r._id.toHexString(), r]));
  const userMap = new Map(users.map((u) => [u._id.toHexString(), u]));

  const items: RoleAssignmentDto[] = assignments.map((a) => {
    const emp = empMap.get(a.employeeId.toHexString());
    const role = roleMap.get(a.roleId.toHexString());
    const user = emp?.userId ? userMap.get(emp.userId.toHexString()) : undefined;

    return {
      id: a._id.toHexString(),
      employeeId: a.employeeId.toHexString(),
      employeeCode: emp?.employeeCode ?? 'UNKNOWN',
      employeeName: emp?.fullName ?? 'Unknown Employee',
      department: emp?.department ?? 'Unknown',
      hasAccount: Boolean(user),
      accountStatus: user?.status ?? null,
      roleId: a.roleId.toHexString(),
      roleCode: role?.code ?? a.roleCode,
      roleName: role?.name ?? a.roleCode,
      isSystem: role?.isSystem ?? false,
      isPrimary: a.isPrimary,
      status: a.status,
      assignedAt: a.assignedAt.toISOString(),
      revokedAt: a.revokedAt ? a.revokedAt.toISOString() : null,
    };
  });

  return {
    items,
    pagination: buildPaginationMeta(page, limit, totalCount),
  };
}

export async function assignRoleToEmployee(
  input: CreateRoleAssignmentBody,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<RoleAssignmentDto> {
  const employee = await EmployeeModel.findOne({
    _id: new Types.ObjectId(input.employeeId),
    isDeleted: false,
  })
    .lean()
    .exec();

  if (!employee) {
    throw new NotFoundError('Canonical employee record not found.');
  }

  if (
    employee.employmentStatus === 'Exited' ||
    employee.employmentStatus === 'Inactive'
  ) {
    throw new InvalidStateTransitionError(
      `Cannot assign role to employee with status '${employee.employmentStatus}'.`
    );
  }

  const role = await RoleModel.findById(input.roleId).lean<RoleLean | null>().exec();
  if (!role) {
    throw new NotFoundError('Role not found.');
  }
  if (role.status !== 'Active') {
    throw new InvalidStateTransitionError('Cannot assign an inactive role.');
  }

  // Privilege escalation & self-promotion safeguards
  if (role.code === 'SUPER_ADMIN' && actor.user.primaryRole !== 'SUPER_ADMIN') {
    await recordSecurityAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee.id,
      action: 'PRIVILEGE_ESCALATION_DENIED',
      targetResource: 'employee_role_assignments',
      requestId: ctx.requestId,
      primaryRole: actor.user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { targetEmployeeId: input.employeeId, attemptedRoleCode: 'SUPER_ADMIN' },
    });
    throw new PermissionDeniedError(
      'Privilege escalation blocked: only an active SUPER_ADMIN may assign SUPER_ADMIN.'
    );
  }

  if (employee._id.toHexString() === actor.employee.id) {
    await recordSecurityAuditEvent({
      actorUserId: actor.user.id,
      actorEmployeeId: actor.employee.id,
      action: 'PRIVILEGE_ESCALATION_DENIED',
      targetResource: 'employee_role_assignments',
      requestId: ctx.requestId,
      primaryRole: actor.user.primaryRole,
      ipAddress: ctx.ipAddress,
      metadata: { reason: 'SELF_ROLE_ASSIGNMENT_PROHIBITED' },
    });
    throw new PermissionDeniedError(
      'Self-promotion safeguard: administrators cannot assign roles to themselves.'
    );
  }

  const roleDto = toRoleDto(role);
  await assertNoPrivilegeEscalation(
    actor,
    roleDto.permissions,
    roleDto.sensitiveGrants,
    ctx
  );

  const duplicate = await EmployeeRoleAssignmentModel.exists({
    employeeId: employee._id,
    roleId: role._id,
    status: 'Active',
  });
  if (duplicate) {
    throw new ConflictError('Employee already holds an active assignment for this role.');
  }

  const created = await withDatabaseTransaction(
    async (dbSession) => {
      if (input.isPrimary) {
        await EmployeeRoleAssignmentModel.updateMany(
          { employeeId: employee._id, status: 'Active' },
          { $set: { isPrimary: false } },
          { session: dbSession }
        ).exec();
      }

      const doc = new EmployeeRoleAssignmentModel({
        employeeId: employee._id,
        userId: employee.userId ?? null,
        roleId: role._id,
        roleCode: role.code,
        isPrimary: input.isPrimary ?? false,
        status: 'Active',
        assignedBy: new Types.ObjectId(actor.user.id),
        assignedAt: new Date(),
      });

      const saved = await doc.save({ session: dbSession });

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_ASSIGNED',
          targetResource: 'employee_role_assignments',
          targetId: saved._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            employeeId: employee._id.toHexString(),
            employeeCode: employee.employeeCode,
            roleCode: role.code,
            isPrimary: saved.isPrimary,
          },
        },
        dbSession
      );

      await createOutboxEvent(
        {
          eventType: 'ROLE_ASSIGNMENT_CHANGED',
          aggregateType: 'EmployeeRoleAssignment',
          aggregateId: saved._id.toHexString(),
          payload: {
            employeeId: employee._id.toHexString(),
            employeeCode: employee.employeeCode,
            roleCode: role.code,
            isPrimary: saved.isPrimary,
            assignedBy: actor.user.id,
          },
        },
        dbSession
      );

      return saved;
    },
    { requestId: ctx.requestId }
  );

  const user = employee.userId
    ? await UserModel.findById(employee.userId).select('status').lean().exec()
    : null;

  return {
    id: created._id.toHexString(),
    employeeId: employee._id.toHexString(),
    employeeCode: employee.employeeCode,
    employeeName: employee.fullName,
    department: employee.department,
    hasAccount: Boolean(user),
    accountStatus: user?.status ?? null,
    roleId: role._id.toHexString(),
    roleCode: role.code,
    roleName: role.name,
    isSystem: role.isSystem,
    isPrimary: created.isPrimary,
    status: created.status,
    assignedAt: created.assignedAt.toISOString(),
    revokedAt: null,
  };
}

export async function revokeRoleAssignment(
  assignmentId: string,
  actor: AuthenticatedActor,
  ctx: { requestId: string; ipAddress?: string }
): Promise<{ revoked: true; assignmentId: string }> {
  if (!Types.ObjectId.isValid(assignmentId)) {
    throw new ValidationError('Invalid assignment identifier.');
  }

  const assignment = await EmployeeRoleAssignmentModel.findOne({
    _id: new Types.ObjectId(assignmentId),
    status: 'Active',
  })
    .lean()
    .exec();

  if (!assignment) {
    throw new NotFoundError('Active role assignment not found.');
  }

  if (
    assignment.roleCode === 'SUPER_ADMIN' &&
    assignment.employeeId.toHexString() === actor.employee.id
  ) {
    throw new ConflictError(
      'Administrators cannot revoke their own SUPER_ADMIN assignment.'
    );
  }

  if (assignment.roleCode === 'SUPER_ADMIN') {
    const otherSuperAdmins = await EmployeeRoleAssignmentModel.find({
      roleCode: 'SUPER_ADMIN',
      status: 'Active',
      _id: { $ne: assignment._id },
    })
      .select('employeeId')
      .lean()
      .exec();

    const otherEmpIds = otherSuperAdmins.map((a) => a.employeeId);
    const activeSuperAdminAccounts =
      otherEmpIds.length > 0
        ? await EmployeeModel.countDocuments({
            _id: { $in: otherEmpIds },
            isDeleted: false,
            employmentStatus: { $nin: ['Exited', 'Inactive'] },
            userId: { $ne: null },
          }).exec()
        : 0;

    if (activeSuperAdminAccounts === 0) {
      throw new ConflictError(
        'Cannot revoke the final active SUPER_ADMIN role assignment.'
      );
    }
  }

  await withDatabaseTransaction(
    async (dbSession) => {
      await EmployeeRoleAssignmentModel.updateOne(
        { _id: assignment._id, status: 'Active' },
        {
          $set: {
            status: 'Revoked',
            revokedAt: new Date(),
          },
        },
        { session: dbSession }
      ).exec();

      await recordSecurityAuditEvent(
        {
          actorUserId: actor.user.id,
          actorEmployeeId: actor.employee.id,
          action: 'ROLE_REVOKED',
          targetResource: 'employee_role_assignments',
          targetId: assignment._id.toHexString(),
          requestId: ctx.requestId,
          primaryRole: actor.user.primaryRole,
          roleIds: actor.roleAssignments.map((r) => r.roleId),
          ipAddress: ctx.ipAddress,
          metadata: {
            employeeId: assignment.employeeId.toHexString(),
            roleCode: assignment.roleCode,
          },
        },
        dbSession
      );
    },
    { requestId: ctx.requestId }
  );

  return { revoked: true, assignmentId: assignment._id.toHexString() };
}

export async function getRoleHistory(roleId: string): Promise<RoleHistoryDto[]> {
  if (!Types.ObjectId.isValid(roleId)) {
    throw new ValidationError('Invalid role identifier.');
  }

  const roleExists = await RoleModel.exists({ _id: new Types.ObjectId(roleId) });
  if (!roleExists) {
    throw new NotFoundError('Role not found.');
  }

  const logs = await AuditLogModel.find({
    targetId: roleId,
    targetResource: 'roles',
  })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean()
    .exec();

  return logs.map((log) => ({
    id: log._id.toHexString(),
    action: log.action,
    targetResource: log.targetResource,
    targetId: log.targetId,
    actorRole: log.authorizedContext?.primaryRole ?? 'SYSTEM',
    requestId: log.requestId,
    timestamp: log.createdAt.toISOString(),
    changes: log.sanitizedChanges,
  }));
}

export async function getAccountEffectivePermissions(accountOrEmployeeId: string): Promise<{
  employeeId: string;
  userId: string | null;
  accountStatus: string | null;
  assignedRoles: Array<{ roleId: string; code: string; name: string; isSystem: boolean }>;
  effectiveGrants: EffectiveGrants;
}> {
  if (!Types.ObjectId.isValid(accountOrEmployeeId)) {
    throw new ValidationError('Invalid account or employee identifier.');
  }

  const oid = new Types.ObjectId(accountOrEmployeeId);
  const user = await UserModel.findOne({ _id: oid, isDeleted: false }).lean().exec();
  const employee = user
    ? await EmployeeModel.findOne({ userId: user._id, isDeleted: false }).lean().exec()
    : await EmployeeModel.findOne({ _id: oid, isDeleted: false }).lean().exec();

  if (!employee) {
    throw new NotFoundError('Employee or account record not found.');
  }

  const linkedUser =
    user ??
    (employee.userId
      ? await UserModel.findOne({ _id: employee.userId, isDeleted: false }).lean().exec()
      : null);

  const roles = await getAssignedRoles(employee._id);
  const effectiveGrants = getEffectivePermissions(roles);

  return {
    employeeId: employee._id.toHexString(),
    userId: linkedUser ? linkedUser._id.toHexString() : null,
    accountStatus: linkedUser?.status ?? null,
    assignedRoles: roles.map((r) => ({
      roleId: r.roleId,
      code: r.code,
      name: r.name,
      isSystem: r.isSystem,
    })),
    effectiveGrants,
  };
}
