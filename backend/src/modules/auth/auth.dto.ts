import {
  ActiveRoleAssignment,
  AuthAssuranceLevel,
  AuthenticatedActor,
  EffectiveGrants,
  UserRole,
} from '@dream-byte/shared';

export interface AuthUserPublicDto {
  id: string;
  email: string;
  primaryRole: UserRole;
  status: string;
  mfaEnabled: boolean;
  themePreference: 'light' | 'dark' | 'system';
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    avatarUrl?: string;
  };
}

export interface AuthMeDto {
  user: AuthUserPublicDto;
  roleAssignments: ActiveRoleAssignment[];
  effectiveGrants: EffectiveGrants;
  session: {
    sessionId: string;
    assuranceLevel: AuthAssuranceLevel;
    issuedAt: string;
    idleExpiresAt: string;
    expiresAt: string;
  };
}

/**
 * Explicit allowlist mapper for public user profile.
 * Guarantees sensitive fields (passwordHash, totpSecretEncrypted, backupCodesHash,
 * reset/invite token hashes, lastLoginIp, or unknown properties) are never returned.
 */
export function toAuthUserPublicDto(actor: AuthenticatedActor): AuthUserPublicDto {
  return {
    id: actor.user.id,
    email: actor.user.email,
    primaryRole: actor.user.primaryRole,
    status: actor.user.status,
    mfaEnabled: actor.user.mfaEnabled,
    themePreference: actor.user.themePreference ?? 'light',
    employee: {
      id: actor.employee.id,
      employeeCode: actor.employee.employeeCode,
      fullName: actor.employee.fullName,
      workEmail: actor.employee.workEmail,
      department: actor.employee.department,
      designation: actor.employee.designation,
      ...(actor.employee.avatarUrl ? { avatarUrl: actor.employee.avatarUrl } : {}),
    },
  };
}

export function toAuthMeDto(actor: AuthenticatedActor): AuthMeDto {
  return {
    user: toAuthUserPublicDto(actor),
    roleAssignments: actor.roleAssignments.map((r) => ({
      roleId: r.roleId,
      roleName: r.roleName,
      isSystem: r.isSystem,
      assignedAt: r.assignedAt,
    })),
    effectiveGrants: actor.effectiveGrants,
    session: {
      sessionId: actor.session.sessionId,
      assuranceLevel: actor.session.assuranceLevel ?? 'PASSWORD',
      issuedAt: actor.session.issuedAt,
      idleExpiresAt: actor.session.idleExpiresAt,
      expiresAt: actor.session.expiresAt,
    },
  };
}
