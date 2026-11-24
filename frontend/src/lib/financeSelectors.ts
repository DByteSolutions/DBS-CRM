/**
 * Dream Byte Solutions — Finance Selectors & Status Derivations
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import {
  Invoice,
  Quotation,
  PaymentRecord,
  FinanceKpiSummary,
  QuotationStatus,
  InvoiceStatus,
  PaymentStatus,
  MoneyPaise,
} from '@/types/finance';
import {
  calculateInvoiceBalance,
  deriveInvoicePaymentStatus,
  isInvoicePastDue,
  getDaysOverdue,
} from './financeCalculations';

export interface AugmentedInvoice extends Invoice {
  paidAmountPaise: MoneyPaise;
  outstandingPaise: MoneyPaise;
  paymentStatus: PaymentStatus;
  isOverdue: boolean;
  isPartiallyPaid: boolean;
  daysOverdue: number;
}

/**
 * Augment an invoice with real-time payment calculations and derived payment status
 */
export function augmentInvoice(
  invoice: Invoice,
  allPayments: PaymentRecord[],
  asOfDateStr?: string
): AugmentedInvoice {
  const invoicePayments = allPayments.filter((p) => p.invoiceId === invoice.id);
  const { paidAmountPaise, outstandingPaise: rawOutstanding } = calculateInvoiceBalance(
    invoice.totals.grandTotalPaise,
    invoicePayments
  );

  // Voided invoices have zero active outstanding receivable balance and cannot be collected
  const outstandingPaise = invoice.status === 'Void' ? 0 : rawOutstanding;

  const paymentStatus = deriveInvoicePaymentStatus(
    invoice.status,
    invoice.dueDate,
    invoice.totals.grandTotalPaise,
    paidAmountPaise,
    asOfDateStr
  );

  const isOverdue =
    invoice.status === 'Issued' &&
    outstandingPaise > 0 &&
    isInvoicePastDue(invoice.dueDate, asOfDateStr);

  const isPartiallyPaid =
    invoice.status === 'Issued' &&
    paidAmountPaise > 0 &&
    outstandingPaise > 0;

  const daysOverdue = isOverdue ? getDaysOverdue(invoice.dueDate, asOfDateStr) : 0;

  return {
    ...invoice,
    paidAmountPaise,
    outstandingPaise,
    paymentStatus,
    isOverdue,
    isPartiallyPaid,
    daysOverdue,
  };
}

/**
 * Compute executive financial KPIs dynamically from context state
 */
export function deriveFinanceKpis(
  invoices: Invoice[],
  payments: PaymentRecord[],
  quotations: Quotation[],
  asOfDateStr?: string
): FinanceKpiSummary {
  let totalIssuedInvoicePaise = 0;
  let totalOutstandingReceivablesPaise = 0;
  let totalOverdueReceivablesPaise = 0;
  let unpaidInvoiceCount = 0;
  let partiallyPaidInvoiceCount = 0;
  let paidInvoiceCount = 0;
  let overdueInvoiceCount = 0;

  const augmentedInvoices = invoices.map((inv) =>
    augmentInvoice(inv, payments, asOfDateStr)
  );

  for (const inv of augmentedInvoices) {
    if (inv.status === 'Issued') {
      totalIssuedInvoicePaise += inv.totals.grandTotalPaise;
      totalOutstandingReceivablesPaise += inv.outstandingPaise;

      if (inv.isOverdue) {
        totalOverdueReceivablesPaise += inv.outstandingPaise;
        overdueInvoiceCount++;
      }
      
      if (inv.isPartiallyPaid) {
        partiallyPaidInvoiceCount++;
      } else if (inv.paidAmountPaise === 0 && inv.outstandingPaise > 0 && !inv.isOverdue) {
        unpaidInvoiceCount++;
      } else if (inv.paymentStatus === 'Paid') {
        paidInvoiceCount++;
      }
    }
  }

  // Valid recorded payments across all invoices
  const validPayments = payments.filter((p) => p.status === 'Valid');
  const totalRecordedPaymentsPaise = validPayments.reduce(
    (acc, p) => acc + p.amountPaise,
    0
  );

  // Quotation metrics
  let draftQuotationsCount = 0;
  let pendingApprovalQuotationsCount = 0;
  let approvedQuotationsCount = 0;
  let acceptedQuotationsCount = 0;
  let expiredQuotationsCount = 0;

  for (const q of quotations) {
    switch (q.status) {
      case 'Draft':
        draftQuotationsCount++;
        break;
      case 'Pending Approval':
        pendingApprovalQuotationsCount++;
        break;
      case 'Approved':
        approvedQuotationsCount++;
        break;
      case 'Accepted':
        acceptedQuotationsCount++;
        break;
      case 'Expired':
        expiredQuotationsCount++;
        break;
      default:
        break;
    }
  }

  return {
    totalIssuedInvoicePaise,
    totalRecordedPaymentsPaise,
    totalOutstandingReceivablesPaise,
    totalOverdueReceivablesPaise,
    unpaidInvoiceCount,
    partiallyPaidInvoiceCount,
    paidInvoiceCount,
    overdueInvoiceCount,
    totalQuotationsCount: quotations.length,
    draftQuotationsCount,
    pendingApprovalQuotationsCount,
    approvedQuotationsCount,
    acceptedQuotationsCount,
    expiredQuotationsCount,
  };
}

