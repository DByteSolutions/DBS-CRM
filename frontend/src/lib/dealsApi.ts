import { apiRequest } from './apiClient';

export interface DealRecord {
  _id: string;
  dealCode: string;
  title: string;
  companyName: string;
  contactPerson?: {
    name?: string;
    email?: string;
    phone?: string;
    designation?: string;
  };
  serviceType: string;
  pipeline: string;
  leadId?: string | null;
  clientId?: string | null;
  ownerId: string;
  ownerName: string;
  stage: string;
  status: 'Open' | 'Won' | 'Lost';
  priority: 'Urgent' | 'High' | 'Medium' | 'Low';
  currency: 'INR';
  expectedValuePaise: number;
  dealValueRupees: number;
  probability: number;
  weightedValueRupees: number;
  expectedCloseDate?: string;
  actualCloseDate?: string | null;
  wonAt?: string | null;
  lostReason?: string;
  source?: string;
  description?: string;
  requirements?: string;
  tasks?: Array<{
    taskId: string;
    title: string;
    dueDate?: string;
    priority: 'Urgent' | 'High' | 'Medium' | 'Low';
    status: 'Pending' | 'Completed';
    assignedToName?: string;
    completedAt?: string | null;
  }>;
  notes?: Array<{
    noteId: string;
    authorName: string;
    text: string;
    createdAt: string;
  }>;
  documents?: Array<{
    docId: string;
    name: string;
    fileUrl: string;
    fileType?: string;
    fileSizeBytes?: number;
    uploadedByName: string;
    uploadedAt: string;
  }>;
  stageHistory?: Array<{
    fromStage: string;
    toStage: string;
    changedByName: string;
    changedAt: string;
    notes?: string;
  }>;
  activities?: Array<{
    _id: string;
    activityType: string;
    action: string;
    notes?: string;
    createdAt: string;
  }>;
  linkedClient?: {
    _id: string;
    clientCode: string;
    companyName: string;
    status?: string;
    accountOwnerName?: string;
    location?: string;
    contacts?: Array<{ fullName: string; email?: string; phone?: string; isPrimary?: boolean }>;
  } | null;
  linkedProject?: {
    _id: string;
    projectCode: string;
    title: string;
    status?: string;
    clientName?: string;
  } | null;
  handoffPrefill?: {
    companyName?: string;
    contactName?: string;
    email?: string;
    phone?: string;
    alternatePhone?: string;
    website?: string;
    industry?: string;
    location?: string;
    leadSource?: string;
    accountOwnerName?: string;
    linkedOpportunityId?: string;
    leadId?: string | null;
    leadCode?: string | null;
  };
  sourceLead?: {
    _id: string;
    leadCode?: string;
    companyName?: string;
    source?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DealKpis {
  totalOpportunities: number;
  openOpportunities: number;
  wonOpportunities: number;
  lostOpportunities: number;
  pipelineValueRupees: number;
  weightedForecastRupees: number;
  typeCounts: Record<string, number>;
  savedFilterCounts: {
    my: number;
    open: number;
    closingMonth: number;
    highValue: number;
  };
}

export interface ForecastMetrics {
  totalDeals: number;
  openDealsCount: number;
  pipelineValueRupees: number;
  weightedForecastRupees: number;
  byMonth: Array<{
    month: string;
    count: number;
    valueRupees: number;
    weightedRupees: number;
  }>;
  byOwner: Array<{
    ownerId: string;
    ownerName: string;
    count: number;
    valueRupees: number;
    weightedRupees: number;
  }>;
  byStage: Array<{
    stage: string;
    count: number;
    valueRupees: number;
    weightedRupees: number;
  }>;
}

export interface QueryDealsParams {
  page?: number;
  limit?: number;
  search?: string;
  opportunityType?: string;
  savedFilter?: string;
  stage?: string;
  ownerId?: string;
  status?: string;
  closingDateRange?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export async function fetchDeals(
  params?: QueryDealsParams,
  signal?: AbortSignal
): Promise<{
  deals: DealRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}> {
  const query = new URLSearchParams();
  if (params?.page) query.set('page', String(params.page));
  if (params?.limit) query.set('limit', String(params.limit));
  if (params?.search) query.set('search', params.search);
  if (params?.opportunityType) query.set('opportunityType', params.opportunityType);
  if (params?.savedFilter) query.set('savedFilter', params.savedFilter);
  if (params?.stage) query.set('stage', params.stage);
  if (params?.ownerId) query.set('ownerId', params.ownerId);
  if (params?.status) query.set('status', params.status);
  if (params?.sortBy) query.set('sortBy', params.sortBy);
  if (params?.sortOrder) query.set('sortOrder', params.sortOrder);

  const qs = query.toString();
  return apiRequest(`/deals${qs ? `?${qs}` : ''}`, { method: 'GET', signal });
}

export async function fetchDealById(id: string, signal?: AbortSignal): Promise<{ deal: DealRecord }> {
  return apiRequest(`/deals/${id}`, { method: 'GET', signal });
}

export async function createDeal(
  payload: {
    title: string;
    companyName?: string;
    contactPerson?: {
      name?: string;
      email?: string;
      phone?: string;
      designation?: string;
    };
    serviceType?: string;
    pipeline?: string;
    dealValueRupees: number;
    stage?: string;
    probability?: number;
    expectedCloseDate?: string;
    ownerId?: string;
    ownerName?: string;
    priority?: string;
    source?: string;
    description?: string;
    requirements?: string;
    leadId?: string;
    clientId?: string;
  },
  signal?: AbortSignal
): Promise<{ deal: DealRecord }> {
  return apiRequest('/deals', {
    method: 'POST',
    body: payload,
    signal,
  });
}

export async function updateDeal(
  id: string,
  payload: Partial<DealRecord>,
  signal?: AbortSignal
): Promise<{ deal: DealRecord }> {
  return apiRequest(`/deals/${id}`, {
    method: 'PATCH',
    body: payload,
    signal,
  });
}

export async function changeDealStage(
  id: string,
  stageOrPayload: string | { stage: string; probability?: number; notes?: string },
  legacyNotes?: string,
  signal?: AbortSignal
): Promise<{ deal: DealRecord }> {
  const body =
    typeof stageOrPayload === 'string'
      ? { stage: stageOrPayload, notes: legacyNotes }
      : stageOrPayload;
  return apiRequest(`/deals/${id}/stage`, {
    method: 'PATCH',
    body,
    signal,
  });
}

export async function markDealWon(
  id: string,
  notes?: string,
  signal?: AbortSignal
): Promise<{ deal: DealRecord }> {
  return apiRequest(`/deals/${id}/won`, {
    method: 'POST',
    body: { notes },
    signal,
  });
}

export async function markDealLost(
  id: string,
  reasonOrPayload: string | { lostReason: string; notes?: string },
  legacyNotes?: string,
  signal?: AbortSignal
): Promise<{ deal: DealRecord }> {
  const body =
    typeof reasonOrPayload === 'string'
      ? { reason: reasonOrPayload, notes: legacyNotes }
      : { reason: reasonOrPayload.lostReason, notes: reasonOrPayload.notes };
  return apiRequest(`/deals/${id}/lost`, {
    method: 'POST',
    body,
    signal,
  });
}

export async function addDealNote(
  id: string,
  text: string,
  signal?: AbortSignal
): Promise<{ note: any; deal: DealRecord }> {
  return apiRequest(`/deals/${id}/notes`, {
    method: 'POST',
    body: { text },
    signal,
  });
}

export async function addDealTask(
  id: string,
  task: { title: string; dueDate?: string; priority?: string; assignedToName?: string },
  signal?: AbortSignal
): Promise<{ task: any; deal: DealRecord }> {
  return apiRequest(`/deals/${id}/tasks`, {
    method: 'POST',
    body: task,
    signal,
  });
}

export async function fetchDealKpis(signal?: AbortSignal): Promise<{ kpis: DealKpis }> {
  return apiRequest('/deals/kpis', { method: 'GET', signal });
}

export interface CreateClientFromDealInput {
  companyName: string;
  contactName?: string;
  email?: string;
  phone?: string;
  alternatePhone?: string;
  website?: string;
  industry?: string;
  location?: string;
  leadSource?: string;
  accountOwnerName?: string;
  gstin?: string;
  idempotencyKey: string;
  acknowledgeDuplicates?: boolean;
}

export async function createClientFromDeal(
  id: string,
  body: CreateClientFromDealInput,
  signal?: AbortSignal
): Promise<{ deal: DealRecord; client: any; created: boolean; alreadyLinked: boolean }> {
  return apiRequest(`/deals/${id}/create-client`, {
    method: 'POST',
    body,
    signal,
  });
}

export async function linkDealClient(
  id: string,
  clientId: string,
  signal?: AbortSignal
): Promise<{ deal: DealRecord; client: any; alreadyLinked: boolean }> {
  return apiRequest(`/deals/${id}/link-client`, {
    method: 'POST',
    body: { clientId },
    signal,
  });
}

export async function fetchForecastMetrics(signal?: AbortSignal): Promise<ForecastMetrics> {
  const res = await apiRequest<{ forecast: ForecastMetrics }>('/deals/forecast', {
    method: 'GET',
    signal,
  });
  return res.forecast;
}

export async function exportDealsCsv(params?: QueryDealsParams, signal?: AbortSignal): Promise<string> {
  const configured =
    typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_API_URL : undefined;
  const baseUrl = (configured && configured.trim()) || 'http://localhost:5001/api/v1';

  const query = new URLSearchParams();
  if (params?.search) query.set('search', params.search);
  if (params?.opportunityType) query.set('opportunityType', params.opportunityType);
  if (params?.stage) query.set('stage', params.stage);
  if (params?.status) query.set('status', params.status);

  const qs = query.toString();
  const url = `${baseUrl.replace(/\/+$/, '')}/deals/export${qs ? `?${qs}` : ''}`;

  const res = await fetch(url, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'text/csv, text/plain, */*',
      'X-DBS-Client': 'CRM',
    },
    signal,
  });

  if (!res.ok) {
    throw new Error(`Export failed with status ${res.status}`);
  }

  return res.text();
}

