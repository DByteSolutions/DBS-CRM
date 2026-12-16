import type { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, apiRequestPaginated } from './apiClient';

export type EmployeeRequestType =
  | 'WFH'
  | 'WFO'
  | 'FIELD_WORK'
  | 'HYBRID_CHANGE'
  | 'HALF_DAY'
  | 'LEAVE'
  | 'SHORT_LEAVE'
  | 'LATE_ARRIVAL'
  | 'ATTENDANCE_REGULARIZATION'
  | 'COMP_OFF'
  | 'OPTIONAL_HOLIDAY'
  | 'WORK_ON_OFF_DAY'
  | 'OTHER';

export type EmployeeRequestStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Cancelled'
  | 'MoreInfoRequired';

export interface EmployeeRequest {
  id: string;
  requestId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  employeeDepartment: string;
  employeeDesignation: string;
  requestType: EmployeeRequestType;
  startDate: string;
  endDate: string;
  details: Record<string, unknown>;
  reason: string;
  status: EmployeeRequestStatus;
  assignedApproverEmployeeId: string | null;
  assignedApproverName: string | null;
  submittedAt: string;
  resolvedAt: string | null;
  resolutionNotes: string | null;
  attachments: Array<{
    fileName: string;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    uploadedAt: string;
  }>;
}

export interface RequestHistoryEntry {
  id: string;
  action: string;
  previousStatus: EmployeeRequestStatus;
  newStatus: EmployeeRequestStatus;
  actorName: string;
  comment: string | null;
  timestamp: string;
}

export interface RequestSummary {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

export interface ListRequestsParams {
  page?: number;
  limit?: number;
  view?: 'mine' | 'pending-approval' | 'team' | 'all';
  requestType?: EmployeeRequestType;
  status?: EmployeeRequestStatus;
  search?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateRequestParams {
  requestType: EmployeeRequestType;
  reason: string;
  // Type-specific fields will be added dynamically based on requestType
  [key: string]: unknown;
}

export interface UpdateRequestParams {
  reason?: string;
  startDate?: string;
  endDate?: string;
  date?: string;
  workLocationDescription?: string;
  clientProject?: string;
  fieldWorkLocation?: string;
  purpose?: string;
  expectedSchedule?: string;
  workModePerDay?: Array<{ day: string; mode: string }>;
  recurringPattern?: string;
  half?: 'First Half' | 'Second Half';
  leaveCategory?: string;
  leaveType?: string;
  dayPart?: 'Full Day' | 'Half Day';
  startTime?: string;
  endTime?: string;
  expectedDepartureTime?: string;
  expectedArrivalTime?: string;
  attendanceDate?: string;
  issueType?: string;
  requestedCorrection?: {
    newStatus?: string;
    newCheckIn?: string;
    newCheckOut?: string;
  };
  requestedOffDate?: string;
  relatedApprovedWorkDate?: string;
  holidaySelection?: string;
  workDate?: string;
  projectClient?: string;
  expectedWorkingHours?: number;
  subject?: string;
}

export async function listEmployeeRequests(
  params: ListRequestsParams = {}
): Promise<{ items: EmployeeRequest[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.view) qs.set('view', params.view);
  if (params.requestType) qs.set('requestType', params.requestType);
  if (params.status) qs.set('status', params.status);
  if (params.search) qs.set('search', params.search);
  if (params.startDate) qs.set('startDate', params.startDate);
  if (params.endDate) qs.set('endDate', params.endDate);

  const query = qs.toString();
  return apiRequestPaginated<EmployeeRequest>(
    `/employee-requests${query ? `?${query}` : ''}`
  );
}

export async function getEmployeeRequestSummary(
  view?: ListRequestsParams['view']
): Promise<RequestSummary> {
  const qs = new URLSearchParams();
  if (view) qs.set('view', view);
  const query = qs.toString();
  return apiRequest<RequestSummary>(`/employee-requests/summary${query ? `?${query}` : ''}`);
}

export async function getEmployeeRequestById(id: string): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}`);
}

export async function getRequestHistory(id: string): Promise<RequestHistoryEntry[]> {
  return apiRequest<RequestHistoryEntry[]>(`/employee-requests/${encodeURIComponent(id)}/history`);
}

export async function createEmployeeRequest(params: CreateRequestParams): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>('/employee-requests', {
    method: 'POST',
    body: params,
  });
}

export async function approveEmployeeRequest(id: string, notes?: string): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: { notes },
  });
}

export async function rejectEmployeeRequest(id: string, reason: string): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { notes: reason },
  });
}

export async function requestMoreInfo(id: string, message: string): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}/request-info`, {
    method: 'POST',
    body: { message },
  });
}

export async function cancelEmployeeRequest(id: string, reason: string): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}

export async function updateEmployeeRequest(
  id: string,
  params: UpdateRequestParams
): Promise<EmployeeRequest> {
  return apiRequest<EmployeeRequest>(`/employee-requests/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: params,
  });
}

export async function getEmployeeRequestTypes(): Promise<EmployeeRequestType[]> {
  return apiRequest<EmployeeRequestType[]>('/employee-requests/types');
}