/**
 * Filter quotations with search and status criteria
 */
export function filterQuotations(
  quotations: Quotation[],
  filters: {
    searchQuery: string;
    status: QuotationStatus | 'All';
    clientId: string | 'All';
    sortBy?: 'date' | 'amount' | 'client' | 'number';
    sortDirection?: 'asc' | 'desc';
  }
): Quotation[] {
  const query = filters.searchQuery.trim().toLowerCase();

  return quotations
    .filter((q) => {
      if (filters.status !== 'All' && q.status !== filters.status) {
        return false;
      }
      if (filters.clientId !== 'All' && q.clientId !== filters.clientId) {
        return false;
      }
      if (query) {
        const matchesQuery =
          q.quotationNumber.toLowerCase().includes(query) ||
          q.clientName.toLowerCase().includes(query) ||
          q.serviceCategory.toLowerCase().includes(query) ||
          (q.dealTitle && q.dealTitle.toLowerCase().includes(query)) ||
          q.preparedByName.toLowerCase().includes(query);
        if (!matchesQuery) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = filters.sortDirection === 'asc' ? 1 : -1;
      switch (filters.sortBy) {
        case 'amount':
          return (a.totals.grandTotalPaise - b.totals.grandTotalPaise) * dir;
        case 'client':
          return a.clientName.localeCompare(b.clientName) * dir;
        case 'number':
          return a.quotationNumber.localeCompare(b.quotationNumber) * dir;
        case 'date':
        default:
          return (new Date(a.quotationDate).getTime() - new Date(b.quotationDate).getTime()) * dir;
      }
    });
}

/**
 * Filter and augment invoices with payments and search criteria
 */
export function filterInvoices(
  invoices: Invoice[],
  payments: PaymentRecord[],
  filters: {
    searchQuery: string;
    invoiceStatus: InvoiceStatus | 'All';
    paymentStatus: PaymentStatus | 'All';
    clientId: string | 'All';
    sortBy?: 'date' | 'amount' | 'outstanding' | 'client';
    sortDirection?: 'asc' | 'desc';
  },
  asOfDateStr?: string
): AugmentedInvoice[] {
  const query = filters.searchQuery.trim().toLowerCase();

  const augmented = invoices.map((inv) => augmentInvoice(inv, payments, asOfDateStr));

  return augmented
    .filter((inv) => {
      if (filters.invoiceStatus !== 'All' && inv.status !== filters.invoiceStatus) {
        return false;
      }
      if (filters.paymentStatus !== 'All' && inv.paymentStatus !== filters.paymentStatus) {
        return false;
      }
      if (filters.clientId !== 'All' && inv.clientId !== filters.clientId) {
        return false;
      }
      if (query) {
        const matchesQuery =
          inv.invoiceNumber.toLowerCase().includes(query) ||
          inv.clientName.toLowerCase().includes(query) ||
          (inv.quotationNumber && inv.quotationNumber.toLowerCase().includes(query)) ||
          (inv.projectName && inv.projectName.toLowerCase().includes(query));
        if (!matchesQuery) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const dir = filters.sortDirection === 'asc' ? 1 : -1;
      switch (filters.sortBy) {
        case 'amount':
          return (a.totals.grandTotalPaise - b.totals.grandTotalPaise) * dir;
        case 'outstanding':
          return (a.outstandingPaise - b.outstandingPaise) * dir;
        case 'client':
          return a.clientName.localeCompare(b.clientName) * dir;
        case 'date':
        default:
          return (new Date(a.issueDate).getTime() - new Date(b.issueDate).getTime()) * dir;
      }
    });
}

/**
 * Filter outstanding receivables for the Finance Overview dashboard
 */
export function filterReceivables(
  invoices: Invoice[],
  payments: PaymentRecord[],
  mode: 'All' | 'Due Soon' | 'Overdue' | 'Partially Paid' | 'Unpaid',
  asOfDateStr?: string
): AugmentedInvoice[] {
  const augmented = invoices
    .filter((inv) => inv.status === 'Issued')
    .map((inv) => augmentInvoice(inv, payments, asOfDateStr))
    .filter((inv) => inv.outstandingPaise > 0);

  return augmented.filter((inv) => {
    switch (mode) {
      case 'Overdue':
        return inv.isOverdue;
      case 'Due Soon':
        // Not yet overdue, but has active balance
        return !inv.isOverdue && inv.outstandingPaise > 0;
      case 'Partially Paid':
        return inv.isPartiallyPaid;
      case 'Unpaid':
        return inv.paidAmountPaise === 0;
      case 'All':
      default:
        return true;
    }
  });
}

/**
 * Client Financial Summary Selector
 */
export function getClientFinancialSummary(
  clientId: string,
  invoices: Invoice[],
  payments: PaymentRecord[]
): {
  totalInvoicedPaise: MoneyPaise;
  totalPaidPaise: MoneyPaise;
  outstandingBalancePaise: MoneyPaise;
  overdueInvoicesCount: number;
} {
  const clientInvoices = invoices.filter(
    (inv) => inv.clientId === clientId && inv.status === 'Issued'
  );
  const clientPayments = payments.filter(
    (p) => p.clientId === clientId && p.status === 'Valid'
  );

  let totalInvoicedPaise = 0;
  let outstandingBalancePaise = 0;
  let overdueInvoicesCount = 0;

  for (const inv of clientInvoices) {
    const aug = augmentInvoice(inv, clientPayments);
    totalInvoicedPaise += inv.totals.grandTotalPaise;
    outstandingBalancePaise += aug.outstandingPaise;
    if (aug.paymentStatus === 'Overdue') {
      overdueInvoicesCount++;
    }
  }

  const totalPaidPaise = clientPayments.reduce((acc, p) => acc + p.amountPaise, 0);

  return {
    totalInvoicedPaise,
    totalPaidPaise,
    outstandingBalancePaise,
    overdueInvoicesCount,
  };
}

/**
 * Badge styling for Quotation Statuses
 */
export function getQuotationStatusBadge(status: QuotationStatus): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Draft':
      return {
        label: 'Draft',
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
      };
    case 'Pending Approval':
      return {
        label: 'Pending Approval',
        bg: 'bg-amber-50 dark:bg-amber-950/50',
        text: 'text-amber-700 dark:text-amber-400',
        border: 'border-amber-200 dark:border-amber-800',
      };
    case 'Approved':
      return {
        label: 'Approved',
        bg: 'bg-blue-50 dark:bg-blue-950/50',
        text: 'text-blue-700 dark:text-blue-400',
        border: 'border-blue-200 dark:border-blue-800',
      };
    case 'Accepted':
      return {
        label: 'Client Accepted',
        bg: 'bg-emerald-50 dark:bg-emerald-950/50',
        text: 'text-emerald-700 dark:text-emerald-400',
        border: 'border-emerald-200 dark:border-emerald-800',
      };
    case 'Rejected':
      return {
        label: 'Rejected',
        bg: 'bg-rose-50 dark:bg-rose-950/50',
        text: 'text-rose-700 dark:text-rose-400',
        border: 'border-rose-200 dark:border-rose-800',
      };
    case 'Expired':
      return {
        label: 'Expired',
        bg: 'bg-orange-50 dark:bg-orange-950/50',
        text: 'text-orange-700 dark:text-orange-400',
        border: 'border-orange-200 dark:border-orange-800',
      };
    case 'Cancelled':
      return {
        label: 'Cancelled',
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-600 dark:text-slate-400',
        border: 'border-slate-200 dark:border-slate-700',
      };
    default:
      return {
        label: status,
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
      };
  }
}

