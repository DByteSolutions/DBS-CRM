'use client';

/**
 * Dream Byte Solutions — Quotations Management Main Page
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Receipt, CheckCircle2, Clock, FileCheck, AlertTriangle } from 'lucide-react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useFinance } from '@/context/FinanceContext';
import { FinanceAccessRestricted } from '@/components/modules/finance/FinanceAccessRestricted';
import { FinanceHeader } from '@/components/modules/finance/FinanceHeader';
import { QuotationDirectory } from '@/components/modules/finance/QuotationDirectory';
import { QuotationFormModal } from '@/components/modules/finance/QuotationFormModal';
import { Quotation } from '@/types/finance';

export default function AdminQuotationsPage() {
  const router = useRouter();
  const {
    quotations,
    canAccessQuotations,
    convertQuotationToInvoice,
  } = useFinance();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);

  // Dynamic KPI counts
  const kpis = useMemo(() => {
    let draft = 0;
    let pending = 0;
    let approved = 0;
    let accepted = 0;
    let expired = 0;

    for (const q of quotations) {
      if (q.status === 'Draft') draft++;
      else if (q.status === 'Pending Approval') pending++;
      else if (q.status === 'Approved') approved++;
      else if (q.status === 'Accepted') accepted++;
      else if (q.status === 'Expired') expired++;
    }

    return {
      total: quotations.length,
      draft,
      pending,
      approved,
      accepted,
      expired,
    };
  }, [quotations]);

  if (!canAccessQuotations) {
    return (
      <PageContainer>
        <FinanceAccessRestricted
          moduleTitle="Quotations Management"
          allowedRoles={['SUPER_ADMIN', 'FINANCE', 'SALES_MANAGER']}
        />
      </PageContainer>
    );
  }

  const handleConvertQuotation = (quotation: Quotation) => {
    const defaultDue = new Date();
    defaultDue.setDate(defaultDue.getDate() + 30);
    const dueDateStr = defaultDue.toISOString().split('T')[0];

    const res = convertQuotationToInvoice(quotation.id, dueDateStr);
    if (res.success && res.invoiceId) {
      router.push(`/admin/invoices/${res.invoiceId}`);
    }
  };

  return (
    <PageContainer>
      <div className="space-y-6">
        <FinanceHeader
          title="Quotations"
          description="Prepare, review and manage client commercial proposals and formal price quotes."
          actions={
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create Quotation
            </button>
          }
        />

        {/* Quotation KPI summary */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-slate-500 block">Total Quotes</span>
            <span className="text-xl font-bold text-slate-900 dark:text-white mt-0.5 block">
              {kpis.total}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-slate-500 block">Drafts</span>
            <span className="text-xl font-bold text-slate-700 dark:text-slate-300 mt-0.5 block">
              {kpis.draft}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 block">
              Awaiting Approval
            </span>
            <span className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5 block">
              {kpis.pending}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 block">
              Approved
            </span>
            <span className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-0.5 block">
              {kpis.approved}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 block">
              Accepted
            </span>
            <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
              {kpis.accepted}
            </span>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
            <span className="text-[11px] font-semibold text-slate-500 block">Expired</span>
            <span className="text-xl font-bold text-slate-500 mt-0.5 block">
              {kpis.expired}
            </span>
          </div>
        </div>

        {/* Quotation Directory */}
        <QuotationDirectory
          quotations={quotations}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
          onConvertQuotation={handleConvertQuotation}
        />
      </div>

      {/* Create Quotation Modal */}
      <QuotationFormModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onQuotationCreated={(newId) => router.push(`/admin/quotations/${newId}`)}
      />
    </PageContainer>
  );
}
