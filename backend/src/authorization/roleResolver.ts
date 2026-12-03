import { Types } from 'mongoose';
import {
  ActiveRoleAssignment,
  AuthenticatedActor,
  EffectiveGrants,
  PermissionAction,
  PermissionModuleId,
  PermissionScope,
  PERMISSION_MODULE_IDS,
  SensitivePermission,
} from '@dream-byte/shared';
import {
  EmployeeRoleAssignmentModel,
  IRole,
  RoleModel,
} from '../models/access/index.js';
import { EmployeeModel, IEmployee, IUser } from '../models/identity/index.js';
import { SessionRecordWithId } from '../modules/auth/session.service.js';
import { PermissionDeniedError } from '../errors/AppError.js';

export interface ResolvedRoleRecord {
  roleId: string;
  code: string;
  name: string;
  isSystem: boolean;
  assignedAt: Date;
  permissions: Map<string, { actions: PermissionAction[]; scope: PermissionScope }>;
  sensitiveGrants: SensitivePermission[];
}

const SCOPE_RANK: Record<PermissionScope, number> = {
  own: 1,
  assigned: 2,
  team: 3,
  all: 4,
};

const VALID_MODULE_SET = new Set<string>(PERMISSION_MODULE_IDS);

export async function getAssignedRoles(
  employeeId: Types.ObjectId
): Promise<ResolvedRoleRecord[]> {
  const assignments = await EmployeeRoleAssignmentModel.find({
    employeeId,
    status: 'Active',
  })
    .lean()
    .exec();

  if (assignments.length === 0) {
    return [];
  }

  const roleIds = assignments.map((a) => a.roleId);
  const activeRoles = await RoleModel.find({
    _id: { $in: roleIds },
    status: 'Active',
  })
    .lean<(IRole & { _id: Types.ObjectId })[]>()
    .exec();

  const roleById = new Map<string, IRole & { _id: Types.ObjectId }>();
  for (const role of activeRoles) {
    roleById.set(role._id.toHexString(), role);
  }

  const resolved: ResolvedRoleRecord[] = [];
  for (const assignment of assignments) {
    const role = roleById.get(assignment.roleId.toHexString());
    if (!role) {
      // Inactive or deleted role is ignored safely
      continue;
    }

    const permMap =
      role.permissions instanceof Map
        ? role.permissions
        : new Map<string, { actions: PermissionAction[]; scope: PermissionScope }>(
            Object.entries(
              (role.permissions ?? {}) as Record<
                string,
                { actions: PermissionAction[]; scope: PermissionScope }
              >
            )
          );

    resolved.push({
      roleId: role.code,
      code: role.code,
      name: role.name,
      isSystem: role.isSystem,
      assignedAt: assignment.assignedAt ?? new Date(),
      permissions: permMap,
      sensitiveGrants: role.sensitiveGrants ?? [],
    });
  }

  return resolved;
}

export function getEffectivePermissions(
  roles: readonly ResolvedRoleRecord[]
): EffectiveGrants {
  const modules: Partial<
    Record<PermissionModuleId, { actions: PermissionAction[]; scope: PermissionScope }>
  > = {};
  const sensitiveSet = new Set<SensitivePermission>();

  for (const role of roles) {
    for (const [rawModuleId, grant] of role.permissions.entries()) {
      if (!VALID_MODULE_SET.has(rawModuleId)) {
        continue;
      }
      const moduleId = rawModuleId as PermissionModuleId;
      const existing = modules[moduleId];

      if (!existing) {
        modules[moduleId] = {
          actions: [...new Set(grant.actions)],
          scope: grant.scope,
        };
      } else {
        const mergedActions = [...new Set([...existing.actions, ...grant.actions])];
        const higherScope =
          SCOPE_RANK[grant.scope] > SCOPE_RANK[existing.scope]
            ? grant.scope
            : existing.scope;
        modules[moduleId] = {
          actions: mergedActions,
          scope: higherScope,
        };
      }
    }

    for (const sg of role.sensitiveGrants) {
      sensitiveSet.add(sg);
    }
  }

  return {
    modules,
    sensitiveGrants: [...sensitiveSet],
  };
}

export async function resolveAuthenticatedActor(
  user: IUser & { _id: Types.ObjectId },
  session: SessionRecordWithId
): Promise<AuthenticatedActor> {
  if (user.status !== 'ACTIVE' || user.isDeleted) {
    throw new PermissionDeniedError('User account is not active.');
  }

  const employee = await EmployeeModel.findOne({
    userId: user._id,
    isDeleted: false,
  })
    .lean<(IEmployee & { _id: Types.ObjectId }) | null>()
    .exec();

  if (!employee) {
    throw new PermissionDeniedError(
      'Authenticated account is not linked to an active employee record.'
    );
  }

  if (
    employee.employmentStatus === 'Exited' ||
    employee.employmentStatus === 'Inactive'
  ) {
    throw new PermissionDeniedError(
      'Employee access is disabled due to employment status.'
    );
  }

  const resolvedRoles = await getAssignedRoles(employee._id);
  const effectiveGrants = getEffectivePermissions(resolvedRoles);

  const roleAssignments: ActiveRoleAssignment[] = resolvedRoles.map((r) => ({
    roleId: r.roleId,
    roleName: r.name,
    isSystem: r.isSystem,
    assignedAt: r.assignedAt.toISOString(),
  }));

  return {
    user: {
      id: user._id.toHexString(),
      email: user.email,
      primaryRole: user.primaryRole,
      status: user.status,
      isEmailVerified: user.isEmailVerified,
      mfaEnabled: user.totpEnabled,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : undefined,
      themePreference: user.preferences?.display?.theme ?? 'light',
    },
    employee: {
      id: employee._id.toHexString(),
      employeeCode: employee.employeeCode,
      fullName: employee.fullName,
      workEmail: employee.workEmail,
      department: employee.department,
      designation: employee.designation,
      employmentStatus: employee.employmentStatus,
      ...(employee.avatarUrl ? { avatarUrl: employee.avatarUrl } : {}),
    },
    roleAssignments,
    effectiveGrants,
    session: {
      sessionId: session._id.toHexString(),
      issuedAt: (session.createdAt ?? session.lastActivityAt).toISOString(),
      expiresAt: session.absoluteExpiresAt.toISOString(),
      idleExpiresAt: session.expiresAt.toISOString(),
      assuranceLevel: session.assuranceLevel,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
    },
  };
}
