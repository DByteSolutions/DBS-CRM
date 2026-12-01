import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest } from './apiClient';

export interface LeadContactPerson {
  name: string;
  email?: string;
  phone?: string;
  designation?: string;
  alternatePhone?: string;
}

export interface LeadScores {
  lifetimeScore: number;
  engagementScore: number;
  qualityScore: number;
  intentScore: number;
  fitScore: number;
  activityScore: number;
  classification: 'Hot' | 'Warm' | 'Cold';
  qualityLevel: 'Hot' | 'High' | 'Medium' | 'Low';
  lastCalculatedAt?: string;
}

export interface LeadScoreBreakdown {
  intentPercent: number;
  engagementPercent: number;
  fitPercent: number;
  activityPercent: number;
  activitiesContribution?: Array<{
    activityType: string;
    points: number;
    timestamp: string;
  }>;
  qualityCriteriaBreakdown?: Array<{
    criterion: string;
    weight: number;
    score: number;
    weightedScore: number;
  }>;
}

export interface LeadPipeline {
  stage: string;
  probability: number;
  expectedValuePaise: number;
  expectedCloseDate?: string;
}

export interface LeadFollowUp {
  scheduledAt?: string | null;
  note?: string;
  isCompleted: boolean;
  completedAt?: string | null;
}

export interface LeadTask {
  taskId: string;
  title: string;
  dueDate: string;
  status: 'Open' | 'In Progress' | 'Completed' | 'Cancelled';
  priority?: 'Urgent' | 'High' | 'Medium' | 'Low' | string;
  assignedEmployeeId?: string | null;
  assignedEmployeeName?: string;
  createdAt: string;
}

export interface LeadNote {
  noteId: string;
  authorEmployeeId?: string | null;
  authorName: string;
  authorAvatarUrl?: string;
  text: string;
  createdAt: string;
}

export interface LeadAttachment {
  attachmentId: string;
  name: string;
  fileType: 'pdf' | 'pptx' | 'xlsx' | 'docx' | 'image' | 'other';
  sizeBytes: number;
  url: string;
  uploadedAt: string;
}

export interface LeadRelatedPerson {
  employeeId?: string | null;
  name: string;
  designation: string;
  avatarUrl?: string;
  roleTag: 'Owner' | 'Team';
}

export interface LeadActivity {
  _id?: string;
  activityType: string;
  outcome?: string;
  summary: string;
  detailedNotes?: string;
  authorName: string;
  newStatus?: string;
  scoreImpact?: number;
  createdAt: string;
}

