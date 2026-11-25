import { UserRole } from '@dream-byte/shared';

export interface EmployeeAccountSummaryDto {
  id: string;
  email: string;
  status: string;
  primaryRole: UserRole;
  lastLoginAt: string | null;
}

export interface EmployeeDirectoryDto {
  id: string;
  legacyMockId?: string;
  employeeCode: string;
  fullName: string;
  workEmail: string;
  workPhone?: string;
  department: string;
  designation: string;
  employmentStatus: string;
  location: string;
  joinDate: string;
  initials: string;
  avatarUrl?: string;
  hasAccount: boolean;
  account: EmployeeAccountSummaryDto | null;
  roleCodes: string[];
}

export function toEmployeeDirectoryDto(params: {
  employee: {
    _id: { toHexString(): string };
    legacyMockId?: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    workPhone?: string;
    department: string;
    designation: string;
    employmentStatus: string;
    location: string;
    joinDate: string;
    initials: string;
    avatarUrl?: string;
  };
  account: {
    _id: { toHexString(): string };
    email: string;
    status: string;
    primaryRole: UserRole;
    lastLoginAt?: Date | null;
  } | null;
  roleCodes: string[];
}): EmployeeDirectoryDto {
  const { employee, account, roleCodes } = params;
  return {
    id: employee._id.toHexString(),
    legacyMockId: employee.legacyMockId,
    employeeCode: employee.employeeCode,
    fullName: employee.fullName,
    workEmail: employee.workEmail,
    workPhone: employee.workPhone,
    department: employee.department,
    designation: employee.designation,
    employmentStatus: employee.employmentStatus,
    location: employee.location,
    joinDate: employee.joinDate,
    initials: employee.initials,
    avatarUrl: employee.avatarUrl,
    hasAccount: Boolean(account),
    account: account
      ? {
          id: account._id.toHexString(),
          email: account.email,
          status: account.status,
          primaryRole: account.primaryRole,
          lastLoginAt: account.lastLoginAt ? account.lastLoginAt.toISOString() : null,
        }
      : null,
    roleCodes,
  };
}
