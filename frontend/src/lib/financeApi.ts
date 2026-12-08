import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, apiRequestPaginated, getApiBaseUrl } from './apiClient';

export type FinanceRangeOption = '30d' | '3m' | '6m' | '12m' | 'custom';

export interface FinanceOverviewResponse {
  dateRange: { range?: string; startIso: string; endIso: string; todayIso: string };
  kpis: {
    totalInvoicedPaise: number;
    collectionsReceivedPaise: number;
    outstandingReceivablesPaise: number;
    overdueBalancePaise: number;
    unpaidInvoicesCount: number;
    partiallyPaidCount: number;
  };
  invoicesVsCollections: Array<{
    month: string;
    invoicedPaise: number;
    collectionsPaise: number;
  }>;
  receivablesAging: {
    totalDuePaise: number;
    buckets: Array<{
      key: string;
      label: string;
      amountPaise: number;
      count: number;
      percentage: number;
    }>;
  };
  receivables: {
    items: Array<{
      id: string;
      invoiceNumber: string;
      clientId: string;
      clientName: string;
      issueDate: string;
      dueDate: string;
      grandTotalPaise: number;
      paidAmountPaise: number;
      balanceDuePaise: number;
      paymentState: 'Unpaid' | 'Partially Paid' | 'Paid';
      displayStatus: string;
      isOverdue: boolean;
    }>;
    pagination: PaginationMeta;
  };
  recentPayments: Array<{
    id: string;
    paymentNumber: string;
    invoiceId: string;
    invoiceNumber: string;
    clientName: string;
    amountPaise: number;
    paymentDate: string;
    paymentMethod: string;
  }>;
}

export interface FinanceQuotationItem {
  id: string;
  quoteNumber: string;
  clientId: string;
  clientName: string;
  status: string;
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  validUntil: string;
  subtotalPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  convertedInvoiceId: string | null;
  notes: string;
}

export interface FinanceInvoiceItem {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  quotationNumber: string | null;
  status: 'Draft' | 'Issued' | 'Void';
  displayStatus: string;
  paymentState: 'Unpaid' | 'Partially Paid' | 'Paid';
  isOverdue: boolean;
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  dueDate: string;
  subtotalPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  paymentTerms: string;
  notes: string;
}

export interface FinancePaymentItem {
  id: string;
  paymentNumber: string;
  paymentReference: string;
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  amountPaise: number;
  paymentMethod: string;
  paymentDate: string;
  verificationStatus: 'Pending Verification' | 'Verified' | 'Rejected';
  recordedByName: string;
  isReversed: boolean;
  reversalReason: string;
  rejectionReason: string;
  notes: string;
}

export interface FinanceReportResponse extends FinanceOverviewResponse {
  paymentMethodSummary: Array<{ method: string; totalPaise: number; count: number }>;
  clientCollections: Array<{ clientId: string; clientName: string; totalPaise: number; count: number }>;
}

export interface ClientOptionItem {
  id: string;
  companyName: string;
  clientCode: string;
}

export function formatInrFromPaise(paise: number): string {
  const inr = Math.round(paise / 100);
  return `₹${inr.toLocaleString('en-IN')}`;
}

export function formatInrLakhs(paise: number): string {
  const inr = paise / 100;
  if (inr >= 100_000) return `₹${(inr / 100_000).toFixed(1)}L`;
  if (inr >= 1_000) return `₹${(inr / 1_000).toFixed(0)}k`;
  return `₹${Math.round(inr)}`;
}

