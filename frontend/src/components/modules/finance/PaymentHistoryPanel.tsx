'use client';

/**
 * Dream Byte Solutions — Payment History Panel Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import {
  CreditCard,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  Hash,
} from 'lucide-react';
import { PaymentRecord } from '@/types/finance';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { useFinance } from '@/context/FinanceContext';

interface PaymentHistoryPanelProps {
  payments: PaymentRecord[];
  invoiceNumber: string;
}

export function PaymentHistoryPanel({
  payments,
  invoiceNumber,
}: PaymentHistoryPanelProps) {
  const { reversePayment, canRecordPayments } = useFinance();
  const [reversalTargetId, setReversalTargetId] = useState<string | null>(null);
  const [reversalReason, setReversalReason] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(
    null
  );

  const handleConfirmReversal = (paymentId: string) => {
    if (!reversalReason.trim()) {
      setFeedback({ type: 'error', msg: 'Please provide a reason for reversing this payment.' });
      return;
    }

    const res = reversePayment(paymentId, reversalReason.trim());
    if (res.success) {
      setReversalTargetId(null);
      setReversalReason('');
      setFeedback({
        type: 'success',
        msg: 'Payment reversed successfully. Outstanding invoice balance restored.',
      });
      setTimeout(() => setFeedback(null), 4000);
    } else {
      setFeedback({ type: 'error', msg: res.error || 'Failed to reverse payment.' });
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-emerald-500" />
            Payment Transaction History ({payments.length})
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Recorded receipts and payment tranches for {invoiceNumber}.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {payments.length === 0 ? (
        <div className="p-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
          No payment transactions recorded for this invoice yet.
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((p) => {
            const isReversed = p.status === 'Reversed';

            return (
              <div
                key={p.id}
                className={`p-4 rounded-xl border text-xs space-y-2 transition-colors ${
                  isReversed
                    ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75'
                    : 'bg-white dark:bg-slate-900 border-emerald-200/80 dark:border-emerald-950/80 shadow-xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {p.paymentNumber}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isReversed
                          ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400'
                          : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {p.status}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                      {p.paymentMethod}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span
                      className={`text-sm font-bold ${
                        isReversed
                          ? 'line-through text-slate-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {formatMoneyINR(p.amountPaise)}
                    </span>

                    {!isReversed && canRecordPayments && (
                      <button
                        type="button"
                        onClick={() =>
                          setReversalTargetId(reversalTargetId === p.id ? null : p.id)
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reverse
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 text-[11px] text-slate-500 flex-wrap">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    Paid on: {p.paymentDate}
                  </span>
                  {p.referenceNumber && (
                    <span className="flex items-center gap-1">
                      <Hash className="w-3 h-3 text-slate-400" />
                      Ref: {p.referenceNumber}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <User className="w-3 h-3 text-slate-400" />
                    Recorded by: {p.recordedByName}
                  </span>
                </div>

                {p.notes && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                    &quot;{p.notes}&quot;
                  </p>
                )}

                {isReversed && (
                  <div className="p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-[11px] text-rose-800 dark:text-rose-300">
                    <span className="font-bold">Reversal Reason:</span> {p.reversalReason}
                  </div>
                )}

                {/* Inline Reversal Form */}
                {reversalTargetId === p.id && !isReversed && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 mt-2 space-y-2">
                    <label className="block text-[11px] font-bold text-rose-900 dark:text-rose-200">
                      Reason for reversing payment {p.paymentNumber} *
                    </label>
                    <input
                      type="text"
                      value={reversalReason}
                      onChange={(e) => setReversalReason(e.target.value)}
                      placeholder="e.g. Bank chargeback, cheque dishonour, accidental duplicate..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 bg-white dark:bg-slate-900 text-xs focus:outline-none"
                    />
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setReversalTargetId(null)}
                        className="px-2.5 py-1 rounded text-[11px] border border-slate-300 text-slate-600"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmReversal(p.id)}
                        className="px-2.5 py-1 rounded text-[11px] bg-rose-600 text-white font-bold"
                      >
                        Confirm Reversal
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
