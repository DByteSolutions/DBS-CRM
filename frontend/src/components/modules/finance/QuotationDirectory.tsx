'use client';

/**
 * Dream Byte Solutions — Quotations Directory Component (Table & Card Views)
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
  Send,
  CheckCircle2,
  XCircle,
  FileCheck,
  Building,
  Calendar,
  User,
  ArrowUpDown,
  Filter,
  Plus,
} from 'lucide-react';
import {
  Quotation,
  QuotationStatus,
  QUOTATION_STATUSES,
} from '@/types/finance';
import {
  filterQuotations,
  getQuotationStatusBadge,
} from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';
import { useFinance } from '@/context/FinanceContext';
import { QuotationApprovalModal } from './QuotationApprovalModal';

interface QuotationDirectoryProps {
  quotations: Quotation[];
  onOpenCreateModal: () => void;
  onConvertQuotation?: (quotation: Quotation) => void;
}

export function QuotationDirectory({
  quotations,
  onOpenCreateModal,
  onConvertQuotation,
}: QuotationDirectoryProps) {
  const { canApproveQuotations, submitQuotationForApproval } = useFinance();

  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<QuotationStatus | 'All'>('All');
  const [clientFilter, setClientFilter] = useState<string | 'All'>('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount' | 'client' | 'number'>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  // Approval modal state
  const [approvalModalState, setApprovalModalState] = useState<{
    isOpen: boolean;
    quotation: Quotation | null;
    mode: 'Approve' | 'Reject';
  }>({ isOpen: false, quotation: null, mode: 'Approve' });

  // Unique clients
  const uniqueClients = Array.from(
    new Set(quotations.map((q) => JSON.stringify({ id: q.clientId, name: q.clientName })))
  ).map((str) => JSON.parse(str));

  // Filtered
  const filteredQuotations = filterQuotations(quotations, {
    searchQuery,
    status: statusFilter,
    clientId: clientFilter,
    sortBy,
    sortDirection,
  });

  const handleToggleSort = (newSortBy: 'date' | 'amount' | 'client' | 'number') => {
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
              placeholder="Search by quote #, client, deal or prepared by..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Status Dropdown */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as QuotationStatus | 'All')}
              className="px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
            >
              <option value="All">All Statuses</option>
              {QUOTATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {/* Client Dropdown */}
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
              onClick={() => handleToggleSort('amount')}
              className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1 transition-colors ${
                sortBy === 'amount'
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Sort by amount"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Amount</span>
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
            Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{filteredQuotations.length}</span> quotation{filteredQuotations.length === 1 ? '' : 's'}
          </span>
          {(searchQuery || statusFilter !== 'All' || clientFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setClientFilter('All');
              }}
              className="text-xs text-blue-600 hover:underline font-medium"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {filteredQuotations.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center shadow-sm">
          <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
            No quotations found
          </p>
          <p className="text-xs text-slate-500 mb-4">
            Try adjusting your search criteria or create a new quotation.
          </p>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors shadow-sm"
          >
            Create Quotation
          </button>
        </div>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3">Quotation Number</th>
                  <th className="px-4 py-3">Client & Scope</th>
                  <th className="px-4 py-3">Dates</th>
                  <th className="px-4 py-3">Total Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Prepared By</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredQuotations.map((q) => {
                  const badge = getQuotationStatusBadge(q.status);

                  return (
                    <tr
                      key={q.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/admin/quotations/${q.id}`}
                          className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 font-mono flex items-center gap-1 transition-colors"
                        >
                          {q.quotationNumber}
                          <ExternalLink className="w-3 h-3 text-slate-400 opacity-0 group-hover:opacity-100" />
                        </Link>
                        {q.dealTitle && (
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[150px]">
                            Deal: {q.dealTitle}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {q.clientName}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[200px]">
                          {q.serviceCategory}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="text-slate-700 dark:text-slate-300">
                          {q.quotationDate}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Valid: {q.validUntil}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900 dark:text-white text-sm">
                          {formatMoneyINR(q.totals.grandTotalPaise)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Tax: {formatMoneyINR(q.totals.totalTaxPaise)}
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {badge.label}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-slate-600 dark:text-slate-400">
                        {q.preparedByName}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {/* Submit action if Draft */}
                          {q.status === 'Draft' && (
                            <button
                              type="button"
                              onClick={() => submitQuotationForApproval(q.id)}
                              className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-[11px] font-semibold transition-colors"
                              title="Submit for internal approval"
                            >
                              Submit
                            </button>
                          )}

                          {/* Approve/Reject if Pending & Authorized */}
                          {q.status === 'Pending Approval' && canApproveQuotations && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setApprovalModalState({
                                    isOpen: true,
                                    quotation: q,
                                    mode: 'Approve',
                                  })
                                }
                                className="p-1.5 rounded-lg border border-blue-200 text-blue-600 hover:bg-blue-50 transition-colors"
                                title="Approve"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setApprovalModalState({
                                    isOpen: true,
                                    quotation: q,
                                    mode: 'Reject',
                                  })
                                }
                                className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Reject"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}

                          {/* Convert to Invoice if Accepted or Approved */}
                          {(q.status === 'Accepted' || q.status === 'Approved') &&
                            !q.generatedInvoiceId &&
                            onConvertQuotation && (
                              <button
                                type="button"
                                onClick={() => onConvertQuotation(q)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-[11px] font-semibold border border-emerald-200 transition-colors"
                                title="Generate Invoice"
                              >
                                Invoice
                              </button>
                            )}

                          <Link
                            href={`/admin/quotations/${q.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
                          >
                            View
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
          {filteredQuotations.map((q) => {
            const badge = getQuotationStatusBadge(q.status);

            return (
              <div
                key={q.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div>
                      <Link
                        href={`/admin/quotations/${q.id}`}
                        className="font-bold text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 font-mono transition-colors"
                      >
                        {q.quotationNumber}
                      </Link>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                        {q.clientName}
                      </div>
                    </div>
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${badge.bg} ${badge.text} ${badge.border}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 mb-3">
                    {q.serviceCategory}
                  </p>

                  <div className="space-y-1.5 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Total Amount:</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {formatMoneyINR(q.totals.grandTotalPaise)}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Valid Until:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {q.validUntil}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Prepared By:</span>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {q.preparedByName}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-slate-400">
                    {q.lineItems.length} item{q.lineItems.length === 1 ? '' : 's'}
                  </span>
                  <Link
                    href={`/admin/quotations/${q.id}`}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                  >
                    View Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Approval Modal */}
      <QuotationApprovalModal
        isOpen={approvalModalState.isOpen}
        quotation={approvalModalState.quotation}
        mode={approvalModalState.mode}
        onClose={() =>
          setApprovalModalState({ isOpen: false, quotation: null, mode: 'Approve' })
        }
      />
    </div>
  );
}
