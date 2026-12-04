import { UserRole } from '@dream-byte/shared';

export interface AdminAccountEmployeeDto {
  id: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  department: string;
  designation: string;
  employmentStatus: string;
}

export interface AdminAccountDto {
  id: string;
  email: string;
  primaryRole: UserRole;
  status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  isEmailVerified: boolean;
  mfaEnabled: boolean;
  failedLoginAttempts: number;
  isLocked: boolean;
  lockoutUntil: string | null;
  lastLoginAt: string | null;
  deactivatedAt: string | null;
  deactivationReason: string | null;
  createdAt: string;
  updatedAt: string;
  invitationStatus: 'PENDING_DELIVERY' | 'ACTIVATED' | 'NONE';
  activeSessionCount: number;
  roleCodes: string[];
  employee: AdminAccountEmployeeDto | null;
}

export interface AccountActivityDto {
  id: string;
  action: string;
  targetResource: string;
  requestId: string;
  actorRole: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

/**
 * Strict allowlist DTO mapper for administrative account inspection.
 * Never exposes passwordHash, inviteTokenHash, raw tokens, MFA secrets, or lastLoginIp.
 */
export function toAdminAccountDto(params: {
  user: {
    _id: { toHexString(): string };
    email: string;
    primaryRole: UserRole;
    status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
    isEmailVerified: boolean;
    totpEnabled: boolean;
    failedLoginAttempts: number;
    lockoutUntil?: Date | null;
    lastLoginAt?: Date | null;
    deactivatedAt?: Date | null;
    deactivationReason?: string;
    createdAt: Date;
    updatedAt: Date;
  };
  employee: {
    _id: { toHexString(): string };
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    employmentStatus: string;
  } | null;
  roleCodes: string[];
  activeSessionCount: number;
}): AdminAccountDto {
  const { user, employee, roleCodes, activeSessionCount } = params;
  const now = Date.now();
  const isLocked = Boolean(user.lockoutUntil && user.lockoutUntil.getTime() > now);

  let invitationStatus: AdminAccountDto['invitationStatus'] = 'NONE';
  if (user.status === 'INVITED') {
    invitationStatus = 'PENDING_DELIVERY';
  } else if (user.isEmailVerified) {
    invitationStatus = 'ACTIVATED';
  }

  return {
    id: user._id.toHexString(),
    email: user.email,
    primaryRole: user.primaryRole,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    mfaEnabled: user.totpEnabled,
    failedLoginAttempts: user.failedLoginAttempts,
    isLocked,
    lockoutUntil: user.lockoutUntil ? user.lockoutUntil.toISOString() : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    deactivatedAt: user.deactivatedAt ? user.deactivatedAt.toISOString() : null,
    deactivationReason: user.deactivationReason ?? null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    invitationStatus,
    activeSessionCount,
    roleCodes,
    employee: employee
      ? {
          id: employee._id.toHexString(),
          employeeCode: employee.employeeCode,
          fullName: employee.fullName,
          workEmail: employee.workEmail,
          department: employee.department,
          designation: employee.designation,
          employmentStatus: employee.employmentStatus,
        }
      : null,
  };
}
