'use client';

/**
 * Dream Byte Solutions — Invoices & Billing Main Page
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, FileCheck, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useFinance } from '@/context/FinanceContext';
import { FinanceAccessRestricted } from '@/components/modules/finance/FinanceAccessRestricted';
import { FinanceHeader } from '@/components/modules/finance/FinanceHeader';
import { InvoiceDirectory } from '@/components/modules/finance/InvoiceDirectory';
import { InvoiceFormModal } from '@/components/modules/finance/InvoiceFormModal';
import { augmentInvoice } from '@/lib/financeSelectors';

export default function AdminInvoicesPage() {
  const router = useRouter();
  const {
    invoices,
    payments,
    canAccessInvoices,
    canIssueInvoices,
  } = useFinance();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Dynamic Invoice KPI metrics
  const kpis = useMemo(() => {
    let issued = 0;
    let paid = 0;
    let partial = 0;
    let unpaid = 0;
    let overdue = 0;

    for (const raw of invoices) {
      const inv = augmentInvoice(raw, payments);
      if (inv.status === 'Issued') {
        issued++;
        if (inv.paymentStatus === 'Paid') paid++;
        else if (inv.paymentStatus === 'Partially Paid') partial++;
        else if (inv.paymentStatus === 'Overdue') overdue++;
        else if (inv.paymentStatus === 'Unpaid') unpaid++;
      }
    }

    return {
      total: invoices.length,
      issued,
      paid,
      partial,
      unpaid,
      overdue,
    };
  }, [invoices, payments]);

  if (!canAccessInvoices) {
    return (
      <PageContainer>
        <FinanceAccessRestricted
          moduleTitle="Invoices & Billing"
          allowedRoles={['SUPER_ADMIN', 'FINANCE']}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <FinanceHeader
          title="Invoices & Billing"
          description="Create official tax invoices, track payment reconciliations and monitor outstanding receivables."
          actions={
            canIssueInvoices && (
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                Create Invoice
              </button>
            )
          }
        />

        {/* Invoice KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-slate-500 block">Total Invoices</span>
            <span className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 block">
              {kpis.total}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 block">
              Issued in Demo
            </span>
            <span className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-0.5 block">
              {kpis.issued}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block">
              Paid in Full
            </span>
            <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {kpis.paid}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-purple-200 dark:border-purple-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-purple-600 dark:text-purple-400 block">
              Partially Paid
            </span>
            <span className="text-xl font-bold text-purple-600 dark:text-purple-400 mt-0.5 block">
              {kpis.partial}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block">
              Unpaid
            </span>
            <span className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5 block">
              {kpis.unpaid}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 block">
              Overdue
            </span>
            <span className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-0.5 block">
              {kpis.overdue}
            </span>
          </div>
        </div>

        {/* Invoices Directory */}
        <InvoiceDirectory
          invoices={invoices}
          payments={payments}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
        />
      </div>

      {/* Create Invoice Modal */}
      <InvoiceFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onInvoiceCreated={(newId) => router.push(`/admin/invoices/${newId}`)}
      />
    </PageContainer>
  );
}
