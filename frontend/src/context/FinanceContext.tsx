'use client';

/**
 * Dream Byte Solutions — Finance Context & In-Memory State Management
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 *
 * Provides centralized financial data, quotation lifecycle & approvals,
 * invoice issuance, payment records, reversals, and strict role permissions.
 */

import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import {
  Quotation,
  Invoice,
  PaymentRecord,
  FinancialActivityEvent,
  SupplierCompanyProfile,
  FinancialLineItem,
  GSTSupplyType,
  PaymentMethod,
  MoneyPaise,
} from '@/types/finance';
import {
  INITIAL_QUOTATIONS,
  INITIAL_INVOICES,
  INITIAL_PAYMENTS,
  INITIAL_FINANCIAL_ACTIVITIES,
  DREAM_BYTE_SUPPLIER_PROFILE,
} from '@/mocks/finance';
import { useRolePreview } from '@/context/RolePreviewContext';
import { getCanonicalActorForRole } from '@/lib/chatSelectors';
import {
  calculateDocumentTotals,
  calculateInvoiceBalance,
} from '@/lib/financeCalculations';

export interface CreateQuotationPayload {
  clientId: string;
  clientName: string;
  clientGstin?: string;
  clientBillingAddress?: string;
  dealId?: string;
  dealTitle?: string;
  quotationDate: string;
  validUntil: string;
  serviceCategory: string;
  placeOfSupply: string;
  supplyType: GSTSupplyType;
  projectScopeSummary: string;
  paymentTerms: string;
  notes?: string;
  termsAndConditions?: string;
  lineItems: FinancialLineItem[];
}

export interface CreateInvoicePayload {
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
  issueDate: string;
  dueDate: string;
  placeOfSupply: string;
  supplyType: GSTSupplyType;
  paymentTerms: string;
  notes?: string;
  termsAndConditions?: string;
  lineItems: FinancialLineItem[];
  saveAsDraft?: boolean;
}

interface FinanceContextType {
  quotations: Quotation[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  activities: FinancialActivityEvent[];
  supplierProfile: SupplierCompanyProfile;

  // Role Permissions
  canAccessFinanceOverview: boolean;
  canAccessInvoices: boolean;
  canAccessQuotations: boolean;
  canApproveQuotations: boolean;
  canIssueInvoices: boolean;
  canRecordPayments: boolean;
  canVoidInvoices: boolean;

  // Quotation Actions
  createQuotation: (payload: CreateQuotationPayload) => {
    success: boolean;
    quotationId?: string;
    error?: string;
  };
  updateQuotation: (
    id: string,
    updates: Partial<Quotation>
  ) => { success: boolean; error?: string };
  submitQuotationForApproval: (
    id: string,
    comments?: string
  ) => { success: boolean; error?: string };
  approveQuotation: (
    id: string,
    comments?: string
  ) => { success: boolean; error?: string };
  rejectQuotation: (
    id: string,
    reason: string
  ) => { success: boolean; error?: string };
  recordQuotationAcceptance: (
    id: string,
    notes?: string
  ) => { success: boolean; error?: string };
  convertQuotationToInvoice: (
    quotationId: string,
    dueDate: string
  ) => { success: boolean; invoiceId?: string; error?: string };

  // Invoice Actions
  createInvoice: (payload: CreateInvoicePayload) => {
    success: boolean;
    invoiceId?: string;
    error?: string;
  };
  updateInvoiceDraft: (
    id: string,
    updates: Partial<Invoice>
  ) => { success: boolean; error?: string };
  issueInvoice: (id: string) => { success: boolean; error?: string };
  voidInvoice: (
    id: string,
    reason: string
  ) => { success: boolean; error?: string };

  // Payment Actions
  recordPayment: (
    invoiceId: string,
    amountPaise: MoneyPaise,
    method: PaymentMethod,
    paymentDate: string,
    referenceNumber?: string,
    notes?: string
  ) => { success: boolean; paymentId?: string; error?: string };
  reversePayment: (
    paymentId: string,
    reason: string
  ) => { success: boolean; error?: string };

  // Helpers
  getQuotationById: (id: string) => Quotation | undefined;
  getInvoiceById: (id: string) => Invoice | undefined;
  getPaymentsForInvoice: (invoiceId: string) => PaymentRecord[];
}

const FinanceContext = createContext<FinanceContextType | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { role } = useRolePreview();

