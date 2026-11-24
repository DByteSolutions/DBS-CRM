'use client';

/**
 * Dream Byte Solutions — Quotation Detail Route
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useFinance } from '@/context/FinanceContext';
import { FinanceAccessRestricted } from '@/components/modules/finance/FinanceAccessRestricted';
import { QuotationDetailView } from '@/components/modules/finance/QuotationDetailView';

interface AdminQuotationDetailPageProps {
  params: { id: string };
}

export default function AdminQuotationDetailPage({
  params,
}: AdminQuotationDetailPageProps) {
  const { canAccessQuotations } = useFinance();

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

  return (
    <PageContainer>
      <QuotationDetailView quotationId={params.id} />
    </PageContainer>
  );
}
