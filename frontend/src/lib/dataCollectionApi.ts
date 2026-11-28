import { apiRequest } from './apiClient';

export interface ProspectRecord {
  _id: string;
  prospectCode: string;
  companyName: string;
  contactPerson: {
    name?: string;
    email?: string;
    phone?: string;
    alternatePhone?: string;
    designation?: string;
  };
  website?: string;
  industry?: string;
  location?: string;
  source: string;
  sourceDetails?: {
    formId?: string;
    formName?: string;
    campaignName?: string;
    landingPageUrl?: string;
  };
  serviceRequirement?: string;
  estimatedBudgetRupees?: number;
  status: string;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected' | 'Converted to Lead';
  verificationInfo?: {
    verifiedBy?: string;
    verifiedAt?: string;
    notes?: string;
    decision?: string;
  };
  verificationHistory?: Array<{
    action: string;
    performedBy: string;
    performedAt: string;
    details?: string;
  }>;
  isDuplicate: boolean;
  duplicateStatus: 'None' | 'Possible' | 'Confirmed' | 'Resolved Unique';
  duplicateDetails?: {
    matchedRecordId?: string;
    matchedRecordType?: 'Prospect' | 'Lead' | 'Client';
    matchedField?: 'email' | 'phone' | 'company' | 'website';
    matchedValue?: string;
    reason?: string;
    confidenceScore?: number;
  };
  notes?: Array<{
    noteId: string;
    authorName: string;
    text: string;
    createdAt: string;
  }>;
  assignedOwnerId?: string | null;
  assignedOwnerName?: string;
  convertedLeadId?: string | null;
  createdAt: string;
  updatedAt: string;
  linkedLead?: {
    _id: string;
    leadCode: string;
    companyName: string;
    status: string;
  } | null;
}

export interface CollectionFormField {
  id: string;
  type:
    | 'single_line_text'
    | 'multi_line_text'
    | 'number'
    | 'email'
    | 'phone'
    | 'dropdown'
    | 'checkbox'
    | 'radio'
    | 'date_picker';
  label: string;
  placeholder?: string;
  required: boolean;
  width: '50%' | '100%';
  options?: string[];
  helpText?: string;
  defaultValue?: string;
  mappingField: string;
  displayOrder: number;
}

export interface CollectionFormRecord {
  _id: string;
  formId: string;
  title: string;
  slug: string;
  description?: string;
  purpose: string;
  status: 'Draft' | 'Active' | 'Inactive' | 'Archived';
  fields: CollectionFormField[];
  settings: {
    successMessage: string;
    redirectUrl?: string;
    assignedSourceId?: string;
    sourceName?: string;
    defaultOwnerId?: string | null;
    defaultOwnerName?: string;
    duplicateHandling: 'flag_as_duplicate' | 'reject' | 'update_existing';
    submitButtonText: string;
  };
  submissionsCount: number;
  fieldsCount?: number;
  createdByName?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CaptureSourceRecord {
  _id: string;
  sourceId: string;
  name: string;
  type:
    | 'meta_ads'
    | 'website'
    | 'embedded'
    | 'link'
    | 'qr'
    | 'landing_page'
    | 'linkedin'
    | 'referral'
    | 'campaign'
    | 'manual'
    | 'api';
  description: string;
  status: 'Active' | 'Inactive';
  prospectsCount: number;
  config?: {
    formId?: string;
    landingPageUrl?: string;
    apiKey?: string;
    webhookSecret?: string;
    qrCodeDataUrl?: string;
    embedCode?: string;
    publicUrl?: string;
  };
  createdAt?: string;
}

export interface QueryProspectsResponse {
  prospects: ProspectRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  statusCounts: {
    all: number;
    pending: number;
    verified: number;
    duplicates: number;
    converted: number;
  };
}

// ==========================================
// PROSPECTS API
// ==========================================

export async function fetchProspects(
  params: {
    page?: number;
    limit?: number;
    search?: string;
    statusTab?: string;
    verification?: string;
    source?: string;
    ownerId?: string;
    duplicateStatus?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  } = {},
  signal?: AbortSignal
): Promise<QueryProspectsResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search) query.set('search', params.search);
  if (params.statusTab && params.statusTab !== 'all') query.set('statusTab', params.statusTab);
  if (params.verification && params.verification !== 'All') query.set('verification', params.verification);
  if (params.source && params.source !== 'All') query.set('source', params.source);
  if (params.ownerId && params.ownerId !== 'All') query.set('ownerId', params.ownerId);
  if (params.duplicateStatus && params.duplicateStatus !== 'All') query.set('duplicateStatus', params.duplicateStatus);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  return apiRequest<QueryProspectsResponse>(`/data-collection/prospects${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    signal,
  });
}

export async function fetchProspectById(id: string, signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>(`/data-collection/prospects/${id}`, {
    method: 'GET',
    signal,
  });
}

export async function createProspect(payload: any, signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>('/data-collection/prospects', {
    method: 'POST',
    body: payload,
    signal,
  });
}

export async function updateProspect(id: string, payload: any, signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>(`/data-collection/prospects/${id}`, {
    method: 'PATCH',
    body: payload,
    signal,
  });
}

export async function verifyProspect(id: string, decision: 'Verified' | 'Rejected', notes: string = '', signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>(`/data-collection/prospects/${id}/verify`, {
    method: 'POST',
    body: { decision, notes },
    signal,
  });
}

export async function resolveDuplicate(id: string, action: 'mark_unique' | 'reject', notes: string = '', signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>(`/data-collection/prospects/${id}/resolve-duplicate`, {
    method: 'POST',
    body: { action, notes },
    signal,
  });
}

export async function addProspectNote(id: string, text: string, signal?: AbortSignal): Promise<{ prospect: ProspectRecord }> {
  return apiRequest<{ prospect: ProspectRecord }>(`/data-collection/prospects/${id}/notes`, {
    method: 'POST',
    body: { text },
    signal,
  });
}

export async function convertProspectToLead(id: string, signal?: AbortSignal): Promise<{ prospect: ProspectRecord; lead: any }> {
  return apiRequest<{ prospect: ProspectRecord; lead: any }>(`/data-collection/prospects/${id}/convert`, {
    method: 'POST',
    signal,
  });
}

// ==========================================
// FORMS API
// ==========================================

export async function fetchForms(params: { search?: string; status?: string } = {}, signal?: AbortSignal): Promise<{ forms: CollectionFormRecord[] }> {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status && params.status !== 'All') query.set('status', params.status);

  const qs = query.toString();
  return apiRequest<{ forms: CollectionFormRecord[] }>(`/data-collection/forms${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    signal,
  });
}

