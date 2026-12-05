import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest } from './apiClient';

export interface AccessRequestDto {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  designation: string;
  employmentStatus: string;
  email: string;
  requestedRoleId: string;
  requestedRoleCode: string;
  requestedRoleName: string;
  requestedModules: string[];
  justification: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'ChangesRequested';
  submittedAt: string;
  reviewedAt: string | null;
  reviewNotes: string | null;
  reviewerName: string | null;
}

export interface AccessRequestSummary {
  pending: number;
  approvedToday: number;
  rejected: number;
  changesRequested: number;
}

export interface ListAccessRequestsParams {
  page?: number;
  limit?: number;
  status?: AccessRequestDto['status'];
  search?: string;
  department?: string;
}

export async function fetchAccessRequests(
  params: ListAccessRequestsParams = {}
): Promise<{ items: AccessRequestDto[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  if (params.department) qs.set('department', params.department);

  const query = qs.toString();
  const baseUrl = (
    process.env.NEXT_PUBLIC_API_URL?.trim() || 'http://localhost:5000/api/v1'
  ).replace(/\/+$/, '');
  const response = await fetch(
    `${baseUrl}/admin/access-requests${query ? `?${query}` : ''}`,
    {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
    }
  );
  const json = await response.json();
  if (!response.ok || !json.success) {
    throw new Error(json.message || 'Failed to load access requests.');
  }
  return {
    items: json.data.items as AccessRequestDto[],
    pagination: json.data.pagination as PaginationMeta,
  };
}

export async function fetchAccessRequestSummary(): Promise<AccessRequestSummary> {
  return apiRequest<AccessRequestSummary>('/admin/access-requests/summary');
}

export async function approveAccessRequest(
  requestId: string,
  notes?: string
): Promise<{ request: AccessRequestDto }> {
  return apiRequest(`/admin/access-requests/${encodeURIComponent(requestId)}/approve`, {
    method: 'POST',
    body: { notes },
  });
}

export async function rejectAccessRequest(
  requestId: string,
  notes: string
): Promise<{ request: AccessRequestDto }> {
  return apiRequest(`/admin/access-requests/${encodeURIComponent(requestId)}/reject`, {
    method: 'POST',
    body: { notes },
  });
}

export async function requestAccessRequestChanges(
  requestId: string,
  notes?: string
): Promise<{ request: AccessRequestDto }> {
  return apiRequest(
    `/admin/access-requests/${encodeURIComponent(requestId)}/request-changes`,
    { method: 'POST', body: { notes } }
  );
}

export async function submitAccessRequest(payload: {
  requestedRoleId: string;
  requestedModules?: string[];
  justification: string;
}): Promise<{ request: AccessRequestDto }> {
  return apiRequest('/access-requests', { method: 'POST', body: payload });
}
