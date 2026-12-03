import { PaginationMeta } from '@dream-byte/shared';
import { apiRequest, getApiBaseUrl } from './apiClient';
import { exportTabularData } from './exportUtils';

export interface InvoiceSummaryResponse {
  kpis: {
    totalInvoices: number;
    totalInvoicedValuePaise: number;
    totalPaidPaise: number;
    outstandingPaise: number;
    overduePaise: number;
    dueSoonCount: number;
  };
  tabs: {
    all: number;
    paid: number;
    partial: number;
    unpaid: number;
    overdue: number;
    draft: number;
  };
}

export interface InvoiceRowItem {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  clientCode: string;
  projectId: string | null;
  projectName: string;
  quotationNumber: string | null;
  ownerId: string;
  ownerName: string;
  status: 'Draft' | 'Issued' | 'Void';
  displayStatus: string;
  paymentState: 'Unpaid' | 'Partially Paid' | 'Paid';
  isOverdue: boolean;
  isDueSoon: boolean;
  supplyType: 'Intra-State' | 'Inter-State';
  issueDate: string;
  dueDate: string;
  subtotalPaise: number;
  totalDiscountPaise: number;
  totalTaxPaise: number;
  grandTotalPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  paymentTerms: string;
  notes: string;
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

export async function fetchInvoicesSummary(): Promise<InvoiceSummaryResponse> {
  return apiRequest<InvoiceSummaryResponse>('/finance/invoices/summary', { method: 'GET' });
}

export async function fetchInvoicesPaginated(params?: {
  tab?: string;
  search?: string;
  clientId?: string;
  status?: string;
  ownerId?: string;
  issueDate?: string;
  dueSoonOnly?: string;
  page?: number;
  limit?: number;
}): Promise<{ items: InvoiceRowItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.tab && params?.tab !== 'all') qs.set('tab', params.tab);
  if (params?.search) qs.set('search', params.search);
  if (params?.clientId) qs.set('clientId', params.clientId);
  if (params?.status && params.status !== 'All') qs.set('status', params.status);
  if (params?.ownerId) qs.set('ownerId', params.ownerId);
  if (params?.issueDate) qs.set('issueDate', params.issueDate);
  if (params?.dueSoonOnly) qs.set('dueSoonOnly', params.dueSoonOnly);
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  const q = qs.toString();

  const res = await fetch(`${getApiBaseUrl()}/finance/invoices${q ? `?${q}` : ''}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(payload?.message || 'Unable to load invoices.');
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

export async function duplicateInvoiceApi(id: string) {
  return apiRequest<{ invoice: any }>(`/finance/invoices/${id}/duplicate`, {
    method: 'POST',
    body: {},
  });
}

export async function importInvoicesApi(rows: Array<Record<string, unknown>>) {
  return apiRequest<{ imported: number; failed: number; errors: Array<{ row: number; message: string }> }>(
    '/finance/invoices/import',
    {
      method: 'POST',
      body: { rows },
    }
  );
}

export function getInvoicesExportCsvUrl(tab?: string): string {
  const qs = tab && tab !== 'all' ? `?tab=${encodeURIComponent(tab)}` : '';
  return `${getApiBaseUrl()}/finance/invoices/export${qs}`;
}

export async function downloadInvoicePdf(inv: {
  invoiceNumber: string;
  clientName: string;
  grandTotalPaise: number;
  paidAmountPaise: number;
  balanceDuePaise: number;
  lineItems?: Array<any>;
}) {
  await exportTabularData({
    format: 'pdf',
    filenamePrefix: inv.invoiceNumber.toLowerCase(),
    title: `Dream Byte Solutions — Invoice ${inv.invoiceNumber} (${inv.clientName})`,
    headers: ['Description', 'Qty', 'Unit Price (INR)', 'GST %', 'Line Total (INR)'],
    rows: [
      ...(inv.lineItems || []).map((it: any) => [
        it.description,
        it.quantity,
        formatInrExact(it.unitPricePaise || 0),
        `${it.taxRatePercent || 0}%`,
        formatInrExact(it.lineTotalPaise || 0),
      ]),
      ['', '', '', 'Grand Total', formatInrExact(inv.grandTotalPaise)],
      ['', '', '', 'Paid Amount', formatInrExact(inv.paidAmountPaise)],
      ['', '', '', 'Balance Due', formatInrExact(inv.balanceDuePaise)],
    ],
  });
}
