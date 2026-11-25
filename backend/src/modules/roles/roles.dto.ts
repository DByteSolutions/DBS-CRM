import {
  PermissionAction,
  PermissionScope,
  SensitivePermission,
} from '@dream-byte/shared';

export interface RoleDto {
  id: string;
  code: string;
  name: string;
  description: string;
  type: 'System' | 'Custom';
  isSystem: boolean;
  isProtected: boolean;
  category: string;
  status: 'Active' | 'Inactive';
  permissions: Record<string, { actions: PermissionAction[]; scope: PermissionScope }>;
  sensitiveGrants: SensitivePermission[];
  assignedCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface RoleAssignmentDto {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  hasAccount: boolean;
  accountStatus: string | null;
  roleId: string;
  roleCode: string;
  roleName: string;
  isSystem: boolean;
  isPrimary: boolean;
  status: 'Active' | 'Revoked';
  assignedAt: string;
  revokedAt: string | null;
}

export interface RoleHistoryDto {
  id: string;
  action: string;
  targetResource: string;
  targetId?: string;
  actorRole: string;
  requestId: string;
  timestamp: string;
  changes?: Record<string, unknown>;
}

export function toRoleDto(
  role: {
    _id: { toHexString(): string };
    code: string;
    name: string;
    description: string;
    type: 'System' | 'Custom';
    isSystem: boolean;
    isProtected: boolean;
    category: string;
    status: 'Active' | 'Inactive';
    permissions:
      | Map<string, { actions: PermissionAction[]; scope: PermissionScope }>
      | Record<string, { actions: PermissionAction[]; scope: PermissionScope }>;
    sensitiveGrants: SensitivePermission[];
    createdAt?: Date;
    updatedAt?: Date;
  },
  assignedCount = 0
): RoleDto {
  const permsObj: Record<
    string,
    { actions: PermissionAction[]; scope: PermissionScope }
  > = {};

  if (role.permissions instanceof Map) {
    for (const [k, v] of role.permissions.entries()) {
      permsObj[k] = { actions: [...v.actions], scope: v.scope };
    }
  } else if (role.permissions && typeof role.permissions === 'object') {
    for (const [k, v] of Object.entries(role.permissions)) {
      permsObj[k] = { actions: [...v.actions], scope: v.scope };
    }
  }

  return {
    id: role._id.toHexString(),
    code: role.code,
    name: role.name,
    description: role.description,
    type: role.type,
    isSystem: role.isSystem,
    isProtected: role.isProtected,
    category: role.category,
    status: role.status,
    permissions: permsObj,
    sensitiveGrants: [...(role.sensitiveGrants ?? [])],
    assignedCount,
    createdAt: role.createdAt ? role.createdAt.toISOString() : undefined,
    updatedAt: role.updatedAt ? role.updatedAt.toISOString() : undefined,
  };
}
