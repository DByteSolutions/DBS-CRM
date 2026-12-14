import { PaginationMeta, UserRole } from '@dream-byte/shared';
import { apiRequest, apiRequestPaginated } from './apiClient';

export interface EmployeeDirectoryRecord {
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
  hasAccount: boolean;
  account: {
    id: string;
    email: string;
    status: string;
    primaryRole: UserRole;
    lastLoginAt: string | null;
  } | null;
  roleCodes: string[];
  reportingManagerId?: string | null;
  reportingManager?: { id: string; fullName: string; employeeCode: string } | null;
  team?: { id: string; name: string; code: string } | null;
  hrStatus?: 'Enrolled' | 'Not Enrolled';
  isOnLeave?: boolean;
  onboarding?: {
    step1Employee: boolean;
    step2Hr: boolean;
    step3Account: boolean;
    step4Permissions: boolean;
    accountActivated: boolean;
    completedSteps: number;
    isComplete: boolean;
  };
}

export interface EmployeeDirectorySummary {
  totalEmployees: number;
  active: number;
  pendingOnboarding: number;
  onLeave: number;
  inactive: number;
  hrPending: number;
  accountPending: number;
  permissionsPending: number;
  activationPending: number;
}

export interface AdminAccountRecord {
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
  createdAt: string;
  updatedAt: string;
  invitationStatus: 'PENDING_DELIVERY' | 'ACTIVATED' | 'NONE';
  activeSessionCount: number;
  roleCodes: string[];
  deactivatedAt: string | null;
  deactivationReason: string | null;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    workEmail: string;
    department: string;
    designation: string;
    employmentStatus: string;
  } | null;
}

export interface AccountActivityRecord {
  id: string;
  action: string;
  targetResource: string;
  requestId: string;
  actorRole: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export async function fetchEmployeeDirectory(params?: {
  page?: number;
  limit?: number;
  search?: string;
  department?: string;
  employmentStatus?: string;
  hasAccount?: 'true' | 'false';
  teamId?: string;
  roleCode?: string;
  hrStatus?: 'Enrolled' | 'Not Enrolled';
  reportingManagerId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<{ items: EmployeeDirectoryRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.department) qs.set('department', params.department);
  if (params?.employmentStatus) qs.set('employmentStatus', params.employmentStatus);
  if (params?.hasAccount) qs.set('hasAccount', params.hasAccount);
  if (params?.teamId) qs.set('teamId', params.teamId);
  if (params?.roleCode) qs.set('roleCode', params.roleCode);
  if (params?.hrStatus) qs.set('hrStatus', params.hrStatus);
  if (params?.reportingManagerId) qs.set('reportingManagerId', params.reportingManagerId);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.sortOrder) qs.set('sortOrder', params.sortOrder);
  const query = qs.toString();

  return apiRequestPaginated<EmployeeDirectoryRecord>(
    query ? `/employees?${query}` : '/employees',
    { skipUnauthorizedHook: true }
  );
}

export async function fetchEmployeeDirectorySummary(): Promise<EmployeeDirectorySummary> {
  return apiRequest<EmployeeDirectorySummary>('/employees/summary', { method: 'GET' });
}

export async function fetchEmployeeDirectoryById(
  employeeId: string
): Promise<{ employee: EmployeeDirectoryRecord }> {
  return apiRequest<{ employee: EmployeeDirectoryRecord }>(`/employees/${employeeId}`, {
    method: 'GET',
  });
}

export async function updateEmployeeDirectoryRecord(
  employeeId: string,
  payload: {
    fullName?: string;
    workPhone?: string;
    designation?: string;
    location?: string;
    employmentStatus?: string;
    reportingManagerId?: string | null;
  }
): Promise<{ employee: EmployeeDirectoryRecord }> {
  return apiRequest<{ employee: EmployeeDirectoryRecord }>(`/employees/${employeeId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function bulkUpdateEmployeeStatus(payload: {
  employeeIds: string[];
  employmentStatus: string;
}): Promise<{ updated: number; failed: Array<{ id: string; reason: string }> }> {
  return apiRequest<{ updated: number; failed: Array<{ id: string; reason: string }> }>(
    '/employees/bulk-status',
    { method: 'PATCH', body: payload }
  );
}

export async function bulkUpdateEmployeeTeam(payload: {
  employeeIds: string[];
  teamId: string;
}): Promise<{ updated: number; failed: Array<{ id: string; reason: string }> }> {
  return apiRequest<{ updated: number; failed: Array<{ id: string; reason: string }> }>(
    '/employees/bulk-team',
    { method: 'POST', body: payload }
  );
}

export interface CreateCanonicalEmployeeInput {
  fullName: string;
  workEmail: string;
  workPhone?: string;
  designation: string;
  department:
    | 'Development'
    | 'Sales & Business Development'
    | 'Design'
    | 'Project Operations'
    | 'Human Resources'
    | 'Finance';
  teamId?: string | null;
  reportingManagerId?: string | null;
  location: string;
  employmentStatus?: 'Active' | 'Probation' | 'Notice Period' | 'Inactive' | 'Exited';
  joinDate?: string;
  createAccount?: boolean;
}

export async function createCanonicalEmployee(
  payload: CreateCanonicalEmployeeInput
): Promise<{ employee: EmployeeDirectoryRecord }> {
  return apiRequest<{ employee: EmployeeDirectoryRecord }>('/employees', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchAdminAccounts(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';
  department?: string;
  roleCode?: string;
}): Promise<{ items: AdminAccountRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.department) qs.set('department', params.department);
  if (params?.roleCode) qs.set('roleCode', params.roleCode);
  const query = qs.toString();

  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5001/api/v1'
  ).replace(/\/+$/, '');
  const response = await fetch(
    `${baseUrl}${query ? `/admin/accounts?${query}` : '/admin/accounts'}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
    }
  );
  const json = await response.json();
  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Failed to load CRM user accounts.');
  }
  const payload = json.data;
  const items = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.items)
    ? payload.items
    : [];
  const pagination = (payload?.pagination ?? json.meta?.pagination ?? {
    page: params?.page ?? 1,
    limit: params?.limit ?? 20,
    total: items.length,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
  }) as PaginationMeta;
  return {
    items: items as AdminAccountRecord[],
    pagination,
  };
}

