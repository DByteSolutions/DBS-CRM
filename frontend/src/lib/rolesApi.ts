import {
  EffectiveGrants,
  PermissionAction,
  PermissionScope,
  SensitivePermission,
} from '@dream-byte/shared';
import { apiRequest } from './apiClient';

export interface BackendRoleRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  type: 'System' | 'Custom';
  isSystem: boolean;
  isProtected: boolean;
  category: string;
  status: 'Active' | 'Inactive';
  permissions: Record<
    string,
    { actions: PermissionAction[]; scope: PermissionScope }
  >;
  sensitiveGrants: SensitivePermission[];
  assignedCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BackendRoleAssignmentRecord {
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

export interface BackendRoleHistoryRecord {
  id: string;
  action: string;
  targetResource: string;
  targetId?: string;
  actorRole: string;
  requestId: string;
  timestamp: string;
  changes?: Record<string, unknown>;
}

export interface BackendRoleSummary {
  totalRoles: number;
  assignedUsers: number;
  systemRoles: number;
  customRoles: number;
}

export interface AccountEffectivePermissionsResponse {
  employeeId: string;
  userId: string | null;
  accountStatus: string | null;
  assignedRoles: Array<{
    roleId: string;
    code: string;
    name: string;
    isSystem: boolean;
  }>;
  effectiveGrants: EffectiveGrants;
}

function getApiBaseUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5001/api/v1'
  ).replace(/\/+$/, '');
}

export async function fetchRolesDirectory(): Promise<BackendRoleRecord[]> {
  const roles: BackendRoleRecord[] = [];
  let page = 1;

  while (true) {
    const res = await fetch(
      `${getApiBaseUrl()}/admin/roles?page=${page}&limit=100`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to load roles.');
    }
    const payload = json.data;
    const pageItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
      ? payload.items
      : [];
    roles.push(...(pageItems as BackendRoleRecord[]));
    const totalPages = Number(
      payload?.pagination?.totalPages ?? json.meta?.pagination?.totalPages ?? page
    );
    if (page >= totalPages) break;
    page += 1;
  }

  return roles;
}

export async function fetchRoleSummary(): Promise<BackendRoleSummary> {
  return apiRequest<BackendRoleSummary>('/admin/roles/summary');
}

export async function createBackendRole(payload: {
  name: string;
  description: string;
  category?: string;
  status?: 'Active' | 'Inactive';
  templateRoleId?: string;
  permissions?: Record<string, { actions: PermissionAction[]; scope: PermissionScope }>;
  sensitiveGrants?: SensitivePermission[];
}): Promise<{ role: BackendRoleRecord }> {
  return apiRequest('/admin/roles', { method: 'POST', body: payload });
}

export async function updateBackendRole(
  roleId: string,
  payload: {
    name?: string;
    description?: string;
    category?: string;
    permissions?: Record<string, { actions: PermissionAction[]; scope: PermissionScope }>;
    sensitiveGrants?: SensitivePermission[];
    reason?: string;
  }
): Promise<{ role: BackendRoleRecord }> {
  return apiRequest(`/admin/roles/${encodeURIComponent(roleId)}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function duplicateBackendRole(
  roleId: string,
  payload: { name: string; description?: string }
): Promise<{ role: BackendRoleRecord }> {
  return apiRequest(`/admin/roles/${encodeURIComponent(roleId)}/duplicate`, {
    method: 'POST',
    body: payload,
  });
}

export async function updateBackendRoleStatus(
  roleId: string,
  status: 'Active' | 'Inactive',
  reason?: string
): Promise<{ role: BackendRoleRecord }> {
  return apiRequest(`/admin/roles/${encodeURIComponent(roleId)}/status`, {
    method: 'PATCH',
    body: { status, reason },
  });
}

export async function fetchRoleHistory(
  roleId: string
): Promise<{ history: BackendRoleHistoryRecord[] }> {
  return apiRequest(`/admin/roles/${encodeURIComponent(roleId)}/history`);
}

export async function fetchRoleAssignments(params?: {
  employeeId?: string;
  roleId?: string;
}): Promise<BackendRoleAssignmentRecord[]> {
  const assignments: BackendRoleAssignmentRecord[] = [];
  const qs = new URLSearchParams({ limit: '100', page: '1' });
  if (params?.employeeId) qs.set('employeeId', params.employeeId);
  if (params?.roleId) qs.set('roleId', params.roleId);

  let page = 1;
  while (true) {
    qs.set('page', String(page));
    const res = await fetch(
      `${getApiBaseUrl()}/admin/role-assignments?${qs.toString()}`,
      {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || 'Failed to load role assignments.');
    }
    const payload = json.data;
    const pageItems = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
      ? payload.items
      : [];
    assignments.push(...(pageItems as BackendRoleAssignmentRecord[]));
    const totalPages = Number(
      payload?.pagination?.totalPages ?? json.meta?.pagination?.totalPages ?? page
    );
    if (page >= totalPages) break;
    page += 1;
  }

  return assignments;
}

export async function assignBackendRole(payload: {
  employeeId: string;
  roleId: string;
  isPrimary?: boolean;
}): Promise<{ assignment: BackendRoleAssignmentRecord }> {
  return apiRequest('/admin/role-assignments', {
    method: 'POST',
    body: payload,
  });
}

export async function revokeBackendRoleAssignment(
  assignmentId: string
): Promise<{ revoked: true; assignmentId: string }> {
  return apiRequest(`/admin/role-assignments/${encodeURIComponent(assignmentId)}`, {
    method: 'DELETE',
  });
}

export async function fetchAccountEffectivePermissions(
  accountId: string
): Promise<AccountEffectivePermissionsResponse> {
  return apiRequest(
    `/admin/accounts/${encodeURIComponent(accountId)}/effective-permissions`
  );
}