export interface LeadRecord {
  _id: string;
  id?: string;
  leadCode: string;
  companyName: string;
  contactPerson: LeadContactPerson;
  website?: string;
  location?: string;
  serviceInterest?: string;
  source: string;
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  status: 'New' | 'Contacted' | 'Interested' | 'Follow-up' | 'Negotiation' | 'Won' | 'Lost';
  assignedTo?: {
    _id: string;
    fullName: string;
    workEmail: string;
    designation?: string;
    avatarUrl?: string;
  } | null;
  budget?: {
    minPaise?: number;
    maxPaise?: number;
    currency: string;
  };
  teamSize?: string;
  requirements?: string[];
  scores: LeadScores;
  scoreBreakdown: LeadScoreBreakdown;
  pipeline?: LeadPipeline;
  nextFollowUp?: LeadFollowUp;
  openTasks: LeadTask[];
  notes: LeadNote[];
  attachments: LeadAttachment[];
  relatedPeople: LeadRelatedPerson[];
  activities?: LeadActivity[];
  convertedDealId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeadKpisResponse {
  totalLeads: number;
  newToday: number;
  followUpsDue: number;
  hotLeads: number;
  wonThisMonth: number;
  overdue: number;
  stageCounts: {
    new: number;
    followUp: number;
    negotiation: number;
    won: number;
    lost: number;
    overdue: number;
  };
}

export interface FetchLeadsParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  stageChip?: string;
  kpiMetric?: string;
  quality?: string;
  ownerId?: string;
  source?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface LeadsListResponse {
  items: LeadRecord[];
  pagination: PaginationMeta;
}

export async function fetchLeads(params: FetchLeadsParams = {}, signal?: AbortSignal): Promise<LeadsListResponse> {
  const query = new URLSearchParams();
  if (params.page) query.set('page', String(params.page));
  if (params.limit) query.set('limit', String(params.limit));
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.status && params.status !== 'All') query.set('status', params.status);
  if (params.stageChip && params.stageChip !== 'all') query.set('stageChip', params.stageChip);
  if (params.kpiMetric && params.kpiMetric !== 'all') query.set('kpiMetric', params.kpiMetric);
  if (params.quality && params.quality !== 'All') query.set('quality', params.quality);
  if (params.ownerId && params.ownerId !== 'All') query.set('ownerId', params.ownerId);
  if (params.source && params.source !== 'All') query.set('source', params.source);
  if (params.sortBy) query.set('sortBy', params.sortBy);
  if (params.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  const endpoint = qs ? `/leads?${qs}` : '/leads';

  const configured = typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined;
  const baseUrl = (configured && configured.trim()) || 'http://localhost:5001/api/v1';
  const url = `${baseUrl.replace(/\/+$/, '')}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const response = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json', 'X-DBS-Client': 'CRM' },
    signal,
  });

  const json = await response.json();
  if (!response.ok || !json.success) {
    throw new Error(json?.message || `Failed to fetch leads (${response.status})`);
  }

  // Handle sendPaginated (data = items, meta.pagination = pagination) and fallback
  const items = Array.isArray(json.data) ? json.data : (json.data?.items || []);
  const pagination = json.meta?.pagination || json.data?.pagination || {
    page: params.page || 1,
    limit: params.limit || 10,
    totalCount: items.length,
    totalPages: Math.max(1, Math.ceil(items.length / (params.limit || 10))),
  };

  return { items, pagination };
}

export async function fetchLeadKpis(signal?: AbortSignal): Promise<LeadKpisResponse> {
  return apiRequest<LeadKpisResponse>('/leads/kpis', { method: 'GET', signal });
}

export async function fetchLeadById(id: string, signal?: AbortSignal): Promise<{ lead: LeadRecord; activities: LeadActivity[] }> {
  return apiRequest<{ lead: LeadRecord; activities: LeadActivity[] }>(`/leads/${id}`, { method: 'GET', signal });
}

export async function createLead(payload: Partial<LeadRecord>, signal?: AbortSignal): Promise<{ lead: LeadRecord }> {
  return apiRequest<{ lead: LeadRecord }>('/leads', {
    method: 'POST',
    body: payload,
    signal,
  });
}

export async function updateLead(id: string, payload: Partial<LeadRecord>, signal?: AbortSignal): Promise<{ lead: LeadRecord }> {
  return apiRequest<{ lead: LeadRecord }>(`/leads/${id}`, {
    method: 'PATCH',
    body: payload,
    signal,
  });
}

export async function updateLeadStage(id: string, stage: string, signal?: AbortSignal): Promise<{ lead: LeadRecord }> {
  return apiRequest<{ lead: LeadRecord }>(`/leads/${id}/stage`, {
    method: 'PATCH',
    body: { stage },
    signal,
  });
}

export async function assignLead(id: string, assignedEmployeeId: string, signal?: AbortSignal): Promise<{ lead: LeadRecord }> {
  return apiRequest<{ lead: LeadRecord }>(`/leads/${id}/assign`, {
    method: 'PATCH',
    body: { assignedEmployeeId },
    signal,
  });
}

export async function logLeadActivity(
  id: string,
  payload: {
    activityType?: string;
    type?: string;
    channel?: string;
    direction?: string;
    outcome?: string;
    notes?: string;
    detailedNotes?: string;
    summary?: string;
  },
  signal?: AbortSignal
): Promise<{ lead: LeadRecord; activity: LeadActivity }> {
  const activityType = payload.activityType || payload.type || 'Call completed';
  const summary = payload.summary || payload.notes || activityType;
  const detailedNotes = payload.detailedNotes || payload.notes || summary;

  return apiRequest<{ lead: LeadRecord; activity: LeadActivity }>(`/leads/${id}/activities`, {
    method: 'POST',
    body: {
      ...payload,
      activityType,
      type: activityType,
      summary,
      detailedNotes,
      notes: detailedNotes,
    },
    signal,
  });
}

export async function addLeadNote(id: string, text: string, signal?: AbortSignal): Promise<{ lead: LeadRecord; note: LeadNote }> {
  return apiRequest<{ lead: LeadRecord; note: LeadNote }>(`/leads/${id}/notes`, {
    method: 'POST',
    body: { text },
    signal,
  });
}

export async function createLeadTask(
  id: string,
  payload: {
    title: string;
    dueDate: string;
    assignedEmployeeId?: string;
    status?: 'Open' | 'In Progress' | 'Completed' | 'Cancelled';
  },
  signal?: AbortSignal
): Promise<{ lead: LeadRecord; task: LeadTask }> {
  return apiRequest<{ lead: LeadRecord; task: LeadTask }>(`/leads/${id}/tasks`, {
    method: 'POST',
    body: payload,
    signal,
  });
}

export async function updateLeadTask(
  id: string,
  taskId: string,
  updates: Partial<LeadTask>,
  signal?: AbortSignal
): Promise<{ lead: LeadRecord; task: LeadTask }> {
  return apiRequest<{ lead: LeadRecord; task: LeadTask }>(`/leads/${id}/tasks/${taskId}`, {
    method: 'PATCH',
    body: updates,
    signal,
  });
}

export async function updateLeadFollowUp(
  id: string,
  payload: {
    scheduledAt?: string | null;
    note?: string;
    isCompleted?: boolean;
  },
  signal?: AbortSignal
): Promise<{ lead: LeadRecord; followUp: LeadFollowUp }> {
  return apiRequest<{ lead: LeadRecord; followUp: LeadFollowUp }>(`/leads/${id}/follow-up`, {
    method: 'PATCH',
    body: payload,
    signal,
  });
}

export async function convertLeadToDeal(
  id: string,
  payload: {
    dealTitle: string;
    dealValuePaise: number;
    closingDate: string;
    pipelineStage?: string;
  },
  signal?: AbortSignal
): Promise<{ lead: LeadRecord; deal: unknown }> {
  return apiRequest<{ lead: LeadRecord; deal: unknown }>(`/leads/${id}/convert`, {
    method: 'POST',
    body: payload,
    signal,
  });
}

export function getExportLeadsUrl(params: FetchLeadsParams = {}): string {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.status && params.status !== 'All') query.set('status', params.status);
  if (params.stageChip && params.stageChip !== 'all') query.set('stageChip', params.stageChip);
  if (params.kpiMetric && params.kpiMetric !== 'all') query.set('kpiMetric', params.kpiMetric);
  if (params.quality && params.quality !== 'All') query.set('quality', params.quality);
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api/v1';
  return `${base}/leads/export?${query.toString()}`;
}

export async function bulkUpdateLeadStage(
  leadIds: string[],
  stage: string,
  signal?: AbortSignal
): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/leads/bulk/stage', {
    method: 'PATCH',
    body: { leadIds, stage },
    signal,
  });
}

export async function bulkAssignLeads(
  leadIds: string[],
  employeeId: string,
  signal?: AbortSignal
): Promise<{ updatedCount: number }> {
  return apiRequest<{ updatedCount: number }>('/leads/bulk/assign', {
    method: 'PATCH',
    body: { leadIds, employeeId },
    signal,
  });
}

export async function bulkImportLeads(
  leads: any[],
  signal?: AbortSignal
): Promise<{ importedCount: number }> {
  return apiRequest<{ importedCount: number }>('/leads/bulk/import', {
    method: 'POST',
    body: { leads },
    signal,
  });
}

export async function recalculateAllLeadScores(signal?: AbortSignal): Promise<{ recalculatedCount: number }> {
  return apiRequest<{ recalculatedCount: number }>('/leads/scoring/recalculate', {
    method: 'POST',
    signal,
  });
}

export async function fetchScoringConfig(signal?: AbortSignal): Promise<any> {
  return apiRequest<any>('/leads/scoring/config', {
    method: 'GET',
    signal,
  });
}

export async function updateScoringConfig(payload: any, signal?: AbortSignal): Promise<any> {
  return apiRequest<any>('/leads/scoring/config', {
    method: 'PUT',
    body: payload,
    signal,
  });
}

export async function fetchEmployeesList(signal?: AbortSignal): Promise<Array<{ _id: string; fullName: string; workEmail?: string; designation?: string }>> {
  try {
    const res = await apiRequest<any>('/employees?limit=100', {
      method: 'GET',
      signal,
    });
    const list = Array.isArray(res) ? res : res?.items || res?.data || [];
    return list.map((e: any) => ({ ...e, _id: e._id ?? e.id }));
  } catch {
    return [];
  }
}
