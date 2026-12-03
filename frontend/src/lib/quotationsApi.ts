import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, getApiBaseUrl } from './apiClient';

export interface QuotationSummaryResponse {
  kpis: {
    totalQuotations: number;
    totalValuePaise: number;
    acceptedCount: number;
    acceptedValuePaise: number;
    acceptedPct: number;
    pendingCount: number;
    pendingValuePaise: number;
    pendingPct: number;
    rejectedCount: number;
    rejectedValuePaise: number;
    rejectedPct: number;
    expiringSoonCount: number;
  };
  tabs: {
    all: number;
    pending: number;
    accepted: number;
    rejected: number;
    expired: number;
  };
}

export interface QuotationRowItem {
  id: string;
  quoteNumber: string;
  title: string;
  clientId: string;
  clientName: string;
  clientCode: string;
  dealId: string | null;
  opportunityName: string;
  ownerId: string;
  ownerName: string;
  ownerInitials: string;
  status: string;
  effectiveStatus: string;
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  validUntil: string;
  daysToExpiry: number;
  isExpiringSoon: boolean;
  lineItems: Array<any>;
  subtotalPaise: number;
  totalDiscountPaise: number;
  taxableAmountPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  convertedInvoiceId: string | null;
  paymentTerms: string;
  termsAndConditions: string;
  notes: string;
  activityHistory: Array<{
    action: string;
    actorName: string;
    reason?: string;
    timestamp: string;
  }>;
  createdAt: string;
}

export function formatInrExact(paise: number): string {
  const inr = paise / 100;
  return `₹${inr.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatInrWhole(paise: number): string {
  const inr = Math.round(paise / 100);
  return `₹${inr.toLocaleString('en-IN')}`;
}

export async function fetchQuotationsSummary(): Promise<QuotationSummaryResponse> {
  return apiRequest<QuotationSummaryResponse>('/finance/quotations/summary', { method: 'GET' });
}

export async function fetchQuotationsPaginated(params?: {
  tab?: string;
  search?: string;
  clientId?: string;
  status?: string;
  ownerId?: string;
  issueDate?: string;
  expiringSoon?: string;
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}): Promise<{ items: QuotationRowItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.tab && params.tab !== 'all') qs.set('tab', params.tab);
  if (params?.search) qs.set('search', params.search);
  if (params?.clientId) qs.set('clientId', params.clientId);
  if (params?.status && params.status !== 'All') qs.set('status', params.status);
  if (params?.ownerId) qs.set('ownerId', params.ownerId);
  if (params?.issueDate) qs.set('issueDate', params.issueDate);
  if (params?.expiringSoon) qs.set('expiringSoon', params.expiringSoon);
  if (params?.sortBy) qs.set('sortBy', params.sortBy);
  if (params?.sortDirection) qs.set('sortDirection', params.sortDirection);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();

  const res = await fetch(`${getApiBaseUrl()}/finance/quotations${q ? `?${q}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load quotations.');
  }
  const items = Array.isArray(payload?.data) ? payload.data : payload?.data?.items ?? [];
  return {
    items,
    pagination: payload?.meta?.pagination ?? {
      page: 1,
      limit: 8,
      totalCount: items.length,
      totalPages: 1,
    },
  };
}

export async function fetchQuotationDetailApi(id: string) {
  return apiRequest<{
    quotation: QuotationRowItem;
    convertedInvoice: {
      id: string;
      invoiceNumber: string;
      status: string;
      grandTotalPaise: number;
    } | null;
  }>(`/finance/quotations/${id}`, { method: 'GET' });
}

export async function createQuotationFullApi(payload: Record<string, unknown>) {
  return apiRequest<{ quotation: any }>('/finance/quotations', {
    method: 'POST',
    body: payload,
  });
}

export async function duplicateQuotationApi(id: string) {
  return apiRequest<{ quotation: any }>(`/finance/quotations/${id}/duplicate`, {
    method: 'POST',
    body: {},
  });
}

export async function submitQuotationApi(id: string) {
  return apiRequest<{ quotation: any }>(`/finance/quotations/${id}/submit`, {
    method: 'POST',
    body: {},
  });
}

export async function acceptQuotationApi(id: string) {
  return apiRequest<{ quotation: any }>(`/finance/quotations/${id}/accept`, {
    method: 'POST',
    body: {},
  });
}

export async function rejectQuotationApi(id: string, reason?: string) {
  return apiRequest<{ quotation: any }>(`/finance/quotations/${id}/reject`, {
    method: 'POST',
    body: reason ? { reason } : {},
  });
}

export async function convertQuotationApi(id: string) {
  return apiRequest<{ invoice: any }>(`/finance/quotations/${id}/convert-to-invoice`, {
    method: 'POST',
    body: {},
  });
}

export async function importQuotationsApi(rows: Array<Record<string, unknown>>) {
  return apiRequest<{ imported: number; failed: number; errors: Array<{ row: number; message: string }> }>(
    '/finance/quotations/import',
    {
      method: 'POST',
      body: { rows },
    }
  );
}

export function getQuotationsExportCsvUrl(tab?: string): string {
  const qs = tab && tab !== 'all' ? `?tab=${encodeURIComponent(tab)}` : '';
  return `${getApiBaseUrl()}/finance/quotations/export${qs}`;
}
