'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { ReportsWorkspace } from '@/components/modules/reports/ReportsWorkspace';

export default function ReportsPage() {
  return (
    <PageContainer maxWidth="full">
      <ReportsWorkspace />
    </PageContainer>
  );
}
