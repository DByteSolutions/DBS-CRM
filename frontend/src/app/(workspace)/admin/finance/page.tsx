'use client';

/**
 * Dream Byte Solutions — Finance Management Overview Page
 * Phase 2 — Step 2.15 Quotations, Invoices & Finance Frontend UI
 */

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { useFinance } from '@/context/FinanceContext';
import { FinanceAccessRestricted } from '@/components/modules/finance/FinanceAccessRestricted';
import { FinanceHeader } from '@/components/modules/finance/FinanceHeader';
import { FinanceOverview } from '@/components/modules/finance/FinanceOverview';

export default function AdminFinancePage() {
  const { canAccessFinanceOverview } = useFinance();

  if (!canAccessFinanceOverview) {
    return (
      <PageContainer>
        <FinanceAccessRestricted
          moduleTitle="Finance Overview"
          allowedRoles={['SUPER_ADMIN', 'FINANCE']}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <FinanceHeader
          title="Finance Management"
          description="Monitor corporate invoices, recorded payments and outstanding client accounts receivable."
        />
        <FinanceOverview />
      </div>
    </PageContainer>
  );
}