  const [quotations, setQuotations] = useState<Quotation[]>(INITIAL_QUOTATIONS);
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [payments, setPayments] = useState<PaymentRecord[]>(INITIAL_PAYMENTS);
  const [activities, setActivities] = useState<FinancialActivityEvent[]>(
    INITIAL_FINANCIAL_ACTIVITIES
  );

  // Role Permissions
  const canAccessFinanceOverview = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const canAccessInvoices = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const canAccessQuotations = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE' || role === 'SALES_MANAGER';
  }, [role]);

  const canApproveQuotations = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const canIssueInvoices = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const canRecordPayments = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const canVoidInvoices = useMemo(() => {
    return role === 'SUPER_ADMIN' || role === 'FINANCE';
  }, [role]);

  const currentActor = useMemo(() => {
    return getCanonicalActorForRole(role);
  }, [role]);

  // Log activity helper
  const logActivity = useCallback(
    (
      entityType: FinancialActivityEvent['entityType'],
      entityId: string,
      entityReferenceNumber: string,
      action: string,
      description: string
    ) => {
      const newEvent: FinancialActivityEvent = {
        id: `fact-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        entityType,
        entityId,
        entityReferenceNumber,
        actorEmployeeId: currentActor.id,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        action,
        description,
        timestamp: new Date().toISOString(),
      };
      setActivities((prev) => [newEvent, ...prev]);
    },
    [currentActor]
  );

  // --- Quotation Operations ---

  const getQuotationById = useCallback(
    (id: string) => quotations.find((q) => q.id === id),
    [quotations]
  );

  const createQuotation = useCallback(
    (payload: CreateQuotationPayload) => {
      if (!canAccessQuotations) {
        return { success: false, error: 'Unauthorized: Cannot create quotations.' };
      }

      if (payload.lineItems.length === 0) {
        return { success: false, error: 'Quotation must have at least one line item.' };
      }

      const totals = calculateDocumentTotals(payload.lineItems, payload.supplyType);
      const newId = `quote-${Date.now()}`;
      const codeNum = String(quotations.length + 1).padStart(3, '0');
      const quotationNumber = `DBS-QT-2024-${codeNum}`;
      const nowIso = new Date().toISOString();

      const newQuotation: Quotation = {
        id: newId,
        quotationNumber,
        clientId: payload.clientId,
        clientName: payload.clientName,
        clientGstin: payload.clientGstin,
        clientBillingAddress: payload.clientBillingAddress,
        dealId: payload.dealId,
        dealTitle: payload.dealTitle,
        quotationDate: payload.quotationDate || nowIso.split('T')[0],
        validUntil: payload.validUntil,
        serviceCategory: payload.serviceCategory,
        preparedByEmployeeId: currentActor.id,
        preparedByName: currentActor.name,
        currency: 'INR',
        placeOfSupply: payload.placeOfSupply,
        supplyType: payload.supplyType,
        projectScopeSummary: payload.projectScopeSummary,
        paymentTerms: payload.paymentTerms,
        notes: payload.notes,
        termsAndConditions: payload.termsAndConditions,
        lineItems: payload.lineItems,
        totals,
        status: 'Draft',
        approvalHistory: [],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setQuotations((prev) => [newQuotation, ...prev]);
      logActivity(
        'Quotation',
        newId,
        quotationNumber,
        'Quotation Created',
        `Created draft quotation for ${payload.clientName}. Total: ₹${(totals.grandTotalPaise / 100).toLocaleString('en-IN')}`
      );

      return { success: true, quotationId: newId };
    },
    [canAccessQuotations, quotations.length, currentActor, logActivity]
  );

  const updateQuotation = useCallback(
    (id: string, updates: Partial<Quotation>) => {
      if (!canAccessQuotations) {
        return { success: false, error: 'Unauthorized.' };
      }

      const existing = quotations.find((q) => q.id === id);
      if (!existing) {
        return { success: false, error: 'Quotation not found.' };
      }

      if (existing.status !== 'Draft' && existing.status !== 'Pending Approval') {
        return {
          success: false,
          error: `Cannot edit quotation in '${existing.status}' status. Create a revised quote or revert to draft.`,
        };
      }

      const nowIso = new Date().toISOString();
      const updatedLineItems = updates.lineItems || existing.lineItems;
      const updatedSupplyType = updates.supplyType || existing.supplyType;
      const recalculatedTotals = calculateDocumentTotals(updatedLineItems, updatedSupplyType);

      setQuotations((prev) =>
        prev.map((q) => {
          if (q.id !== id) return q;
          return {
            ...q,
            ...updates,
            lineItems: updatedLineItems,
            supplyType: updatedSupplyType,
            totals: recalculatedTotals,
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Quotation',
        id,
        existing.quotationNumber,
        'Quotation Updated',
        `Updated line items or commercial terms.`
      );

      return { success: true };
    },
    [canAccessQuotations, quotations, logActivity]
  );

  const submitQuotationForApproval = useCallback(
    (id: string, comments?: string) => {
      const q = quotations.find((item) => item.id === id);
      if (!q) return { success: false, error: 'Quotation not found.' };

      if (q.status !== 'Draft' && q.status !== 'Rejected') {
        return { success: false, error: `Only Draft or Rejected quotations can be submitted.` };
      }

      const nowIso = new Date().toISOString();
      const approvalRecord = {
        id: `qapp-${Date.now()}`,
        quotationId: id,
        actorEmployeeId: currentActor.id,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        action: 'Submitted' as const,
        timestamp: nowIso,
        comments: comments || 'Submitted for internal commercial approval.',
      };

      setQuotations((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Pending Approval',
            approvalHistory: [...item.approvalHistory, approvalRecord],
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Quotation',
        id,
        q.quotationNumber,
        'Submitted for Approval',
        comments || 'Submitted for commercial review.'
      );

      return { success: true };
    },
    [quotations, currentActor, logActivity]
  );

  const approveQuotation = useCallback(
    (id: string, comments?: string) => {
      if (!canApproveQuotations) {
        return {
          success: false,
          error: 'Restricted Action: Only Finance and Super Admin can approve quotations.',
        };
      }

      const q = quotations.find((item) => item.id === id);
      if (!q) return { success: false, error: 'Quotation not found.' };

      if (q.status !== 'Pending Approval') {
        return { success: false, error: 'Only quotations pending approval can be approved.' };
      }

      // Creator self-approval restriction check
      if (q.preparedByEmployeeId === currentActor.id && role !== 'SUPER_ADMIN') {
        return {
          success: false,
          error: 'Segregation of duties: The quotation creator cannot self-approve their own quotation. Requires Super Admin or independent Finance authorization.',
        };
      }

      const nowIso = new Date().toISOString();
      const approvalRecord = {
        id: `qapp-${Date.now()}`,
        quotationId: id,
        actorEmployeeId: currentActor.id,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        action: 'Approved' as const,
        timestamp: nowIso,
        comments: comments || 'Approved by commercial authority.',
      };

      setQuotations((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Approved',
            approvalHistory: [...item.approvalHistory, approvalRecord],
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Quotation',
        id,
        q.quotationNumber,
        'Quotation Approved',
        comments || 'Commercial terms approved.'
      );

      return { success: true };
    },
    [canApproveQuotations, quotations, currentActor, role, logActivity]
  );

  const rejectQuotation = useCallback(
    (id: string, reason: string) => {
      if (!canApproveQuotations) {
        return { success: false, error: 'Unauthorized.' };
      }

      if (!reason.trim()) {
        return { success: false, error: 'A justification reason is required to reject a quotation.' };
      }

      const q = quotations.find((item) => item.id === id);
      if (!q) return { success: false, error: 'Quotation not found.' };

      const nowIso = new Date().toISOString();
      const approvalRecord = {
        id: `qapp-${Date.now()}`,
        quotationId: id,
        actorEmployeeId: currentActor.id,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        action: 'Rejected' as const,
        timestamp: nowIso,
        comments: reason.trim(),
      };

      setQuotations((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Rejected',
            approvalHistory: [...item.approvalHistory, approvalRecord],
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Quotation',
        id,
        q.quotationNumber,
        'Quotation Rejected',
        `Rejected with reason: ${reason}`
      );

      return { success: true };
    },
    [canApproveQuotations, quotations, currentActor, logActivity]
  );

  const recordQuotationAcceptance = useCallback(
    (id: string, notes?: string) => {
      if (!canAccessQuotations) {
        return { success: false, error: 'Unauthorized.' };
      }

      const q = quotations.find((item) => item.id === id);
      if (!q) return { success: false, error: 'Quotation not found.' };

      if (q.status !== 'Approved') {
        return {
          success: false,
          error: `Only internally approved quotations can record client acceptance. Current status: ${q.status}.`,
        };
      }

      const nowIso = new Date().toISOString();
      const acceptanceRecord = {
        id: `qapp-${Date.now()}`,
        quotationId: id,
        actorEmployeeId: currentActor.id,
        actorName: currentActor.name,
        actorRole: currentActor.designation,
        action: 'Client Accepted' as const,
        timestamp: nowIso,
        comments: notes || 'Client accepted commercial terms.',
      };

      setQuotations((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Accepted',
            approvalHistory: [...item.approvalHistory, acceptanceRecord],
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Quotation',
        id,
        q.quotationNumber,
        'Client Acceptance Recorded',
        notes || 'Client confirmed acceptance of quotation.'
      );

      return { success: true };
    },
    [canAccessQuotations, quotations, currentActor, logActivity]
  );

  // --- Invoice Operations ---

  const getInvoiceById = useCallback(
    (id: string) => invoices.find((inv) => inv.id === id),
    [invoices]
  );

  const getPaymentsForInvoice = useCallback(
    (invoiceId: string) => payments.filter((p) => p.invoiceId === invoiceId),
    [payments]
  );

  const createInvoice = useCallback(
    (payload: CreateInvoicePayload) => {
      if (!canIssueInvoices) {
        return { success: false, error: 'Unauthorized: Cannot create or issue invoices.' };
      }

      if (payload.lineItems.length === 0) {
        return { success: false, error: 'Invoice must contain at least one line item.' };
      }

      // Check cross-client association: if quotationId provided, verify client matching
      if (payload.quotationId) {
        const linkedQuote = quotations.find((q) => q.id === payload.quotationId);
        if (linkedQuote && linkedQuote.clientId !== payload.clientId) {
          return {
            success: false,
            error: `Cross-client error: Quotation belongs to ${linkedQuote.clientName}, cannot link to ${payload.clientName}.`,
          };
        }
      }

      const totals = calculateDocumentTotals(payload.lineItems, payload.supplyType);
      const newId = `inv-${Date.now()}`;
      const codeNum = String(invoices.length + 1).padStart(3, '0');
      const invoiceNumber = `DBS-INV-2024-${codeNum}`;
      const nowIso = new Date().toISOString();
      const status = payload.saveAsDraft ? 'Draft' : 'Issued';

      const newInvoice: Invoice = {
        id: newId,
        invoiceNumber,
        clientId: payload.clientId,
        clientName: payload.clientName,
        clientGstin: payload.clientGstin,
        clientBillingAddress: payload.clientBillingAddress,
        quotationId: payload.quotationId,
        quotationNumber: payload.quotationNumber,
        projectId: payload.projectId,
        projectCode: payload.projectCode,
        projectName: payload.projectName,
        dealId: payload.dealId,
        issueDate: payload.issueDate || nowIso.split('T')[0],
        dueDate: payload.dueDate,
        currency: 'INR',
        placeOfSupply: payload.placeOfSupply,
        supplyType: payload.supplyType,
        paymentTerms: payload.paymentTerms,
        notes: payload.notes,
        termsAndConditions: payload.termsAndConditions,
        lineItems: payload.lineItems,
        totals,
        status,
        issuedAt: status === 'Issued' ? nowIso : undefined,
        issuedByEmployeeId: status === 'Issued' ? currentActor.id : undefined,
        issuedByName: status === 'Issued' ? currentActor.name : undefined,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setInvoices((prev) => [newInvoice, ...prev]);

      logActivity(
        'Invoice',
        newId,
        invoiceNumber,
        status === 'Issued' ? 'Invoice Issued' : 'Invoice Draft Created',
        `${status === 'Issued' ? 'Issued' : 'Drafted'} invoice for ${payload.clientName}. Total: ₹${(totals.grandTotalPaise / 100).toLocaleString('en-IN')}`
      );

      return { success: true, invoiceId: newId };
    },
    [canIssueInvoices, invoices.length, quotations, currentActor, logActivity]
  );

  const convertQuotationToInvoice = useCallback(
    (quotationId: string, dueDate: string) => {
      if (!canIssueInvoices) {
        return { success: false, error: 'Unauthorized to issue invoices.' };
      }

      const q = quotations.find((item) => item.id === quotationId);
      if (!q) return { success: false, error: 'Quotation not found.' };

      if (q.status !== 'Approved' && q.status !== 'Accepted') {
        return {
          success: false,
          error: `Only Approved or Accepted quotations can generate an invoice. Current: ${q.status}.`,
        };
      }

      const res = createInvoice({
        clientId: q.clientId,
        clientName: q.clientName,
        clientGstin: q.clientGstin,
        clientBillingAddress: q.clientBillingAddress || 'Bengaluru HQ',
        quotationId: q.id,
        quotationNumber: q.quotationNumber,
        dealId: q.dealId,
        issueDate: new Date().toISOString().split('T')[0],
        dueDate,
        placeOfSupply: q.placeOfSupply,
        supplyType: q.supplyType,
        paymentTerms: q.paymentTerms,
        notes: `Generated from accepted quotation ${q.quotationNumber}.`,
        termsAndConditions: q.termsAndConditions,
        lineItems: q.lineItems,
        saveAsDraft: false, // Issued in demo
      });

      if (res.success && res.invoiceId) {
        // Mark quotation as invoiced
        setQuotations((prev) =>
          prev.map((item) => {
            if (item.id !== quotationId) return item;
            return {
              ...item,
              invoicedAt: new Date().toISOString(),
              generatedInvoiceId: res.invoiceId,
              status: 'Accepted',
            };
          })
        );
      }

      return res;
    },
    [canIssueInvoices, quotations, createInvoice]
  );

  const updateInvoiceDraft = useCallback(
    (id: string, updates: Partial<Invoice>) => {
      if (!canIssueInvoices) {
        return { success: false, error: 'Unauthorized.' };
      }

      const inv = invoices.find((item) => item.id === id);
      if (!inv) return { success: false, error: 'Invoice not found.' };

      if (inv.status !== 'Draft') {
        return {
          success: false,
          error: 'Core details of an Issued or Voided invoice cannot be directly edited. Use credit note or void workflow.',
        };
      }

      const nowIso = new Date().toISOString();
      const updatedLineItems = updates.lineItems || inv.lineItems;
      const updatedSupplyType = updates.supplyType || inv.supplyType;
      const recalculatedTotals = calculateDocumentTotals(updatedLineItems, updatedSupplyType);

      setInvoices((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            ...updates,
            lineItems: updatedLineItems,
            supplyType: updatedSupplyType,
            totals: recalculatedTotals,
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Invoice',
        id,
        inv.invoiceNumber,
        'Invoice Draft Updated',
        'Updated line items or billing terms.'
      );

      return { success: true };
    },
    [canIssueInvoices, invoices, logActivity]
  );

  const issueInvoice = useCallback(
    (id: string) => {
      if (!canIssueInvoices) {
        return { success: false, error: 'Unauthorized to issue invoices.' };
      }

      const inv = invoices.find((item) => item.id === id);
      if (!inv) return { success: false, error: 'Invoice not found.' };

      if (inv.status !== 'Draft') {
        return { success: false, error: `Invoice is already ${inv.status}.` };
      }

      const nowIso = new Date().toISOString();
      setInvoices((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Issued',
            issuedAt: nowIso,
            issuedByEmployeeId: currentActor.id,
            issuedByName: currentActor.name,
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Invoice',
        id,
        inv.invoiceNumber,
        'Invoice Issued in Demo',
        `Official tax invoice issued. Total: ₹${(inv.totals.grandTotalPaise / 100).toLocaleString('en-IN')}`
      );

      return { success: true };
    },
    [canIssueInvoices, invoices, currentActor, logActivity]
  );

  const voidInvoice = useCallback(
    (id: string, reason: string) => {
      if (!canVoidInvoices) {
        return { success: false, error: 'Unauthorized to void invoices.' };
      }

      if (!reason.trim()) {
        return { success: false, error: 'A justification reason is required to void an invoice.' };
      }

      const inv = invoices.find((item) => item.id === id);
      if (!inv) return { success: false, error: 'Invoice not found.' };

      // Check if payments exist
      const invPayments = payments.filter((p) => p.invoiceId === id && p.status === 'Valid');
      if (invPayments.length > 0) {
        return {
          success: false,
          error: 'Cannot void an invoice with active recorded payments. Reverse payments first.',
        };
      }

      const nowIso = new Date().toISOString();
      setInvoices((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          return {
            ...item,
            status: 'Void',
            voidReason: reason.trim(),
            voidedAt: nowIso,
            updatedAt: nowIso,
          };
        })
      );

      logActivity(
        'Invoice',
        id,
        inv.invoiceNumber,
        'Invoice Voided',
        `Voided with reason: ${reason}`
      );

      return { success: true };
    },
    [canVoidInvoices, invoices, payments, logActivity]
  );

  // --- Payment Operations ---

  const recordPayment = useCallback(
    (
      invoiceId: string,
      amountPaise: MoneyPaise,
      method: PaymentMethod,
      paymentDate: string,
      referenceNumber?: string,
      notes?: string
    ) => {
      if (!canRecordPayments) {
        return { success: false, error: 'Unauthorized: Cannot record payments.' };
      }

      const inv = invoices.find((item) => item.id === invoiceId);
      if (!inv) return { success: false, error: 'Target invoice not found.' };

      if (inv.status !== 'Issued') {
        return {
          success: false,
          error: `Payments can only be recorded against Issued invoices. Current invoice status is '${inv.status}'.`,
        };
      }

      if (amountPaise <= 0) {
        return { success: false, error: 'Payment amount must be greater than zero.' };
      }

      // Check outstanding balance
      const existingPayments = payments.filter((p) => p.invoiceId === invoiceId);
      const { outstandingPaise } = calculateInvoiceBalance(
        inv.totals.grandTotalPaise,
        existingPayments
      );

      if (amountPaise > outstandingPaise) {
        return {
          success: false,
          error: `Overpayment blocked: Proposed payment of ₹${(amountPaise / 100).toLocaleString('en-IN')} exceeds outstanding balance of ₹${(outstandingPaise / 100).toLocaleString('en-IN')}.`,
        };
      }

      const newId = `pay-${Date.now()}`;
      const codeNum = String(payments.length + 1).padStart(3, '0');
      const paymentNumber = `PAY-2024-${codeNum}`;
      const nowIso = new Date().toISOString();

      const newPayment: PaymentRecord = {
        id: newId,
        paymentNumber,
        invoiceId,
        invoiceNumber: inv.invoiceNumber,
        clientId: inv.clientId,
        clientName: inv.clientName,
        amountPaise,
        paymentDate: paymentDate || nowIso.split('T')[0],
        paymentMethod: method,
        referenceNumber,
        recordedByEmployeeId: currentActor.id,
        recordedByName: currentActor.name,
        status: 'Valid',
        notes,
        createdAt: nowIso,
      };

      setPayments((prev) => [newPayment, ...prev]);

      const isFull = amountPaise === outstandingPaise;
      logActivity(
        'Payment',
        newId,
        paymentNumber,
        isFull ? 'Invoice Settled (Full Payment)' : 'Partial Payment Recorded',
        `Recorded ₹${(amountPaise / 100).toLocaleString('en-IN')} via ${method} for ${inv.invoiceNumber}.`
      );

      return { success: true, paymentId: newId };
    },
    [canRecordPayments, invoices, payments, currentActor, logActivity]
  );

  const reversePayment = useCallback(
    (paymentId: string, reason: string) => {
      if (!canRecordPayments) {
        return { success: false, error: 'Unauthorized to reverse payments.' };
      }

      if (!reason.trim()) {
        return { success: false, error: 'A justification reason is required to reverse a payment.' };
      }

      const p = payments.find((item) => item.id === paymentId);
      if (!p) return { success: false, error: 'Payment record not found.' };

      if (p.status === 'Reversed') {
        return { success: false, error: 'Payment is already reversed.' };
      }

      const nowIso = new Date().toISOString();
      setPayments((prev) =>
        prev.map((item) => {
          if (item.id !== paymentId) return item;
          return {
            ...item,
            status: 'Reversed',
            reversalReason: reason.trim(),
            reversedAt: nowIso,
            reversedByEmployeeId: currentActor.id,
            reversedByName: currentActor.name,
          };
        })
      );

      logActivity(
        'Payment',
        paymentId,
        p.paymentNumber,
        'Payment Reversed',
        `Reversed payment of ₹${(p.amountPaise / 100).toLocaleString('en-IN')}. Reason: ${reason}`
      );

      return { success: true };
    },
    [canRecordPayments, payments, currentActor, logActivity]
  );

  const value = useMemo(
    () => ({
      quotations,
      invoices,
      payments,
      activities,
      supplierProfile: DREAM_BYTE_SUPPLIER_PROFILE,
      canAccessFinanceOverview,
      canAccessInvoices,
      canAccessQuotations,
      canApproveQuotations,
      canIssueInvoices,
      canRecordPayments,
      canVoidInvoices,
      createQuotation,
      updateQuotation,
      submitQuotationForApproval,
      approveQuotation,
      rejectQuotation,
      recordQuotationAcceptance,
      convertQuotationToInvoice,
      createInvoice,
      updateInvoiceDraft,
      issueInvoice,
      voidInvoice,
      recordPayment,
      reversePayment,
      getQuotationById,
      getInvoiceById,
      getPaymentsForInvoice,
    }),
    [
      quotations,
      invoices,
      payments,
      activities,
      canAccessFinanceOverview,
      canAccessInvoices,
      canAccessQuotations,
      canApproveQuotations,
      canIssueInvoices,
      canRecordPayments,
      canVoidInvoices,
      createQuotation,
      updateQuotation,
      submitQuotationForApproval,
      approveQuotation,
      rejectQuotation,
      recordQuotationAcceptance,
      convertQuotationToInvoice,
      createInvoice,
      updateInvoiceDraft,
      issueInvoice,
      voidInvoice,
      recordPayment,
      reversePayment,
      getQuotationById,
      getInvoiceById,
      getPaymentsForInvoice,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextType {
  const context = useContext(FinanceContext);
  if (!context) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
}
