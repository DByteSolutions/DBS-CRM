import { apiRequest, getApiBaseUrl } from './apiClient';

export interface EmployeeAdminProfile {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    workPhone: string;
    alternatePhone: string;
    dateOfBirth: string;
    gender: string;
    address: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      country?: string;
    };
    department:
      | 'Development'
      | 'Sales & Business Development'
      | 'Design'
      | 'Project Operations'
      | 'Human Resources'
      | 'Finance';
    designation: string;
    employmentStatus: 'Active' | 'Probation' | 'Notice Period' | 'Inactive' | 'Exited';
    workArrangement: 'In Office' | 'Remote' | 'Hybrid';
    employmentType: 'Full-time Permanent' | 'Contract' | 'Intern' | 'Consultant';
    location: string;
    joinDate: string;
    initials: string;
    avatarUrl: string;
    skills: string[];
    reportingManager: {
      id: string;
      employeeCode: string;
      fullName: string;
      designation: string;
      initials: string;
    } | null;
    team: {
      id: string;
      name: string;
      code: string;
      roleInTeam: string;
    } | null;
    hrEnrolled: boolean;
    createdAt: string;
    updatedAt: string;
  };
  account: {
    id: string;
    email: string;
    primaryRole: string;
    status: 'ACTIVE' | 'INVITED' | 'SUSPENDED' | 'DEACTIVATED';
    totpEnabled: boolean;
    lastLoginAt: string | null;
    activeSessionCount: number;
    createdAt: string | null;
  } | null;
  permissions: {
    assignedRoles: Array<{
      roleId: string;
      code: string;
      name: string;
      isSystem: boolean;
      assignedAt: string;
    }>;
    effectiveModules: Record<
      string,
      {
        actions: Array<'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage'>;
        scope: 'own' | 'assigned' | 'team' | 'all';
      }
    >;
    sensitiveGrants: string[];
  };
  documents: Array<{
    id: string;
    title: string;
    documentType: string;
    fileName: string;
    verificationStatus: string;
    expiryDate: string | null;
    createdAt: string | null;
  }>;
  activityHistory: Array<{
    id: string;
    action: string;
    targetResource: string;
    targetId: string;
    actorRole: string;
    outcome: string;
    reason: string;
    createdAt: string;
  }>;
}

export interface EmployeePermissionsConfig {
  employee: EmployeeAdminProfile['employee'];
  account: EmployeeAdminProfile['account'];
  assignedRoles: EmployeeAdminProfile['permissions']['assignedRoles'];
  effectiveModules: EmployeeAdminProfile['permissions']['effectiveModules'];
  sensitiveGrants: string[];
  availableRoles: Array<{
    id: string;
    code: string;
    name: string;
    description: string;
    type: 'System' | 'Custom';
    isSystem: boolean;
    category: string;
    permissions: Record<
      string,
      {
        actions: Array<'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage'>;
        scope: 'own' | 'assigned' | 'team' | 'all';
      }
    >;
    sensitiveGrants: string[];
  }>;
  moduleIds: string[];
  actions: string[];
  scopes: string[];
}

export function resolveAvatarSrc(avatarUrl?: string | null): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
    return avatarUrl;
  }
  if (avatarUrl.startsWith('/api/v1/')) {
    return `${getApiBaseUrl().replace(/\/api\/v1\/?$/, '')}${avatarUrl}`;
  }
  return avatarUrl;
}

export async function fetchEmployeeAdminProfile(
  employeeId: string
): Promise<EmployeeAdminProfile> {
  return apiRequest<EmployeeAdminProfile>(`/employees/${employeeId}/admin-profile`);
}

export async function updateEmployeeAdminProfile(
  employeeId: string,
  payload: {
    fullName?: string;
    workEmail?: string;
    workPhone?: string;
    alternatePhone?: string;
    dateOfBirth?: string;
    gender?: string;
    address?: {
      line1?: string;
      line2?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      country?: string;
    };
    department?: string;
    designation?: string;
    employmentStatus?: string;
    workArrangement?: string;
    employmentType?: string;
    location?: string;
    joinDate?: string;
    skills?: string[];
    reportingManagerId?: string | null;
    teamId?: string | null;
  }
): Promise<EmployeeAdminProfile> {
  return apiRequest<EmployeeAdminProfile>(`/employees/${employeeId}/admin-profile`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function uploadEmployeeAvatar(
  employeeId: string,
  payload: { fileName: string; mimeType: string; fileBase64: string }
): Promise<{ avatarUrl: string }> {
  return apiRequest<{ avatarUrl: string }>(`/employees/${employeeId}/avatar`, {
    method: 'POST',
    body: payload,
  });
}

export async function removeEmployeeAvatar(
  employeeId: string
): Promise<{ avatarUrl: string }> {
  return apiRequest<{ avatarUrl: string }>(`/employees/${employeeId}/avatar`, {
    method: 'DELETE',
  });
}

export async function fetchEmployeePermissionsConfig(
  employeeId: string
): Promise<EmployeePermissionsConfig> {
  return apiRequest<EmployeePermissionsConfig>(`/employees/${employeeId}/permissions`);
}

export async function updateEmployeePermissionsConfig(
  employeeId: string,
  payload: {
    primaryRoleCode: string;
    additionalRoleCodes?: string[];
    customModuleOverrides?: Record<
      string,
      {
        actions: Array<'view' | 'create' | 'edit' | 'delete' | 'export' | 'manage'>;
        scope: 'own' | 'assigned' | 'team' | 'all';
      }
    >;
    reason?: string;
  }
): Promise<EmployeePermissionsConfig> {
  return apiRequest<EmployeePermissionsConfig>(`/employees/${employeeId}/permissions`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function resetEmployeePasswordAdmin(
  employeeId: string,
  payload: {
    mode: 'temporary_password' | 'reset_link';
    temporaryPassword?: string;
    forceChangeOnNextLogin?: boolean;
    revokeActiveSessions?: boolean;
    notifyEmployee?: boolean;
  }
): Promise<{
  employeeId: string;
  userId: string;
  email: string;
  mode: string;
  resetLinkIssued: boolean;
  expiresAt: string | null;
  revokedSessionCount: number;
  forceChangeOnNextLogin: boolean;
  notifyEmployee: boolean;
}> {
  return apiRequest(`/employees/${employeeId}/password-reset`, {
    method: 'POST',
    body: payload,
  });
}

export async function deactivateEmployeeAccountAdmin(
  employeeId: string,
  payload: {
    reason: string;
    effectiveDate?: string;
    notes?: string;
    employmentStatus?: 'Inactive' | 'Exited';
  }
): Promise<{
  employeeId: string;
  employmentStatus: string;
  revokedSessionCount: number;
  accountStatus: string | null;
}> {
  return apiRequest(`/employees/${employeeId}/deactivate`, {
    method: 'POST',
    body: payload,
  });
}

export async function reactivateEmployeeAccountAdmin(
  employeeId: string,
  payload?: { reason?: string }
): Promise<{
  employeeId: string;
  employmentStatus: string;
  accountStatus: string | null;
}> {
  return apiRequest(`/employees/${employeeId}/reactivate`, {
    method: 'POST',
    body: payload ?? {},
  });
}

export async function deleteEmployeePermanentlyAdmin(employeeId: string): Promise<{
  employeeId: string;
  fullName: string;
  deleted: boolean;
}> {
  return apiRequest(`/employees/${employeeId}`, {
    method: 'DELETE',
  });
}