export async function fetchFormById(id: string, signal?: AbortSignal): Promise<{ form: CollectionFormRecord }> {
  return apiRequest<{ form: CollectionFormRecord }>(`/data-collection/forms/${id}`, {
    method: 'GET',
    signal,
  });
}

export async function createForm(payload: any, signal?: AbortSignal): Promise<{ form: CollectionFormRecord }> {
  return apiRequest<{ form: CollectionFormRecord }>('/data-collection/forms', {
    method: 'POST',
    body: payload,
    signal,
  });
}

export async function updateForm(id: string, payload: any, signal?: AbortSignal): Promise<{ form: CollectionFormRecord }> {
  return apiRequest<{ form: CollectionFormRecord }>(`/data-collection/forms/${id}`, {
    method: 'PATCH',
    body: payload,
    signal,
  });
}

export async function createCollectionForm(payload: any, signal?: AbortSignal): Promise<CollectionFormRecord> {
  const res = await createForm(payload, signal);
  return res.form;
}

export async function updateCollectionForm(id: string, payload: any, signal?: AbortSignal): Promise<CollectionFormRecord> {
  const res = await updateForm(id, payload, signal);
  return res.form;
}

export async function duplicateForm(id: string, signal?: AbortSignal): Promise<{ form: CollectionFormRecord }> {
  return apiRequest<{ form: CollectionFormRecord }>(`/data-collection/forms/${id}/duplicate`, {
    method: 'POST',
    signal,
  });
}

export async function deleteForm(id: string, signal?: AbortSignal): Promise<void> {
  return apiRequest<void>(`/data-collection/forms/${id}`, {
    method: 'DELETE',
    signal,
  });
}

export interface CsvValidationResult {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  previewRows: Array<{
    rowIndex: number;
    name?: string;
    company?: string;
    email?: string;
    phone?: string;
    data: any;
    isValid: boolean;
    isDuplicate: boolean;
    errors: string[];
  }>;
}

export interface CsvImportExecutionResult {
  importedRows: number;
  duplicateRows: number;
  failedRows: number;
  jobId: string;
}

export async function fetchPublicFormBySlug(slug: string, signal?: AbortSignal): Promise<CollectionFormRecord> {
  const res = await apiRequest<{ form: CollectionFormRecord }>(`/data-collection/public/forms/${slug}`, {
    method: 'GET',
    signal,
  });
  return res.form;
}

export async function submitPublicForm(
  slug: string,
  submissionData: Record<string, any>,
  signal?: AbortSignal
): Promise<{ message: string; prospect: any }> {
  return apiRequest(`/data-collection/public/forms/${slug}/submit`, {
    method: 'POST',
    body: { data: submissionData },
    signal,
  });
}

