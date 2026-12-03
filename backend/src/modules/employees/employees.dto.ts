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
  reportingManagerId: string | null;
  reportingManager: { id: string; fullName: string; employeeCode: string } | null;
  team: { id: string; name: string; code: string } | null;
  hrStatus: 'Enrolled' | 'Not Enrolled';
  isOnLeave: boolean;
  onboarding: {
    step1Employee: boolean;
    step2Hr: boolean;
    step3Account: boolean;
    step4Permissions: boolean;
    accountActivated: boolean;
    completedSteps: number;
    isComplete: boolean;
  };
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
    reportingManagerId?: { toHexString(): string } | null;
  };
  account: {
    _id: { toHexString(): string };
    email: string;
    status: string;
    primaryRole: UserRole;
    lastLoginAt?: Date | null;
  } | null;
  roleCodes: string[];
  reportingManager?: { id: string; fullName: string; employeeCode: string } | null;
  team?: { id: string; name: string; code: string } | null;
  hrEnrolled?: boolean;
  isOnLeave?: boolean;
}): EmployeeDirectoryDto {
  const {
    employee,
    account,
    roleCodes,
    reportingManager = null,
    team = null,
    hrEnrolled = false,
    isOnLeave = false,
  } = params;
  const step1Employee = true;
  const step2Hr = hrEnrolled;
  const step3Account = Boolean(account);
  const step4Permissions = Boolean(account && roleCodes.length > 0);
  const accountActivated = Boolean(account && account.status === 'ACTIVE');
  const completedSteps = [step1Employee, step2Hr, step3Account, step4Permissions].filter(
    Boolean
  ).length;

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
    reportingManagerId: employee.reportingManagerId
      ? employee.reportingManagerId.toHexString()
      : null,
    reportingManager,
    team,
    hrStatus: hrEnrolled ? 'Enrolled' : 'Not Enrolled',
    isOnLeave,
    onboarding: {
      step1Employee,
      step2Hr,
      step3Account,
      step4Permissions,
      accountActivated,
      completedSteps,
      isComplete: completedSteps === 4,
    },
  };
}
