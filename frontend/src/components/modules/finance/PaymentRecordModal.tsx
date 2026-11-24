'use client';

/**
 * Dream Byte Solutions — Record Payment Modal Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import {
  CreditCard,
  X,
  Check,
  AlertCircle,
  Info,
  Calendar,
  Building,
} from 'lucide-react';
import { AugmentedInvoice } from '@/lib/financeSelectors';
import {
  PaymentMethod,
  PAYMENT_METHODS,
  MoneyPaise,
} from '@/types/finance';
import {
  formatMoneyINR,
  rupeesToPaise,
  paiseToRupees,
} from '@/lib/financeCalculations';
import { useFinance } from '@/context/FinanceContext';

interface PaymentRecordModalProps {
  isOpen: boolean;
  invoice: AugmentedInvoice | null;
  onClose: () => void;
  onPaymentRecorded?: (paymentId: string) => void;
}

export function PaymentRecordModal({
  isOpen,
  invoice,
  onClose,
  onPaymentRecorded,
}: PaymentRecordModalProps) {
  const { recordPayment } = useFinance();

  const [paymentAmountRupees, setPaymentAmountRupees] = useState<number | ''>(
    invoice ? paiseToRupees(invoice.outstandingPaise) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Bank Transfer');
  const [paymentDate, setPaymentDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');

  if (!isOpen || !invoice) return null;

  const outstandingPaise = invoice.outstandingPaise;
  const outstandingRupees = paiseToRupees(outstandingPaise);

  const handleSetAmount = (rupees: number) => {
    setPaymentAmountRupees(rupees);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (paymentAmountRupees === '' || paymentAmountRupees <= 0) {
      setError('Please specify a positive payment amount in INR.');
      return;
    }

    const amountPaise = rupeesToPaise(Number(paymentAmountRupees));

    if (amountPaise > outstandingPaise) {
      setError(
        `Overpayment blocked: The payment amount (${formatMoneyINR(amountPaise)}) exceeds the current outstanding balance (${formatMoneyINR(outstandingPaise)}).`
      );
      return;
    }

    const res = recordPayment(
      invoice.id,
      amountPaise,
      paymentMethod,
      paymentDate,
      referenceNumber.trim() || undefined,
      notes.trim() || undefined
    );

    if (!res.success) {
      setError(res.error || 'Failed to record payment.');
      return;
    }

    if (onPaymentRecorded && res.paymentId) {
      onPaymentRecorded(res.paymentId);
    }
    handleClose();
  };

  const handleClose = () => {
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Record Payment
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {invoice.invoiceNumber} • {invoice.clientName}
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

        {/* Demo Notice */}
        <div className="bg-blue-50 dark:bg-blue-950/40 px-6 py-3 border-b border-blue-200 dark:border-blue-900/50 flex items-start gap-2 text-xs text-blue-800 dark:text-blue-300">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
          <span>
            <span className="font-bold">Demonstration Mode:</span> Payments are recorded in local in-memory CRM mock state only. No live payment gateways or bank accounts are debited.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Balance Summary Card */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 block">Total Invoiced:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200 text-sm">
                {formatMoneyINR(invoice.totals.grandTotalPaise)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Balance Outstanding:</span>
              <span className="font-bold text-amber-600 dark:text-amber-400 text-sm">
                {formatMoneyINR(outstandingPaise)}
              </span>
            </div>
          </div>

          {/* Payment Amount Input */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Payment Amount (INR ₹) *
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleSetAmount(outstandingRupees)}
                  className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                >
                  Full ({formatMoneyINR(outstandingPaise)})
                </button>
                {outstandingRupees > 1000 && (
                  <button
                    type="button"
                    onClick={() => handleSetAmount(Math.round(outstandingRupees / 2))}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                  >
                    50%
                  </button>
                )}
              </div>
            </div>
            <input
              type="number"
              step="0.01"
              required
              min={1}
              max={outstandingRupees}
              value={paymentAmountRupees}
              onChange={(e) =>
                setPaymentAmountRupees(e.target.value === '' ? '' : Number(e.target.value))
              }
              placeholder="e.g. 50000"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Method and Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Date *
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Reference Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Transaction Reference / UTR Number
            </label>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="e.g. HDFC-UTR-99221144 or UPI-REF-1092"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Internal Reconciliation Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Verified in bank statement, milestone 1 part payment, etc."
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              Confirm Payment Record
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
