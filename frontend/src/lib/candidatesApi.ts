import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, getApiBaseUrl } from './apiClient';

export const CANDIDATE_STAGES = [
  'New',
  'Screening',
  'Shortlisted',
  'Interview',
  'Offered',
  'Hired',
  'Rejected',
  'Archived',
] as const;

export const CANDIDATE_SOURCES = [
  'Company Website',
  'LinkedIn',
  'Naukri',
  'Indeed',
  'Employee Referral',
  'Recruitment Agency',
  'Direct Application',
  'Email',
  'Job Fair',
  'Other',
] as const;

export type CandidateStage = (typeof CANDIDATE_STAGES)[number];

export type CandidateSource = (typeof CANDIDATE_SOURCES)[number];

export interface CandidateListItem {
  id: string;
  candidateCode: string;
  fullName: string;
  email: string;
  phone: string;
  targetRole: string;
  source: CandidateSource;
  stage: CandidateStage;
  skills: string[];
  experienceYears: number;
  expectedCtcPaise: number | null;
  noticePeriod: string;
  location: string;
  availability: 'Available' | 'Notice Period' | 'Not Available';
  currentCompany: string;
  tags: string[];
  hasResume: boolean;
  primaryResume: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CandidatesOverviewResponse {
  kpis: {
    totalCandidates: number;
    newThisMonth: number;
    shortlisted: number;
    inReview: number;
    available: number;
  };
  stageBreakdown: Array<{ stage: string; count: number; percentage: number }>;
  sourceBreakdown: Array<{ source: string; count: number }>;
}

export interface TalentPoolItem {
  id: string;
  name: string;
  description: string;
  roleFocus: string;
  skills: string[];
  visibility: 'Private' | 'Team' | 'Organization';
  candidateIds: string[];
  candidateCount: number;
  createdAt: string;
}

export interface ResumeImportBatchItem {
  _id: string;
  batchCode: string;
  importedByName: string;
  totalFiles: number;
  importedCount: number;
  duplicateCount: number;
  reviewCount: number;
  failedCount: number;
  status: 'Completed' | 'Partial' | 'Failed';
  createdAt: string;
  items: Array<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    status: 'Imported' | 'Duplicate' | 'Requires Review' | 'Failed';
    candidateId?: string | null;
    message?: string;
  }>;
}

export interface CandidateSavedViewItem {
  id: string;
  name: string;
  visibility: 'Private' | 'Shared';
  filters: Record<string, unknown>;
  isOwner: boolean;
}

export interface CandidateActivityItem {
  id: string;
  candidateId: string;
  candidateName: string;
  candidateCode: string;
  activityType: string;
  summary: string;
  createdAt: string;
}

export async function fetchCandidatesOverview(): Promise<CandidatesOverviewResponse> {
  return apiRequest<CandidatesOverviewResponse>('/candidates/overview', { method: 'GET' });
}