export async function fetchFinanceOverview(params?: {
  range?: FinanceRangeOption;
  from?: string;
  to?: string;
  clientId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<FinanceOverviewResponse> {
  const qs = new URLSearchParams();
  if (params?.range) qs.set('range', params.range);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  if (params?.clientId) qs.set('clientId', params.clientId);
  if (params?.status) qs.set('status', params.status);
  if (params?.search) qs.set('search', params.search);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();
  return apiRequest<FinanceOverviewResponse>(`/finance/overview${q ? `?${q}` : ''}`, {
    method: 'GET',
  });
}

export async function fetchFinanceReports(params?: {
  range?: FinanceRangeOption;
  from?: string;
  to?: string;
}): Promise<FinanceReportResponse> {
  const qs = new URLSearchParams();
  if (params?.range) qs.set('range', params.range);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  const q = qs.toString();
  return apiRequest<FinanceReportResponse>(`/finance/reports${q ? `?${q}` : ''}`, {
    method: 'GET',
  });
}

export function getReceivablesExportUrl(): string {
  return `${getApiBaseUrl()}/finance/receivables/export`;
}

export async function fetchFinanceQuotations(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();
  return apiRequestPaginated<FinanceQuotationItem>(`/finance/quotations${q ? `?${q}` : ''}`, {
    method: 'GET',
  });
}

export async function createFinanceQuotationApi(payload: Record<string, unknown>) {
  return apiRequest<{ quotation: unknown }>('/finance/quotations', {
    method: 'POST',
    body: payload,
  });
}

export async function approveFinanceQuotationApi(id: string) {
  return apiRequest<{ quotation: unknown }>(`/finance/quotations/${id}`, {
    method: 'PATCH',
    body: { status: 'Approved' },
  });
}

export async function convertQuotationToInvoiceApi(id: string) {
  return apiRequest<{ invoice: unknown }>(`/finance/quotations/${id}/convert-to-invoice`, {
    method: 'POST',
    body: {},
  });
}

export async function fetchFinanceInvoices(params?: {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.status) qs.set('status', params.status);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();
  return apiRequestPaginated<FinanceInvoiceItem>(`/finance/invoices${q ? `?${q}` : ''}`, {
    method: 'GET',
  });
}

export async function createFinanceInvoiceApi(payload: Record<string, unknown>) {
  return apiRequest<{ invoice: unknown }>('/finance/invoices', {
    method: 'POST',
    body: payload,
  });
}

export async function fetchFinanceInvoiceDetail(id: string) {
  return apiRequest<{
    invoice: FinanceInvoiceItem & {
      lineItems: Array<any>;
      cgstPaise: number;
      sgstPaise: number;
      igstPaise: number;
      totalDiscountPaise: number;
    };
    payments: FinancePaymentItem[];
  }>(`/finance/invoices/${id}`, { method: 'GET' });
}

export async function issueFinanceInvoiceApi(id: string) {
  return apiRequest<{ invoice: unknown }>(`/finance/invoices/${id}/issue`, {
    method: 'POST',
    body: {},
  });
}

export async function voidFinanceInvoiceApi(id: string, reason: string) {
  return apiRequest<{ invoice: unknown }>(`/finance/invoices/${id}/void`, {
    method: 'POST',
    body: { reason },
  });
}

export async function fetchFinancePayments(params?: {
  search?: string;
  verificationStatus?: string;
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.verificationStatus) qs.set('verificationStatus', params.verificationStatus);
  const q = qs.toString();
  return apiRequest<{ items: FinancePaymentItem[] }>(`/finance/payments${q ? `?${q}` : ''}`, {
    method: 'GET',
  });
}

export async function recordFinancePaymentApi(payload: Record<string, unknown>) {
  return apiRequest<{ payment: unknown; idempotentReplay?: boolean }>('/finance/payments', {
    method: 'POST',
    body: payload,
  });
}

export async function verifyFinancePaymentApi(id: string) {
  return apiRequest<{ payment: unknown }>(`/finance/payments/${id}/verify`, {
    method: 'POST',
    body: {},
  });
}

export async function rejectFinancePaymentApi(id: string, reason: string) {
  return apiRequest<{ payment: unknown }>(`/finance/payments/${id}/reject`, {
    method: 'POST',
    body: { reason },
  });
}

export async function reverseFinancePaymentApi(id: string, reason: string) {
  return apiRequest<{ payment: unknown }>(`/finance/payments/${id}/reverse`, {
    method: 'POST',
    body: { reason },
  });
}

export async function fetchFinanceClients(): Promise<ClientOptionItem[]> {
  const res = await apiRequest<{ clients?: any[]; items?: any[] }>('/clients?limit=100', {
    method: 'GET',
  });
  const list = res.clients || res.items || (Array.isArray(res) ? res : []);
  return list.map((c: any) => ({
    id: String(c.id || c._id),
    companyName: c.companyName || c.name || 'Client',
    clientCode: c.clientCode || '',
  }));
}
