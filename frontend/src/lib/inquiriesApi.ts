import { apiRequest, getApiBaseUrl } from './apiClient';

export type InquiryTab = 'me' | 'team' | 'all' | 'assigned' | 'approvals' | 'closed';

export const INQUIRY_CATEGORIES = [
  'General Inquiry',
  'Internal Permission',
  'IT & Software Access',
  'Laptop / Hardware Request',
  'Project Access',
  'Resource Allocation',
  'Administrative Inquiry',
  'Office Facilities',
  'Stationery / Procurement',
  'Finance Clarification',
  'HR Policy Inquiry',
  'Departmental Support',
  'System / Network Access',
  'Internal Service Request',
  'Other',
] as const;

export interface InternalInquiryItem {
  id: string;
  inquiryNumber: string;
  title: string;
  category: string;
  description: string;
  requesterEmployeeId: string;
  requesterName: string;
  requesterDesignation: string;
  requesterRole: string;
  department: string;
  projectId: string | null;
  projectName: string;
  visibilityClassification: string;
  visibilityScope: string;
  assignedTeamId: string | null;
  assignedTeamName: string;
  assignedUserId: string | null;
  assignedUserName: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: string;
  approvalRequired: boolean;
  approvalStatus: string;
  currentApprovalLevel: number;
  totalApprovalLevels: number;
  currentApproverEmployeeId: string | null;
  currentApproverName: string;
  escalated: boolean;
  escalationLevel: number;
  escalationReason: string;
  dueAt: string | null;
  submittedAt: string | null;
  resolvedAt: string | null;
  resolvedByName: string;
  closedAt: string | null;
  closedByName: string;
  resolutionSummary: string;
  rootCauseAction: string;
  linkedRequestId: string;
  reopenedCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface InquiriesListResponse {
  items: InternalInquiryItem[];
  kpis: {
    total: number;
    pending: number;
    inProgress: number;
    awaitingApproval: number;
    resolved: number;
    closed: number;
    rejected: number;
    escalated: number;
  };
  pagination: {
    page: number;
    limit: number;
    totalCount: number;
    totalPages: number;
  };
}

export interface InquiryDetailResponse {
  inquiry: InternalInquiryItem;
  canViewInternalNotes: boolean;
  updates: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    message: string;
    isClarificationRequest: boolean;
    createdAt: string;
  }>;
  internalNotes: Array<{
    id: string;
    authorName: string;
    authorRole: string;
    note: string;
    createdAt: string;
  }>;
  approvals: Array<{
    id: string;
    level: number;
    stageLabel: string;
    assignedApproverName: string;
    decision: string;
    reason: string;
    decidedByName: string;
    decidedAt: string | null;
  }>;
  assignmentHistory: Array<{
    id: string;
    previousTeamName: string;
    previousAssigneeName: string;
    newTeamName: string;
    newAssigneeName: string;
    assignedByName: string;
    reason: string;
    createdAt: string;
  }>;
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    uploadedByName: string;
    createdAt: string;
  }>;
  activity: Array<{
    id: string;
    action: string;
    actorName: string;
    outcome: string;
    createdAt: string;
  }>;
}

export async function fetchInquiries(params: {
  tab: InquiryTab;
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  category?: string;
  priority?: string;
  department?: string;
  teamId?: string;
  raisedByRole?: string;
  sortBy?: 'latest' | 'oldest' | 'due_soon' | 'priority';
}): Promise<InquiriesListResponse> {
  const qs = new URLSearchParams();
  qs.set('tab', params.tab);
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.category) qs.set('category', params.category);
  if (params.priority) qs.set('priority', params.priority);
  if (params.department) qs.set('department', params.department);
  if (params.teamId) qs.set('teamId', params.teamId);
  if (params.raisedByRole) qs.set('raisedByRole', params.raisedByRole);
  if (params.sortBy) qs.set('sortBy', params.sortBy);
  return apiRequest<InquiriesListResponse>(`/internal-inquiries?${qs.toString()}`);
}

export async function fetchInquiryDetail(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}`);
}

export async function createInquiryApi(payload: {
  title: string;
  category: string;
  description: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  department: string;
  assignedTeamId?: string | null;
  assignedTeamName?: string;
  projectId?: string | null;
  dueAt?: string;
  approvalRequired: boolean;
  saveAsDraft: boolean;
}): Promise<{ inquiry: InternalInquiryItem }> {
  return apiRequest<{ inquiry: InternalInquiryItem }>('/internal-inquiries', {
    method: 'POST',
    body: payload,
  });
}

export async function submitDraftInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/submit`, { method: 'POST' });
}

export async function cancelInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/cancel`, { method: 'POST' });
}

export async function assignInquiryApi(
  id: string,
  payload: {
    assignedTeamId?: string | null;
    assignedTeamName?: string;
    assignedUserId?: string | null;
    reason?: string;
  }
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/assign`, {
    method: 'POST',
    body: payload,
  });
}

export async function startInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/start`, { method: 'POST' });
}

export async function addInquiryUpdateApi(
  id: string,
  message: string
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/updates`, {
    method: 'POST',
    body: { message },
  });
}

export async function requestInquiryClarificationApi(
  id: string,
  reason: string
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/request-clarification`, {
    method: 'POST',
    body: { reason },
  });
}

export async function addInquiryInternalNoteApi(
  id: string,
  message: string
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/internal-notes`, {
    method: 'POST',
    body: { message },
  });
}

export async function escalateInquiryApi(
  id: string,
  reason: string
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/escalate`, {
    method: 'POST',
    body: { reason },
  });
}

export async function requestInquiryApprovalApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/request-approval`, {
    method: 'POST',
  });
}

export async function approveInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/approve`, { method: 'POST' });
}

export async function rejectInquiryApi(
  id: string,
  reason: string
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/reject`, {
    method: 'POST',
    body: { reason },
  });
}

export async function forwardInquiryApprovalApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/forward-approval`, {
    method: 'POST',
  });
}

export async function resolveInquiryApi(
  id: string,
  payload: { resolutionSummary: string; rootCauseAction?: string }
): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/resolve`, {
    method: 'POST',
    body: payload,
  });
}

export async function closeInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/close`, { method: 'POST' });
}

export async function reopenInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/reopen`, { method: 'POST' });
}

export async function archiveInquiryApi(id: string): Promise<InquiryDetailResponse> {
  return apiRequest<InquiryDetailResponse>(`/internal-inquiries/${id}/archive`, { method: 'POST' });
}

export async function duplicateInquiryApi(id: string): Promise<{ inquiry: InternalInquiryItem }> {
  return apiRequest<{ inquiry: InternalInquiryItem }>(`/internal-inquiries/${id}/duplicate`, {
    method: 'POST',
  });
}

export async function uploadInquiryAttachmentApi(
  id: string,
  payload: { fileName: string; mimeType: string; fileBase64: string }
) {
  return apiRequest(`/internal-inquiries/${id}/attachments`, {
    method: 'POST',
    body: payload,
  });
}

export function getInquiryAttachmentDownloadUrl(inquiryId: string, attachmentId: string): string {
  const base = getApiBaseUrl().replace(/\/+$/, '');
  return `${base}/internal-inquiries/${inquiryId}/attachments/${attachmentId}/download`;
}

export async function bulkManageInquiriesApi(payload: {
  inquiryIds: string[];
  action: 'CLOSE' | 'ARCHIVE' | 'ASSIGN_TEAM';
  assignedTeamId?: string;
  assignedTeamName?: string;
}): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/internal-inquiries/bulk', {
    method: 'POST',
    body: payload,
  });
}