export async function validateCsvImport(
  params: { fileName?: string; fieldMapping: Record<string, string>; rows: any[] },
  signal?: AbortSignal
): Promise<CsvValidationResult> {
  const res = await apiRequest<any>('/data-collection/import/validate', {
    method: 'POST',
    body: { rows: params.rows, mapping: params.fieldMapping },
    signal,
  });
  return {
    totalRows: res.totalRows ?? params.rows.length,
    validRows: res.validRows ?? 0,
    invalidRows: res.invalidRows ?? 0,
    duplicateRows: res.duplicateRows ?? 0,
    previewRows: (res.previewRows || []).map((p: any) => ({
      rowIndex: p.rowIndex,
      name: p.data?.name || p.data?.['contactPerson.name'] || '',
      company: p.data?.companyName || '',
      email: p.data?.email || p.data?.['contactPerson.email'] || '',
      phone: p.data?.phone || p.data?.['contactPerson.phone'] || '',
      data: p.data,
      isValid: p.isValid,
      isDuplicate: p.isDuplicate,
      errors: p.errors || []
    }))
  };
}

export async function executeCsvImport(
  params: { fileName: string; fieldMapping: Record<string, string>; rows: any[]; skipDuplicates?: boolean },
  signal?: AbortSignal
): Promise<CsvImportExecutionResult> {
  const res = await apiRequest<any>('/data-collection/import/execute', {
    method: 'POST',
    body: { filename: params.fileName, rows: params.rows, mapping: params.fieldMapping },
    signal,
  });
  return {
    importedRows: res.importedCount ?? res.importedRows ?? 0,
    duplicateRows: res.skippedCount ?? res.duplicateRows ?? 0,
    failedRows: res.failedCount ?? res.failedRows ?? 0,
    jobId: res.jobId || ''
  };
}

// ==========================================
// CAPTURE SOURCES API
// ==========================================

export async function fetchCaptureSources(signal?: AbortSignal): Promise<{ sources: CaptureSourceRecord[] }> {
  return apiRequest<{ sources: CaptureSourceRecord[] }>('/data-collection/sources', {
    method: 'GET',
    signal,
  });
}

export async function toggleCaptureSource(id: string, signal?: AbortSignal): Promise<{ source: CaptureSourceRecord }> {
  return apiRequest<{ source: CaptureSourceRecord }>(`/data-collection/sources/${id}/toggle`, {
    method: 'PATCH',
    signal,
  });
}

export async function createCaptureSource(payload: any, signal?: AbortSignal): Promise<{ source: CaptureSourceRecord }> {
  return apiRequest<{ source: CaptureSourceRecord }>('/data-collection/sources', {
    method: 'POST',
    body: payload,
    signal,
  });
}

// ==========================================
// ASSIGNEE DIRECTORY API
// ==========================================

export interface AssigneeOption {
  _id: string;
  employeeCode: string;
  fullName: string;
  designation?: string;
  department?: string;
  workEmail?: string;
  workPhone?: string;
  avatarUrl?: string;
}

export async function fetchAssignees(
  search?: string,
  signal?: AbortSignal
): Promise<{ assignees: AssigneeOption[] }> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  return apiRequest<{ assignees: AssigneeOption[] }>(`/data-collection/assignees${query}`, {
    method: 'GET',
    signal,
  });
}

// ==========================================
// META (FACEBOOK / INSTAGRAM) INTEGRATION API
// ==========================================

export interface MetaIntegrationStatus {
  configured: boolean;
  hasAccessToken: boolean;
  hasVerifyToken: boolean;
  verifyToken: string;
  webhookUrl: string;
  totalMetaLeads: number;
  recentLeads: Array<{
    prospectCode: string;
    name: string;
    company: string;
    phone?: string;
    createdAt: string;
  }>;
}

export async function fetchMetaIntegrationStatus(
  signal?: AbortSignal
): Promise<MetaIntegrationStatus> {
  const res = await apiRequest<{ data: MetaIntegrationStatus }>('/data-collection/webhooks/meta/status', {
    method: 'GET',
    signal,
  });
  return res.data;
}

export async function simulateMetaLead(
  payload?: {
    full_name?: string;
    phone_number?: string;
    email?: string;
    company_name?: string;
    city?: string;
    service?: string;
    campaign_name?: string;
  },
  signal?: AbortSignal
): Promise<{ success: boolean; prospect: ProspectRecord; isDuplicate: boolean; prospectCode: string }> {
  const res = await apiRequest<{ data: { success: boolean; prospect: ProspectRecord; isDuplicate: boolean; prospectCode: string } }>(
    '/data-collection/webhooks/meta/simulate',
    {
      method: 'POST',
      body: payload || {},
      signal,
    }
  );
  return res.data;
}
