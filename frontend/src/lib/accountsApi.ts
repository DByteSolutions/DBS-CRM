import { PaginationMeta, UserRole } from '@dream-byte/shared';
import { apiRequest } from './apiClient';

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
  hasAccount?: 'true' | 'false';
}): Promise<{ items: EmployeeDirectoryRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.department) qs.set('department', params.department);
  if (params?.hasAccount) qs.set('hasAccount', params.hasAccount);
  const query = qs.toString();

  const res = await fetchPaginatedEmployees(query ? `/employees?${query}` : '/employees');
  return res;
}

async function fetchPaginatedEmployees(
  path: string
): Promise<{ items: EmployeeDirectoryRecord[]; pagination: PaginationMeta }> {
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5000/api/v1'
  ).replace(/\/+$/, '');
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
  });
  const json = await response.json();
  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Failed to load employee directory.');
  }
  return {
    items: json.data as EmployeeDirectoryRecord[],
    pagination: json.meta.pagination as PaginationMeta,
  };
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
}): Promise<{ items: AdminAccountRecord[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  const query = qs.toString();

  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5000/api/v1'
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
  return {
    items: json.data as AdminAccountRecord[],
    pagination: json.meta.pagination as PaginationMeta,
  };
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
