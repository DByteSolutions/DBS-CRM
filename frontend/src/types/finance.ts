/**
 * Dream Byte Solutions — CRM Quotations, Invoices & Finance Types
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 *
 * All money arithmetic is canonically handled in integer paise (1 Rupee = 100 paise).
 */

export type MoneyPaise = number; // Integer representation of INR in paise (₹1 = 100 paise)

export type QuotationStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Rejected'
  | 'Accepted'
  | 'Expired'
  | 'Cancelled';

export const QUOTATION_STATUSES: readonly QuotationStatus[] = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Rejected',
  'Accepted',
  'Expired',
  'Cancelled',
] as const;

export type InvoiceStatus = 'Draft' | 'Issued' | 'Void';

export const INVOICE_STATUSES: readonly InvoiceStatus[] = [
  'Draft',
  'Issued',
  'Void',
] as const;

export type PaymentStatus =
  | 'Unpaid'
  | 'Partially Paid'
  | 'Paid'
  | 'Overdue'
  | 'Void';

export const PAYMENT_STATUSES: readonly PaymentStatus[] = [
  'Unpaid',
  'Partially Paid',
  'Paid',
  'Overdue',
  'Void',
] as const;

export type PaymentMethod =
  | 'UPI'
  | 'Bank Transfer'
  | 'NEFT'
  | 'RTGS'
  | 'IMPS'
  | 'Cheque'
  | 'Cash'
  | 'Other';

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'UPI',
  'Bank Transfer',
  'NEFT',
  'RTGS',
  'IMPS',
  'Cheque',
  'Cash',
  'Other',
] as const;

export type GSTSupplyType = 'Intra-State' | 'Inter-State';

export interface FinancialLineItem {
  id: string;
  description: string;
  hsnSacCode?: string;
  quantity: number;
  unit: string; // 'Hours' | 'Days' | 'Months' | 'Fixed Scope' | 'Units'
  unitPricePaise: MoneyPaise;
  discountPercent?: number; // 0 to 100
  discountAmountPaise?: MoneyPaise;
  taxRatePercent: number; // e.g. 18 for standard GST
  lineSubtotalPaise: MoneyPaise; // quantity * unitPricePaise
  lineDiscountPaise: MoneyPaise;
  lineTaxablePaise: MoneyPaise; // lineSubtotal - lineDiscount
  lineTaxPaise: MoneyPaise; // calculated from taxRatePercent
  lineTotalPaise: MoneyPaise; // lineTaxable + lineTax
}

export interface FinancialTotals {
  subtotalPaise: MoneyPaise;
  totalDiscountPaise: MoneyPaise;
  taxableAmountPaise: MoneyPaise;
  cgstPaise: MoneyPaise; // Applicable if Intra-State (half of GST)
  sgstPaise: MoneyPaise; // Applicable if Intra-State (half of GST)
  igstPaise: MoneyPaise; // Applicable if Inter-State (full GST)
  totalTaxPaise: MoneyPaise;
  grandTotalPaise: MoneyPaise;
}

export interface QuotationApprovalRecord {
  id: string;
  quotationId: string;
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: 'Submitted' | 'Approved' | 'Rejected' | 'Client Accepted';
  timestamp: string;
  comments?: string;
}

export interface Quotation {
  id: string;
  quotationNumber: string; // e.g. "DBS-QT-2024-001"
  clientId: string;
  clientName: string;
  clientGstin?: string;
  clientBillingAddress?: string;
  dealId?: string;
  dealTitle?: string;
  quotationDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD
  serviceCategory: string;
  preparedByEmployeeId: string;
  preparedByName: string;
  currency: 'INR';
  placeOfSupply: string; // e.g. "Karnataka (29)"
  supplyType: GSTSupplyType;
  projectScopeSummary: string;
  paymentTerms: string;
  notes?: string;
  termsAndConditions?: string;
  lineItems: FinancialLineItem[];
  totals: FinancialTotals;
  status: QuotationStatus;
  approvalHistory: QuotationApprovalRecord[];
  invoicedAt?: string;
  generatedInvoiceId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  paymentNumber: string; // e.g. "PAY-2024-001"
  invoiceId: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string;
  amountPaise: MoneyPaise;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  recordedByEmployeeId: string;
  recordedByName: string;
  status: 'Valid' | 'Reversed';
  reversalReason?: string;
  reversedAt?: string;
  reversedByEmployeeId?: string;
  reversedByName?: string;
  notes?: string;
  createdAt: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string; // e.g. "DBS-INV-2024-001"
  clientId: string;
  clientName: string;
  clientGstin?: string;
  clientBillingAddress: string;
  quotationId?: string;
  quotationNumber?: string;
  projectId?: string;
  projectCode?: string;
  projectName?: string;
  dealId?: string;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  currency: 'INR';
  placeOfSupply: string;
  supplyType: GSTSupplyType;
  paymentTerms: string;
  notes?: string;
  termsAndConditions?: string;
  lineItems: FinancialLineItem[];
  totals: FinancialTotals;
  status: InvoiceStatus; // 'Draft' | 'Issued' | 'Void'
  voidReason?: string;
  voidedAt?: string;
  issuedAt?: string;
  issuedByEmployeeId?: string;
  issuedByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FinancialActivityEvent {
  id: string;
  entityType: 'Quotation' | 'Invoice' | 'Payment';
  entityId: string;
  entityReferenceNumber: string;
  actorEmployeeId: string;
  actorName: string;
  actorRole: string;
  action: string;
  description: string;
  timestamp: string;
}

export interface FinanceKpiSummary {
  totalIssuedInvoicePaise: MoneyPaise;
  totalRecordedPaymentsPaise: MoneyPaise;
  totalOutstandingReceivablesPaise: MoneyPaise;
  totalOverdueReceivablesPaise: MoneyPaise;
  unpaidInvoiceCount: number;
  partiallyPaidInvoiceCount: number;
  paidInvoiceCount: number;
  overdueInvoiceCount: number;
  totalQuotationsCount: number;
  draftQuotationsCount: number;
  pendingApprovalQuotationsCount: number;
  approvedQuotationsCount: number;
  acceptedQuotationsCount: number;
  expiredQuotationsCount: number;
}

export interface SupplierCompanyProfile {
  legalName: string;
  tradingName: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  stateCode: string;
  pincode: string;
  gstin: string; // Fictional test GSTIN
  pan: string;
  email: string;
  phone: string;
  website: string;
  bankDetails: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    ifscCode: string;
    branch: string;
    upiId: string;
  };
}
