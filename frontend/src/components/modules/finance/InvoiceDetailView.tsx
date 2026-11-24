'use client';

/**
 * Dream Byte Solutions — Invoice Detail View Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  FileCheck,
  Printer,
  CreditCard,
  Ban,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Building,
  Calendar,
  Clock,
  ExternalLink,
  ChevronRight,
  Shield,
  Layers,
} from 'lucide-react';
import { Invoice } from '@/types/finance';
import { useFinance } from '@/context/FinanceContext';
import {
  augmentInvoice,
  getInvoiceStatusBadge,
  getPaymentStatusBadge,
} from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { PaymentRecordModal } from './PaymentRecordModal';
import { PaymentHistoryPanel } from './PaymentHistoryPanel';
import { FinancePrintPreview } from './FinancePrintPreview';

interface InvoiceDetailViewProps {
  invoiceId: string;
}

export function InvoiceDetailView({ invoiceId }: InvoiceDetailViewProps) {
  const {
    invoices,
    payments,
    supplierProfile,
    canIssueInvoices,
    canRecordPayments,
    canVoidInvoices,
    issueInvoice,
    voidInvoice,
  } = useFinance();

  const rawInvoice = invoices.find((inv) => inv.id === invoiceId);

  // Modals state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState<boolean>(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isVoidModalOpen, setIsVoidModalOpen] = useState<boolean>(false);
  const [voidReason, setVoidReason] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; msg: string } | null>(
    null
  );

  if (!rawInvoice) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center max-w-lg mx-auto my-12">
        <FileCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
          Invoice Record Not Found
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          The requested invoice ID does not exist or may have been removed.
        </p>
        <Link
          href="/admin/invoices"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Invoices
        </Link>
      </div>
    );
  }

  // Real-time payment augmentation
  const invoice = augmentInvoice(rawInvoice, payments);
  const invoicePayments = payments.filter((p) => p.invoiceId === invoice.id);

  const invBadge = getInvoiceStatusBadge(invoice.status);
  const payBadge = getPaymentStatusBadge(invoice.paymentStatus);

  const handleIssueInvoice = () => {
    const res = issueInvoice(invoice.id);
    if (res.success) {
      setFeedbackMsg({ type: 'success', msg: 'Invoice issued successfully in demonstration mode.' });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } else {
      setFeedbackMsg({ type: 'error', msg: res.error || 'Failed to issue invoice.' });
    }
  };

  const handleVoidInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidReason.trim()) {
      setFeedbackMsg({ type: 'error', msg: 'Please provide a void justification.' });
      return;
    }

    const res = voidInvoice(invoice.id, voidReason.trim());
    if (res.success) {
      setIsVoidModalOpen(false);
      setVoidReason('');
      setFeedbackMsg({ type: 'success', msg: 'Invoice successfully marked as Void.' });
      setTimeout(() => setFeedbackMsg(null), 4000);
    } else {
      setFeedbackMsg({ type: 'error', msg: res.error || 'Failed to void invoice.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Top Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link
            href="/admin/invoices"
            className="hover:text-blue-600 font-medium flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Invoices
          </Link>
          <span>/</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {invoice.invoiceNumber}
          </span>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">
            {invoice.clientName}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsPrintModalOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors shadow-xs"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Sample Document
        </button>
      </div>

      {feedbackMsg && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300'
          }`}
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{feedbackMsg.msg}</span>
        </div>
      )}

      {/* Invoice Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-extrabold text-xl flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-900">
              <FileCheck className="w-7 h-7" />
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                  {invoice.invoiceNumber}
                </h1>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${invBadge.bg} ${invBadge.text} ${invBadge.border}`}
                >
                  {invBadge.label}
                </span>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${payBadge.bg} ${payBadge.text} ${payBadge.border}`}
                >
                  {payBadge.label}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mt-2 flex-wrap">
                <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {invoice.clientName}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Issued: {invoice.issueDate}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Due: {invoice.dueDate}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {invoice.status === 'Draft' && canIssueInvoices && (
              <button
                type="button"
                onClick={handleIssueInvoice}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                <CheckCircle2 className="w-4 h-4" />
                Issue Invoice in Demo
              </button>
            )}

            {invoice.status === 'Issued' &&
              invoice.outstandingPaise > 0 &&
              canRecordPayments && (
                <button
                  type="button"
                  onClick={() => setIsPaymentModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
                >
                  <CreditCard className="w-4 h-4" />
                  Record Payment
                </button>
              )}

            {invoice.status === 'Issued' && canVoidInvoices && (
              <button
                type="button"
                onClick={() => setIsVoidModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 text-xs font-semibold"
              >
                <Ban className="w-3.5 h-3.5" />
                Void Invoice
              </button>
            )}
          </div>
        </div>

        {/* Financial Balance Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Total Invoiced (INR)
            </span>
            <span className="font-bold text-slate-900 dark:text-white text-base font-mono">
              {formatMoneyINR(invoice.totals.grandTotalPaise)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Paid Amount (INR)
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400 text-base font-mono">
              {formatMoneyINR(invoice.paidAmountPaise)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Balance Outstanding
            </span>
            <span
              className={`font-extrabold text-base font-mono ${
                invoice.outstandingPaise > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'
              }`}
            >
              {formatMoneyINR(invoice.outstandingPaise)}
            </span>
          </div>

          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Due Status
            </span>
            <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
              {invoice.dueDate}
            </div>
            {invoice.daysOverdue > 0 && (
              <span className="text-[10px] text-rose-600 font-bold flex items-center gap-0.5">
                <AlertTriangle className="w-3 h-3" />
                {invoice.daysOverdue} days overdue
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid: Details + Payments History */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Line Items & Terms (2 spans) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Deliverables Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Itemized Billed Deliverables ({invoice.lineItems.length})
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-semibold uppercase text-[10px]">
                  <tr>
                    <th className="p-2.5">Description</th>
                    <th className="p-2.5 text-center">HSN/SAC</th>
                    <th className="p-2.5 text-center">Qty</th>
                    <th className="p-2.5 text-right">Unit Price</th>
                    <th className="p-2.5 text-right">Total (INR)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {invoice.lineItems.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-medium text-slate-800 dark:text-slate-200">
                        {item.description}
                      </td>
                      <td className="p-2.5 text-center font-mono text-slate-500">
                        {item.hsnSacCode || '998313'}
                      </td>
                      <td className="p-2.5 text-center">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="p-2.5 text-right font-mono">
                        {formatMoneyINR(item.unitPricePaise)}
                      </td>
                      <td className="p-2.5 text-right font-bold text-slate-900 dark:text-white font-mono">
                        {formatMoneyINR(item.lineTotalPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Payment History Panel */}
          <PaymentHistoryPanel
            payments={invoicePayments}
            invoiceNumber={invoice.invoiceNumber}
          />
        </div>

        {/* Right Column: Tax Breakdown & Commercial References */}
        <div className="space-y-6">
          {/* Detailed Tax Breakdown Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
              Tax Breakdown ({invoice.supplyType})
            </h3>

            <div className="space-y-2 font-mono">
              <div className="flex justify-between text-slate-600">
                <span className="font-sans">Subtotal:</span>
                <span>{formatMoneyINR(invoice.totals.subtotalPaise)}</span>
              </div>
              {invoice.totals.totalDiscountPaise > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span className="font-sans">Discount:</span>
                  <span>-{formatMoneyINR(invoice.totals.totalDiscountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-700 font-semibold border-t pt-1">
                <span className="font-sans">Taxable Base:</span>
                <span>{formatMoneyINR(invoice.totals.taxableAmountPaise)}</span>
              </div>
              {invoice.supplyType === 'Intra-State' ? (
                <>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span className="font-sans">CGST (9%):</span>
                    <span>{formatMoneyINR(invoice.totals.cgstPaise)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span className="font-sans">SGST (9%):</span>
                    <span>{formatMoneyINR(invoice.totals.sgstPaise)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span className="font-sans">IGST (18%):</span>
                  <span>{formatMoneyINR(invoice.totals.igstPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-900 dark:text-white font-extrabold text-sm border-t-2 pt-2">
                <span className="font-sans">Grand Total:</span>
                <span className="text-blue-600">{formatMoneyINR(invoice.totals.grandTotalPaise)}</span>
              </div>
            </div>
          </div>

          {/* Associated Deal, Quote & Project Links */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
              Commercial Associations
            </h3>

            <div className="space-y-2">
              {invoice.quotationNumber && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500">Origin Quotation:</span>
                  <Link
                    href={`/admin/quotations/${invoice.quotationId || ''}`}
                    className="font-mono font-semibold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    {invoice.quotationNumber}
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              )}

              {invoice.projectName && (
                <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800">
                  <span className="text-slate-500">Linked Project:</span>
                  <Link
                    href={`/projects/${invoice.projectId || ''}`}
                    className="font-semibold text-blue-600 hover:underline flex items-center gap-1 truncate max-w-[150px]"
                  >
                    {invoice.projectName}
                    <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              )}

              <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px] text-slate-600 space-y-1">
                <span className="font-semibold text-slate-700 block">Payment Terms:</span>
                <p>{invoice.paymentTerms}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      <PaymentRecordModal
        isOpen={isPaymentModalOpen}
        invoice={invoice}
        onClose={() => setIsPaymentModalOpen(false)}
      />

      {/* Void Invoice Confirmation Modal */}
      {isVoidModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-600 font-bold">
              <Ban className="w-5 h-5" />
              <h3>Void Invoice {invoice.invoiceNumber}</h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Voiding an issued invoice is an auditable action. The invoice number is preserved and the record is excluded from active accounts receivable.
            </p>
            <form onSubmit={handleVoidInvoice} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Justification Reason *
                </label>
                <textarea
                  required
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="e.g. Agreement restructured with client, duplicate entry, replaced by DBS-INV-2024-..."
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsVoidModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                >
                  Confirm Void
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Preview Modal */}
      <FinancePrintPreview
        isOpen={isPrintModalOpen}
        document={invoice}
        documentType="Invoice"
        supplier={supplierProfile}
        onClose={() => setIsPrintModalOpen(false)}
      />
    </div>
  );
}
