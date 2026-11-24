'use client';

/**
 * Dream Byte Solutions — Quotation Detail View Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  Printer,
  CheckCircle2,
  XCircle,
  FileCheck,
  Send,
  Building,
  Calendar,
  User,
  Shield,
  Clock,
  ExternalLink,
  ChevronRight,
  Info,
} from 'lucide-react';
import { Quotation } from '@/types/finance';
import { useFinance } from '@/context/FinanceContext';
import { getQuotationStatusBadge } from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { QuotationApprovalModal } from './QuotationApprovalModal';
import { FinancePrintPreview } from './FinancePrintPreview';

interface QuotationDetailViewProps {
  quotationId: string;
}

export function QuotationDetailView({ quotationId }: QuotationDetailViewProps) {
  const router = useRouter();
  const {
    quotations,
    supplierProfile,
    canApproveQuotations,
    canAccessQuotations,
    canIssueInvoices,
    submitQuotationForApproval,
    recordQuotationAcceptance,
    convertQuotationToInvoice,
  } = useFinance();

  const quotation = quotations.find((q) => q.id === quotationId);

  // Modals state
  const [approvalModalState, setApprovalModalState] = useState<{
    isOpen: boolean;
    mode: 'Approve' | 'Reject';
  }>({ isOpen: false, mode: 'Approve' });

  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [isAcceptanceModalOpen, setIsAcceptanceModalOpen] = useState<boolean>(false);
  const [acceptanceNotes, setAcceptanceNotes] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<string>('');

  if (!quotation) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center max-w-lg mx-auto my-12">
        <Receipt className="w-10 h-10 text-slate-300 mx-auto mb-3" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
          Quotation Record Not Found
        </h3>
        <p className="text-xs text-slate-500 mb-6">
          The requested quotation ID does not exist or may have been deleted.
        </p>
        <Link
          href="/admin/quotations"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Quotations
        </Link>
      </div>
    );
  }

  const badge = getQuotationStatusBadge(quotation.status);

  const handleRecordAcceptance = (e: React.FormEvent) => {
    e.preventDefault();
    const res = recordQuotationAcceptance(quotation.id, acceptanceNotes.trim() || undefined);
    if (res.success) {
      setIsAcceptanceModalOpen(false);
      setAcceptanceNotes('');
      setFeedbackMsg('Client acceptance recorded successfully.');
      setTimeout(() => setFeedbackMsg(''), 4000);
    }
  };

  const handleConvertToInvoice = () => {
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 30);
    const dueDateStr = defaultDue.toISOString().split('T')[0];

    const res = convertQuotationToInvoice(quotation.id, dueDateStr);
    if (res.success && res.invoiceId) {
      router.push(`/admin/invoices/${res.invoiceId}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link
            href="/admin/quotations"
            className="hover:text-blue-600 font-medium flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quotations
          </Link>
          <span>/</span>
          <span className="font-mono text-slate-700 dark:text-slate-300">
            {quotation.quotationNumber}
          </span>
          <span>/</span>
          <span className="text-slate-900 dark:text-white font-semibold">
            {quotation.clientName}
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
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {/* Hero Header Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-extrabold text-xl flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-900">
              <Receipt className="w-7 h-7" />
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                  {quotation.quotationNumber}
                </h1>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {badge.label}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  {quotation.serviceCategory}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 mt-2 flex-wrap">
                <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                  <Building className="w-3.5 h-3.5 text-slate-400" />
                  {quotation.clientName}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  Quoted: {quotation.quotationDate}
                </span>
                <span>•</span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Valid Until: {quotation.validUntil}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {quotation.status === 'Draft' && (
              <button
                type="button"
                onClick={() => submitQuotationForApproval(quotation.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                Submit for Approval
              </button>
            )}

            {quotation.status === 'Pending Approval' && canApproveQuotations && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setApprovalModalState({ isOpen: true, mode: 'Approve' })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve Quotation
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setApprovalModalState({ isOpen: true, mode: 'Reject' })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-600 hover:bg-rose-50 text-xs font-semibold"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Reject
                </button>
              </>
            )}

            {quotation.status === 'Approved' && (
              <button
                type="button"
                onClick={() => setIsAcceptanceModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Record Client Acceptance
              </button>
            )}

            {(quotation.status === 'Accepted' || quotation.status === 'Approved') &&
              !quotation.generatedInvoiceId &&
              canIssueInvoices && (
                <button
                  type="button"
                  onClick={handleConvertToInvoice}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-sm"
                >
                  <FileCheck className="w-4 h-4" />
                  Generate Invoice
                </button>
              )}

            {quotation.generatedInvoiceId && (
              <Link
                href={`/admin/invoices/${quotation.generatedInvoiceId}`}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-semibold"
              >
                View Generated Invoice
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* Amount Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Subtotal
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
              {formatMoneyINR(quotation.totals.subtotalPaise)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Discounts Applied
            </span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400 text-sm">
              -{formatMoneyINR(quotation.totals.totalDiscountPaise)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Total GST ({quotation.supplyType})
            </span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
              {formatMoneyINR(quotation.totals.totalTaxPaise)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Grand Total (INR)
            </span>
            <span className="font-bold text-blue-600 dark:text-blue-400 text-base">
              {formatMoneyINR(quotation.totals.grandTotalPaise)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Grid: Line Items & Commercial Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Line Items (2 spans) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Itemized Deliverables & Pricing ({quotation.lineItems.length})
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
                  {quotation.lineItems.map((item) => (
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

          {/* Scope and Terms */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 text-xs">
            <div>
              <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] block mb-1">
                Project Scope & Deliverable Summary
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                {quotation.projectScopeSummary}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] block mb-1">
                Commercial Payment Terms
              </span>
              <p className="text-slate-700 dark:text-slate-300">
                {quotation.paymentTerms}
              </p>
            </div>

            {quotation.termsAndConditions && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] block mb-1">
                  Terms & Conditions
                </span>
                <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                  {quotation.termsAndConditions}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Calculations & Approval Trail */}
        <div className="space-y-6">
          {/* Detailed Tax Breakdown Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
              Taxable Breakdown ({quotation.supplyType})
            </h3>

            <div className="space-y-2 font-mono">
              <div className="flex justify-between text-slate-600">
                <span className="font-sans">Subtotal:</span>
                <span>{formatMoneyINR(quotation.totals.subtotalPaise)}</span>
              </div>
              {quotation.totals.totalDiscountPaise > 0 && (
                <div className="flex justify-between text-emerald-600 font-medium">
                  <span className="font-sans">Discounts:</span>
                  <span>-{formatMoneyINR(quotation.totals.totalDiscountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-700 font-semibold border-t pt-1">
                <span className="font-sans">Taxable Base:</span>
                <span>{formatMoneyINR(quotation.totals.taxableAmountPaise)}</span>
              </div>
              {quotation.supplyType === 'Intra-State' ? (
                <>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span className="font-sans">CGST (9%):</span>
                    <span>{formatMoneyINR(quotation.totals.cgstPaise)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-[11px]">
                    <span className="font-sans">SGST (9%):</span>
                    <span>{formatMoneyINR(quotation.totals.sgstPaise)}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-slate-500 text-[11px]">
                  <span className="font-sans">IGST (18%):</span>
                  <span>{formatMoneyINR(quotation.totals.igstPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-900 dark:text-white font-extrabold text-sm border-t-2 pt-2">
                <span className="font-sans">Grand Total:</span>
                <span className="text-blue-600">{formatMoneyINR(quotation.totals.grandTotalPaise)}</span>
              </div>
            </div>
          </div>

          {/* Approval History Timeline */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4 text-xs">
            <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[10px]">
              Internal Approval Audit Trail ({quotation.approvalHistory.length})
            </h3>

            {quotation.approvalHistory.length === 0 ? (
              <p className="text-slate-400 text-xs italic">
                No approval actions recorded yet. Quotation in Draft status.
              </p>
            ) : (
              <div className="relative pl-5 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                {quotation.approvalHistory.map((rec) => (
                  <div key={rec.id} className="relative">
                    <span className="absolute -left-5 top-1 w-2.5 h-2.5 rounded-full bg-blue-600 ring-4 ring-white dark:ring-slate-900" />
                    <div className="font-semibold text-slate-800 dark:text-slate-200">
                      {rec.action}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(rec.timestamp).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      By {rec.actorName} ({rec.actorRole})
                    </div>
                    {rec.comments && (
                      <p className="text-[11px] text-slate-700 dark:text-slate-300 italic mt-1 bg-slate-50 dark:bg-slate-800 p-2 rounded">
                        &quot;{rec.comments}&quot;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Record Acceptance Modal */}
      {isAcceptanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Record Client Quotation Acceptance
            </h3>
            <p className="text-xs text-slate-500">
              Confirm that the client has approved and signed off on this quotation.
            </p>
            <form onSubmit={handleRecordAcceptance} className="space-y-4">
              <textarea
                value={acceptanceNotes}
                onChange={(e) => setAcceptanceNotes(e.target.value)}
                placeholder="e.g. Work Order WO-2024 received, signed by Client VP Engineering..."
                rows={3}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAcceptanceModalOpen(false)}
                  className="px-4 py-2 rounded-xl border text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  Confirm Acceptance
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approval / Rejection Modal */}
      <QuotationApprovalModal
        isOpen={approvalModalState.isOpen}
        quotation={quotation}
        mode={approvalModalState.mode}
        onClose={() =>
          setApprovalModalState({ isOpen: false, mode: 'Approve' })
        }
      />

      {/* Print Preview Modal */}
      <FinancePrintPreview
        isOpen={isPrintModalOpen}
        document={quotation}
        documentType="Quotation"
        supplier={supplierProfile}
        onClose={() => setIsPrintModalOpen(false)}
      />
    </div>
  );
}
