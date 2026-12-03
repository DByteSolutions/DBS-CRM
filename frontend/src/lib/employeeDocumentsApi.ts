import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, getApiBaseUrl } from './apiClient';

export type DocumentVerificationStatus =
  | 'Not Provided'
  | 'Pending Review'
  | 'Verified'
  | 'Rejected'
  | 'Expired';

export interface EmployeeDocumentItem {
  id: string;
  documentCode: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  designation: string;
  category: string;
  title: string;
  description: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  verificationStatus: DocumentVerificationStatus;
  confidentialityLevel: 'Confidential' | 'Strictly Restricted';
  issueDate: string | null;
  expiryDate: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  versionNumber: number;
  replacesDocumentId: string | null;
  replacementRequested: boolean;
  replacementRequestedReason: string;
  reviewedByName: string | null;
  reviewedAt: string | null;
  reviewNotes: string;
  verificationHistory: Array<{
    previousStatus: string;
    newStatus: string;
    actorName: string;
    reason: string;
    notes: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentsSummaryResponse {
  kpis: {
    totalDocuments: number;
    verified: number;
    pendingReview: number;
    expiringSoon: number;
    rejected: number;
  };
  expiryWarningDays: number;
  canReview: boolean;
  scanningNotice: string;
  verificationQueue: Array<{
    id: string;
    documentCode: string;
    title: string;
    fileName: string;
    category: string;
    mimeType: string;
    verificationStatus: string;
    employeeId: string;
    employeeName: string;
    employeeCode: string;
    createdAt: string;
  }>;
}

export interface DocumentTypeItem {
  id: string;
  name: string;
  description: string;
  requiredForEnrollment: boolean;
  expiryRequired: boolean;
  verificationRequired: boolean;
  allowedFileTypes: string[];
  maxFileSizeMb: number;
  retentionClassification: 'Standard HR' | 'Statutory' | 'Permanent';
  isActive: boolean;
  isSystemDefault: boolean;
  documentCount: number;
}

export interface DocumentActivityItem {
  id: string;
  documentId: string | null;
  documentCode: string;
  documentTitle: string;
  employeeId: string | null;
  employeeName: string;
  employeeCode: string;
  actionType: string;
  actorName: string;
  previousStatus: string;
  newStatus: string;
  reason: string;
  details: string;
  createdAt: string;
}

export interface CanonicalEmployeeOption {
  id: string;
  employeeCode: string;
  fullName: string;
  department: string;
  designation: string;
}

export async function fetchDocumentsSummary(): Promise<DocumentsSummaryResponse> {
  return apiRequest<DocumentsSummaryResponse>('/employee-documents/summary', { method: 'GET' });
}

export async function fetchEmployeeDocuments(params?: {
  search?: string;
  employeeId?: string;
  category?: string;
  verificationStatus?: string;
  expiryState?: string;
  department?: string;
  confidentialityLevel?: string;
  uploadedFrom?: string;
  uploadedTo?: string;
  expiryFrom?: string;
  expiryTo?: string;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}): Promise<{ items: EmployeeDocumentItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.employeeId) qs.set('employeeId', params.employeeId);
  if (params?.category) qs.set('category', params.category);
  if (params?.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
  if (params?.expiryState) qs.set('expiryState', params.expiryState);
  if (params?.department) qs.set('department', params.department);
  if (params?.confidentialityLevel) qs.set('confidentialityLevel', params.confidentialityLevel);
  if (params?.uploadedFrom) qs.set('uploadedFrom', params.uploadedFrom);
  if (params?.uploadedTo) qs.set('uploadedTo', params.uploadedTo);
  if (params?.expiryFrom) qs.set('expiryFrom', params.expiryFrom);
  if (params?.expiryTo) qs.set('expiryTo', params.expiryTo);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.sortDirection) qs.set('sortDirection', params.sortDirection);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));

  const query = qs.toString();
  const res = await fetch(`${getApiBaseUrl()}/employee-documents${query ? `?${query}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load employee documents.');
  }
  return {
    items: payload?.data?.items ?? payload?.data ?? [],
    pagination: payload?.meta?.pagination ?? {
      page: 1,
      limit: 10,
      totalCount: 0,
      totalPages: 1,
    },
  };
}

export async function fetchEmployeeDocumentDetail(id: string) {
  return apiRequest<{
    document: EmployeeDocumentItem;
    versions: Array<{
      id: string;
      title: string;
      fileName: string;
      versionNumber: number;
      verificationStatus: string;
      createdAt: string;
    }>;
  }>(`/employee-documents/${id}`, { method: 'GET' });
}

export async function uploadEmployeeDocumentApi(payload: {
  employeeId: string;
  category: string;
  title?: string;
  description?: string;
  confidentialityLevel?: 'Confidential' | 'Strictly Restricted';
  issueDate?: string;
  expiryDate?: string;
  replacesDocumentId?: string;
  fileName: string;
  mimeType: string;
  contentBase64: string;
}) {
  return apiRequest<{ document: EmployeeDocumentItem }>('/employee-documents', {
    method: 'POST',
    body: payload,
  });
}

