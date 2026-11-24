'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  FolderGit2,
  FileCheck,
  FileText,
  Lock,
  ArrowRight,
  ExternalLink,
  Info,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Receipt,
  FileSpreadsheet,
} from 'lucide-react';
import { Client } from '@/types/clients';
import { formatINR } from '@/lib/currency';
import { useRolePreview } from '@/context/RolePreviewContext';
import { useFinance } from '@/context/FinanceContext';
import { getClientFinancialSummary, augmentInvoice, getPaymentStatusBadge, getQuotationStatusBadge } from '@/lib/financeSelectors';
import { formatMoneyINR } from '@/lib/financeCalculations';

interface ClientRelatedRecordsProps {
  client: Client;
  defaultTab?: 'projects' | 'deals' | 'financials' | 'documents';
}

export function ClientRelatedRecords({
  client,
  defaultTab = 'projects',
}: ClientRelatedRecordsProps) {
  const [activeTab, setActiveTab] = useState<'projects' | 'deals' | 'financials' | 'documents'>(defaultTab);
  const { role } = useRolePreview();
  const { invoices, quotations, payments } = useFinance();

  // Financial confidentiality check:
  // Super Admin & Finance have full ledger access (Invoices, Payments, Outstanding balances).
  // Sales Manager has quotation-only visibility. Other roles have zero financial access.
  const canViewFullLedger = role === 'SUPER_ADMIN' || role === 'FINANCE';
  const canViewQuotations = role === 'SUPER_ADMIN' || role === 'FINANCE' || role === 'SALES_MANAGER';
  const canViewFinancials = canViewFullLedger || canViewQuotations;

  // Live financial calculations from canonical FinanceContext
  const liveSummary = getClientFinancialSummary(client.id, invoices, payments);
  const clientInvoices = invoices.filter((inv) => inv.clientId === client.id);
  const clientQuotations = quotations.filter((q) => q.clientId === client.id);

  // Reconciled totals: prefer live data if invoices exist, else fallback to client.financials
  const hasLiveInvoices = clientInvoices.length > 0;
  const displayedInvoicedINR = hasLiveInvoices
    ? formatMoneyINR(liveSummary.totalInvoicedPaise)
    : formatINR(client.financials.totalInvoicedRupees);
  const displayedPaidINR = hasLiveInvoices
    ? formatMoneyINR(liveSummary.totalPaidPaise)
    : formatINR(client.financials.paidAmountRupees);
  const displayedOutstandingINR = hasLiveInvoices
    ? formatMoneyINR(liveSummary.outstandingBalancePaise)
    : formatINR(client.financials.outstandingAmountRupees);

  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
      {/* Navigation Tabs Header */}
      <div className="flex items-center gap-1 p-2 bg-slate-50/90 border-b border-slate-200/80 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('projects')}
          className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'projects'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FolderGit2 className="w-3.5 h-3.5 text-indigo-600" />
          <span>Active Projects ({client.projects.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('deals')}
          className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'deals'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileCheck className="w-3.5 h-3.5 text-purple-600" />
          <span>Deals & Opportunities ({client.deals.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('financials')}
          className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'financials'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <span className="font-bold text-xs text-emerald-600">₹</span>
          <span>Financials & Invoicing</span>
          {!canViewFinancials && (
            <Lock className="w-3 h-3 text-slate-400 ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('documents')}
          className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'documents'
              ? 'bg-white text-indigo-700 shadow-xs border border-slate-200/80'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-3.5 h-3.5 text-blue-600" />
          <span>Documents & MSAs ({client.documents.length})</span>
        </button>
      </div>

      {/* Tab Panels */}
      <div className="p-4 sm:p-5">
        {/* =========================================================================
            TAB 1: PROJECTS & DELIVERABLES
            ========================================================================= */}
        {activeTab === 'projects' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-navy-900">
                  Client Project Deliverables
                </h4>
                <p className="text-[11px] text-slate-500">
                  Engineering sprints, scheduled milestones, and deployment progress.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 italic">
                  Full Project Management module scheduled for Step 2.9
                </span>
                <Link
                  href="/projects"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors"
                >
                  <span>Go to Projects</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {client.projects.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                <FolderGit2 className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 font-medium">No projects attached to this client yet.</p>
                <p className="text-[11px] text-slate-400">Projects are initialized upon signing a Statement of Work.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {client.projects.map((proj) => (
                  <div
                    key={proj.id}
                    className="p-3.5 bg-slate-50/70 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded font-semibold">
                          {proj.projectCode}
                        </span>
                        <Link
                          href={`/projects/${proj.id}`}
                          className="font-bold text-xs sm:text-sm text-navy-900 hover:text-indigo-600 transition-colors mt-1 block"
                        >
                          {proj.name}
                        </Link>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-100 text-indigo-700">
                        {proj.status}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
                        <span>Milestone Progress</span>
                        <span>{proj.progressPercent}%</span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${proj.progressPercent}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-200/60 items-center">
                      <div>
                        <span className="text-slate-400">Lead: </span>
                        <span className="font-medium text-slate-700">{proj.assignedTeamLead}</span>
                      </div>
                      <div className="text-right">
                        <Link
                          href={`/projects/${proj.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          <span>Workspace</span>
                          <ArrowRight className="w-2.5 h-2.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 2: DEALS & COMMERCIAL PIPELINE
            ========================================================================= */}
        {activeTab === 'deals' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-navy-900">
                  Deals & Commercial Opportunities
                </h4>
                <p className="text-[11px] text-slate-500">
                  Commercial proposals, contract values, and won negotiation history.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 italic">
                  Sales Pipeline scheduled for Step 2.5
                </span>
                <Link
                  href="/deals"
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 rounded-md transition-colors"
                >
                  <span>Go to Pipeline</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {client.deals.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                <FileCheck className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 font-medium">No sales deals logged for this client yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {client.deals.map((deal) => (
                  <div
                    key={deal.id}
                    className="p-3.5 bg-purple-50/30 rounded-xl border border-purple-100 hover:border-purple-200 transition-colors space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-mono text-purple-700 bg-purple-100 px-1.5 py-0.2 rounded font-semibold">
                          {deal.dealCode}
                        </span>
                        <h5 className="font-bold text-xs sm:text-sm text-navy-900 mt-1">
                          {deal.title}
                        </h5>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {deal.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-slate-500">Contract Value:</span>
                      <span className="font-bold text-sm text-slate-900">
                        {formatINR(deal.valueRupees)}
                      </span>
                    </div>

                    {deal.timelineNote && (
                      <p className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-purple-100">
                        {deal.timelineNote}
                      </p>
                    )}

                    {deal.closedDate && (
                      <div className="text-[10px] text-slate-400 text-right">
                        Closed on {deal.closedDate}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 3: FINANCIALS & INVOICING (Role Protected)
            ========================================================================= */}
        {activeTab === 'financials' && (
          <div className="space-y-4">
            {!canViewFinancials ? (
              <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-600 flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-navy-900">
                    Confidential Financial Summary
                  </h4>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Commercial invoicing, billing records, and payment data are restricted to Finance, Super Admin, and Sales Leadership according to DBS CRM authorization standards.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-navy-900">
                      Commercial Ledger & Invoicing Summary
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Authoritative record of invoiced fees, payment collections, and outstanding receivables calculated in real-time.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/admin/invoices"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>All Invoices</span>
                    </Link>
                    <Link
                      href="/admin/quotations"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Quotations</span>
                    </Link>
                  </div>
                </div>

                {/* Overdue alert if any (Full Ledger roles only) */}
                {canViewFullLedger && liveSummary.overdueInvoicesCount > 0 && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between text-xs text-rose-800">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span className="font-semibold">
                        This client has {liveSummary.overdueInvoicesCount} overdue invoice(s) awaiting settlement.
                      </span>
                    </div>
                    <Link
                      href="/admin/invoices"
                      className="text-[11px] font-bold text-rose-700 underline hover:text-rose-900"
                    >
                      Review Receivables
                    </Link>
                  </div>
                )}

                {/* Sales Manager Scope Banner */}
                {!canViewFullLedger && (
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-2.5 text-xs text-blue-900">
                    <Info className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>
                      <strong className="font-semibold">Sales Manager Scope:</strong> You have authorization to create and view client quotations. Company invoice ledgers, collections, and accounts receivable balances are restricted to Finance & Super Admin roles.
                    </span>
                  </div>
                )}

                {/* 3 Metric Cards: Invoiced, Paid, Outstanding (Restricted to Full Ledger) */}
                {canViewFullLedger && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-[11px] font-semibold text-slate-500">Total Invoiced</span>
                      <div className="text-lg sm:text-xl font-bold text-navy-900 mt-1">
                        {displayedInvoicedINR}
                      </div>
                    </div>

                    <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                      <span className="text-[11px] font-semibold text-emerald-700">Collected / Paid</span>
                      <div className="text-lg sm:text-xl font-bold text-emerald-800 mt-1">
                        {displayedPaidINR}
                      </div>
                    </div>

                    <div className="p-3.5 bg-amber-50/60 rounded-xl border border-amber-100">
                      <span className="text-[11px] font-semibold text-amber-700">Outstanding Balance</span>
                      <div className="text-lg sm:text-xl font-bold text-amber-800 mt-1">
                        {displayedOutstandingINR}
                      </div>
                    </div>
                  </div>
                )}

                {/* Recent Invoices & Quotations */}
                <div className={`grid grid-cols-1 ${canViewFullLedger ? 'md:grid-cols-2' : ''} gap-4 pt-2`}>
                  {/* Invoices List (Only for Full Ledger roles) */}
                  {canViewFullLedger && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                          Client Invoices
                        </h5>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {clientInvoices.length > 0 ? `${clientInvoices.length} recorded` : 'None in ledger'}
                        </span>
                      </div>

                      {clientInvoices.length === 0 ? (
                        <p className="text-xs text-slate-400 italic bg-slate-50 p-4 rounded-lg text-center">
                          No invoices issued to this client yet.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {clientInvoices.map((inv) => {
                            const aug = augmentInvoice(inv, payments);
                            const statusBadge = getPaymentStatusBadge(aug.paymentStatus);

                            return (
                              <Link
                                key={inv.id}
                                href={`/admin/invoices/${inv.id}`}
                                className="p-3 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 hover:shadow-xs transition-all flex items-center justify-between text-xs group block"
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-navy-900 group-hover:text-indigo-600 transition-colors">
                                      {inv.invoiceNumber}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                                    >
                                      {statusBadge.label}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Issued: {inv.issueDate} • Due: {inv.dueDate}
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="font-bold text-slate-900 block">
                                    {formatMoneyINR(inv.totals.grandTotalPaise)}
                                  </span>
                                  {aug.outstandingPaise > 0 && (
                                    <span className="text-[10px] text-amber-600 font-medium">
                                      Bal: {formatMoneyINR(aug.outstandingPaise)}
                                    </span>
                                  )}
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Quotations List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Client Quotations
                      </h5>
                      <span className="text-[11px] text-slate-400 font-mono">
                        {clientQuotations.length > 0 ? `${clientQuotations.length} recorded` : 'None logged'}
                      </span>
                    </div>

                    {clientQuotations.length === 0 ? (
                      <p className="text-xs text-slate-400 italic bg-slate-50 p-4 rounded-lg text-center">
                        No quotations logged for this client yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {clientQuotations.map((quo) => {
                          const statusBadge = getQuotationStatusBadge(quo.status);

                          return (
                            <Link
                              key={quo.id}
                              href={`/admin/quotations/${quo.id}`}
                              className="p-3 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 hover:shadow-xs transition-all flex items-center justify-between text-xs group block"
                            >
                              <div className="space-y-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono font-bold text-navy-900 group-hover:text-indigo-600 transition-colors">
                                    {quo.quotationNumber}
                                  </span>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusBadge.bg} ${statusBadge.text} ${statusBadge.border}`}
                                  >
                                    {statusBadge.label}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                                  {quo.dealTitle || quo.projectScopeSummary || quo.notes || 'Commercial Proposal'}
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="font-bold text-slate-900 block">
                                  {formatMoneyINR(quo.totals.grandTotalPaise)}
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  Exp: {quo.validUntil}
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* =========================================================================
            TAB 4: DOCUMENTS VAULT
            ========================================================================= */}
        {activeTab === 'documents' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-100">
              <div>
                <h4 className="text-xs sm:text-sm font-bold text-navy-900">
                  Client Documents & Contracts
                </h4>
                <p className="text-[11px] text-slate-500">
                  Executed Master Services Agreements, NDAs, and approved project briefs.
                </p>
              </div>

              {/* Disabled Upload Button with Tooltip */}
              <div className="relative group">
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-400 bg-slate-100 border border-slate-200 rounded-lg cursor-not-allowed opacity-75"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Document</span>
                </button>
                <div className="absolute right-0 bottom-full mb-1.5 hidden group-hover:block w-52 p-2 bg-navy-900 text-white text-[10px] rounded-lg shadow-lg z-10">
                  Document upload will be available when secure file management is implemented.
                </div>
              </div>
            </div>

            {client.documents.length === 0 ? (
              <div className="text-center py-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 space-y-2">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 font-medium">No documents filed for this client yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {client.documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 bg-slate-50/70 hover:bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2">
                          <span>{doc.documentType}</span>
                          <span>•</span>
                          <span>{doc.fileSize}</span>
                          <span>•</span>
                          <span>Uploaded {doc.uploadedAt}</span>
                        </div>
                      </div>
                    </div>

                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 shrink-0">
                      {doc.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
