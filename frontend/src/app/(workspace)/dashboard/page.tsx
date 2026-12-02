'use client';

import React from 'react';
import { PageContainer } from '@/components/layout/PageContainer';
import { MainWorkspaceDashboard } from '@/components/modules/dashboard/MainWorkspaceDashboard';

export default function DashboardPage() {
  return (
    <PageContainer maxWidth="full">
      <MainWorkspaceDashboard />
    </PageContainer>
  );
}
