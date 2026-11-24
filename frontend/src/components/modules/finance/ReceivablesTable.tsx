'use client';

/**
 * Dream Byte Solutions — Accounts Receivable & Outstanding Payments Component
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  AlertTriangle,
  CreditCard,
  Building,
  Calendar,
  ExternalLink,
  Plus,
  Filter,
} from 'lucide-react';
import { AugmentedInvoice, getPaymentStatusBadge } from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';

interface ReceivablesTableProps {
  receivables: AugmentedInvoice[];
  onRecordPayment: (invoice: AugmentedInvoice) => void;
  activeFilter: 'All' | 'Due Soon' | 'Overdue' | 'Partially Paid' | 'Unpaid';
  onFilterChange: (mode: 'All' | 'Due Soon' | 'Overdue' | 'Partially Paid' | 'Unpaid') => void;
}

export function ReceivablesTable({
  receivables,
  onRecordPayment,
  activeFilter,
  onFilterChange,
}: ReceivablesTableProps) {
  const filterTabs: Array<{ id: ReceivablesTableProps['activeFilter']; label: string }> = [
    { id: 'All', label: 'All Outstanding' },
    { id: 'Due Soon', label: 'Due Soon' },
    { id: 'Overdue', label: 'Overdue' },
    { id: 'Partially Paid', label: 'Partially Paid' },
    { id: 'Unpaid', label: 'Unpaid' },
  ];

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden space-y-4 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            Accounts Receivable & Outstanding Balances
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Active issued invoices with unpaid or partially settled balances.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => onFilterChange(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                activeFilter === tab.id
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {receivables.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500">
          No outstanding invoices matching the &quot;{activeFilter}&quot; filter criteria.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3">Total Invoiced</th>
                <th className="px-4 py-3">Paid Amount</th>
                <th className="px-4 py-3">Balance Due</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {receivables.map((inv) => {
                const statusBadge = getPaymentStatusBadge(inv.paymentStatus);

                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/admin/invoices/${inv.id}`}
                        className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 font-mono transition-colors"
                      >
                        {inv.invoiceNumber}
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </Link>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Issued: {inv.issueDate}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inv.clientName}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {inv.clientId}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-700 dark:text-slate-300">
                        {inv.dueDate}
                      </div>
                      {inv.daysOverdue > 0 && (
                        <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3 h-3" />
                          {inv.daysOverdue} days overdue
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 font-medium text-slate-800 dark:text-slate-200">
                      {formatMoneyINR(inv.totals.grandTotalPaise)}
                    </td>

                    <td className="px-4 py-3.5 text-emerald-600 dark:text-emerald-400 font-medium">
                      {formatMoneyINR(inv.paidAmountPaise)}
                    </td>

                    <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white">
                      {formatMoneyINR(inv.outstandingPaise)}
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                      >
                        {statusBadge.label}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onRecordPayment(inv)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-xs transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        Record Payment
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
