'use client';

/**
 * Dream Byte Solutions — Finance Overview Dashboard Workspace
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Receipt,
  FileCheck,
  CreditCard,
  Plus,
  Clock,
  AlertTriangle,
  Info,
  ChevronRight,
  Download,
} from 'lucide-react';
import { useFinance } from '@/context/FinanceContext';
import {
  deriveFinanceKpis,
  filterReceivables,
  AugmentedInvoice,
  augmentInvoice,
  getInvoiceStatusBadge,
  getPaymentStatusBadge,
} from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { FinanceKpiCards } from './FinanceKpiCards';
import { ReceivablesTable } from './ReceivablesTable';
import { PaymentRecordModal } from './PaymentRecordModal';
import { FinanceActivityTimeline } from './FinanceActivityTimeline';

export function FinanceOverview() {
  const {
    invoices,
    payments,
    quotations,
    activities,
    canAccessQuotations,
    canIssueInvoices,
  } = useFinance();

  // Receivables filter
  const [receivablesFilter, setReceivablesFilter] = useState<
    'All' | 'Due Soon' | 'Overdue' | 'Partially Paid' | 'Unpaid'
  >('All');

  // KPI Active selection
  const [kpiFilter, setKpiFilter] = useState<string>('outstanding');

  // Payment Modal
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<AugmentedInvoice | null>(
    null
  );

  // Derived KPIs
  const kpis = useMemo(
    () => deriveFinanceKpis(invoices, payments, quotations),
    [invoices, payments, quotations]
  );

  // Receivables list
  const receivables = useMemo(
    () => filterReceivables(invoices, payments, receivablesFilter),
    [invoices, payments, receivablesFilter]
  );

  // Recent Invoices (last 4)
  const recentInvoices = useMemo(
    () => invoices.slice(0, 4).map((inv) => augmentInvoice(inv, payments)),
    [invoices, payments]
  );

  // Export CSV handler for receivables
  const handleExportReceivables = () => {
    if (receivables.length === 0) return;

    const headers = [
      'Invoice Number',
      'Client Name',
      'Issue Date',
      'Due Date',
      'Total Amount (INR)',
      'Paid Amount (INR)',
      'Outstanding Balance (INR)',
      'Payment Status',
      'Days Overdue',
    ];

    const rows = receivables.map((inv) => [
      `"${inv.invoiceNumber}"`,
      `"${inv.clientName.replace(/"/g, '""')}"`,
      `"${inv.issueDate}"`,
      `"${inv.dueDate}"`,
      (inv.totals.grandTotalPaise / 100).toFixed(2),
      (inv.paidAmountPaise / 100).toFixed(2),
      (inv.outstandingPaise / 100).toFixed(2),
      `"${inv.paymentStatus}"`,
      inv.daysOverdue,
    ]);

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DreamByte_Accounts_Receivable_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Critical Financial Invariants Distinction Banner */}
      <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-2xl p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
        <div className="text-xs text-blue-900 dark:text-blue-300 space-y-1">
          <span className="font-bold">Key Financial Invariants & Distinctions:</span>
          <p className="text-blue-800 dark:text-blue-300/90 leading-relaxed">
            Active Pipeline Value is not invoiced revenue • Won Deal Value is not cash collected • Quotation Value is not a confirmed payment • An issued invoice is not automatically paid • Recorded demo payments are local mock representations only.
          </p>
        </div>
      </div>

      {/* Executive 6 KPI Cards Grid */}
      <FinanceKpiCards
        kpis={kpis}
        activeFilter={kpiFilter}
        onSelectFilter={(f) => {
          setKpiFilter(f);
          if (f === 'overdue') setReceivablesFilter('Overdue');
          else if (f === 'unpaid') setReceivablesFilter('Unpaid');
          else if (f === 'partial') setReceivablesFilter('Partially Paid');
          else setReceivablesFilter('All');
        }}
      />

      {/* Quick Action Navigation Strip */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Quick Commercial Actions:
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportReceivables}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Export Receivables
          </button>

          {canAccessQuotations && (
            <Link
              href="/admin/quotations"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold hover:bg-slate-200 transition-colors"
            >
              <Receipt className="w-3.5 h-3.5" />
              Manage Quotations
            </Link>
          )}

          {canIssueInvoices && (
            <Link
              href="/admin/invoices"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-xs"
            >
              <FileCheck className="w-3.5 h-3.5" />
              Manage Invoices
            </Link>
          )}
        </div>
      </div>

      {/* Accounts Receivable Table Component */}
      <ReceivablesTable
        receivables={receivables}
        activeFilter={receivablesFilter}
        onFilterChange={setReceivablesFilter}
        onRecordPayment={(inv) => setSelectedInvoiceForPayment(inv)}
      />

      {/* Side-by-Side Snapshot: Recent Invoices & Commercial Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Invoices Snapshot */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-blue-500" />
              Recent Billing Invoices
            </h3>
            <Link
              href="/admin/invoices"
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              View All
              <ChevronRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-3">
            {recentInvoices.map((inv) => {
              const statusBadge = getPaymentStatusBadge(inv.paymentStatus);

              return (
                <div
                  key={inv.id}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/40 flex items-center justify-between text-xs"
                >
                  <div>
                    <Link
                      href={`/admin/invoices/${inv.id}`}
                      className="font-bold text-slate-900 dark:text-white hover:text-blue-600 font-mono"
                    >
                      {inv.invoiceNumber}
                    </Link>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {inv.clientName} • Due {inv.dueDate}
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-bold font-mono text-slate-900 dark:text-white">
                      {formatMoneyINR(inv.totals.grandTotalPaise)}
                    </div>
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold mt-0.5 ${statusBadge.bg} ${statusBadge.text}`}
                    >
                      {statusBadge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Commercial Activity Timeline */}
        <FinanceActivityTimeline activities={activities.slice(0, 5)} />
      </div>

      {/* Payment Recording Modal */}
      <PaymentRecordModal
        isOpen={!!selectedInvoiceForPayment}
        invoice={selectedInvoiceForPayment}
        onClose={() => setSelectedInvoiceForPayment(null)}
      />
    </div>
  );
}
