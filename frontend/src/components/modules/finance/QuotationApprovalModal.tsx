'use client';

/**
 * Dream Byte Solutions — Quotation Approval / Rejection Modal
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import { CheckCircle2, XCircle, X, Check, AlertCircle } from 'lucide-react';
import { Quotation } from '@/types/finance';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { useFinance } from '@/context/FinanceContext';

interface QuotationApprovalModalProps {
  isOpen: boolean;
  quotation: Quotation | null;
  mode: 'Approve' | 'Reject';
  onClose: () => void;
  onSuccess?: () => void;
}

export function QuotationApprovalModal({
  isOpen,
  quotation,
  mode,
  onClose,
  onSuccess,
}: QuotationApprovalModalProps) {
  const { approveQuotation, rejectQuotation } = useFinance();
  const [comments, setComments] = useState<string>('');
  const [error, setError] = useState<string>('');

  if (!isOpen || !quotation) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (mode === 'Reject' && !comments.trim()) {
      setError('Please provide a specific justification reason for rejection.');
      return;
    }

    const res =
      mode === 'Approve'
        ? approveQuotation(quotation.id, comments.trim() || undefined)
        : rejectQuotation(quotation.id, comments.trim());

    if (!res.success) {
      setError(res.error || 'Failed to process quotation decision.');
      return;
    }

    setComments('');
    setError('');
    onSuccess?.();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                mode === 'Approve'
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400'
                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
              }`}
            >
              {mode === 'Approve' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <XCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {mode === 'Approve' ? 'Approve Commercial Quotation' : 'Reject Commercial Quotation'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {quotation.quotationNumber} • {quotation.clientName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">Quotation Grand Total:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {formatMoneyINR(quotation.totals.grandTotalPaise)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Prepared By:</span>
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {quotation.preparedByName}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {mode === 'Approve'
                ? 'Approval Notes / Authorization Reference (Optional)'
                : 'Rejection Justification *'}
            </label>
            <textarea
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              placeholder={
                mode === 'Approve'
                  ? 'e.g. Terms verified, margins compliant with commercial guidelines...'
                  : 'e.g. Scope discount too high, payment terms not acceptable...'
              }
              rows={3}
              required={mode === 'Reject'}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs font-semibold shadow-sm transition-colors ${
                mode === 'Approve'
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              <Check className="w-4 h-4" />
              {mode === 'Approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