export async function fetchCandidates(params?: {
  search?: string;
  minExp?: number;
  maxExp?: number;
  skills?: string;
  skillsMode?: 'ANY' | 'ALL';
  source?: string;
  stage?: string;
  location?: string;
  availability?: string;
  poolId?: string;
  hasResume?: 'true' | 'false';
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}): Promise<{ items: CandidateListItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.minExp !== undefined) qs.set('minExp', String(params.minExp));
  if (params?.maxExp !== undefined) qs.set('maxExp', String(params.maxExp));
  if (params?.skills) qs.set('skills', params.skills);
  if (params?.skillsMode) qs.set('skillsMode', params.skillsMode);
  if (params?.source) qs.set('source', params.source);
  if (params?.stage) qs.set('stage', params.stage);
  if (params?.location) qs.set('location', params.location);
  if (params?.availability) qs.set('availability', params.availability);
  if (params?.poolId) qs.set('poolId', params.poolId);
  if (params?.hasResume) qs.set('hasResume', params.hasResume);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.sortDirection) qs.set('sortDirection', params.sortDirection);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const query = qs.toString();

  const res = await fetch(`${getApiBaseUrl()}/candidates${query ? `?${query}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load candidates.');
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

export async function createCandidateRecord(payload: Record<string, unknown>) {
  return apiRequest<{ candidate: CandidateListItem }>('/candidates', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchCandidateDetail(id: string) {
  return apiRequest<{
    candidate: CandidateListItem & {
      education?: string;
      linkedinUrl?: string;
      portfolioUrl?: string;
      recruiterNotes?: string;
      consentRecorded?: boolean;
      consentBasis?: string;
    };
    documents: Array<{
      id: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      isPrimaryResume: boolean;
      createdAt: string;
    }>;
    activities: Array<{
      id: string;
      activityType: string;
      summary: string;
      createdAt: string;
    }>;
    talentPools: Array<{ id: string; name: string; roleFocus: string }>;
  }>(`/candidates/${id}`, { method: 'GET' });
}

export async function updateCandidateStageApi(
  id: string,
  stage: CandidateStage,
  summary?: string
) {
  return apiRequest<{ candidate: unknown }>(`/candidates/${id}/stage`, {
    method: 'PATCH',
    body: { stage, summary },
  });
}

export async function addCandidateNoteApi(id: string, summary: string) {
  return apiRequest<{ activity: unknown }>(`/candidates/${id}/notes`, {
    method: 'POST',
    body: { summary },
  });
}

export async function uploadCandidateResumeApi(
  id: string,
  payload: { fileName: string; mimeType: string; contentBase64: string }
) {
  return apiRequest<{ document: unknown }>(`/candidates/${id}/resumes`, {
    method: 'POST',
    body: payload,
  });
}

export function getCandidateResumeDownloadUrl(candidateId: string, resumeId: string): string {
  return `${getApiBaseUrl()}/candidates/${candidateId}/resumes/${resumeId}`;
}

export async function bulkImportResumesApi(
  files: Array<{
    fileName: string;
    mimeType: string;
    contentBase64: string;
    fullName?: string;
    email?: string;
    phone?: string;
    targetRole?: string;
    source?: CandidateSource;
  }>
) {
  return apiRequest<{ batch: ResumeImportBatchItem }>('/candidates/imports', {
    method: 'POST',
    body: { files },
  });
}

export async function fetchImportBatches(): Promise<{ batches: ResumeImportBatchItem[] }> {
  return apiRequest<{ batches: ResumeImportBatchItem[] }>('/candidates/imports', { method: 'GET' });
}

export async function fetchRecentCandidateActivity(): Promise<{
  activities: CandidateActivityItem[];
}> {
  return apiRequest<{ activities: CandidateActivityItem[] }>('/candidates/activity', {
    method: 'GET',
  });
}

export async function bulkCandidatesActionApi(payload: {
  candidateIds: string[];
  action: 'stage' | 'pool' | 'archive';
  stage?: CandidateStage;
  talentPoolId?: string;
}) {
  return apiRequest<{ updated: number }>('/candidates/bulk', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchTalentPools(): Promise<{ pools: TalentPoolItem[] }> {
  return apiRequest<{ pools: TalentPoolItem[] }>('/candidates/talent-pools', { method: 'GET' });
}

export async function createTalentPoolApi(payload: {
  name: string;
  description?: string;
  roleFocus?: string;
  skills?: string[];
  visibility?: 'Private' | 'Team' | 'Organization';
}) {
  return apiRequest<{ pool: TalentPoolItem }>('/candidates/talent-pools', {
    method: 'POST',
    body: payload,
  });
}

export async function addCandidateToPoolApi(poolId: string, candidateId: string) {
  return apiRequest<{ ok: boolean }>(`/candidates/talent-pools/${poolId}/members`, {
    method: 'POST',
    body: { candidateId },
  });
}

export async function removeCandidateFromPoolApi(poolId: string, candidateId: string) {
  return apiRequest<{ ok: boolean }>(
    `/candidates/talent-pools/${poolId}/members/${candidateId}`,
    { method: 'DELETE' }
  );
}

export async function fetchCandidateSavedViews(): Promise<{ views: CandidateSavedViewItem[] }> {
  return apiRequest<{ views: CandidateSavedViewItem[] }>('/candidates/saved-views', {
    method: 'GET',
  });
}

export async function createCandidateSavedViewApi(payload: {
  name: string;
  visibility?: 'Private' | 'Shared';
  filters: Record<string, unknown>;
}) {
  return apiRequest<{ view: CandidateSavedViewItem }>('/candidates/saved-views', {
    method: 'POST',
    body: payload,
  });
}

export async function deleteCandidateSavedViewApi(viewId: string) {
  return apiRequest<{ ok: boolean }>(`/candidates/saved-views/${viewId}`, {
    method: 'DELETE',
  });
}