export interface AdminAccountsSummary {
  total: number;
  active: number;
  invited: number;
  suspended: number;
  deactivated: number;
  deactivatedThisMonth: number;
}

export async function fetchAdminAccountsSummary(): Promise<AdminAccountsSummary> {
  return apiRequest<AdminAccountsSummary>('/admin/accounts/summary', { method: 'GET' });
}

export async function resendAdminAccountInvite(
  accountId: string
): Promise<{ userId: string; expiresAt: string; deliveryConfigured: boolean }> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(accountId)}/resend-invite`, {
    method: 'POST',
  });
}

export async function fetchAdminAccountDetail(accountId: string): Promise<{
  account: AdminAccountRecord;
  activityHistory: AccountActivityRecord[];
}> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(accountId)}`);
}

export async function provisionEmployeeCrmAccount(params: {
  employeeId: string;
  primaryRole: 'SALES_MANAGER' | 'PROJECT_MANAGER' | 'EMPLOYEE' | 'HR' | 'FINANCE';
}): Promise<{
  account: AdminAccountRecord;
  invitationDelivery: {
    status: string;
    message: string;
    setupToken?: string;
    expiresAt?: string;
  };
}> {
  return apiRequest('/admin/accounts/provision', {
    method: 'POST',
    body: params,
  });
}

export async function updateAdminAccountStatus(params: {
  accountId: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED' | 'UNLOCKED';
  reason: string;
}): Promise<{ account: AdminAccountRecord; revokedSessionCount: number }> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(params.accountId)}/status`, {
    method: 'PATCH',
    body: { status: params.status, reason: params.reason },
  });
}

export async function revokeAdminAccountSessions(params: {
  accountId: string;
  reason?: string;
}): Promise<{ revokedCount: number }> {
  return apiRequest(
    `/admin/accounts/${encodeURIComponent(params.accountId)}/revoke-sessions`,
    {
      method: 'POST',
      body: { reason: params.reason },
    }
  );
}

export async function resetAdminAccountPassword(
  accountId: string
): Promise<{ accountId: string; expiresAt: string; deliveryConfigured: boolean }> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(accountId)}/reset-password`, {
    method: 'POST',
  });
}

export async function updateAdminAccountRole(params: {
  accountId: string;
  roleId: string;
  isPrimary?: boolean;
}): Promise<{ account: AdminAccountRecord }> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(params.accountId)}/role`, {
    method: 'PATCH',
    body: { roleId: params.roleId, isPrimary: params.isPrimary ?? true },
  });
}

export async function deleteAdminAccount(params: {
  accountId: string;
  reason: string;
}): Promise<{ account: AdminAccountRecord }> {
  return apiRequest(`/admin/accounts/${encodeURIComponent(params.accountId)}`, {
    method: 'DELETE',
    body: { reason: params.reason },
  });
}

export async function fetchHrRecordsApi(): Promise<{ records: any[] }> {
  return apiRequest<{ records: any[] }>('/employees/hr-records', { method: 'GET' });
}

export async function upsertHrRecordApi(
  employeeId: string,
  payload: {
    employmentStatus: string;
    workArrangement: string;
    leaveStatus?: string;
    employmentType: string;
    dateOfJoining: string;
    probationEndDate?: string;
    exitDate?: string;
    noticePeriodDays: number;
    workLocation: string;
    annualCtcINR: number;
    monthlyGrossINR: number;
  },
  isUpdate: boolean = false
): Promise<{ record: any }> {
  return apiRequest<{ record: any }>(
    `/employees/${encodeURIComponent(employeeId)}/hr-record`,
    {
      method: isUpdate ? 'PATCH' : 'POST',
      body: payload,
    }
  );
}