export async function verifyEmployeeDocumentApi(
  id: string,
  payload?: { notes?: string; expectedVersion?: number }
) {
  return apiRequest<{ document: EmployeeDocumentItem }>(`/employee-documents/${id}/verify`, {
    method: 'POST',
    body: payload || {},
  });
}

export async function rejectEmployeeDocumentApi(
  id: string,
  payload: { reason: string; expectedVersion?: number }
) {
  return apiRequest<{ document: EmployeeDocumentItem }>(`/employee-documents/${id}/reject`, {
    method: 'POST',
    body: payload,
  });
}

export async function requestReplacementApi(id: string, reason: string) {
  return apiRequest<{ document: EmployeeDocumentItem }>(
    `/employee-documents/${id}/request-replacement`,
    {
      method: 'POST',
      body: { reason },
    }
  );
}

export async function replaceEmployeeDocumentApi(
  id: string,
  payload: {
    fileName: string;
    mimeType: string;
    contentBase64: string;
    issueDate?: string;
    expiryDate?: string;
    notes?: string;
  }
) {
  return apiRequest<{ document: EmployeeDocumentItem }>(`/employee-documents/${id}/replace`, {
    method: 'POST',
    body: payload,
  });
}

export async function updateDocumentExpiryApi(
  id: string,
  expiryDate: string | null,
  notes?: string
) {
  return apiRequest<{ document: EmployeeDocumentItem }>(`/employee-documents/${id}/expiry`, {
    method: 'PATCH',
    body: { expiryDate, notes },
  });
}

export async function changeDocumentCategoryApi(id: string, category: string) {
  return apiRequest<{ document: EmployeeDocumentItem }>(`/employee-documents/${id}/category`, {
    method: 'PATCH',
    body: { category },
  });
}

export async function archiveEmployeeDocumentApi(id: string) {
  return apiRequest<{ archived: boolean }>(`/employee-documents/${id}`, {
    method: 'DELETE',
  });
}

export async function bulkDocumentsActionApi(payload: {
  documentIds: string[];
  action: 'verify' | 'change_category' | 'archive';
  category?: string;
  notes?: string;
}) {
  return apiRequest<{
    succeeded: number;
    failed: number;
    results: Array<{ id: string; ok: boolean; message: string }>;
  }>('/employee-documents/bulk', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchDocumentTypes(): Promise<{ types: DocumentTypeItem[] }> {
  return apiRequest<{ types: DocumentTypeItem[] }>('/employee-documents/types', { method: 'GET' });
}

export async function createDocumentTypeApi(payload: {
  name: string;
  description?: string;
  requiredForEnrollment?: boolean;
  expiryRequired?: boolean;
  verificationRequired?: boolean;
  allowedFileTypes?: string[];
  maxFileSizeMb?: number;
  retentionClassification?: 'Standard HR' | 'Statutory' | 'Permanent';
}) {
  return apiRequest<{ type: DocumentTypeItem }>('/employee-documents/types', {
    method: 'POST',
    body: payload,
  });
}

export async function updateDocumentTypeApi(
  typeId: string,
  payload: Partial<{
    name: string;
    description: string;
    requiredForEnrollment: boolean;
    expiryRequired: boolean;
    verificationRequired: boolean;
    isActive: boolean;
    maxFileSizeMb: number;
    retentionClassification: 'Standard HR' | 'Statutory' | 'Permanent';
  }>
) {
  return apiRequest<{ type: DocumentTypeItem }>(`/employee-documents/types/${typeId}`, {
    method: 'PATCH',
    body: payload,
  });
}

export async function fetchDocumentActivities(params?: {
  actionType?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: DocumentActivityItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.actionType) qs.set('actionType', params.actionType);
  if (params?.fromDate) qs.set('fromDate', params.fromDate);
  if (params?.toDate) qs.set('toDate', params.toDate);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const res = await fetch(`${getApiBaseUrl()}/employee-documents/activity${query ? `?${query}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load document activity.');
  }
  return {
    items: payload?.data?.items ?? payload?.data ?? [],
    pagination: payload?.meta?.pagination ?? {
      page: 1,
      limit: 20,
      totalCount: 0,
      totalPages: 1,
    },
  };
}

export function getDocumentFileUrl(documentId: string, mode: 'download' | 'preview' = 'download'): string {
  return `${getApiBaseUrl()}/employee-documents/${documentId}/download?mode=${mode}`;
}

export function getDocumentExportCsvUrl(): string {
  return `${getApiBaseUrl()}/employee-documents/export`;
}

export async function fetchCanonicalEmployeeOptions(): Promise<CanonicalEmployeeOption[]> {
  const res = await apiRequest<{ employees?: any[]; items?: any[] }>('/employees?limit=100', {
    method: 'GET',
  });
  const raw = res.employees || res.items || [];
  return raw.map((e: any) => ({
    id: String(e.id || e._id),
    employeeCode: e.employeeCode || '',
    fullName: e.fullName || '',
    department: e.department || '',
    designation: e.designation || '',
  }));
}