/**
 * Badge styling for Invoice Lifecycle Statuses
 */
export function getInvoiceStatusBadge(status: InvoiceStatus): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Draft':
      return {
        label: 'Draft',
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
      };
    case 'Issued':
      return {
        label: 'Issued',
        bg: 'bg-blue-50 dark:bg-blue-950/50',
        text: 'text-blue-700 dark:text-blue-400',
        border: 'border-blue-200 dark:border-blue-800',
      };
    case 'Void':
      return {
        label: 'Voided',
        bg: 'bg-rose-50 dark:bg-rose-950/50',
        text: 'text-rose-700 dark:text-rose-400',
        border: 'border-rose-200 dark:border-rose-800',
      };
    default:
      return {
        label: status,
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-700 dark:text-slate-300',
        border: 'border-slate-200 dark:border-slate-700',
      };
  }
}

/**
 * Badge styling for Derived Payment Statuses
 */
export function getPaymentStatusBadge(status: PaymentStatus): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  switch (status) {
    case 'Paid':
      return {
        label: 'Paid in Full',
        bg: 'bg-emerald-50 dark:bg-emerald-950/50',
        text: 'text-emerald-700 dark:text-emerald-400',
        border: 'border-emerald-200 dark:border-emerald-800',
      };
    case 'Partially Paid':
      return {
        label: 'Partially Paid',
        bg: 'bg-indigo-50 dark:bg-indigo-950/50',
        text: 'text-indigo-700 dark:text-indigo-400',
        border: 'border-indigo-200 dark:border-indigo-800',
      };
    case 'Overdue':
      return {
        label: 'Overdue',
        bg: 'bg-rose-50 dark:bg-rose-950/50',
        text: 'text-rose-700 dark:text-rose-400',
        border: 'border-rose-200 dark:border-rose-800',
      };
    case 'Void':
      return {
        label: 'Voided',
        bg: 'bg-slate-100 dark:bg-slate-800',
        text: 'text-slate-500 dark:text-slate-400',
        border: 'border-slate-200 dark:border-slate-700',
      };
    case 'Unpaid':
    default:
      return {
        label: 'Unpaid',
        bg: 'bg-amber-50 dark:bg-amber-950/50',
        text: 'text-amber-700 dark:text-amber-400',
        border: 'border-amber-200 dark:border-amber-800',
      };
  }
}
