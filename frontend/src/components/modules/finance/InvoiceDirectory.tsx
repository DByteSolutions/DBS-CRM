'use client';

/**
 * Dream Byte Solutions — Invoice Directory Component (Table & Card Views)
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState } from 'react';
import Link from 'next/link';
import {
  LayoutList,
  LayoutGrid,
  Search,
  ExternalLink,
  ChevronRight,
  Plus,
  CreditCard,
  FileCheck,
  AlertTriangle,
  Building,
  Calendar,
  ArrowUpDown,
  Filter,
} from 'lucide-react';
import {
  Invoice,
  InvoiceStatus,
  PaymentStatus,
  INVOICE_STATUSES,
  PAYMENT_STATUSES,
  PaymentRecord,
} from '@/types/finance';
import {
  filterInvoices,
  getInvoiceStatusBadge,
  getPaymentStatusBadge,
  AugmentedInvoice,
} from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { useFinance } from '@/context/FinanceContext';
import { PaymentRecordModal } from './PaymentRecordModal';

interface InvoiceDirectoryProps {
  invoices: Invoice[];
  payments: PaymentRecord[];
  onOpenCreateModal: () => void;
}

export function InvoiceDirectory({
  invoices,
  payments,
  onOpenCreateModal,
}: InvoiceDirectoryProps) {
  const { canRecordPayments, canIssueInvoices } = useFinance();

  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<InvoiceStatus | 'All'>('All');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<PaymentStatus | 'All'>('All');
  const [clientFilter, setClientFilter] = useState<string | 'All'>('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'outstanding' | 'client'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Payment recording modal
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<AugmentedInvoice | null>(
    null
  );

  // Unique clients
  const uniqueClients = Array.from(
    new Set(invoices.map((inv) => JSON.stringify({ id: inv.clientId, name: inv.clientName })))
  ).map((str) => JSON.parse(str));

  // Augmented & Filtered Invoices
  const filteredInvoices = filterInvoices(invoices, payments, {
    searchQuery,
    invoiceStatus: invoiceStatusFilter,
    paymentStatus: paymentStatusFilter,
    clientId: clientFilter,
    sortBy,
    sortDirection,
  });

  const handleToggleSort = (newSortBy: typeof sortBy) => {
    if (sortBy === newSortBy) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(newSortBy);
      setSortDirection('desc');
    }
  };

  return (
    <div className="space-y-4">
      {/* Directory Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by invoice #, client, quotation # or project..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Invoice Status */}
            <select
              value={invoiceStatusFilter}
              onChange={(e) => setInvoiceStatusFilter(e.target.value as InvoiceStatus | 'All')}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="All">All Invoices</option>
              {INVOICE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Payment Status */}
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value as PaymentStatus | 'All')}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="All">All Payment States</option>
              {PAYMENT_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Client Filter */}
            <select
              value={clientFilter}
              onChange={(e) => setClientFilter(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="All">All Clients</option>
              {uniqueClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Sort toggle */}
            <button
              type="button"
              onClick={() => handleToggleSort('outstanding')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors ${
                sortBy === 'outstanding'
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Sort by outstanding balance"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Balance</span>
            </button>

            {/* View Mode Toggle */}
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg text-xs transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Table View"
              >
                <LayoutList className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                className={`p-1.5 rounded-lg text-xs transition-colors ${
                  viewMode === 'card'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                }`}
                title="Card View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Results summary */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredInvoices.length}</span> invoice{filteredInvoices.length === 1 ? '' : 's'}
          </span>
          {(searchQuery ||
            invoiceStatusFilter !== 'All' ||
            paymentStatusFilter !== 'All' ||
            clientFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setInvoiceStatusFilter('All');
                setPaymentStatusFilter('All');
                setClientFilter('All');
              }}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {filteredInvoices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
            No invoices found
          </p>
          <p className="text-xs text-slate-500 mb-4">
            Try adjusting your search criteria or create a new invoice draft.
          </p>
          {canIssueInvoices && (
            <button
              type="button"
              onClick={onOpenCreateModal}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
            >
              Create Invoice
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Invoice Number</th>
                  <th className="px-4 py-3">Client & Project</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Invoiced (INR)</th>
                  <th className="px-4 py-3">Paid (INR)</th>
                  <th className="px-4 py-3">Balance Due</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredInvoices.map((inv) => {
                  const invBadge = getInvoiceStatusBadge(inv.status);
                  const payBadge = getPaymentStatusBadge(inv.paymentStatus);

                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/invoices/${inv.id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 font-mono flex items-center gap-1 transition-colors"
                        >
                          {inv.invoiceNumber}
                          <ExternalLink className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100" />
                        </Link>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-semibold ${invBadge.bg} ${invBadge.text}`}
                          >
                            {invBadge.label}
                          </span>
                          {inv.quotationNumber && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              QT: {inv.quotationNumber}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {inv.clientName}
                        </div>
                        {inv.projectName && (
                          <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[180px]">
                            {inv.projectName}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="text-slate-700 dark:text-slate-300">
                          Issued: {inv.issueDate}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                          Due: {inv.dueDate}
                          {inv.daysOverdue > 0 && (
                            <span className="text-rose-600 font-bold">
                              ({inv.daysOverdue}d overdue)
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 font-bold text-slate-900 dark:text-white font-mono">
                        {formatMoneyINR(inv.totals.grandTotalPaise)}
                      </td>

                      <td className="px-4 py-3.5 text-emerald-600 dark:text-emerald-400 font-mono font-medium">
                        {formatMoneyINR(inv.paidAmountPaise)}
                      </td>

                      <td className="px-4 py-3.5 font-bold font-mono">
                        <span
                          className={
                            inv.outstandingPaise > 0
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-400'
                          }
                        >
                          {formatMoneyINR(inv.outstandingPaise)}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${payBadge.bg} ${payBadge.text} ${payBadge.border}`}
                        >
                          {payBadge.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {inv.status === 'Issued' &&
                            inv.outstandingPaise > 0 &&
                            canRecordPayments && (
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceForPayment(inv)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-xs transition-colors"
                              >
                                Pay
                              </button>
                            )}

                          <Link
                            href={`/admin/invoices/${inv.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                          >
                            Details
                            <ChevronRight className="w-3 h-3" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* CARD VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInvoices.map((inv) => {
            const invBadge = getInvoiceStatusBadge(inv.status);
            const payBadge = getPaymentStatusBadge(inv.paymentStatus);

            return (
              <div
                key={inv.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <Link
                        href={`/admin/invoices/${inv.id}`}
                        className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 font-mono transition-colors"
                      >
                        {inv.invoiceNumber}
                      </Link>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {inv.clientName}
                      </div>
                    </div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${payBadge.bg} ${payBadge.text} ${payBadge.border}`}
                    >
                      {payBadge.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs font-mono">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span className="font-sans">Total Invoiced:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMoneyINR(inv.totals.grandTotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span className="font-sans">Paid Amount:</span>
                      <span className="text-emerald-600 font-medium">
                        {formatMoneyINR(inv.paidAmountPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span className="font-sans">Balance Due:</span>
                      <span className="font-bold text-amber-600">
                        {formatMoneyINR(inv.outstandingPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-500 text-[11px] font-sans">
                      <span>Due Date:</span>
                      <span>
                        {inv.dueDate}{' '}
                        {inv.daysOverdue > 0 && `(${inv.daysOverdue}d overdue)`}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${invBadge.bg} ${invBadge.text}`}
                  >
                    {invBadge.label}
                  </span>

                  <div className="flex items-center gap-2">
                    {inv.status === 'Issued' &&
                      inv.outstandingPaise > 0 &&
                      canRecordPayments && (
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceForPayment(inv)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Record Pay
                        </button>
                      )}
                    <Link
                      href={`/admin/invoices/${inv.id}`}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      View
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Record Payment Modal */}
      <PaymentRecordModal
        isOpen={!!selectedInvoiceForPayment}
        invoice={selectedInvoiceForPayment}
        onClose={() => setSelectedInvoiceForPayment(null)}
      />
    </div>
  );
}
