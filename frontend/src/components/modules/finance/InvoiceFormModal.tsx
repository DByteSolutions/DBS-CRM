'use client';

/**
 * Dream Byte Solutions — Invoice Form Modal Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import {
  FileCheck,
  X,
  Check,
  AlertCircle,
  Building,
  Calendar,
  Layers,
} from 'lucide-react';
import {
  FinancialLineItem,
  GSTSupplyType,
  FinancialTotals,
} from '@/types/finance';
import { useFinance } from '@/context/FinanceContext';
import { useClients } from '@/context/ClientContext';
import { useProjects } from '@/context/ProjectContext';
import { Client } from '@/types/clients';
import { Project } from '@/types/projects';
import {
  calculateDocumentTotals,
  calculateLineItem,
  formatMoneyINR,
  rupeesToPaise,
} from '@/lib/financeCalculations';
import { InvoiceLineItems } from './InvoiceLineItems';

interface InvoiceFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInvoiceCreated?: (invoiceId: string) => void;
}

export function InvoiceFormModal({
  isOpen,
  onClose,
  onInvoiceCreated,
}: InvoiceFormModalProps) {
  const { createInvoice, quotations } = useFinance();
  const { clients } = useClients();
  const { projects } = useProjects();

  const [selectedClientId, setSelectedClientId] = useState<string>(
    clients[0]?.id || 'client-acme-corp'
  );
  const [selectedQuotationId, setSelectedQuotationId] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  const todayYmd = new Date().toISOString().split('T')[0];
  const [issueDate, setIssueDate] = useState<string>(todayYmd);

  // Default due date +30 days
  const defaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  };
  const [dueDate, setDueDate] = useState<string>(defaultDueDate());

  const [placeOfSupply, setPlaceOfSupply] = useState<string>('Karnataka (29)');
  const [supplyType, setSupplyType] = useState<GSTSupplyType>('Intra-State');
  const [paymentTerms, setPaymentTerms] = useState<string>('Net 30 Days from date of invoice.');
  const [notes, setNotes] = useState<string>('Thank you for partnering with Dream Byte Solutions.');
  const [termsAndConditions, setTermsAndConditions] = useState<string>(
    'Please remit payment via RTGS/NEFT to our designated bank account within 30 days.'
  );

  // Line items state
  const defaultLineItem: FinancialLineItem = {
    id: `inv-li-${Date.now()}`,
    description: 'Cloud Software Engineering & API Development Services',
    hsnSacCode: '998313',
    quantity: 1,
    unit: 'Fixed Scope',
    unitPricePaise: rupeesToPaise(400000), // ₹4,00,000
    discountPercent: 0,
    taxRatePercent: 18,
    ...calculateLineItem({
      quantity: 1,
      unitPricePaise: rupeesToPaise(400000),
      discountPercent: 0,
      taxRatePercent: 18,
    }),
  };

  const [lineItems, setLineItems] = useState<FinancialLineItem[]>([defaultLineItem]);
  const [error, setError] = useState<string>('');

  if (!isOpen) return null;

  const selectedClient = clients.find((c: Client) => c.id === selectedClientId);

  // Approved or accepted quotations for this client
  const clientQuotations = quotations.filter(
    (q) => q.clientId === selectedClientId && (q.status === 'Approved' || q.status === 'Accepted')
  );

  // Projects for this client
  const clientProjects = projects.filter((p: Project) => p.clientId === selectedClientId);

  // Live document totals
  const documentTotals: FinancialTotals = calculateDocumentTotals(lineItems, supplyType);

  const handleSelectQuotation = (qId: string) => {
    setSelectedQuotationId(qId);
    if (!qId) return;

    const q = quotations.find((item) => item.id === qId);
    if (q) {
      setLineItems(q.lineItems);
      setPlaceOfSupply(q.placeOfSupply);
      setSupplyType(q.supplyType);
      setPaymentTerms(q.paymentTerms);
    }
  };

  const handlePlaceOfSupplyChange = (place: string) => {
    setPlaceOfSupply(place);
    if (place.includes('Karnataka') || place.includes('29')) {
      setSupplyType('Intra-State');
    } else {
      setSupplyType('Inter-State');
    }
  };

  const handleSubmit = (e: React.FormEvent, saveAsDraft: boolean) => {
    e.preventDefault();
    setError('');

    if (!selectedClient) {
      setError('Please select a valid client.');
      return;
    }

    if (lineItems.length === 0) {
      setError('Invoice must have at least one line item.');
      return;
    }

    const linkedQuote = quotations.find((q) => q.id === selectedQuotationId);
    const linkedProject = projects.find((p: Project) => p.id === selectedProjectId);

    const res = createInvoice({
      clientId: selectedClient.id,
      clientName: selectedClient.companyName,
      clientGstin: selectedClient.taxIdOrGst || '29AABCA1234B1Z2',
      clientBillingAddress: `${selectedClient.billingAddress?.city || 'Bengaluru'}, ${selectedClient.billingAddress?.state || 'Karnataka'}`,
      quotationId: linkedQuote?.id,
      quotationNumber: linkedQuote?.quotationNumber,
      projectId: linkedProject?.id,
      projectCode: linkedProject?.projectCode,
      projectName: linkedProject?.name,
      issueDate,
      dueDate,
      placeOfSupply,
      supplyType,
      paymentTerms: paymentTerms.trim(),
      notes: notes.trim() || undefined,
      termsAndConditions: termsAndConditions.trim() || undefined,
      lineItems,
      saveAsDraft,
    });

    if (!res.success) {
      setError(res.error || 'Failed to create invoice.');
      return;
    }

    if (onInvoiceCreated && res.invoiceId) {
      onInvoiceCreated(res.invoiceId);
    }
    handleClose();
  };

  const handleClose = () => {
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <FileCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Create Tax Billing Invoice
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official billing document with GST breakdown and due dates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => handleSubmit(e, false)} className="p-6 space-y-5 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Client & Quotation / Project Linkage */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Client *
              </label>
              <select
                value={selectedClientId}
                onChange={(e) => {
                  setSelectedClientId(e.target.value);
                  setSelectedQuotationId('');
                  setSelectedProjectId('');
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {clients.map((c: Client) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                From Quotation (Optional)
              </label>
              <select
                value={selectedQuotationId}
                onChange={(e) => handleSelectQuotation(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">Direct Invoice (No quote)</option>
                {clientQuotations.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.quotationNumber} (₹{(q.totals.grandTotalPaise / 100).toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Related Project (Optional)
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="">No linked project</option>
                {clientProjects.map((p: Project) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dates & Supply Location */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Issue Date *
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Due Date *
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Place of Supply
              </label>
              <select
                value={placeOfSupply}
                onChange={(e) => handlePlaceOfSupplyChange(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="Karnataka (29)">Karnataka (29) — Intra-State (CGST + SGST)</option>
                <option value="Maharashtra (27)">Maharashtra (27) — Inter-State (IGST)</option>
                <option value="Delhi (07)">Delhi (07) — Inter-State (IGST)</option>
                <option value="Tamil Nadu (33)">Tamil Nadu (33) — Inter-State (IGST)</option>
                <option value="Telangana (36)">Telangana (36) — Inter-State (IGST)</option>
                <option value="Other State (99)">Other State — Inter-State (IGST)</option>
              </select>
            </div>
          </div>

          {/* Line Items */}
          <InvoiceLineItems items={lineItems} onChange={setLineItems} />

          {/* Document Totals summary */}
          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-xs space-y-1.5 ml-auto sm:w-80">
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {formatMoneyINR(documentTotals.subtotalPaise)}
              </span>
            </div>
            {documentTotals.totalDiscountPaise > 0 && (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>Total Discount:</span>
                <span>-{formatMoneyINR(documentTotals.totalDiscountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Taxable Base:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {formatMoneyINR(documentTotals.taxableAmountPaise)}
              </span>
            </div>
            {supplyType === 'Intra-State' ? (
              <>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>CGST (9%):</span>
                  <span>{formatMoneyINR(documentTotals.cgstPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>SGST (9%):</span>
                  <span>{formatMoneyINR(documentTotals.sgstPaise)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>IGST (18%):</span>
                <span>{formatMoneyINR(documentTotals.igstPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-900 dark:text-white font-bold text-sm pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>Grand Total (INR):</span>
              <span className="text-blue-600 dark:text-blue-400">
                {formatMoneyINR(documentTotals.grandTotalPaise)}
              </span>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, true)}
              className="px-4 py-2 rounded-xl border border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
            >
              Save as Draft
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Issue Invoice in Demo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
