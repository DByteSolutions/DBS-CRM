import { apiRequest } from './apiClient';
import { IClientAccount, AccountKpiData } from '@/types/clients';

export interface QueryClientsParams {
  page?: number;
  limit?: number;
  search?: string;
  accountType?: string;
  savedView?: string;
  status?: string;
  accountHealth?: string;
  industry?: string;
  location?: string;
  ownerName?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface QueryClientsResponse {
  clients: IClientAccount[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
  typeCounts: {
    all: number;
    customers: number;
    prospects: number;
    partners: number;
    vendors: number;
    others: number;
  };
  savedViewCounts: {
    myAccounts: number;
    keyAccounts: number;
    renewalsDue: number;
    onboarding: number;
    inactive: number;
  };
}

export async function fetchClients(params: QueryClientsParams = {}): Promise<QueryClientsResponse> {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.accountType) searchParams.set('accountType', params.accountType);
  if (params.savedView) searchParams.set('savedView', params.savedView);
  if (params.status) searchParams.set('status', params.status);
  if (params.accountHealth) searchParams.set('accountHealth', params.accountHealth);
  if (params.industry) searchParams.set('industry', params.industry);
  if (params.location) searchParams.set('location', params.location);
  if (params.ownerName) searchParams.set('ownerName', params.ownerName);
  if (params.sortBy) searchParams.set('sortBy', params.sortBy);
  if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);

  const query = searchParams.toString();
  return apiRequest<QueryClientsResponse>(
    `/clients${query ? `?${query}` : ''}`
  );
}

export async function fetchClientKpis(): Promise<AccountKpiData> {
  const res = await apiRequest<{ kpis: AccountKpiData }>('/clients/kpis');
  return res.kpis;
}

export async function fetchClientById(id: string): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}`);
  return res.client;
}

export async function createClientAccount(payload: Partial<IClientAccount>): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>('/clients', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.client;
}

export async function updateClientAccount(
  id: string,
  payload: Partial<IClientAccount>
): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.client;
}

export async function updateClientStatus(
  id: string,
  status: string,
  notes?: string
): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, notes }),
  });
  return res.client;
}

export async function addClientContact(
  id: string,
  contact: { fullName: string; email: string; phone: string; designation?: string; isPrimary?: boolean }
): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}/contacts`, {
    method: 'POST',
    body: JSON.stringify(contact),
  });
  return res.client;
}

export async function addClientNote(id: string, text: string): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}/notes`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  return res.client;
}

export async function addClientTask(
  id: string,
  task: { title: string; dueDate?: string; priority?: string; assignedToName?: string }
): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(`/clients/${id}/tasks`, {
    method: 'POST',
    body: JSON.stringify(task),
  });
  return res.client;
}

export async function toggleClientTask(id: string, taskId: string): Promise<IClientAccount> {
  const res = await apiRequest<{ client: IClientAccount }>(
    `/clients/${id}/tasks/${taskId}/toggle`,
    {
      method: 'PATCH',
    }
  );
  return res.client;
}

export async function exportClientsCsv(params: QueryClientsParams = {}): Promise<void> {
  const searchParams = new URLSearchParams();
  if (params.search) searchParams.set('search', params.search);
  if (params.accountType) searchParams.set('accountType', params.accountType);
  if (params.savedView) searchParams.set('savedView', params.savedView);
  if (params.status) searchParams.set('status', params.status);
  if (params.accountHealth) searchParams.set('accountHealth', params.accountHealth);
  if (params.industry) searchParams.set('industry', params.industry);
  if (params.location) searchParams.set('location', params.location);
  if (params.ownerName) searchParams.set('ownerName', params.ownerName);

  const query = searchParams.toString();
  const baseUrl = typeof window !== 'undefined' && process.env.NEXT_PUBLIC_API_URL
    ? process.env.NEXT_PUBLIC_API_URL
    : 'http://localhost:5001/api/v1';
  const url = `${baseUrl}/clients/export${query ? `?${query}` : ''}`;

  const res = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'text/csv',
    },
    credentials: 'include',
  });

  if (!res.ok) {
    throw new Error(`Export failed with status ${res.status}`);
  }

  const csvText = await res.text();
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const downloadUrl = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = downloadUrl;
  a.download = `clients-accounts-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(downloadUrl);
}
