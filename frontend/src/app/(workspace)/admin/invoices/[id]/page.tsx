'use client';

/**
 * Dream Byte Solutions — Invoice Detail Route
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useFinance } from '@/context/FinanceContext';
import { FinanceAccessRestricted } from '@/components/modules/finance/FinanceAccessRestricted';
import { InvoiceDetailView } from '@/components/modules/finance/InvoiceDetailView';

interface AdminInvoiceDetailPageProps {
  params: { id: string };
}

export default function AdminInvoiceDetailPage({
  params,
}: AdminInvoiceDetailPageProps) {
  const { canAccessInvoices } = useFinance();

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
      <InvoiceDetailView invoiceId={params.id} />
    </PageContainer>
  );
}
